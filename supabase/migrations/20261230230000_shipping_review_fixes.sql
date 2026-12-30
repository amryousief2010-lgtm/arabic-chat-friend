-- Round 18 review fixes. Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261230230000_shipping_review_fixes_rollback.sql

CREATE OR REPLACE FUNCTION public.shipping_accounts_write()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_any_role(auth.uid(), ARRAY[
    'accountant','shipping_ops_manager','general_manager','executive_manager'
  ]::public.app_role[]);
$$;
REVOKE ALL ON FUNCTION public.shipping_accounts_write() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_accounts_write() TO authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_payment_methods','shipping_fin_op_types','shipping_safes','shipping_fin_ops',
    'shipping_safe_transfers','shipping_collection_reports','shipping_collection_items',
    'shipping_supply_reports','shipping_supply_items','shipping_expense_categories',
    'shipping_cash_totals','shipping_fin_review'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS shipping_accounts_access ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_accounts_read ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_accounts_insert ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_accounts_update ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY shipping_accounts_read ON public.%I FOR SELECT TO authenticated USING (public.shipping_staff_access())',
      t
    );
    EXECUTE format(
      'CREATE POLICY shipping_accounts_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (public.shipping_accounts_write())',
      t
    );
    EXECUTE format(
      'CREATE POLICY shipping_accounts_update ON public.%I FOR UPDATE TO authenticated USING (public.shipping_accounts_write()) WITH CHECK (public.shipping_accounts_write())',
      t
    );
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.shipping_reverse_fin_op(p_op_id uuid, p_note text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.shipping_fin_ops%ROWTYPE;
  v_id uuid;
BEGIN
  IF NOT public.shipping_accounts_write() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT * INTO v_src FROM public.shipping_fin_ops WHERE id = p_op_id;
  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'operation not found';
  END IF;
  INSERT INTO public.shipping_fin_ops (
    op_type, payment_method, amount, shipping_cost, commission,
    from_name, to_name, waybill, notes, reverse_of, confirmed, created_by
  ) VALUES (
    v_src.op_type, v_src.payment_method, -v_src.amount, v_src.shipping_cost, v_src.commission,
    v_src.to_name, v_src.from_name, v_src.waybill, COALESCE(p_note, 'قيد عكسي'), v_src.id, true, auth.uid()
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_import_reconcile(p_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows integer;
  v_matched integer;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT count(*) INTO v_rows FROM public.shipping_import_rows WHERE batch_id = p_batch_id;
  SELECT count(*) INTO v_matched
    FROM public.shipping_import_rows r
    JOIN public.shipping_shipments s ON s.waybill = r.waybill
   WHERE r.batch_id = p_batch_id;
  RETURN jsonb_build_object(
    'batch_id', p_batch_id,
    'rows', v_rows,
    'matched', v_matched,
    'difference', v_rows - v_matched
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_record_sync_state(
  p_ok boolean,
  p_mirrored integer DEFAULT 0,
  p_pulled integer DEFAULT 0,
  p_error text DEFAULT NULL,
  p_backfill_done boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.shipping_sync_state AS s (
    id, last_sync_at, last_success_at, mirrored_count, pulled_count, last_error,
    backfill_completed_at, updated_at
  ) VALUES (
    true, now(), CASE WHEN p_ok AND coalesce(p_pulled, 0) > 0 THEN now() ELSE NULL END,
    coalesce(p_mirrored, 0), coalesce(p_pulled, 0),
    CASE WHEN p_ok THEN NULL ELSE p_error END,
    CASE WHEN p_backfill_done THEN now() ELSE NULL END,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    last_sync_at = now(),
    last_success_at = CASE WHEN p_ok AND coalesce(p_pulled, 0) > 0 THEN now() ELSE s.last_success_at END,
    mirrored_count = s.mirrored_count + coalesce(p_mirrored, 0),
    pulled_count = s.pulled_count + coalesce(p_pulled, 0),
    last_error = CASE
      WHEN NOT p_ok THEN coalesce(p_error, s.last_error)
      WHEN coalesce(p_pulled, 0) > 0 THEN NULL
      ELSE s.last_error
    END,
    backfill_completed_at = CASE WHEN p_backfill_done THEN coalesce(s.backfill_completed_at, now()) ELSE s.backfill_completed_at END,
    updated_at = now();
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
  v_status integer;
  v_source text := coalesce(nullif(p_source, ''), 'coc_order');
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
  ELSE
    UPDATE public.shipping_shipments SET
      order_id = p_order_id,
      recipient_name = coalesce(v_name, recipient_name),
      phone1 = coalesce(v_phone, phone1),
      phone2 = coalesce(v_phone2, phone2),
      address = coalesce(v_address, address),
      governorate_id = coalesce(v_gov_id, governorate_id),
      area_id = coalesce(v_area_id, area_id),
      branch_id = coalesce(v_branch, branch_id),
      cod = coalesce(v_cod, cod),
      shipping_fee = coalesce(v_order.delivery_fee, shipping_fee),
      product_text = coalesce(v_product, product_text),
      notes = coalesce(v_order.notes, notes),
      moderator = coalesce(v_order.moderator, moderator),
      updated_at = now()
    WHERE id = v_row.id
    RETURNING * INTO v_row;
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row, actor_id)
    VALUES (v_row.id, 'coc_order_refresh', to_jsonb(v_row), p_actor);
  END IF;

  RETURN jsonb_build_object('ok', true, 'created', v_created, 'id', v_row.id, 'waybill', v_bill);
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_mirror_order_waybill()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.shipping_bill_no IS NULL OR btrim(NEW.shipping_bill_no) = '' THEN
    RETURN NEW;
  END IF;
  BEGIN
    PERFORM public.shipping_upsert_from_order(NEW.id, NEW.shipping_bill_no, 'coc_order', NULL, NULL, NULL);
  EXCEPTION WHEN OTHERS THEN
    BEGIN
      PERFORM public.shipping_record_sync_state(false, 0, 0, SQLERRM, false);
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shipping_mirror_order_waybill ON public.orders;
CREATE TRIGGER trg_shipping_mirror_order_waybill
  AFTER INSERT OR UPDATE OF shipping_bill_no, total, delivery_fee, notes, customer_id, delivery_address, moderator
  ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.shipping_mirror_order_waybill();

CREATE OR REPLACE FUNCTION public.shipping_refresh_order_item_shipment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order uuid := coalesce(NEW.order_id, OLD.order_id);
  v_bill text;
BEGIN
  SELECT shipping_bill_no INTO v_bill FROM public.orders WHERE id = v_order;
  IF v_bill IS NOT NULL AND btrim(v_bill) <> '' THEN
    PERFORM public.shipping_upsert_from_order(v_order, v_bill, 'coc_order_edit', NULL, NULL, NULL);
  END IF;
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_shipping_refresh_order_items ON public.order_items;
CREATE TRIGGER trg_shipping_refresh_order_items
  AFTER INSERT OR UPDATE OR DELETE ON public.order_items
  FOR EACH ROW
  EXECUTE FUNCTION public.shipping_refresh_order_item_shipment();

DROP TRIGGER IF EXISTS trg_shipping_refresh_order_offers ON public.order_offer_instances;
CREATE TRIGGER trg_shipping_refresh_order_offers
  AFTER INSERT OR UPDATE OR DELETE ON public.order_offer_instances
  FOR EACH ROW
  EXECUTE FUNCTION public.shipping_refresh_order_item_shipment();

-- Refresh path for shipments mirrored before the fraction-preserving product text.
SELECT public.shipping_backfill_live('2026-12-29 21:00:00+00');
