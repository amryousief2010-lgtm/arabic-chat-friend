-- Keep the shadow-sync crons from 20261209100752 INACTIVE (prod rollout 2026-12-11).
-- Reason: prod and rehearsal share one Zodex API user (coceg_read) and its rate limit ("Limit exceeded").
-- On prod only the auto updater cron (zodex-api-auto-status, 7,27,47) should spend API calls; it refreshes the open
-- waybills itself. Re-enable later if needed:
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job WHERE jobname IN ('zodex-api-status-30min','zodex-api-reference-weekly');
-- Rollback: the same statement with active := true (no other object is touched).
DO $$
DECLARE j bigint;
BEGIN
  FOR j IN SELECT jobid FROM cron.job WHERE jobname IN ('zodex-api-status-30min','zodex-api-reference-weekly') LOOP
    PERFORM cron.alter_job(j, active := false);
  END LOOP;
END $$;
