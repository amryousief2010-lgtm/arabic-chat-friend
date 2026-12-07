-- cocgo flow B (rehearsal first): auto-assign new private-courier orders, courier confirms/proposes the
-- delivery fee, sales decides, box shipping never changes (difference = separate line «فرق توصيل مندوب خاص»),
-- fee badges for coceg, and per-area fee learning from the courier's confirmations/proposals.

-- 1) settings: auto-assign is OFF by default (prod enables it only after «نفذ»)
ALTER TABLE public.cocgo_settings
  ADD COLUMN IF NOT EXISTS auto_assign boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_assign_from timestamptz NOT NULL DEFAULT '2026-11-30 21:00:00+00';

-- 2) fee confirmation state on the assignment
ALTER TABLE public.cocgo_assignments
  ADD COLUMN IF NOT EXISTS fee_status text NOT NULL DEFAULT 'pending_courier',
  ADD COLUMN IF NOT EXISTS fee_is_box boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fee_base numeric,
  ADD COLUMN IF NOT EXISTS fee_proposed numeric,
  ADD COLUMN IF NOT EXISTS fee_note text,
  ADD COLUMN IF NOT EXISTS fee_courier_at timestamptz,
  ADD COLUMN IF NOT EXISTS fee_decided_by uuid,
  ADD COLUMN IF NOT EXISTS fee_decided_at timestamptz,
  ADD COLUMN IF NOT EXISTS fee_decision_note text,
  ADD COLUMN IF NOT EXISTS fee_diff_item_id uuid,
  ADD COLUMN IF NOT EXISTS auto_assigned boolean NOT NULL DEFAULT false;
