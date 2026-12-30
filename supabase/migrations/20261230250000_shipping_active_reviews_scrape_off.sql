-- Round 21: the one-time refresh does not open reviews for zodex_import rows.
-- Future order edits open a review only while the shipment is still active.
-- The Zodex scrape pull stays off; manual /shipping/new entry uses the Zodex waybill.
-- Apply on rehearsal only. Do not apply to production from this job.
-- Rollback: supabase/rollback/20261230250000_shipping_active_reviews_scrape_off_rollback.sql

ALTER TABLE public.shipping_sync_state
  ADD COLUMN IF NOT EXISTS scrape_pull_enabled boolean NOT NULL DEFAULT false;

UPDATE public.shipping_sync_state
   SET scrape_pull_enabled = false,
       last_error = NULL,
       updated_at = now()
 WHERE id = true;

-- Final means the courier outcome is closed.
-- Delivered: 5 تسليم ناجح, 18 تسليم جزئي.
-- Returned: 7, 8, 14, 20, 21, 22, 24, 25, 28, 31, 105.
-- Cancelled has no shipping status code. A shipment is cancelled when failure_reason_id = 2 (شحنة ملغاه).
CREATE OR REPLACE FUNCTION public.shipping_shipment_is_final(
  p_status integer,
  p_failure_reason integer DEFAULT NULL
) RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(p_failure_reason, 0) = 2
      OR coalesce(p_status, -1) IN (5, 7, 8, 14, 18, 20, 21, 22, 24, 25, 28, 31, 105);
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
  v_one_time boolean := coalesce(p_source, '') = 'coc_order_refresh';
  v_final boolean := false;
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

  v_final := public.shipping_shipment_is_final(v_row.status_code, v_row.failure_reason_id);

  -- Historical import rows: Zodex is the source of truth. The one-time refresh
  -- never opens a review for them. A later order edit may open one only while active.
  IF v_row.source IN ('zodex_import', 'zodex_sync') THEN
    IF v_one_time OR v_final THEN
      RETURN jsonb_build_object('ok', true, 'created', false, 'unchanged', true, 'id', v_row.id, 'waybill', v_bill, 'source', v_row.source);
    END IF;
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
    IF v_final THEN
      RETURN jsonb_build_object('ok', true, 'created', false, 'unchanged', true, 'final', true, 'id', v_row.id, 'waybill', v_bill);
    END IF;
    PERFORM public.shipping_queue_order_edit_review(v_order, v_row, v_cod, v_name, v_phone, v_address, v_product, v_reasons);
    RETURN jsonb_build_object('ok', true, 'created', false, 'review', true, 'id', v_row.id, 'waybill', v_bill);
  END IF;

  RETURN jsonb_build_object('ok', true, 'created', false, 'unchanged', true, 'id', v_row.id, 'waybill', v_bill);
END;
$$;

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
  v_skipped_import integer := 0;
BEGIN
  SELECT count(*) INTO v_skipped_import
    FROM public.orders o
    JOIN public.shipping_shipments s ON s.order_id = o.id
   WHERE o.shipping_bill_no IS NOT NULL
     AND btrim(o.shipping_bill_no) <> ''
     AND s.source IN ('zodex_import', 'zodex_sync');

  FOR r IN
    SELECT o.id, o.shipping_bill_no
      FROM public.orders o
      JOIN public.shipping_shipments s ON s.order_id = o.id
     WHERE o.shipping_bill_no IS NOT NULL
       AND btrim(o.shipping_bill_no) <> ''
       AND s.source = 'coc_order'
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
  RETURN jsonb_build_object(
    'formatted', v_formatted,
    'reviews', v_reviews,
    'unchanged', v_unchanged,
    'skipped_import', v_skipped_import
  );
END;
$$;

REVOKE ALL ON FUNCTION public.shipping_shipment_is_final(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_refresh_linked_shipments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_refresh_linked_shipments() TO service_role;
