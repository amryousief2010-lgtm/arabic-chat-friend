-- Live shipping mirror + Zodex pull. Additive only.
-- Does not change orders / zodex_* write behavior. No production apply from this change set.
-- Rollback: supabase/rollback/20261230210000_shipping_live_sync_rollback.sql

ALTER TABLE public.shipping_shipments
  ADD COLUMN IF NOT EXISTS moderator text;

CREATE TABLE IF NOT EXISTS public.shipping_sync_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_sync_at timestamptz,
  last_success_at timestamptz,
  mirrored_count integer NOT NULL DEFAULT 0,
  pulled_count integer NOT NULL DEFAULT 0,
  last_error text,
  backfill_from timestamptz NOT NULL DEFAULT '2026-12-29 21:00:00+00', -- 2026-12-30 00:00 Asia/Riyadh
  backfill_completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.shipping_sync_state (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.shipping_sync_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipping_sync_state FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shipping_sync_state TO authenticated;
GRANT ALL ON public.shipping_sync_state TO service_role;

DROP POLICY IF EXISTS shipping_sync_state_read ON public.shipping_sync_state;
CREATE POLICY shipping_sync_state_read ON public.shipping_sync_state
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

CREATE OR REPLACE FUNCTION public.shipping_normalize_waybill(p_bill text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT upper(regexp_replace(btrim(coalesce(p_bill, '')), '\s+', '', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.shipping_agouza_branch_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT id FROM public.shipping_branches
   WHERE is_agouza_alias OR name = 'فرع المهندسين'
   ORDER BY is_agouza_alias DESC
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.shipping_order_prepaid(p_order public.orders)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(p_order.deposit_amount, 0)
       + coalesce(p_order.vodafone_cash_amount, 0)
       + coalesce(p_order.instapay_amount, 0)
       + coalesce(p_order.bank_transfer_amount, 0)
       + coalesce(p_order.other_amount, 0);
$$;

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
          SELECT btrim(oi.offer_name) || CASE WHEN coalesce(oi.quantity, 1) > 1 THEN ' × ' || oi.quantity::text ELSE '' END AS lbl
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
    true, now(), CASE WHEN p_ok THEN now() ELSE NULL END,
    coalesce(p_mirrored, 0), coalesce(p_pulled, 0),
    CASE WHEN p_ok THEN NULL ELSE p_error END,
    CASE WHEN p_backfill_done THEN now() ELSE NULL END,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    last_sync_at = now(),
    last_success_at = CASE WHEN p_ok THEN now() ELSE s.last_success_at END,
    mirrored_count = s.mirrored_count + coalesce(p_mirrored, 0),
    pulled_count = s.pulled_count + coalesce(p_pulled, 0),
    last_error = CASE WHEN p_ok THEN NULL ELSE coalesce(p_error, s.last_error) END,
    backfill_completed_at = CASE WHEN p_backfill_done THEN coalesce(s.backfill_completed_at, now()) ELSE s.backfill_completed_at END,
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_apply_zodex_status(
  p_bill text,
  p_status integer,
  p_event_at timestamptz DEFAULT now(),
  p_source text DEFAULT 'zodex_sync',
  p_cod numeric DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bill text := public.shipping_normalize_waybill(p_bill);
  v_row public.shipping_shipments%ROWTYPE;
  v_prev integer;
  v_status integer := p_status;
BEGIN
  IF v_bill !~ '^ZX[0-9]+[PR]?$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_waybill');
  END IF;
  IF v_status IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.shipping_statuses WHERE code = v_status) THEN
    v_status := 0;
  END IF;

  SELECT * INTO v_row FROM public.shipping_shipments WHERE waybill = v_bill;
  IF NOT FOUND THEN
    INSERT INTO public.shipping_shipments (
      waybill, sender_name, sender_zodex_id, status_code, cod, source, created_at, updated_at
    ) VALUES (
      v_bill, 'نعام العاصمة', 215, coalesce(v_status, 1), p_cod, 'zodex_sync', coalesce(p_event_at, now()), now()
    )
    RETURNING * INTO v_row;
    INSERT INTO public.shipping_status_history (shipment_id, from_code, to_code, note)
    VALUES (v_row.id, NULL, v_row.status_code, coalesce(p_source, 'zodex_sync'));
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row)
    VALUES (v_row.id, 'zodex_sync_insert', to_jsonb(v_row));
    RETURN jsonb_build_object('ok', true, 'created', true, 'changed', true, 'id', v_row.id);
  END IF;

  IF v_status IS NULL OR v_row.status_code = v_status THEN
    IF p_cod IS NOT NULL AND v_row.cod IS NULL THEN
      UPDATE public.shipping_shipments SET cod = p_cod, updated_at = now() WHERE id = v_row.id;
    END IF;
    RETURN jsonb_build_object('ok', true, 'created', false, 'changed', false, 'id', v_row.id);
  END IF;

  v_prev := v_row.status_code;
  UPDATE public.shipping_shipments
     SET status_code = v_status,
         cod = coalesce(cod, p_cod),
         updated_at = now()
   WHERE id = v_row.id
   RETURNING * INTO v_row;

  INSERT INTO public.shipping_status_history (shipment_id, from_code, to_code, note)
  VALUES (v_row.id, v_prev, v_status, coalesce(p_source, 'zodex_status'));
  INSERT INTO public.shipping_audit_log (shipment_id, action, before_row, after_row)
  VALUES (v_row.id, 'zodex_status', jsonb_build_object('status_code', v_prev), jsonb_build_object('status_code', v_status, 'source', p_source));

  RETURN jsonb_build_object('ok', true, 'created', false, 'changed', true, 'id', v_row.id);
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
      order_id = coalesce(order_id, p_order_id),
      recipient_name = coalesce(nullif(recipient_name, ''), v_name),
      phone1 = coalesce(nullif(phone1, ''), v_phone),
      phone2 = coalesce(nullif(phone2, ''), v_phone2),
      address = coalesce(nullif(address, ''), v_address),
      governorate_id = coalesce(governorate_id, v_gov_id),
      area_id = coalesce(area_id, v_area_id),
      branch_id = coalesce(branch_id, v_branch),
      cod = coalesce(cod, v_cod),
      shipping_fee = coalesce(shipping_fee, v_order.delivery_fee),
      product_text = coalesce(nullif(product_text, ''), v_product),
      notes = coalesce(nullif(notes, ''), v_order.notes),
      moderator = coalesce(nullif(moderator, ''), v_order.moderator),
      updated_at = now()
    WHERE id = v_row.id
    RETURNING * INTO v_row;
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row, actor_id)
    VALUES (v_row.id, 'coc_order_link', to_jsonb(v_row), p_actor);
  END IF;

  RETURN jsonb_build_object('ok', true, 'created', v_created, 'id', v_row.id, 'waybill', v_bill);
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_upsert_from_zodex(p_row jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bill text := public.shipping_normalize_waybill(p_row->>'waybill');
  v_row public.shipping_shipments%ROWTYPE;
  v_created boolean := false;
  v_status integer := nullif(p_row->>'status_code', '')::integer;
  v_order uuid;
  v_phone text := public.shipping_normalize_eg_phone(p_row->>'phone1');
  v_phone2 text := public.shipping_normalize_eg_phone(p_row->>'phone2');
BEGIN
  IF v_bill !~ '^ZX[0-9]+[PR]?$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_waybill');
  END IF;
  IF v_status IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.shipping_statuses WHERE code = v_status) THEN
    v_status := 0;
  END IF;
  SELECT id INTO v_order FROM public.orders WHERE public.shipping_normalize_waybill(shipping_bill_no) = v_bill LIMIT 1;

  SELECT * INTO v_row FROM public.shipping_shipments WHERE waybill = v_bill;
  IF NOT FOUND THEN
    INSERT INTO public.shipping_shipments (
      waybill, order_id, sender_name, sender_zodex_id, recipient_name, phone1, phone2, address,
      status_code, service_type_id, cod, product_text, moderator, source, created_at, updated_at
    ) VALUES (
      v_bill, v_order, 'نعام العاصمة', 215,
      nullif(p_row->>'recipient_name', ''), v_phone, v_phone2, nullif(p_row->>'address', ''),
      coalesce(v_status, 1), 1,
      nullif(p_row->>'cod', '')::numeric,
      nullif(p_row->>'product_text', ''),
      nullif(p_row->>'moderator', ''),
      'zodex_sync',
      coalesce(nullif(p_row->>'created_at', '')::timestamptz, now()),
      now()
    )
    RETURNING * INTO v_row;
    v_created := true;
    INSERT INTO public.shipping_status_history (shipment_id, from_code, to_code, note)
    VALUES (v_row.id, NULL, v_row.status_code, 'zodex_sync');
    INSERT INTO public.shipping_audit_log (shipment_id, action, after_row)
    VALUES (v_row.id, 'zodex_sync_insert', to_jsonb(v_row));
  ELSE
    UPDATE public.shipping_shipments SET
      order_id = coalesce(order_id, v_order),
      recipient_name = coalesce(nullif(recipient_name, ''), nullif(p_row->>'recipient_name', '')),
      phone1 = coalesce(nullif(phone1, ''), v_phone),
      phone2 = coalesce(nullif(phone2, ''), v_phone2),
      address = coalesce(nullif(address, ''), nullif(p_row->>'address', '')),
      cod = coalesce(cod, nullif(p_row->>'cod', '')::numeric),
      product_text = coalesce(nullif(product_text, ''), nullif(p_row->>'product_text', '')),
      moderator = coalesce(nullif(moderator, ''), nullif(p_row->>'moderator', '')),
      updated_at = now()
    WHERE id = v_row.id
    RETURNING * INTO v_row;
  END IF;

  IF v_status IS NOT NULL THEN
    PERFORM public.shipping_apply_zodex_status(v_bill, v_status, now(), 'zodex_sync', nullif(p_row->>'cod', '')::numeric);
  END IF;

  RETURN jsonb_build_object('ok', true, 'created', v_created, 'id', v_row.id, 'waybill', v_bill);
