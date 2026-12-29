-- portal_pull failures_since_success must count every non-success terminal run
-- since the last fully successful portal sync. Incomplete scrapes are stored as
-- completed_with_errors, not failed. Additive: replaces the counter function
-- introduced in 20261229140000 and backfills the current count.
-- Do not amend 20261229140000: rehearsal already applied it.

CREATE OR REPLACE FUNCTION public.zodex_portal_failures_since_success()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.zodex_sync_runs r
  WHERE r.status IS DISTINCT FROM 'success'
    AND r.status IS DISTINCT FROM 'running'
    AND r.started_at > COALESCE(
      (SELECT s.last_successful_zodex_sync_at FROM public.zodex_sync_state s WHERE s.id = true),
      (SELECT h.last_success_at FROM public.zodex_sync_health h WHERE h.source = 'portal_pull'),
      (SELECT max(ok.started_at) FROM public.zodex_sync_runs ok WHERE ok.status = 'success'),
      '-infinity'::timestamptz
    );
$$;
REVOKE ALL ON FUNCTION public.zodex_portal_failures_since_success() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_portal_failures_since_success() TO service_role;

UPDATE public.zodex_sync_health
   SET failures_since_success = public.zodex_portal_failures_since_success(),
       updated_at = now()
 WHERE source = 'portal_pull';
