-- Recompute portal_pull failures_since_success from zodex_sync_runs
-- (failed runs after the last successful portal sync), instead of a counter
-- that can stay 0 while last_error already shows a login failure.
-- Additive: replaces the health writer and backfills the current count.

CREATE OR REPLACE FUNCTION public.zodex_portal_failures_since_success()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.zodex_sync_runs r
  WHERE r.status = 'failed'
    AND r.started_at > COALESCE(
      (SELECT s.last_successful_zodex_sync_at FROM public.zodex_sync_state s WHERE s.id = true),
      (SELECT h.last_success_at FROM public.zodex_sync_health h WHERE h.source = 'portal_pull'),
      '-infinity'::timestamptz
    );
$$;
REVOKE ALL ON FUNCTION public.zodex_portal_failures_since_success() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_portal_failures_since_success() TO service_role;

CREATE OR REPLACE FUNCTION public.zodex_record_sync_health(
  p_source text,
  p_ok boolean,
  p_error text DEFAULT NULL,
  p_error_code text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_failures integer;
BEGIN
  IF p_source NOT IN ('portal_pull', 'official_api', 'webhook') THEN
    RAISE EXCEPTION 'unknown zodex sync source';
  END IF;

  IF p_source = 'portal_pull' THEN
    -- Count the real failed portal runs since the last success. The current
    -- run is already written to zodex_sync_runs before this RPC is called.
    v_failures := CASE WHEN p_ok THEN 0 ELSE public.zodex_portal_failures_since_success() END;
  ELSE
    v_failures := NULL; -- filled below from the existing counter
  END IF;

  INSERT INTO public.zodex_sync_health (source, last_success_at, last_error, last_error_at, last_error_code, failures_since_success, updated_at)
  VALUES (
    p_source,
    CASE WHEN p_ok THEN now() ELSE NULL END,
    CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'unknown error'), 2000) END,
    CASE WHEN p_ok THEN NULL ELSE now() END,
    CASE WHEN p_ok THEN NULL ELSE p_error_code END,
    CASE WHEN p_ok THEN 0 ELSE coalesce(v_failures, 1) END,
    now()
  )
  ON CONFLICT (source) DO UPDATE SET
    last_success_at = CASE WHEN p_ok THEN now() ELSE public.zodex_sync_health.last_success_at END,
    last_error = CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'unknown error'), 2000) END,
    last_error_at = CASE WHEN p_ok THEN public.zodex_sync_health.last_error_at ELSE now() END,
    last_error_code = CASE WHEN p_ok THEN NULL ELSE p_error_code END,
    failures_since_success = CASE
      WHEN p_ok THEN 0
      WHEN p_source = 'portal_pull' THEN coalesce(v_failures, public.zodex_sync_health.failures_since_success + 1)
      ELSE public.zodex_sync_health.failures_since_success + 1
    END,
    updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.zodex_record_sync_health(text, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_record_sync_health(text, boolean, text, text) TO service_role;

UPDATE public.zodex_sync_health
   SET failures_since_success = public.zodex_portal_failures_since_success(),
       updated_at = now()
 WHERE source = 'portal_pull';
