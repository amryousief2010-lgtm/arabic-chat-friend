-- If an offer order is saved with delivery_fee 0 while the boxes still include
-- shipping, recompute_order_totals used to write total = product subtotal only
-- (the 1,010 card). There is no shipping_cost_per_box column on
-- order_offer_instances; box shipping lives on offer_boxes.shipping_cost and is
-- reached through the instance''s offer_box_id (or name when the id is missing).
--
-- When the header fee is already a non-zero value (including a manual raise),
-- it is left alone. When it is 0 and box shipping is > 0, that box shipping is
-- used for the total and written back to delivery_fee so print and list cards
-- stay consistent. A legacy «تكلفة الشحن» line is used only when both the
-- header and the boxes give no shipping.
--
-- Instances are inserted after items on create, so the same function also runs
-- after insert/update/delete on order_offer_instances.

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
  v_box_shipping numeric;
  v_restore_header boolean := false;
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

  SELECT COALESCE(SUM(
    inst.quantity * COALESCE((
      SELECT b.shipping_cost
      FROM public.offer_boxes b
      WHERE b.id = inst.offer_box_id
         OR (inst.offer_box_id IS NULL AND b.name = inst.offer_name)
      ORDER BY CASE WHEN b.id = inst.offer_box_id THEN 0 ELSE 1 END
      LIMIT 1
    ), 0)
  ), 0)
  INTO v_box_shipping
  FROM public.order_offer_instances inst
  WHERE inst.order_id = v_order_id;

  IF v_header <> 0 THEN
    v_shipping := v_header;
  ELSIF COALESCE(v_box_shipping, 0) > 0 THEN
    v_shipping := v_box_shipping;
    v_restore_header := true;
  ELSE
    v_shipping := COALESCE(v_line_shipping, 0);
  END IF;

  UPDATE public.orders
    SET subtotal = v_subtotal,
        total = v_subtotal - v_discount + COALESCE(v_extra, 0) + v_shipping,
        delivery_fee = CASE
          WHEN v_restore_header THEN v_box_shipping
          ELSE delivery_fee
        END,
        updated_at = now()
    WHERE id = v_order_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_ins ON public.order_offer_instances;
DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_upd ON public.order_offer_instances;
DROP TRIGGER IF EXISTS trg_recompute_totals_on_offer_instances_del ON public.order_offer_instances;

CREATE TRIGGER trg_recompute_totals_on_offer_instances_ins
AFTER INSERT ON public.order_offer_instances
FOR EACH ROW
EXECUTE FUNCTION public.recompute_order_totals();

CREATE TRIGGER trg_recompute_totals_on_offer_instances_upd
AFTER UPDATE ON public.order_offer_instances
FOR EACH ROW
EXECUTE FUNCTION public.recompute_order_totals();

CREATE TRIGGER trg_recompute_totals_on_offer_instances_del
AFTER DELETE ON public.order_offer_instances
FOR EACH ROW
EXECUTE FUNCTION public.recompute_order_totals();