END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_backfill_live(p_from timestamptz DEFAULT '2026-12-29 21:00:00+00')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mirrored integer := 0;
  v_pulled integer := 0;
  r record;
  v_res jsonb;
BEGIN
  FOR r IN
    SELECT o.id, o.shipping_bill_no
      FROM public.orders o
     WHERE o.shipping_bill_no IS NOT NULL
       AND btrim(o.shipping_bill_no) <> ''
       AND (
         o.zodex_sent_at >= p_from
         OR o.shipping_bill_manual_at >= p_from
         OR o.updated_at >= p_from
       )
  LOOP
    v_res := public.shipping_upsert_from_order(r.id, r.shipping_bill_no, 'coc_order', NULL, NULL, NULL);
    IF coalesce((v_res->>'ok')::boolean, false) THEN
      v_mirrored := v_mirrored + 1;
    END IF;
  END LOOP;

  IF to_regclass('public.zodex_waybill_status') IS NOT NULL THEN
  FOR r IN
    SELECT s.bill_no, s.status_id, s.actual_cod, s.status_ar
      FROM public.zodex_waybill_status s
     WHERE s.shipper_id = 215
       AND coalesce(s.last_event_at, s.last_synced_at, s.updated_at) >= p_from
  LOOP
    v_res := public.shipping_upsert_from_zodex(jsonb_build_object(
      'waybill', r.bill_no,
      'status_code', r.status_id,
      'cod', r.actual_cod
    ));
    IF coalesce((v_res->>'created')::boolean, false) THEN
      v_pulled := v_pulled + 1;
    ELSIF coalesce((v_res->>'ok')::boolean, false) THEN
      PERFORM public.shipping_apply_zodex_status(r.bill_no, r.status_id, now(), 'zodex_sync', r.actual_cod);
    END IF;
  END LOOP;
  END IF;

  PERFORM public.shipping_record_sync_state(true, v_mirrored, v_pulled, NULL, false);
  RETURN jsonb_build_object('ok', true, 'mirrored', v_mirrored, 'pulled', v_pulled, 'from', p_from);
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
  IF TG_OP = 'UPDATE'
     AND public.shipping_normalize_waybill(OLD.shipping_bill_no) = public.shipping_normalize_waybill(NEW.shipping_bill_no) THEN
    RETURN NEW;
  END IF;
  BEGIN
    DECLARE
      v_res jsonb;
    BEGIN
      v_res := public.shipping_upsert_from_order(NEW.id, NEW.shipping_bill_no, 'coc_order', NULL, NULL, NULL);
      IF coalesce((v_res->>'ok')::boolean, false) THEN
        PERFORM public.shipping_record_sync_state(true, 1, 0, NULL, false);
      END IF;
    END;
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
  AFTER INSERT OR UPDATE OF shipping_bill_no ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.shipping_mirror_order_waybill();

REVOKE ALL ON FUNCTION public.shipping_normalize_waybill(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shipping_agouza_branch_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shipping_order_prepaid(public.orders) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shipping_order_product_text(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shipping_record_sync_state(boolean, integer, integer, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_apply_zodex_status(text, integer, timestamptz, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_upsert_from_zodex(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_backfill_live(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shipping_mirror_order_waybill() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.shipping_normalize_waybill(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shipping_record_sync_state(boolean, integer, integer, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_apply_zodex_status(text, integer, timestamptz, text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_upsert_from_order(uuid, text, text, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_upsert_from_zodex(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.shipping_backfill_live(timestamptz) TO service_role;
