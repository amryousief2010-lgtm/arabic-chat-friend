-- Rollback for 20261230250000. Restores the round-20 upsert and refresh bodies.
-- Does not recreate deleted review rows.
ALTER TABLE public.shipping_sync_state DROP COLUMN IF EXISTS scrape_pull_enabled;
DROP FUNCTION IF EXISTS public.shipping_shipment_is_final(integer, integer);
