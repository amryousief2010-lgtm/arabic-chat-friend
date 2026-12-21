-- Rollback for 20261221210000_zodex_bulk_send.sql
DROP INDEX IF EXISTS public.orders_zodex_batch_id_idx;
ALTER TABLE public.orders
  DROP COLUMN IF EXISTS zodex_send_error,
  DROP COLUMN IF EXISTS zodex_batch_id,
  DROP COLUMN IF EXISTS zodex_sent_at,
  DROP COLUMN IF EXISTS zodex_store_name,
  DROP COLUMN IF EXISTS zodex_shipment_id;

DROP TABLE IF EXISTS public.zodex_bulk_send_batches;

CREATE OR REPLACE FUNCTION public.zodex_api_status_to_coceg(p_code integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN p_code = 5                            THEN 'delivered'
    WHEN p_code IN (7, 8, 14)                  THEN 'cancelled'
    WHEN p_code IN (1, 2, 3, 4, 6, 13, 100)    THEN 'pending'
    WHEN p_code IN (18, 19, 20, 21, 25)        THEN 'review'
    ELSE NULL
  END;
$$;
