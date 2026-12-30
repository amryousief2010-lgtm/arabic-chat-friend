DROP POLICY IF EXISTS shipping_scope_read ON public.shipping_user_scopes;
DROP POLICY IF EXISTS shipping_scope_write ON public.shipping_user_scopes;
DROP FUNCTION IF EXISTS public.shipping_branch_visible(uuid);
DROP FUNCTION IF EXISTS public.shipping_my_scope_branch();
DROP TABLE IF EXISTS public.shipping_user_scopes;

DROP POLICY IF EXISTS shipping_access ON public.shipping_shipments;
CREATE POLICY shipping_access ON public.shipping_shipments
  FOR ALL TO authenticated
  USING (public.shipping_staff_access())
  WITH CHECK (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_access ON public.shipping_couriers;
CREATE POLICY shipping_access ON public.shipping_couriers
  FOR ALL TO authenticated
  USING (public.shipping_staff_access())
  WITH CHECK (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_access ON public.shipping_sheets;
CREATE POLICY shipping_access ON public.shipping_sheets
  FOR ALL TO authenticated
  USING (public.shipping_staff_access())
  WITH CHECK (public.shipping_staff_access());
