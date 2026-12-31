-- Refresh every linked shipment from its order, including rows created before
-- fraction-preserving product text. Rehearsal only.
CREATE OR REPLACE FUNCTION public.shipping_refresh_linked_shipments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_count integer := 0;
BEGIN
  FOR r IN
    SELECT o.id, o.shipping_bill_no
      FROM public.orders o
      JOIN public.shipping_shipments s ON s.order_id = o.id
     WHERE o.shipping_bill_no IS NOT NULL
       AND btrim(o.shipping_bill_no) <> ''
  LOOP
    PERFORM public.shipping_upsert_from_order(r.id, r.shipping_bill_no, 'coc_order_refresh', NULL, NULL, NULL);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_refresh_linked_shipments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_refresh_linked_shipments() TO service_role;

-- Do not call the refresh here. Run it once manually after 20261230240000 and 20261230250000.