DO $$ BEGIN
  ALTER TABLE public.cocgo_assignments ADD CONSTRAINT cocgo_assignments_fee_status_chk CHECK (fee_status IN
    ('not_required','pending_courier','confirmed','proposed','accepted','rejected','box_higher_proposed','customer_agreed','customer_refused'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- assignments that already exist (closed or created before this flow) do not need a fee confirmation
UPDATE public.cocgo_assignments SET fee_status = 'not_required' WHERE fee_status = 'pending_courier';

-- 3) area names + observations (learning table)
CREATE TABLE IF NOT EXISTS public.cocgo_area_aliases (
  area_key text PRIMARY KEY, area text NOT NULL, governorate text NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS public.cocgo_area_fee_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  assignment_id uuid REFERENCES public.cocgo_assignments(id) ON DELETE SET NULL,
  courier_id uuid REFERENCES public.cocgo_couriers(id) ON DELETE SET NULL,
  area_key text NOT NULL, area text NOT NULL, governorate text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('legacy_candidate','confirmed','proposed','accepted','customer_agreed','rejected_proposal','customer_refused')),
  fee numeric NOT NULL CHECK (fee >= 0), is_box boolean NOT NULL DEFAULT false, box_shipping numeric,
  note text, actor uuid, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS cocgo_area_fee_obs_area ON public.cocgo_area_fee_observations(area, created_at DESC);
ALTER TABLE public.cocgo_area_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_area_fee_observations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cocgo_area_aliases, public.cocgo_area_fee_observations FROM anon, authenticated;
GRANT SELECT ON public.cocgo_area_aliases, public.cocgo_area_fee_observations TO authenticated;
DROP POLICY IF EXISTS cocgo_area_aliases_staff_read ON public.cocgo_area_aliases;
CREATE POLICY cocgo_area_aliases_staff_read ON public.cocgo_area_aliases FOR SELECT TO authenticated USING (public.cocgo_is_staff(auth.uid()));
DROP POLICY IF EXISTS cocgo_area_fee_obs_staff_read ON public.cocgo_area_fee_observations;
CREATE POLICY cocgo_area_fee_obs_staff_read ON public.cocgo_area_fee_observations FOR SELECT TO authenticated USING (public.cocgo_is_staff(auth.uid()));

-- same normalisation as the Excel area table (همزات/ة/ى، حذف مركز/قرية/مدينة/موقف و«ال» والمسافات)
CREATE OR REPLACE FUNCTION public.cocgo_area_key(s text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $f$
  SELECT replace(regexp_replace(regexp_replace(regexp_replace(
           translate(btrim(coalesce(s,'')), 'إأآاىةـ', 'اااايه'), '\s+', ' ', 'g'),
           '^(مركز|قريه|مدينه|موقف) ', ''), '^ال', ''), ' ', '');
$f$;

CREATE OR REPLACE FUNCTION public.cocgo_order_area(p_order_id uuid)
RETURNS TABLE(area_key text, area text, governorate text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  WITH raw AS (
    SELECT coalesce(nullif(btrim(cu.area),''), nullif(btrim(cu.city),''), nullif(btrim(cu.governorate),''), '') AS v,
           coalesce(cu.governorate,'') AS gov
      FROM public.orders o LEFT JOIN public.customers cu ON cu.id = o.customer_id WHERE o.id = p_order_id)
  SELECT public.cocgo_area_key(raw.v), coalesce(al.area, nullif(raw.v,''), 'غير محدد'), coalesce(nullif(al.governorate,''), raw.gov)
    FROM raw LEFT JOIN public.cocgo_area_aliases al ON al.area_key = public.cocgo_area_key(raw.v);
$f$;

-- box shipping registered for the order (offer_boxes.shipping_cost × boxes); 0 = not a box order with fixed shipping
CREATE OR REPLACE FUNCTION public.cocgo_order_box_shipping(p_order_id uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT coalesce(sum(inst.quantity * coalesce((
           SELECT b.shipping_cost FROM public.offer_boxes b
            WHERE b.id = inst.offer_box_id OR (inst.offer_box_id IS NULL AND b.name = inst.offer_name)
            ORDER BY CASE WHEN b.id = inst.offer_box_id THEN 0 ELSE 1 END LIMIT 1), 0)), 0)
    FROM public.order_offer_instances inst WHERE inst.order_id = p_order_id;
$f$;

-- suggested fee for an area: courier's own recent confirmations/proposals (non-box, or box-higher) first,
-- else old prices that differ from box shipping when ≥3 and all equal, else NULL (المندوب يحدده)
CREATE OR REPLACE FUNCTION public.cocgo_area_suggested_fee(p_area text)
RETURNS TABLE(fee numeric, source text, observations int) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_fee numeric; v_n int;
BEGIN
  SELECT x.fee, count(*) OVER () INTO v_fee, v_n FROM (
    SELECT o.fee FROM public.cocgo_area_fee_observations o
     WHERE o.area = p_area AND o.kind IN ('confirmed','proposed','accepted','customer_agreed')
       AND (NOT o.is_box OR o.kind IN ('proposed','customer_agreed'))
     ORDER BY o.created_at DESC LIMIT 5) x
   GROUP BY x.fee ORDER BY count(*) DESC, max(x.fee) DESC LIMIT 1;
  IF v_fee IS NOT NULL THEN
    SELECT count(*) INTO v_n FROM public.cocgo_area_fee_observations o
     WHERE o.area = p_area AND o.kind IN ('confirmed','proposed','accepted','customer_agreed')
       AND (NOT o.is_box OR o.kind IN ('proposed','customer_agreed'));
    RETURN QUERY SELECT v_fee, 'cocgo'::text, v_n; RETURN;
  END IF;
  SELECT min(o.fee), count(*) INTO v_fee, v_n FROM public.cocgo_area_fee_observations o
   WHERE o.area = p_area AND o.kind = 'legacy_candidate' HAVING count(*) >= 3 AND count(DISTINCT o.fee) = 1;
  IF v_fee IS NOT NULL THEN RETURN QUERY SELECT v_fee, 'legacy'::text, v_n; RETURN; END IF;
  RETURN QUERY SELECT NULL::numeric, 'none'::text, 0;
END $f$;

CREATE OR REPLACE FUNCTION public._cocgo_observe(p_a public.cocgo_assignments, p_kind text, p_fee numeric, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.cocgo_order_area(p_a.order_id);
  INSERT INTO public.cocgo_area_fee_observations(order_id, assignment_id, courier_id, area_key, area, governorate, kind, fee,
         is_box, box_shipping, note, actor)
  VALUES (p_a.order_id, p_a.id, p_a.courier_id, coalesce(r.area_key,''), coalesce(r.area,'غير محدد'), coalesce(r.governorate,''),
          p_kind, coalesce(p_fee,0), p_a.fee_is_box, CASE WHEN p_a.fee_is_box THEN public.cocgo_order_box_shipping(p_a.order_id) END,
          nullif(btrim(p_note),''), auth.uid());
END $f$;

CREATE OR REPLACE FUNCTION public._cocgo_diff_total(p_order_id uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT coalesce(sum(total_price),0) FROM public.order_items
   WHERE order_id = p_order_id AND product_id IS NULL AND btrim(product_name) = 'فرق توصيل مندوب خاص';
$f$;

CREATE OR REPLACE FUNCTION public.cocgo_can_decide_fee(_uid uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT _uid IS NOT NULL AND (public.cocgo_is_dispatcher(_uid) OR public.has_any_role(_uid,
         ARRAY['sales_moderator','sales_manager','marketing_sales_manager']::public.app_role[]));
$f$;

-- 4) auto-assign trigger (never blocks saving an order)
CREATE OR REPLACE FUNCTION public.cocgo_orders_autoassign() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_set public.cocgo_settings; v_n int; v_c record; v_id uuid; v_a record;
BEGIN
  BEGIN
    -- order left the private courier or was cancelled: release an assignment the courier has not started
    IF TG_OP = 'UPDATE' AND (NEW.shipping_company IS DISTINCT FROM 'مندوب خاص' OR NEW.status = 'cancelled')
       AND (OLD.shipping_company = 'مندوب خاص' AND OLD.status IS DISTINCT FROM 'cancelled') THEN
      FOR v_a IN SELECT id, courier_id FROM public.cocgo_assignments
                  WHERE order_id = NEW.id AND status IN ('assigned','postponed') FOR UPDATE LOOP
        UPDATE public.cocgo_assignments SET status = 'unassigned', closed_at = now(), updated_at = now(),
               reason = CASE WHEN NEW.status = 'cancelled' THEN 'أُلغي الطلب من المبيعات' ELSE 'تغيّرت طريقة التوصيل' END
         WHERE id = v_a.id;
        PERFORM public._cocgo_log(v_a.id, NEW.id, v_a.courier_id, 'unassigned', jsonb_build_object('auto', true));
      END LOOP;
      RETURN NULL;
    END IF;

    IF NEW.shipping_company IS DISTINCT FROM 'مندوب خاص' OR NEW.status IS DISTINCT FROM 'pending'
       OR coalesce(NEW.fulfillment_type,'delivery') <> 'delivery' THEN RETURN NULL; END IF;
    SELECT * INTO v_set FROM public.cocgo_settings WHERE id;
    IF NOT coalesce(v_set.auto_assign,false) OR NEW.created_at < v_set.auto_assign_from THEN RETURN NULL; END IF;
    IF EXISTS (SELECT 1 FROM public.cocgo_assignments WHERE order_id = NEW.id
                AND status IN ('assigned','out_for_delivery','postponed','delivered')) THEN RETURN NULL; END IF;

    SELECT count(*) INTO v_n FROM public.cocgo_couriers WHERE active;
    IF v_n = 1 THEN
      SELECT id, user_id INTO v_c FROM public.cocgo_couriers WHERE active;
      INSERT INTO public.cocgo_assignments(order_id, courier_id, expected_amount, assigned_by, reason, auto_assigned, fee_status)
      VALUES (NEW.id, v_c.id, 0, NULL, 'إسناد تلقائي (مندوب واحد نشط)', true, 'pending_courier') RETURNING id INTO v_id;
      PERFORM public._cocgo_log(v_id, NEW.id, v_c.id, 'auto_assigned', jsonb_build_object('order_number', NEW.order_number));
      INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
      VALUES ('🛵 طلب جديد للتوصيل', 'الطلب ' || coalesce(NEW.order_number,'') || ' — أكّد مبلغ التوصيل', 'cocgo_new_delivery', NEW.id, v_c.user_id);
    ELSIF v_n > 1 THEN
      INSERT INTO public.notifications(title, description, type, order_id)
      VALUES ('🛵 طلب مندوب خاص بحاجة لإسناد', 'الطلب ' || coalesce(NEW.order_number,'') || ' — يوجد أكثر من مندوب نشط، اختر المندوب',
              'cocgo_needs_assignment', NEW.id);
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'cocgo auto-assign skipped for %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $f$;
DROP TRIGGER IF EXISTS trg_cocgo_autoassign ON public.orders;
CREATE TRIGGER trg_cocgo_autoassign AFTER INSERT OR UPDATE OF shipping_company, status, fulfillment_type ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.cocgo_orders_autoassign();

-- manual assignment from coceg also starts the fee confirmation
CREATE OR REPLACE FUNCTION public.cocgo_assign_order(p_order_id uuid, p_courier_id uuid, p_expected_amount numeric DEFAULT NULL::numeric, p_note text DEFAULT NULL::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_o record; v_id uuid; v_old record;
BEGIN
  IF NOT public.cocgo_is_dispatcher(auth.uid()) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'صلاحية غير كافية لإسناد الطلبات' USING ERRCODE = '42501';
  END IF;
  SELECT id, status INTO v_o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  IF v_o.status IN ('delivered','cancelled') THEN RAISE EXCEPTION 'لا يمكن إسناد طلب حالته %', v_o.status; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cocgo_couriers WHERE id = p_courier_id AND active) THEN
    RAISE EXCEPTION 'المندوب غير موجود أو غير نشط';
  END IF;
  FOR v_old IN SELECT id, courier_id FROM public.cocgo_assignments
                WHERE order_id = p_order_id AND status IN ('assigned','out_for_delivery','postponed') FOR UPDATE LOOP
    UPDATE public.cocgo_assignments SET status = 'unassigned', closed_at = now(), updated_at = now(),
           reason = coalesce(p_note, 'أعيد الإسناد') WHERE id = v_old.id;
    PERFORM public._cocgo_log(v_old.id, p_order_id, v_old.courier_id, 'unassigned', '{}'::jsonb);
  END LOOP;
  INSERT INTO public.cocgo_assignments(order_id, courier_id, expected_amount, assigned_by, reason, fee_status)
  VALUES (p_order_id, p_courier_id, coalesce(p_expected_amount, public.cocgo_expected_amount(p_order_id), 0), auth.uid(), p_note, 'pending_courier')
  RETURNING id INTO v_id;
  PERFORM public._cocgo_log(v_id, p_order_id, p_courier_id, 'assigned', jsonb_build_object('note', p_note));
  RETURN v_id;
END $function$;

-- 5) courier: confirm the fee
CREATE OR REPLACE FUNCTION public.cocgo_confirm_fee(p_assignment_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_assignments; v_fee numeric; v_box numeric;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  IF v.fee_status NOT IN ('pending_courier','rejected') THEN
    RAISE EXCEPTION 'مبلغ التوصيل ليس بانتظار تأكيدك (الحالة: %)', v.fee_status;
  END IF;
  SELECT coalesce(delivery_fee,0) INTO v_fee FROM public.orders WHERE id = v.order_id;
  v_box := public.cocgo_order_box_shipping(v.order_id);
  IF v_fee <= 0 AND v_box <= 0 THEN RAISE EXCEPTION 'لا يوجد مبلغ توصيل مسجّل — اقترح المبلغ'; END IF;
  UPDATE public.cocgo_assignments SET fee_status = 'confirmed', fee_is_box = (v_box > 0), fee_base = v_fee,
         fee_proposed = NULL, fee_courier_at = now(), updated_at = now() WHERE id = v.id RETURNING * INTO v;
  PERFORM public._cocgo_observe(v, 'confirmed', v_fee, NULL);
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_confirmed', jsonb_build_object('fee', v_fee, 'box', v_box > 0));
  RETURN jsonb_build_object('ok', true, 'fee_status', 'confirmed', 'fee', v_fee);
END $f$;

-- 6) courier: propose another amount (box orders: higher only; box shipping itself is never changed)
CREATE OR REPLACE FUNCTION public.cocgo_propose_fee(p_assignment_id uuid, p_fee numeric, p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_assignments; v_fee numeric; v_box numeric; v_o record; v_status text;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  IF v.fee_status NOT IN ('pending_courier','confirmed','rejected') THEN
    RAISE EXCEPTION 'لا يمكن تعديل مبلغ التوصيل الآن (الحالة: %)', v.fee_status;
  END IF;
  IF p_fee IS NULL OR p_fee <= 0 THEN RAISE EXCEPTION 'اكتب مبلغ التوصيل المقترح'; END IF;
  IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة توضح سبب المبلغ'; END IF;
  SELECT order_number, coalesce(delivery_fee,0) AS fee, created_by INTO v_o FROM public.orders WHERE id = v.order_id;
  v_fee := v_o.fee;
  v_box := public.cocgo_order_box_shipping(v.order_id);
  IF v_box > 0 THEN
    IF p_fee <= v_fee THEN
      RAISE EXCEPTION 'شحن البوكس ثابت (% ج.م) — يمكنك تحديد مبلغ أعلى فقط', v_fee;
    END IF;
    v_status := 'box_higher_proposed';
  ELSE
    IF abs(p_fee - v_fee) < 0.01 THEN RAISE EXCEPTION 'نفس المبلغ المسجّل — استخدم «تأكيد»'; END IF;
    v_status := 'proposed';
  END IF;
  UPDATE public.cocgo_assignments SET fee_status = v_status, fee_is_box = (v_box > 0), fee_base = v_fee,
         fee_proposed = p_fee, fee_note = btrim(p_note), fee_courier_at = now(),
         fee_decided_by = NULL, fee_decided_at = NULL, fee_decision_note = NULL, updated_at = now()
   WHERE id = v.id RETURNING * INTO v;
  PERFORM public._cocgo_observe(v, 'proposed', p_fee, p_note);
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_proposed',
    jsonb_build_object('base', v_fee, 'proposed', p_fee, 'box', v_box > 0, 'note', p_note));
  INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
  VALUES (CASE WHEN v_box > 0 THEN '🛵 المندوب حدد مبلغ أعلى' ELSE '🛵 المندوب اقترح مبلغاً مختلفاً' END,
          'الطلب ' || coalesce(v_o.order_number,'') || ': المسجّل ' || v_fee || ' ج.م، المندوب: ' || p_fee || ' ج.م'
            || CASE WHEN v_box > 0 THEN ' (فرق ' || (p_fee - v_fee) || ' ج.م — اسأل العميل)' ELSE '' END
            || ' — ' || btrim(p_note),
          'cocgo_fee_proposal', v.order_id, v_o.created_by);
  RETURN jsonb_build_object('ok', true, 'fee_status', v_status, 'base', v_fee, 'proposed', p_fee,
                            'difference', CASE WHEN v_box > 0 THEN p_fee - v_fee END);
END $f$;

-- 7) sales decision. non-box: accept | reject. box: customer_agreed | customer_refused
CREATE OR REPLACE FUNCTION public.cocgo_decide_fee(p_assignment_id uuid, p_decision text, p_note text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_assignments; v_o record; v_diff numeric; v_item uuid; v_new text; v_cuser uuid;
BEGIN
  IF NOT public.cocgo_can_decide_fee(auth.uid()) THEN
    RAISE EXCEPTION 'قرار مبلغ التوصيل للمبيعات فقط' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v FROM public.cocgo_assignments WHERE id = p_assignment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الإسناد غير موجود'; END IF;
  IF v.status NOT IN ('assigned','out_for_delivery','postponed') THEN RAISE EXCEPTION 'الطلب لم يعد نشطاً'; END IF;
  SELECT id, order_number, coalesce(delivery_fee,0) fee, subtotal, discount, extra_charge INTO v_o
    FROM public.orders WHERE id = v.order_id FOR UPDATE;
  SELECT user_id INTO v_cuser FROM public.cocgo_couriers WHERE id = v.courier_id;

  IF v.fee_status = 'proposed' AND p_decision = 'accept' THEN
    -- explicit sales action (never silent): header delivery fee becomes the courier's amount
    UPDATE public.orders SET delivery_fee = v.fee_proposed,
           total = coalesce(subtotal,0) - coalesce(discount,0) + coalesce(extra_charge,0) + v.fee_proposed
     WHERE id = v.order_id;
    v_new := 'accepted';
    PERFORM public._cocgo_observe(v, 'accepted', v.fee_proposed, p_note);
  ELSIF v.fee_status = 'proposed' AND p_decision = 'reject' THEN
    IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب سبب الرفض'; END IF;
    v_new := 'rejected';
    UPDATE public.cocgo_area_fee_observations SET kind = 'rejected_proposal'
     WHERE assignment_id = v.id AND kind = 'proposed';
  ELSIF v.fee_status = 'box_higher_proposed' AND p_decision = 'customer_agreed' THEN
    v_diff := v.fee_proposed - v_o.fee;
    IF v_diff <= 0 THEN RAISE EXCEPTION 'لا يوجد فرق'; END IF;
    -- separate line; box shipping (orders.delivery_fee / offer_boxes) untouched; recompute adds it to the total
    INSERT INTO public.order_items(order_id, product_id, product_name, quantity, unit_price, total_price, offer_name)
    VALUES (v.order_id, NULL, 'فرق توصيل مندوب خاص', 1, v_diff, v_diff, NULL) RETURNING id INTO v_item;
    v_new := 'customer_agreed';
    UPDATE public.cocgo_assignments SET fee_diff_item_id = v_item WHERE id = v.id;
    PERFORM public._cocgo_observe(v, 'customer_agreed', v.fee_proposed, p_note);
  ELSIF v.fee_status = 'box_higher_proposed' AND p_decision = 'customer_refused' THEN
    IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب رد العميل وقرار المبيعات (إلغاء أو استمرار)'; END IF;
    v_new := 'customer_refused';
    PERFORM public._cocgo_observe(v, 'customer_refused', v.fee_proposed, p_note);
  ELSE
    RAISE EXCEPTION 'قرار غير مناسب لحالة مبلغ التوصيل (%): %', v.fee_status, p_decision;
  END IF;

  UPDATE public.cocgo_assignments SET fee_status = v_new, fee_decided_by = auth.uid(), fee_decided_at = now(),
         fee_decision_note = nullif(btrim(p_note),''), expected_amount = coalesce(public.cocgo_expected_amount(order_id),0),
         updated_at = now()
   WHERE id = v.id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_decided',
    jsonb_build_object('decision', p_decision, 'note', p_note, 'diff_item', v_item));
  INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
  VALUES ('🛵 قرار مبلغ التوصيل', 'الطلب ' || coalesce(v_o.order_number,'') || ': ' ||
          CASE v_new WHEN 'accepted' THEN 'المبيعات وافقت على مبلغك'
                     WHEN 'rejected' THEN 'المبيعات رفضت المبلغ المقترح'
                     WHEN 'customer_agreed' THEN 'العميل وافق على الفرق (' || v_diff || ' ج.م)'
                     ELSE 'العميل رفض الفرق' END || coalesce(' — ' || nullif(btrim(p_note),''), ''),
          'cocgo_fee_decision', v.order_id, v_cuser);
  RETURN jsonb_build_object('ok', true, 'fee_status', v_new, 'diff_item_id', v_item, 'difference', v_diff);
END $f$;

-- 8) delivery: needs a settled fee; expected amount is live; kept shipping = box/header fee + agreed difference line
CREATE OR REPLACE FUNCTION public.cocgo_mark_delivered(p_assignment_id uuid, p_amount_collected numeric, p_payment_method text DEFAULT 'cash'::text, p_note text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v public.cocgo_assignments; v_fee jsonb; v_ship numeric; v_diff numeric; v_prev record; v_exp numeric;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT payload INTO v_prev FROM public.cocgo_events WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN RETURN jsonb_build_object('ok', true, 'idempotent', true); END IF;
  END IF;
  v := public._cocgo_own_active(p_assignment_id);
  IF v.fee_status = 'pending_courier' THEN RAISE EXCEPTION 'أكّد مبلغ التوصيل أولاً'; END IF;
  IF v.fee_status IN ('proposed','box_higher_proposed') THEN RAISE EXCEPTION 'مبلغ التوصيل بانتظار قرار المبيعات'; END IF;
  IF p_amount_collected IS NULL OR p_amount_collected < 0 THEN RAISE EXCEPTION 'المبلغ المحصّل مطلوب'; END IF;
  IF p_payment_method NOT IN ('cash','vodafone_cash','instapay','prepaid','none') THEN
    RAISE EXCEPTION 'طريقة دفع غير معروفة';
  END IF;
  v_exp := coalesce(public.cocgo_expected_amount(v.order_id), v.expected_amount, 0);
  IF abs(p_amount_collected - v_exp) > 0.01 AND nullif(btrim(p_note),'') IS NULL THEN
    RAISE EXCEPTION 'المبلغ المحصّل (%) يختلف عن المطلوب (%) — اكتب السبب', p_amount_collected, v_exp;
  END IF;

  UPDATE public.cocgo_assignments
     SET status = 'delivered', amount_collected = p_amount_collected, payment_method = p_payment_method,
         expected_amount = v_exp, reason = nullif(btrim(p_note),''), delivered_at = now(), closed_at = now(), updated_at = now()
   WHERE id = v.id;

  UPDATE public.orders
     SET status = 'delivered', delivered_by = auth.uid(),
         update_status_marker = 'cocgo', update_status_updated_at = now(), update_status_updated_by = auth.uid()
   WHERE id = v.order_id AND status IS DISTINCT FROM 'delivered';

  SELECT coalesce(delivery_fee,0) INTO v_ship FROM public.orders WHERE id = v.order_id;
  v_diff := public._cocgo_diff_total(v.order_id);
  v_ship := v_ship + v_diff;
  v_fee := public.cocgo_order_fee_calc(v.order_id);
  INSERT INTO public.cocgo_fee_entries(assignment_id, order_id, courier_id, shipping_fee_kept, eligible_kg, fee_per_kg,
         company_fee, include_fat, unweighed_lines, unclassified_lines, breakdown)
  VALUES (v.id, v.order_id, v.courier_id, v_ship, (v_fee->>'eligible_kg')::numeric, (v_fee->>'fee_per_kg')::numeric,
          (v_fee->>'company_fee')::numeric, (v_fee->>'include_fat')::boolean, (v_fee->>'unweighed_lines')::int,
          (v_fee->>'unclassified_lines')::int, v_fee->'lines')
  ON CONFLICT (assignment_id) DO NOTHING;

  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'delivered',
    jsonb_build_object('amount', p_amount_collected, 'method', p_payment_method, 'note', p_note, 'diff_line', v_diff), p_idempotency_key);
  RETURN jsonb_build_object('ok', true, 'shipping_fee_kept', v_ship, 'courier_diff', v_diff, 'eligible_kg', v_fee->'eligible_kg',
                            'company_fee', v_fee->'company_fee');
END $function$;

-- the difference line is not a product: weight/fee calc must skip it (product_id NULL is already unclassified-safe,
-- but do not count it as an «unclassified» line)
CREATE OR REPLACE FUNCTION public.cocgo_order_fee_calc(p_order_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_set public.cocgo_settings;
  v_kg numeric := 0; v_unw int := 0; v_uncl int := 0;
  v_lines jsonb := '[]'::jsonb;
  r record; v_line_kg numeric; v_eligible boolean; v_class text;
BEGIN
  SELECT * INTO v_set FROM public.cocgo_settings WHERE id;
  FOR r IN
    SELECT oi.id, oi.product_id, oi.quantity, p.name, p.unit, p.pack_weight_kg, fc.fee_class
      FROM public.order_items oi
      LEFT JOIN public.products p ON p.id = oi.product_id
      LEFT JOIN public.cocgo_product_fee_class fc ON fc.product_id = oi.product_id
     WHERE oi.order_id = p_order_id AND coalesce(oi.quantity,0) > 0 AND oi.product_id IS NOT NULL
  LOOP
    v_class := coalesce(r.fee_class, 'unclassified');
    v_eligible := v_class IN ('meat','processed','offal') OR (v_class = 'fat' AND v_set.include_fat);
    v_line_kg := NULL;
    IF v_class = 'unclassified' THEN
      v_uncl := v_uncl + 1;
    ELSIF v_eligible THEN
      IF btrim(coalesce(r.unit,'')) IN ('كيلو','كجم','كيلوجرام','kg','KG','Kg') THEN
        v_line_kg := r.quantity;
      ELSIF r.pack_weight_kg IS NOT NULL THEN
        v_line_kg := r.quantity * r.pack_weight_kg;
      ELSE
        v_unw := v_unw + 1;
      END IF;
      v_kg := v_kg + coalesce(v_line_kg, 0);
    END IF;
    v_lines := v_lines || jsonb_build_object('item_id', r.id, 'product', r.name, 'class', v_class,
                 'qty', r.quantity, 'unit', r.unit, 'kg', v_line_kg, 'eligible', v_eligible);
  END LOOP;
  RETURN jsonb_build_object('eligible_kg', round(v_kg,3), 'fee_per_kg', v_set.fee_per_kg,
    'company_fee', round(v_kg * v_set.fee_per_kg, 2), 'include_fat', v_set.include_fat,
    'unweighed_lines', v_unw, 'unclassified_lines', v_uncl, 'lines', v_lines);
END $function$;

-- 9) courier list gets the fee-confirmation fields (live expected amount for active orders)
DROP FUNCTION IF EXISTS public.cocgo_my_orders(text);
CREATE FUNCTION public.cocgo_my_orders(p_scope text DEFAULT 'active'::text)
 RETURNS TABLE(assignment_id uuid, order_number text, status text, customer_first_name text, area text, phone_masked text,
   address text, items jsonb, expected_amount numeric, amount_collected numeric, payment_method text, delivery_fee numeric,
   postponed_until date, reason text, assigned_at timestamptz, delivered_at timestamptz,
   fee_status text, fee_is_box boolean, box_shipping numeric, fee_proposed numeric, fee_note text, fee_decision_note text,
   courier_diff numeric, suggested_fee numeric, suggested_source text, auto_assigned boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT a.id, o.order_number, a.status,
         split_part(btrim(coalesce(cu.name,'')), ' ', 1),
         ar.area,
         public.cocgo_mask_phone(cu.phone),
         CASE WHEN a.status IN ('assigned','out_for_delivery','postponed')
              THEN coalesce(nullif(o.delivery_address,''), cu.address) END,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(p.name, oi.product_name, 'صنف'), 'qty', oi.quantity, 'unit', p.unit)
                                    ORDER BY p.name), '[]'::jsonb)
            FROM public.order_items oi LEFT JOIN public.products p ON p.id = oi.product_id
           WHERE oi.order_id = o.id AND coalesce(oi.quantity,0) > 0 AND oi.product_id IS NOT NULL),
         CASE WHEN a.status IN ('assigned','out_for_delivery','postponed')
              THEN coalesce(public.cocgo_expected_amount(o.id), 0) ELSE a.expected_amount END,
         a.amount_collected, a.payment_method, coalesce(o.delivery_fee,0),
         a.postponed_until, a.reason, a.assigned_at, a.delivered_at,
         a.fee_status, (bs.v > 0), bs.v, a.fee_proposed, a.fee_note, a.fee_decision_note,
         public._cocgo_diff_total(o.id), sg.fee, sg.source, a.auto_assigned
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN public.customers cu ON cu.id = o.customer_id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
    LEFT JOIN LATERAL (SELECT public.cocgo_order_box_shipping(o.id) AS v) bs ON true
    LEFT JOIN LATERAL public.cocgo_area_suggested_fee(ar.area) sg ON true
   WHERE a.courier_id = v_c
     AND CASE WHEN p_scope = 'history'
              THEN a.status IN ('delivered','cancelled','returned') AND a.updated_at > now() - interval '3 days'
              ELSE a.status IN ('assigned','out_for_delivery','postponed') END
   ORDER BY a.assigned_at;
