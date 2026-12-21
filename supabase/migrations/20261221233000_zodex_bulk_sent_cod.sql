-- Zodex API bulk create → sent-COD record for delivery confirmation (2026-12-21, م. عمرو يوسف, option 1).
-- Additive only. Orders created from coc via addBulkShipments have no scraped Zodex COD (the official API returns
-- status only), so code 5 («تسليم ناجح») always went to م. آلاء as amount_unknown. We store exactly what coc sent
-- (price = COD, order total, prepaid, items fingerprint) and compare it with the CURRENT order at delivery.
-- Rollback: supabase/rollback/20261221233000_zodex_bulk_sent_cod_rollback.sql

CREATE TABLE IF NOT EXISTS public.zodex_bulk_sent_cod (
  order_id            uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  bill_no             text NOT NULL,
  batch_id            uuid REFERENCES public.zodex_bulk_send_batches(id) ON DELETE SET NULL,
  sent_cod            numeric NOT NULL,          -- shipment.price actually sent to Zodex
  order_total_at_send numeric,                   -- orders.total at send time
  prepaid_at_send     numeric NOT NULL DEFAULT 0, -- deposit + vodafone + instapay + bank + other at send time
  delivery_fee_at_send numeric,
  items_fingerprint   text,                      -- normalized coc items (name × qty, gift flag) at send time
  product_desc        text,                      -- product_desc sent to Zodex
  created_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id, bill_no)
);
CREATE INDEX IF NOT EXISTS zodex_bulk_sent_cod_bill_idx ON public.zodex_bulk_sent_cod (bill_no);

ALTER TABLE public.zodex_bulk_sent_cod ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.zodex_bulk_sent_cod FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.zodex_bulk_sent_cod TO authenticated;
GRANT ALL ON public.zodex_bulk_sent_cod TO service_role;
DROP POLICY IF EXISTS zbsc_read_roles ON public.zodex_bulk_sent_cod;
CREATE POLICY zbsc_read_roles ON public.zodex_bulk_sent_cod FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager','warehouse_supervisor','accountant']::public.app_role[]));
