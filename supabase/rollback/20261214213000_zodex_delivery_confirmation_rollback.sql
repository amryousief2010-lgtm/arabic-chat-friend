-- Rollback for 20261214213000_zodex_delivery_confirmation.sql (switch off first: UPDATE zodex_api_auto_settings SET apply_delivery_confirmation=false, review_partial_codes=false;)
DROP FUNCTION IF EXISTS public.confirm_zodex_delivery_review(uuid, text);
DROP FUNCTION IF EXISTS public.zodex_bill_cod(text[]);
DROP FUNCTION IF EXISTS public.zodex_api_last_status_codes();
DROP FUNCTION IF EXISTS public.upsert_zodex_shipment_snapshots(jsonb);
DROP TABLE IF EXISTS public.zodex_delivery_reviews;
DROP TABLE IF EXISTS public.zodex_shipment_snapshots;
ALTER TABLE public.zodex_api_status_actions DROP COLUMN IF EXISTS confirmation, DROP COLUMN IF EXISTS confirmation_reasons;
ALTER TABLE public.zodex_api_auto_settings DROP COLUMN IF EXISTS apply_delivery_confirmation, DROP COLUMN IF EXISTS review_partial_codes, DROP COLUMN IF EXISTS shipping_fee_allowances;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_delivery_confirmation_chk;
DROP INDEX IF EXISTS public.orders_delivery_confirmation_pending_idx;
ALTER TABLE public.orders DROP COLUMN IF EXISTS delivery_confirmation;
