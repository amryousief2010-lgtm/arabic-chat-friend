-- Zodex portal + webhook secrets: read from Supabase Vault when the matching
-- edge-function env var is not set (no secrets-management / CLI token).
-- SECURITY DEFINER in the non-exposed "private" schema, executable ONLY by service_role.
-- A thin public wrapper (also service_role only) lets the edge functions call it via PostgREST RPC.
-- Allowlist only. Never returns secrets to anon/authenticated. Additive.

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.get_zodex_secret(p_name text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_value text;
BEGIN
  IF p_name IS NULL OR p_name NOT IN (
    'zodex_webhook_secret',
    'zodex_portal_session',
    'zodex_portal_username',
    'zodex_portal_password'
  ) THEN
    RAISE EXCEPTION 'secret name not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT ds.decrypted_secret
    INTO v_value
    FROM vault.decrypted_secrets ds
   WHERE ds.name = p_name
   ORDER BY ds.created_at DESC
   LIMIT 1;

  RETURN v_value;
END;
$$;

REVOKE ALL ON FUNCTION private.get_zodex_secret(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.get_zodex_secret(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_zodex_secret(text) TO service_role;

CREATE OR REPLACE FUNCTION public.get_zodex_secret(p_name text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.get_zodex_secret(p_name);
$$;

REVOKE ALL ON FUNCTION public.get_zodex_secret(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_zodex_secret(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_zodex_secret(text) TO service_role;

COMMENT ON FUNCTION public.get_zodex_secret(text) IS
  'service_role only. Returns one allowlisted zodex_* Vault secret for Zodex edge functions.';
