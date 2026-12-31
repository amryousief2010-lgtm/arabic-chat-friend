-- Round 26: courier shipment policies called shipping_my_courier_id() once per row,
-- so a full report scan stayed above the load target. Wrapping the helper keeps the
-- same rows visible and does not change any write rule.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231021000_shipping_courier_policy_initplan_rollback.sql

DROP POLICY IF EXISTS shipping_courier_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_own_shipments ON public.shipping_shipments
  FOR SELECT TO authenticated
  USING (courier_id = (SELECT public.shipping_my_courier_id()));

DROP POLICY IF EXISTS shipping_courier_update_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_update_own_shipments ON public.shipping_shipments
  FOR UPDATE TO authenticated
  USING (courier_id = (SELECT public.shipping_my_courier_id()))
  WITH CHECK (courier_id = (SELECT public.shipping_my_courier_id()));
