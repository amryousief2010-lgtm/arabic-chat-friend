-- Rollback Phase 1 Zodex order tracking. Does not touch orders or existing Zodex tables.
DROP FUNCTION IF EXISTS public.zodex_order_tracking_rows(timestamptz, timestamptz, boolean);
DROP FUNCTION IF EXISTS public.zodex_upsert_waybill_status(jsonb);
DROP FUNCTION IF EXISTS public.zodex_record_sync_health(text, boolean, text, text);
DROP TABLE IF EXISTS public.zodex_unknown_waybill_reviews;
DROP TABLE IF EXISTS public.zodex_waybill_status_events;
DROP TABLE IF EXISTS public.zodex_waybill_status;
DROP TABLE IF EXISTS public.zodex_sync_health;
