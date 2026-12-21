-- Zodex bulk send (phase 3) + status code 27 («في الطريق للتاجر»). Additive only.
-- REHEARSAL FIRST; production requires Amr's explicit «انشر».
-- Rollback: supabase/rollback/20261221210000_zodex_bulk_send_rollback.sql

-- 1) Batch log table for addBulkShipments calls (idempotency & audit trail)
CREATE TABLE IF NOT EXISTS public.zodex_bulk_send_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  requested_count integer NOT NULL DEFAULT 0,
  eligible_count integer NOT NULL DEFAULT 0,
  succeeded_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  dry_run boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'completed', 'partial', 'failed', 'dry_run')),
  error_message text,
  response_summary jsonb
);

CREATE INDEX IF NOT EXISTS zodex_bulk_send_batches_created_at_idx
  ON public.zodex_bulk_send_batches (created_at DESC);

ALTER TABLE public.zodex_bulk_send_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zodex_bulk_send_batches_read_roles ON public.zodex_bulk_send_batches;
CREATE POLICY zodex_bulk_send_batches_read_roles
  ON public.zodex_bulk_send_batches
  FOR SELECT
  TO authenticated
  USING (
    has_any_role(
      auth.uid(),
      ARRAY[
        'general_manager'::app_role,
        'executive_manager'::app_role,
        'sales_manager'::app_role,
        'marketing_sales_manager'::app_role,
        'sales_moderator'::app_role,
        'accountant'::app_role,
        'financial_manager'::app_role
      ]
    )
  );

REVOKE ALL ON public.zodex_bulk_send_batches FROM anon, authenticated;
GRANT SELECT ON public.zodex_bulk_send_batches TO authenticated;
GRANT ALL ON public.zodex_bulk_send_batches TO service_role;

-- 2) Orders tracking columns for direct addBulkShipments creation
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS zodex_shipment_id text,
  ADD COLUMN IF NOT EXISTS zodex_store_name text,
  ADD COLUMN IF NOT EXISTS zodex_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS zodex_batch_id uuid REFERENCES public.zodex_bulk_send_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS zodex_send_error text;

CREATE INDEX IF NOT EXISTS orders_zodex_batch_id_idx
  ON public.orders (zodex_batch_id)
  WHERE zodex_batch_id IS NOT NULL;

-- 3) Add Zodex status code 27 («في الطريق للتاجر») as an in-transit/pending status
--    (does not prematurely cancel the order; wait for 7 / 8 / 14).
CREATE OR REPLACE FUNCTION public.zodex_api_status_to_coceg(p_code integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN p_code = 5                              THEN 'delivered'
    WHEN p_code IN (7, 8, 14)                    THEN 'cancelled'
    WHEN p_code IN (1, 2, 3, 4, 6, 13, 27, 100)  THEN 'pending'
    WHEN p_code IN (18, 19, 20, 21, 25)          THEN 'review'
    ELSE NULL
  END;
$$;
