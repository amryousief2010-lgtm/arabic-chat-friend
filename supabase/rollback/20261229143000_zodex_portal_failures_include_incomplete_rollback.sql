-- Restore the failed-only counter from 20261229140000.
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