END $function$;

-- 10) coceg badge for orders (sales/staff)
CREATE OR REPLACE FUNCTION public.cocgo_order_fee_badges(p_order_ids uuid[])
RETURNS TABLE(order_id uuid, assignment_id uuid, courier_name text, assignment_status text, fee_status text, badge text, tone text,
              fee_is_box boolean, fee_base numeric, fee_proposed numeric, difference numeric, fee_note text, fee_decision_note text,
              can_decide boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_can boolean := public.cocgo_can_decide_fee(auth.uid());
BEGIN
  IF NOT (public.cocgo_is_staff(auth.uid()) OR v_can) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT DISTINCT ON (a.order_id) a.order_id, a.id, c.full_name, a.status, a.fee_status,
    CASE a.fee_status
      WHEN 'pending_courier' THEN 'بانتظار تأكيد المندوب'
      WHEN 'confirmed' THEN 'تم تأكيد مبلغ التوصيل من المندوب'
      WHEN 'accepted' THEN 'تم تأكيد مبلغ التوصيل من المندوب'
      WHEN 'proposed' THEN 'المندوب اقترح مبلغاً مختلفاً'
      WHEN 'rejected' THEN 'المبيعات رفضت اقتراح المندوب — بانتظار المندوب'
      WHEN 'box_higher_proposed' THEN 'المندوب حدد مبلغ أعلى'
      WHEN 'customer_agreed' THEN 'تم تأكيد مبلغ التوصيل من المندوب (فرق توصيل مندوب خاص)'
      WHEN 'customer_refused' THEN 'العميل رفض فرق التوصيل'
      ELSE NULL END,
    CASE WHEN a.fee_status IN ('confirmed','accepted','customer_agreed') THEN 'ok'
         WHEN a.fee_status IN ('proposed','box_higher_proposed','customer_refused') THEN 'warn'
         WHEN a.fee_status IN ('pending_courier','rejected') THEN 'wait' ELSE 'none' END,
    a.fee_is_box, a.fee_base, a.fee_proposed,
    CASE WHEN a.fee_proposed IS NOT NULL THEN a.fee_proposed - coalesce(a.fee_base,0) END,
    a.fee_note, a.fee_decision_note,
    v_can AND a.status IN ('assigned','out_for_delivery','postponed') AND a.fee_status IN ('proposed','box_higher_proposed')
  FROM public.cocgo_assignments a JOIN public.cocgo_couriers c ON c.id = a.courier_id
  WHERE a.order_id = ANY(p_order_ids) AND a.status <> 'unassigned'
  ORDER BY a.order_id, a.created_at DESC;
END $f$;

-- 11) per-area fee table (learns from cocgo)
CREATE OR REPLACE FUNCTION public.cocgo_area_fee_report()
RETURNS TABLE(area text, governorate text, legacy_candidates int, cocgo_observations int, last_cocgo_fee numeric,
              last_cocgo_at timestamptz, suggested_fee numeric, suggested_source text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF NOT public.cocgo_is_staff(auth.uid()) AND auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  WITH g AS (SELECT o.area, max(o.governorate) gov,
                    count(*) FILTER (WHERE o.kind = 'legacy_candidate')::int lc,
                    count(*) FILTER (WHERE o.kind IN ('confirmed','proposed','accepted','customer_agreed'))::int co
               FROM public.cocgo_area_fee_observations o GROUP BY o.area)
  SELECT g.area, g.gov, g.lc, g.co,
         (SELECT o.fee FROM public.cocgo_area_fee_observations o WHERE o.area = g.area
            AND o.kind IN ('confirmed','proposed','accepted','customer_agreed') ORDER BY o.created_at DESC LIMIT 1),
         (SELECT max(o.created_at) FROM public.cocgo_area_fee_observations o WHERE o.area = g.area
            AND o.kind IN ('confirmed','proposed','accepted','customer_agreed')),
         s.fee, s.source
    FROM g LEFT JOIN LATERAL public.cocgo_area_suggested_fee(g.area) s ON true
   ORDER BY g.co DESC, g.lc DESC, g.area;
END $f$;

REVOKE ALL ON FUNCTION public.cocgo_area_key(text), public.cocgo_order_area(uuid), public.cocgo_order_box_shipping(uuid),
  public._cocgo_observe(public.cocgo_assignments, text, numeric, text), public._cocgo_diff_total(uuid),
  public.cocgo_orders_autoassign(), public.cocgo_area_suggested_fee(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cocgo_confirm_fee(uuid), public.cocgo_propose_fee(uuid, numeric, text),
  public.cocgo_decide_fee(uuid, text, text), public.cocgo_order_fee_badges(uuid[]), public.cocgo_area_fee_report(),
  public.cocgo_can_decide_fee(uuid), public.cocgo_my_orders(text), public.cocgo_assign_order(uuid, uuid, numeric, text),
  public.cocgo_mark_delivered(uuid, numeric, text, text, text), public.cocgo_order_fee_calc(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_confirm_fee(uuid), public.cocgo_propose_fee(uuid, numeric, text),
  public.cocgo_decide_fee(uuid, text, text), public.cocgo_order_fee_badges(uuid[]), public.cocgo_area_fee_report(),
  public.cocgo_can_decide_fee(uuid), public.cocgo_my_orders(text), public.cocgo_assign_order(uuid, uuid, numeric, text),
  public.cocgo_mark_delivered(uuid, numeric, text, text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.cocgo_order_fee_calc(uuid) FROM authenticated;

-- 12) seed: area aliases (same as the Excel) + the 27 old prices that differ from box shipping
INSERT INTO public.cocgo_area_aliases(area_key, area, governorate) VALUES
('االدقهليه', 'الدقهلية (المحافظة فقط)', 'الدقهلية'),
('ابوالمطامير', 'أبو المطامير', 'البحيرة'),
('اجا', 'أجا', 'الدقهلية'),
('اسكندريه', 'الإسكندرية', 'الإسكندرية'),
('اسكندريهموقفمحرمبك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('اسماعليه', 'الإسماعيلية', 'الإسماعيلية'),
('اسماعيله', 'الإسماعيلية', 'الإسماعيلية'),
('اسماعيليه', 'الإسماعيلية', 'الإسماعيلية'),
('ايتاديالبارود', 'إيتاي البارود', 'البحيرة'),
('ايتاي', 'إيتاي البارود', 'البحيرة'),
('ايتايالبارود', 'إيتاي البارود', 'البحيرة'),
('ايتايالبارودي', 'إيتاي البارود', 'البحيرة'),
('بابيس', 'بلبيس', 'الشرقية'),
('بحيره', 'البحيرة (المحافظة فقط)', 'البحيرة'),
('بركهالسبع', 'بركة السبع', 'المنوفية'),
('بلببس', 'بلبيس', 'الشرقية'),
('بلبس', 'بلبيس', 'الشرقية'),
('بلبيس', 'بلبيس', 'الشرقية'),
('بلقاس', 'بلقاس', 'الدقهلية'),
('بنها', 'بنها', 'القليوبية'),
('بنهاالمنشيه', 'بنها', 'القليوبية'),
('بوالمطامير', 'أبو المطامير', 'البحيرة'),
('بورسعيد', 'بورسعيد', 'بورسعيد'),
('تلا', 'تلا', 'المنوفية'),
('جيزه', 'الجيزة', 'الجيزة'),
('دسوق', 'دسوق', 'كفر الشيخ'),
('دقهليه', 'الدقهلية (المحافظة فقط)', 'الدقهلية'),
('دقهيله', 'الدقهلية (المحافظة فقط)', 'الدقهلية'),
('دمتهور', 'دمنهور', 'البحيرة'),
('دمنهور', 'دمنهور', 'البحيرة'),
('دمياط', 'دمياط', 'دمياط'),
('زفازيق', 'الزقازيق', 'الشرقية'),
('زفتا', 'زفتي', 'الغربية'),
('زفتي', 'زفتي', 'الغربية'),
('زقاريق', 'الزقازيق', 'الشرقية'),
('زقازيق', 'الزقازيق', 'الشرقية'),
('زقايق', 'الزقازيق', 'الشرقية'),
('سادات', 'مدينة السادات', 'المنوفية'),
('سمنود', 'سمنود', 'الغربية'),
('سنبلاوين', 'السنبلاوين', 'الدقهلية'),
('سنبلاويين', 'السنبلاوين', 'الدقهلية'),
('سنطا', 'السنطة', 'الغربية'),
('سنطه', 'السنطة', 'الغربية'),
('سويس', 'السويس', 'السويس'),
('سيديجابر', 'سيدي جابر (الإسكندرية)', 'الإسكندرية'),
('سيديجابرالاسكندريه', 'سيدي جابر (الإسكندرية)', 'الإسكندرية'),
('شببنالكوم', 'شبين الكوم', 'المنوفية'),
('شبراالخيمه', 'شبرا الخيمة', 'القليوبية'),
('شبراالخيمهقليوبيه', 'شبرا الخيمة', 'القليوبية'),
('شبرالخيمه', 'شبرا الخيمة', 'القليوبية'),
('شبزاالخيمه', 'شبرا الخيمة', 'القليوبية'),
('شبينالقناطر', 'شبين القناطر', 'القليوبية'),
('شبينالكوم', 'شبين الكوم', 'المنوفية'),
('شربين', 'شربين', 'الدقهلية'),
('شرقيه', 'الشرقية (المحافظة فقط)', 'الشرقية'),
('شيراالخيمه', 'شبرا الخيمة', 'القليوبية'),
('شينالكوم', 'شبين الكوم', 'المنوفية'),
('طلخا', 'طلخا', 'الدقهلية'),
('طنطا', 'طنطا', 'الغربية'),
('طنطاشارعمحمدفريدبجواركافيهالصحباجيه', 'طنطا', 'الغربية'),
('طوخ', 'طوخ', 'القليوبية'),
('عاشر', 'العاشر من رمضان', 'الشرقية'),
('عاشرمنرمضان', 'العاشر من رمضان', 'الشرقية'),
('عجمي', 'العجمي (الإسكندرية)', 'الإسكندرية'),
('غربيه', 'الغربية (المحافظة فقط)', 'الغربية'),
('غريب', 'الغربية (المحافظة فقط)', 'الغربية'),
('فاقوس', 'فاقوس', 'الشرقية'),
('قاهره', 'القاهرة', 'القاهرة'),
('قريهمسجدوصيف', 'مسجد الوصيف (زفتي)', 'الغربية'),
('قطور', 'قطور', 'الغربية'),
('قليوب', 'قليوب', 'القليوبية'),
('قليوبيه', 'القليوبية (المحافظة فقط)', 'القليوبية'),
('قناطر', 'القناطر الخيرية', 'القليوبية'),
('قناطرالخيريه', 'القناطر الخيرية', 'القليوبية'),
('قناطرخيريه', 'القناطر الخيرية', 'القليوبية'),
('قويسنا', 'قويسنا', 'المنوفية'),
('كفرالدوار', 'كفر الدوار', 'البحيرة'),
('كفرالدورا', 'كفر الدوار', 'البحيرة'),
('كفرالزيات', 'كفر الزيات', 'الغربية'),
('كفرالشيخ', 'كفر الشيخ', 'كفر الشيخ'),
('كقرالدوار', 'كفر الدوار', 'البحيرة'),
('كومحماده', 'كوم حمادة', 'البحيرة'),
('مبتغمر', 'ميت غمر', 'الدقهلية'),
('محرمبك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('محرمبيك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('محزمبك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('محله', 'المحلة الكبرى', 'الغربية'),
('محلهالكبري', 'المحلة الكبرى', 'الغربية'),
('محلهكبري', 'المحلة الكبرى', 'الغربية'),
('مدنيهالسادات', 'مدينة السادات', 'المنوفية'),
('مدينهالسادات', 'مدينة السادات', 'المنوفية'),
('مركزالسنطه', 'السنطة', 'الغربية'),
('مركزبلبيس', 'بلبيس', 'الشرقية'),
('مركزتلا', 'تلا', 'المنوفية'),
('مركززفتيالغربيه', 'زفتي', 'الغربية'),
('مسجدوصيف', 'مسجد الوصيف (زفتي)', 'الغربية'),
('منصور', 'المنصورة', 'الدقهلية'),
('منصوره', 'المنصورة', 'الدقهلية'),
('منوف', 'منوف', 'المنوفية'),
('منوفيه', 'المنوفية (المحافظة فقط)', 'المنوفية'),
('منياالقمح', 'منيا القمح', 'الشرقية'),
('موقفالاسماعليه', 'الإسماعيلية', 'الإسماعيلية'),
('موقفالاسماعيليه', 'الإسماعيلية', 'الإسماعيلية'),
('موقفالسويس', 'السويس', 'السويس'),
('موقفالعاشر', 'العاشر من رمضان', 'الشرقية'),
('موقفالعاشرمنرمضان', 'العاشر من رمضان', 'الشرقية'),
('موقفكفرالدوار', 'كفر الدوار', 'البحيرة'),
('موقفمحرمبك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('موقفمحرمبيك', 'محرم بك (الإسكندرية)', 'الإسكندرية'),
('ميت غمر', 'ميت غمر', 'الدقهلية'),
('ميتغم', 'ميت غمر', 'الدقهلية'),
('ميتغم ر', 'ميت غمر', 'الدقهلية'),
('ميتغمر', 'ميت غمر', 'الدقهلية'),
('ميناالقمح', 'منيا القمح', 'الشرقية'),
('ههيا', 'ههيا', 'الشرقية'),
('هيها', 'ههيا', 'الشرقية')
ON CONFLICT (area_key) DO UPDATE SET area = EXCLUDED.area, governorate = EXCLUDED.governorate;
INSERT INTO public.cocgo_area_fee_observations(area_key, area, governorate, kind, fee, is_box, box_shipping, created_at, note) VALUES
('طنطا', 'طنطا', 'الغربية', 'legacy_candidate', 130, false, NULL, '2026-08-18'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('زفتي', 'زفتي', 'الغربية', 'legacy_candidate', 70, false, NULL, '2026-07-14'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('طنطا', 'طنطا', 'الغربية', 'legacy_candidate', 130, false, NULL, '2026-07-27'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('شرقيه', 'الشرقية (المحافظة فقط)', 'الشرقية', 'legacy_candidate', 130, false, NULL, '2026-07-15'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('دقهليه', 'الدقهلية (المحافظة فقط)', 'الدقهلية', 'legacy_candidate', 140, false, NULL, '2026-07-15'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('اسكندريه', 'الإسكندرية', 'الإسكندرية', 'legacy_candidate', 790, false, NULL, '2026-07-15'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('منوفيه', 'المنوفية (المحافظة فقط)', 'المنوفية', 'legacy_candidate', 140, false, NULL, '2026-07-15'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('قليوبيه', 'القليوبية (المحافظة فقط)', 'القليوبية', 'legacy_candidate', 140, false, NULL, '2026-07-15'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('بلبيس', 'بلبيس', 'الشرقية', 'legacy_candidate', 130, false, NULL, '2026-07-25'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('اسكندريه', 'الإسكندرية', 'الإسكندرية', 'legacy_candidate', 130, false, NULL, '2026-07-19'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('زقازيق', 'الزقازيق', 'الشرقية', 'legacy_candidate', 130, false, NULL, '2026-07-08'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('ميتغمر', 'ميت غمر', 'الدقهلية', 'legacy_candidate', 80, false, NULL, '2026-07-20'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('دمياط', 'دمياط', 'دمياط', 'legacy_candidate', 130, false, NULL, '2026-07-31'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('كفرالشيخ', 'كفر الشيخ', 'كفر الشيخ', 'legacy_candidate', 130, false, NULL, '2026-07-09'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('اسكندريه', 'الإسكندرية', 'الإسكندرية', 'legacy_candidate', 130, false, NULL, '2026-08-01'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('بنها', 'بنها', 'القليوبية', 'legacy_candidate', 130, false, NULL, '2026-07-10'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('طنطا', 'طنطا', 'الغربية', 'legacy_candidate', 130, false, NULL, '2026-08-25'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('دقهليه', 'الدقهلية (المحافظة فقط)', 'الدقهلية', 'legacy_candidate', 100, false, NULL, '2026-07-16'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('غربيه', 'الغربية (المحافظة فقط)', 'الغربية', 'legacy_candidate', 90, false, NULL, '2026-07-16'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('قليوبيه', 'القليوبية (المحافظة فقط)', 'القليوبية', 'legacy_candidate', 130, false, NULL, '2026-08-02'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('منوفيه', 'المنوفية (المحافظة فقط)', 'المنوفية', 'legacy_candidate', 130, false, NULL, '2026-07-11'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('اجا', 'أجا', 'الدقهلية', 'legacy_candidate', 130, false, NULL, '2026-08-02'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('زفتي', 'زفتي', 'الغربية', 'legacy_candidate', 130, false, NULL, '2026-07-11'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('كفرالدورا', 'كفر الدوار', 'البحيرة', 'legacy_candidate', 130, false, NULL, '2026-08-10'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('منوفيه', 'المنوفية (المحافظة فقط)', 'المنوفية', 'legacy_candidate', 90, false, NULL, '2026-07-17'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('دقهليه', 'الدقهلية (المحافظة فقط)', 'الدقهلية', 'legacy_candidate', 130, false, NULL, '2026-08-12'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)'),
('بهتيم', 'بهتيم', 'القليوبية', 'legacy_candidate', 140, true, 0, '2026-09-06'::date, 'سعر قديم مختلف عن شحن البوكس (من الإنتاج، قراءة فقط)');
