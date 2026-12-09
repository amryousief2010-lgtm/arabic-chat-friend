-- ROLLBACK for 20261209100734_zodex_api_shadow_sync_tables.sql + 20261209100752_zodex_api_shadow_sync_cron.sql
-- Touches ONLY objects created by those migrations. Does not touch orders or any existing zodex_* object.
-- Run order: this whole file (cron first, then function, views, tables).
DO $$
BEGIN
  PERFORM cron.unschedule(jobname) FROM cron.job WHERE jobname IN ('zodex-api-status-30min','zodex-api-reference-weekly');
END $$;
DROP FUNCTION IF EXISTS private.invoke_zodex_api_sync(text);
DROP VIEW IF EXISTS public.zodex_api_vs_scrape_summary;
DROP VIEW IF EXISTS public.zodex_api_vs_scrape;
DROP FUNCTION IF EXISTS public.zodex_api_status_to_coceg(integer);
DROP FUNCTION IF EXISTS public.zodex_api_pick_bills(integer, integer);
DROP TABLE IF EXISTS public.zodex_api_sync_runs;
DROP TABLE IF EXISTS public.zodex_api_reference;
DROP TABLE IF EXISTS public.zodex_api_shipments;
-- Also (outside SQL): delete edge function sync-zodex-api-status on the project, and remove its [functions] block from supabase/config.toml.
-- Also remove the migration rows if the migration history should forget them:
--   DELETE FROM supabase_migrations.schema_migrations WHERE version IN ('20261209100734','20261209100752');
