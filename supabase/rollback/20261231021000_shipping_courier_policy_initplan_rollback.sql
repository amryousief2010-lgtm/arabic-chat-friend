DROP POLICY IF EXISTS shipping_courier_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_own_shipments ON public.shipping_shipments
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_update_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_update_own_shipments ON public.shipping_shipments
  FOR UPDATE TO authenticated
  USING (courier_id = public.shipping_my_courier_id())
  WITH CHECK (courier_id = public.shipping_my_courier_id());
