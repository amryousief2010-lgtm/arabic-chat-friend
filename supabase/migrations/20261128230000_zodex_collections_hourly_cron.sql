-- Hourly unattended Zodex delivery/collection sync (owner decision, 28 Nov 2026).
--
-- Why the four old delivery cron jobs never worked: sync-zodex-deliveries has
-- verify_jwt = true and accepts only a signed-in user or the service-role JWT (the
-- stored JWT was invalid), AND it scrapes users.php?action=showBalance, which the
-- Zodex shipper account is not allowed to open (0 rows parsed). The new function
-- sync-zodex-collections reads the shipments listing instead and accepts the shared
-- secret header x-zodex-cron-secret (same mechanism as sync-zodex-shipments); the
-- gateway JWT check is off for it (config.toml) and auth is enforced in the function.
-- No service-role key is stored anywhere.
--
-- This migration only adds a SECURITY DEFINER entry point + ONE cron job.
-- It reads the existing Vault secrets zodex_cron_secret / project_url
-- (/ project_anon_key if present). It changes no table, policy or grant on
-- public data, and it leaves the four legacy jobs (disabled) untouched.
--
-- Zodex stays read-only: the function logs in and reads pages; it writes only
-- to coceg tables, exactly as the «مزامنة» button does.

CREATE EXTENSION IF NOT EXISTS pg_net SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.invoke_scheduled_zodex_collections(
  p_lookback_days integer DEFAULT 30,
  p_max_pages integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE s text; u text; k text; rid bigint; h jsonb;
BEGIN
  SELECT decrypted_secret INTO s FROM vault.decrypted_secrets WHERE name = 'zodex_cron_secret' LIMIT 1;
  IF s IS NULL OR btrim(s) = '' THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'missing_zodex_cron_secret');
  END IF;
  SELECT decrypted_secret INTO u FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
  IF u IS NULL OR btrim(u) = '' THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'missing_project_url');
  END IF;
  SELECT decrypted_secret INTO k FROM vault.decrypted_secrets WHERE name = 'project_anon_key' LIMIT 1;

  h := jsonb_build_object('Content-Type', 'application/json', 'x-zodex-cron-secret', s);
  IF k IS NOT NULL AND btrim(k) <> '' THEN h := h || jsonb_build_object('apikey', k); END IF;

  rid := net.http_post(
    url := rtrim(btrim(u), '/') || '/functions/v1/sync-zodex-collections',
    headers := h,
    body := jsonb_build_object(
      'lookback_days', least(120, greatest(1, coalesce(p_lookback_days, 30))),
      'max_pages', least(100, greatest(1, coalesce(p_max_pages, 30)))
    ),
    timeout_milliseconds := 180000
  );
  RETURN jsonb_build_object('ok', true, 'collections_request_id', rid);
END;
$function$;

REVOKE ALL ON FUNCTION private.invoke_scheduled_zodex_collections(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.invoke_scheduled_zodex_collections(integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION private.invoke_scheduled_zodex_collections(integer, integer) TO postgres;

COMMENT ON FUNCTION private.invoke_scheduled_zodex_collections(integer, integer) IS
  'pg_cron entrypoint: POST sync-zodex-collections with vault zodex_cron_secret (header x-zodex-cron-secret). Hourly job zodex-collections-hourly. Not exposed on the Data API.';

-- One hourly job at minute 3 (the 5-minute shipments sync ticks at :00/:05; the
-- function itself also skips when another run is still "running").
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN
      PERFORM cron.unschedule('zodex-collections-hourly');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    PERFORM cron.schedule(
      'zodex-collections-hourly',
      '3 * * * *',
      $cron$SELECT private.invoke_scheduled_zodex_collections(30, 30);$cron$
    );
  END IF;
END $$;
