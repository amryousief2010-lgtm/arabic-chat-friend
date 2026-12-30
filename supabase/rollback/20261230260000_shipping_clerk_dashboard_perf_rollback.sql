DROP FUNCTION IF EXISTS public.shipping_performance_snapshot(date, date, text, text);

DROP POLICY IF EXISTS shipping_access ON public.shipping_shipments;
CREATE POLICY shipping_access ON public.shipping_shipments
  FOR ALL TO authenticated
  USING (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id))
  WITH CHECK (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_fin_ops;
CREATE POLICY shipping_accounts_read ON public.shipping_fin_ops
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_collection_items;
CREATE POLICY shipping_accounts_read ON public.shipping_collection_items
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_supply_items;
CREATE POLICY shipping_accounts_read ON public.shipping_supply_items
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_collection_reports;
CREATE POLICY shipping_accounts_read ON public.shipping_collection_reports
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_supply_reports;
CREATE POLICY shipping_accounts_read ON public.shipping_supply_reports
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_access ON public.shipping_status_history;
CREATE POLICY shipping_access ON public.shipping_status_history
  FOR ALL TO authenticated
  USING (public.shipping_staff_access())
  WITH CHECK (public.shipping_staff_access());

DROP INDEX IF EXISTS public.shipping_shipments_branch_id_idx;
DROP INDEX IF EXISTS public.shipping_fin_ops_created_at_idx;
DROP INDEX IF EXISTS public.shipping_collection_items_waybill_idx;
DROP INDEX IF EXISTS public.shipping_supply_items_waybill_idx;
