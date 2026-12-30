-- Keep fractional kilograms in shipment product text.
-- to_char(..., 'FM999999990.###') rounds 0.25 to 0 and 0.50 to 1.
-- Apply on rehearsal only. Do not apply to production from this rehearsal job.

CREATE OR REPLACE FUNCTION public.shipping_order_product_text(p_order_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT nullif(btrim(concat_ws(': ',
    (
      SELECT string_agg(lbl, ' + ')
        FROM (
          SELECT btrim(oi.offer_name) || CASE WHEN coalesce(oi.quantity, 1) > 1 THEN ' × ' || trim(trailing '.' from trim(trailing '0' from oi.quantity::text)) ELSE '' END AS lbl
            FROM public.order_offer_instances oi
           WHERE oi.order_id = p_order_id
             AND btrim(coalesce(oi.offer_name, '')) <> ''
        ) offers
    ),
    (
      SELECT string_agg(
               btrim(concat_ws(' ',
                 CASE WHEN i.quantity IS NULL THEN NULL ELSE trim(trailing '.' from trim(trailing '0' from i.quantity::text)) END,
                 i.product_name,
                 CASE WHEN i.is_gift THEN '(هدية)' ELSE NULL END
               )),
               '، '
             )
        FROM public.order_items i
       WHERE i.order_id = p_order_id
    )
  )), '');
$$;
