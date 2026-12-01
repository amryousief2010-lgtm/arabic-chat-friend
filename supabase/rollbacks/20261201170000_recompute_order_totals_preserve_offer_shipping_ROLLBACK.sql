-- Rollback for 20261201170000_recompute_order_totals_preserve_offer_shipping.sql
-- Restores recompute_order_totals to the body from
-- 20260923120000_preserve_order_shipping_on_item_edit.sql and removes the
-- order_offer_instances triggers added by that migration.

DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_ins ON public.order_offer_instances;
DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_upd ON public.order_offer_instances;
DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_del ON public.order_offer_instances;

CREATE OR REPLACE FUNCTION public.recompute_order_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_subtotal numeric;
  v_line_shipping numeric;
  v_header numeric;
  v_extra numeric;
  v_discount numeric;
  v_shipping numeric;
BEGIN
  IF current_setting('app.skip_order_recompute', true) = 'on' THEN
    RETURN NULL;
  END IF;

  v_order_id := COALESCE(NEW.order_id, OLD.order_id);

  SELECT
    COALESCE(SUM(total_price) FILTER (
      WHERE NOT (
        offer_name IS NOT NULL
        AND product_id IS NULL
        AND btrim(COALESCE(product_name, '')) = 'تكلفة الشحن'
      )
    ), 0),
    COALESCE(SUM(total_price) FILTER (
      WHERE offer_name IS NOT NULL
        AND product_id IS NULL
        AND btrim(COALESCE(product_name, '')) = 'تكلفة الشحن'
    ), 0)
  INTO v_subtotal, v_line_shipping
  FROM public.order_items
  WHERE order_id = v_order_id;

  SELECT
    COALESCE(extra_charge, 0),
    COALESCE(discount, 0),
    COALESCE(delivery_fee, 0)
  INTO v_extra, v_discount, v_header
  FROM public.orders
  WHERE id = v_order_id;

  v_shipping := CASE
    WHEN v_header <> 0 THEN v_header
    ELSE COALESCE(v_line_shipping, 0)
  END;

  UPDATE public.orders
    SET subtotal = v_subtotal,
        total = v_subtotal - v_discount + COALESCE(v_extra, 0) + v_shipping,
        updated_at = now()
    WHERE id = v_order_id;

  RETURN NULL;
END;
$$;
