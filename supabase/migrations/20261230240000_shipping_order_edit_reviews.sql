-- Order edits after a waybill is sent must not overwrite courier values.
-- zodex_import and zodex_sync rows stay unchanged. coc_order COD/recipient
-- changes open one pending review. Product text refreshes only when the
-- difference is the old fraction rounding.
-- Apply on rehearsal only. Do not apply to production from this job.
-- Rollback: supabase/rollback/20261230240000_shipping_order_edit_reviews_rollback.sql

ALTER TABLE public.zodex_delivery_reviews DROP CONSTRAINT IF EXISTS zodex_delivery_reviews_kind_check;
ALTER TABLE public.zodex_delivery_reviews
  ADD CONSTRAINT zodex_delivery_reviews_kind_check
  CHECK (kind IN ('delivery', 'sync_conflict', 'order_edit'));

CREATE UNIQUE INDEX IF NOT EXISTS zodex_delivery_reviews_order_edit_uq
  ON public.zodex_delivery_reviews (bill_no)
  WHERE kind = 'order_edit' AND status = 'pending';

CREATE OR REPLACE FUNCTION public.shipping_order_product_text_rounded(p_order_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT nullif(btrim(concat_ws(': ',
    (
      SELECT string_agg(lbl, ' + ')
        FROM (
          SELECT btrim(oi.offer_name) || CASE WHEN coalesce(oi.quantity, 1) > 1 THEN ' × ' || trim(to_char(oi.quantity, 'FM999999990.###')) ELSE '' END AS lbl
            FROM public.order_offer_instances oi
           WHERE oi.order_id = p_order_id
             AND btrim(coalesce(oi.offer_name, '')) <> ''
        ) offers
    ),
    (
      SELECT string_agg(
               btrim(concat_ws(' ',
                 CASE WHEN i.quantity IS NULL THEN NULL ELSE trim(to_char(i.quantity, 'FM999999990.###')) END,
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

CREATE OR REPLACE FUNCTION public.shipping_queue_order_edit_review(
  p_order public.orders,
  p_row public.shipping_shipments,
  p_cod numeric,
  p_name text,
  p_phone text,
  p_address text,
  p_product text,
  p_reasons text[]
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_old text;
  v_new text;
BEGIN
  v_old := concat_ws(' | ',
    'التحصيل ' || coalesce(p_row.cod::text, '—'),
    'المستلم ' || coalesce(p_row.recipient_name, '—'),
    'الهاتف ' || coalesce(p_row.phone1, '—'),
    'العنوان ' || coalesce(p_row.address, '—'),
    'الأصناف ' || coalesce(p_row.product_text, '—')
  );
  v_new := concat_ws(' | ',
    'التحصيل ' || coalesce(p_cod::text, '—'),
    'المستلم ' || coalesce(p_name, '—'),
    'الهاتف ' || coalesce(p_phone, '—'),
    'العنوان ' || coalesce(p_address, '—'),
    'الأصناف ' || coalesce(p_product, '—')
  );

  SELECT id INTO v_id
    FROM public.zodex_delivery_reviews
   WHERE kind = 'order_edit' AND status = 'pending' AND bill_no = p_row.waybill
   LIMIT 1;

  IF v_id IS NULL THEN
    INSERT INTO public.zodex_delivery_reviews (
      kind, order_id, bill_no, status, reasons, order_number, customer_name, moderator_name,
      original_amount, delivered_amount, original_items, delivered_items, source
    ) VALUES (
      'order_edit', p_order.id, p_row.waybill, 'pending', p_reasons, p_order.order_number,
      p_row.recipient_name, p_order.moderator, p_row.cod, p_cod, v_old, v_new, 'shipping-order-edit'
    )
    RETURNING id INTO v_id;
    INSERT INTO public.notifications (title, description, type, target_user_id, order_id)
    VALUES (
      'تعديل أوردر بعد إرسال البوليصة',
      'البوليصة ' || p_row.waybill || ' اتعدلت في الأوردر. القيم القديمة لسه على الشحنة لحد ما تتصلح على زودكس وتتأكد.',
      'zodex_delivery_review',
      '77b71c5f-cfa8-42bc-85de-ae536a3ec1c1',
      p_order.id
    );
  ELSE
    UPDATE public.zodex_delivery_reviews
       SET reasons = p_reasons,
           original_amount = p_row.cod,
           delivered_amount = p_cod,
           original_items = v_old,
           delivered_items = v_new,
           order_id = p_order.id,
           order_number = p_order.order_number
     WHERE id = v_id;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_upsert_from_order(
  p_order_id uuid,
  p_waybill text DEFAULT NULL,
  p_source text DEFAULT 'coc_order',
  p_actor uuid DEFAULT NULL,
  p_product_text text DEFAULT NULL,
  p_status_code integer DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_bill text;
  v_row public.shipping_shipments%ROWTYPE;
  v_created boolean := false;
  v_name text;
  v_phone text;
  v_phone2 text;
  v_address text;
  v_gov text;
  v_gov_id uuid;
  v_area_id uuid;
  v_branch uuid;
  v_wh_name text;
  v_cod numeric;
  v_product text;
  v_rounded text;
  v_status integer;
  v_source text := coalesce(nullif(p_source, ''), 'coc_order');
  v_reasons text[] := '{}';
  v_format_only boolean := false;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;

  v_bill := public.shipping_normalize_waybill(coalesce(p_waybill, v_order.shipping_bill_no));
  IF v_bill !~ '^ZX[0-9]+[PR]?$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_waybill');
  END IF;

  SELECT c.name, c.phone, c.phone2, coalesce(nullif(btrim(v_order.delivery_address), ''), c.address), c.governorate
    INTO v_name, v_phone, v_phone2, v_address, v_gov
    FROM public.customers c
   WHERE c.id = v_order.customer_id;

  v_phone := public.shipping_normalize_eg_phone(v_phone);
  v_phone2 := public.shipping_normalize_eg_phone(v_phone2);
  v_cod := CASE WHEN v_order.total IS NULL THEN NULL ELSE v_order.total - public.shipping_order_prepaid(v_order) END;
  v_product := coalesce(nullif(btrim(p_product_text), ''), public.shipping_order_product_text(p_order_id));
  v_rounded := public.shipping_order_product_text_rounded(p_order_id);

  IF v_order.zodex_sector_id IS NOT NULL THEN
    SELECT id, governorate_id INTO v_area_id, v_gov_id
      FROM public.shipping_areas
     WHERE zodex_sector_id = v_order.zodex_sector_id
     LIMIT 1;
  END IF;
  IF v_gov_id IS NULL AND v_gov IS NOT NULL THEN
    SELECT id INTO v_gov_id FROM public.shipping_governorates
     WHERE public.normalize_governorate(name) = public.normalize_governorate(v_gov)
     LIMIT 1;
  END IF;

  SELECT name INTO v_wh_name FROM public.warehouses WHERE id = v_order.source_warehouse_id;
  IF v_order.source_warehouse_id = 'a970d469-37df-40e1-b99f-a49195a3778e'::uuid
     OR coalesce(v_wh_name, '') ~ 'عجوز' THEN
    v_branch := public.shipping_agouza_branch_id();
  END IF;

  IF to_regclass('public.zodex_waybill_status') IS NOT NULL THEN
    SELECT status_id INTO v_status FROM public.zodex_waybill_status WHERE bill_no = v_bill;
  END IF;
  v_status := coalesce(p_status_code, v_status, 1);
  IF NOT EXISTS (SELECT 1 FROM public.shipping_statuses WHERE code = v_status) THEN
    v_status := 1;
  END IF;

  SELECT * INTO v_row FROM public.shipping_shipments WHERE waybill = v_bill;
  IF NOT FOUND THEN
    INSERT INTO public.shipping_shipments (
      waybill, order_id, sender_name, sender_zodex_id, recipient_name, phone1, phone2, address,
      governorate_id, area_id, branch_id, status_code, service_type_id, cod, shipping_fee,
      product_text, notes, moderator, source, created_by
    ) VALUES (
      v_bill, p_order_id, 'نعام العاصمة', 215, v_name, v_phone, v_phone2, v_address,
      v_gov_id, v_area_id, v_branch, v_status, 1, v_cod, v_order.delivery_fee,
      v_product, v_order.notes, v_order.moderator, v_source, p_actor
    )
    RETURNING * INTO v_row;
    v_created := true;
    INSERT INTO public.shipping_status_history (shipment_id, from_code, to_code, note, actor_id)
    VALUES (v_row.id, NULL, v_row.status_code, v_source, p_actor);
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row, actor_id)
    VALUES (v_row.id, 'coc_order_insert', to_jsonb(v_row), p_actor);
    RETURN jsonb_build_object('ok', true, 'created', true, 'id', v_row.id, 'waybill', v_bill);
  END IF;

  -- Imported and synced waybills keep the courier values.
  IF v_row.source IN ('zodex_import', 'zodex_sync') THEN
    IF coalesce(v_row.cod, 0) IS DISTINCT FROM coalesce(v_cod, 0)
       OR coalesce(v_row.recipient_name, '') IS DISTINCT FROM coalesce(v_name, '')
       OR coalesce(v_row.phone1, '') IS DISTINCT FROM coalesce(v_phone, '')
       OR coalesce(v_row.address, '') IS DISTINCT FROM coalesce(v_address, '') THEN
      IF coalesce(v_row.cod, 0) IS DISTINCT FROM coalesce(v_cod, 0) THEN
        v_reasons := array_append(v_reasons, 'amount_differs');
      END IF;
      IF coalesce(v_row.recipient_name, '') IS DISTINCT FROM coalesce(v_name, '')
         OR coalesce(v_row.phone1, '') IS DISTINCT FROM coalesce(v_phone, '')
         OR coalesce(v_row.address, '') IS DISTINCT FROM coalesce(v_address, '') THEN
        v_reasons := array_append(v_reasons, 'recipient_changed_after_send');
      END IF;
      PERFORM public.shipping_queue_order_edit_review(v_order, v_row, v_cod, v_name, v_phone, v_address, v_product, v_reasons);
      RETURN jsonb_build_object('ok', true, 'created', false, 'review', true, 'unchanged', true, 'id', v_row.id, 'waybill', v_bill, 'source', v_row.source);
    END IF;
    RETURN jsonb_build_object('ok', true, 'created', false, 'unchanged', true, 'id', v_row.id, 'waybill', v_bill, 'source', v_row.source);
  END IF;

  IF coalesce(v_row.cod, 0) IS DISTINCT FROM coalesce(v_cod, 0) THEN
    v_reasons := array_append(v_reasons, 'amount_differs');
  END IF;
  IF coalesce(v_row.recipient_name, '') IS DISTINCT FROM coalesce(v_name, '')
     OR coalesce(v_row.phone1, '') IS DISTINCT FROM coalesce(v_phone, '')
     OR coalesce(v_row.phone2, '') IS DISTINCT FROM coalesce(v_phone2, '')
     OR coalesce(v_row.address, '') IS DISTINCT FROM coalesce(v_address, '') THEN
    v_reasons := array_append(v_reasons, 'recipient_changed_after_send');
  END IF;
  IF v_row.product_text IS DISTINCT FROM v_product
     AND v_row.product_text IS DISTINCT FROM v_rounded THEN
    v_reasons := array_append(v_reasons, 'items_changed_after_send');
  END IF;

  v_format_only := v_row.product_text IS DISTINCT FROM v_product
    AND v_row.product_text IS NOT DISTINCT FROM v_rounded
    AND coalesce(array_length(v_reasons, 1), 0) = 0;

  IF v_format_only THEN
    UPDATE public.shipping_shipments
       SET product_text = v_product, updated_at = now()
     WHERE id = v_row.id
     RETURNING * INTO v_row;
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row, actor_id)
    VALUES (v_row.id, 'coc_order_format_refresh', to_jsonb(v_row), p_actor);
    RETURN jsonb_build_object('ok', true, 'created', false, 'formatted', true, 'id', v_row.id, 'waybill', v_bill);
  END IF;

  IF coalesce(array_length(v_reasons, 1), 0) > 0 THEN
    PERFORM public.shipping_queue_order_edit_review(v_order, v_row, v_cod, v_name, v_phone, v_address, v_product, v_reasons);
    RETURN jsonb_build_object('ok', true, 'created', false, 'review', true, 'id', v_row.id, 'waybill', v_bill);
  END IF;

  RETURN jsonb_build_object('ok', true, 'created', false, 'unchanged', true, 'id', v_row.id, 'waybill', v_bill);
END;
$$;

DROP FUNCTION IF EXISTS public.shipping_refresh_linked_shipments();

CREATE OR REPLACE FUNCTION public.shipping_refresh_linked_shipments()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_res jsonb;
  v_formatted integer := 0;
  v_reviews integer := 0;
  v_unchanged integer := 0;
BEGIN
  FOR r IN
    SELECT o.id, o.shipping_bill_no
      FROM public.orders o
      JOIN public.shipping_shipments s ON s.order_id = o.id
     WHERE o.shipping_bill_no IS NOT NULL
       AND btrim(o.shipping_bill_no) <> ''
  LOOP
    v_res := public.shipping_upsert_from_order(r.id, r.shipping_bill_no, 'coc_order_refresh', NULL, NULL, NULL);
    IF coalesce((v_res->>'formatted')::boolean, false) THEN
      v_formatted := v_formatted + 1;
    ELSIF coalesce((v_res->>'review')::boolean, false) THEN
      v_reviews := v_reviews + 1;
    ELSE
      v_unchanged := v_unchanged + 1;
    END IF;
  END LOOP;
  RETURN jsonb_build_object('formatted', v_formatted, 'reviews', v_reviews, 'unchanged', v_unchanged);
END;
$$;

REVOKE ALL ON FUNCTION public.shipping_order_product_text_rounded(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_queue_order_edit_review(public.orders, public.shipping_shipments, numeric, text, text, text, text, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_refresh_linked_shipments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_refresh_linked_shipments() TO service_role;
