-- t744u/t745u/t750u: طلبات من غير مبلغ توصيل مسجّل (أو المبلغ المقترح اترفض) — المندوب يكتب المبلغ بنفسه
-- ويسجّل «تم التوصيل» في ضغطة واحدة، والمبلغ يروح للمبيعات «للمراجعة». مفيش تغيير في الشحن / البوكس / الأسعار الخاصة
-- ولا في orders.delivery_fee / total. موافقة م. عمرو: «انشر» (t750u).

ALTER TABLE public.cocgo_assignments
  ADD COLUMN IF NOT EXISTS fee_courier_entered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fee_review text,
  ADD COLUMN IF NOT EXISTS fee_reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS fee_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS fee_review_note text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cocgo_assignments_fee_review_chk') THEN
    ALTER TABLE public.cocgo_assignments ADD CONSTRAINT cocgo_assignments_fee_review_chk
      CHECK (fee_review IS NULL OR fee_review IN ('pending','done'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS cocgo_assignments_fee_review_pending_idx ON public.cocgo_assignments (fee_courier_at) WHERE fee_review = 'pending';

-- المندوب يكتب مبلغ التوصيل لطلب مفيهوش مبلغ مسجّل (pending_courier أو rejected) — مؤكَّد للتسليم فوراً + للمراجعة عند المبيعات
CREATE OR REPLACE FUNCTION public.cocgo_courier_set_fee(p_assignment_id uuid, p_fee numeric, p_note text DEFAULT NULL, p_no_fee boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_o record; v_box numeric; v_fee numeric; v_note text := nullif(btrim(p_note),'');
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  IF v.fee_status NOT IN ('pending_courier','rejected') THEN
    RAISE EXCEPTION 'مبلغ التوصيل ليس بانتظارك (الحالة: %)', v.fee_status;
  END IF;
  SELECT order_number, coalesce(delivery_fee,0) AS fee, created_by INTO v_o FROM public.orders WHERE id = v.order_id;
  v_box := public.cocgo_order_box_shipping(v.order_id);
  IF v_o.fee > 0 OR v_box > 0 THEN
    RAISE EXCEPTION 'فيه مبلغ توصيل مسجّل (% ج.م) — استخدم «تأكيد»', greatest(v_o.fee, v_box);
  END IF;
  IF coalesce(p_no_fee, false) THEN
    IF coalesce(p_fee,0) <> 0 THEN RAISE EXCEPTION '«بدون مصاريف توصيل» يعني المبلغ صفر'; END IF;
    IF v_note IS NULL THEN RAISE EXCEPTION 'اكتب سبب «بدون مصاريف توصيل»'; END IF;
    v_fee := 0;
  ELSE
    IF p_fee IS NULL OR p_fee <= 0 THEN RAISE EXCEPTION 'اكتب مبلغ التوصيل (أكبر من صفر) أو اختار «بدون مصاريف توصيل» واكتب السبب'; END IF;
    IF p_fee > 5000 THEN RAISE EXCEPTION 'مبلغ التوصيل كبير جداً — راجع الرقم'; END IF;
    v_fee := round(p_fee, 2);
  END IF;
  UPDATE public.cocgo_assignments
     SET fee_status = 'confirmed', fee_is_box = false, fee_base = 0, fee_proposed = v_fee,
         fee_note = coalesce(v_note, CASE WHEN v.fee_status = 'rejected' THEN v.fee_note END),
         fee_courier_at = now(), fee_courier_entered = true,
         fee_review = 'pending', fee_reviewed_by = NULL, fee_reviewed_at = NULL, fee_review_note = NULL, updated_at = now()
   WHERE id = v.id RETURNING * INTO v;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_courier_entered',
    jsonb_build_object('fee', v_fee, 'no_fee', coalesce(p_no_fee,false), 'note', v_note));
  PERFORM public._cocgo_notify_roles(ARRAY['sales_manager','marketing_sales_manager']::public.app_role[],
    '🛵 المندوب حدد مبلغ التوصيل بنفسه — للمراجعة',
    'الطلب ' || coalesce(v_o.order_number,'') || ': مفيش مبلغ توصيل مسجّل، المندوب كتب '
      || CASE WHEN v_fee = 0 THEN 'بدون مصاريف توصيل' ELSE v_fee || ' ج.م' END || coalesce(' — ' || v_note, '')
      || '. راجعه من: الطلبات ← اقتراحات المندوب الخاص',
    'cocgo_fee_courier_entered', v.order_id);
  IF v_o.created_by IS NOT NULL THEN
    INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
    VALUES ('🛵 المندوب حدد مبلغ التوصيل بنفسه',
            'الطلب ' || coalesce(v_o.order_number,'') || ': ' || CASE WHEN v_fee = 0 THEN 'بدون مصاريف توصيل' ELSE v_fee || ' ج.م' END
              || coalesce(' — ' || v_note, ''),
            'cocgo_fee_courier_entered', v.order_id, v_o.created_by);
  END IF;
  RETURN jsonb_build_object('ok', true, 'fee_status', 'confirmed', 'fee', v_fee, 'review', 'pending');
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) TO authenticated;

-- المبيعات: «تمت المراجعة» للمبلغ اللي المندوب كتبه (مراجعة فقط — مفيش تعديل على الطلب)
CREATE OR REPLACE FUNCTION public.cocgo_review_courier_fee(p_assignment_id uuid, p_note text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments;
BEGIN
  IF NOT public.cocgo_can_decide_fee(auth.uid()) THEN
    RAISE EXCEPTION 'مراجعة مبلغ التوصيل للمبيعات فقط' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v FROM public.cocgo_assignments WHERE id = p_assignment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الإسناد غير موجود'; END IF;
  IF v.fee_review IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'مفيش مبلغ بانتظار المراجعة'; END IF;
  UPDATE public.cocgo_assignments SET fee_review = 'done', fee_reviewed_by = auth.uid(), fee_reviewed_at = now(),
         fee_review_note = nullif(btrim(p_note),''), updated_at = now()
   WHERE id = v.id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_courier_reviewed',
    jsonb_build_object('fee', v.fee_proposed, 'note', nullif(btrim(p_note),'')));
  RETURN jsonb_build_object('ok', true, 'fee_review', 'done');
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_review_courier_fee(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_review_courier_fee(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cocgo_mark_delivered(p_assignment_id uuid, p_amount_collected numeric, p_payment_method text DEFAULT 'cash'::text, p_note text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_fee jsonb; v_ship numeric; v_diff numeric; v_prev record; v_exp numeric; v_entered numeric := 0;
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
  -- t744u/t750u: مبلغ توصيل كتبه المندوب بنفسه (الطلب من غير مبلغ مسجّل) → بيتحصّل فوق الباقي ويفضل مع المندوب
  IF v.fee_courier_entered THEN v_entered := greatest(coalesce(v.fee_proposed,0), 0); END IF;
  v_exp := coalesce(public.cocgo_expected_amount(v.order_id), v.expected_amount, 0) + v_entered;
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
  v_ship := v_ship + v_diff + v_entered;
  v_fee := public.cocgo_order_fee_calc(v.order_id);
  INSERT INTO public.cocgo_fee_entries(assignment_id, order_id, courier_id, shipping_fee_kept, eligible_kg, fee_per_kg,
         company_fee, include_fat, unweighed_lines, unclassified_lines, breakdown)
  VALUES (v.id, v.order_id, v.courier_id, v_ship, (v_fee->>'eligible_kg')::numeric, (v_fee->>'fee_per_kg')::numeric,
          (v_fee->>'company_fee')::numeric, (v_fee->>'include_fat')::boolean, (v_fee->>'unweighed_lines')::int,
          (v_fee->>'unclassified_lines')::int, v_fee->'lines')
  ON CONFLICT (assignment_id) DO NOTHING;

  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'delivered',
    jsonb_build_object('amount', p_amount_collected, 'method', p_payment_method, 'note', p_note, 'diff_line', v_diff, 'courier_entered_fee', CASE WHEN v.fee_courier_entered THEN v_entered END), p_idempotency_key);
  RETURN jsonb_build_object('ok', true, 'shipping_fee_kept', v_ship, 'courier_diff', v_diff, 'eligible_kg', v_fee->'eligible_kg',
                            'company_fee', v_fee->'company_fee');
END $function$;

CREATE OR REPLACE FUNCTION public.cocgo_sales_fee_queue()
 RETURNS TABLE(order_id uuid, order_number text, assignment_id uuid, courier_name text, fee_status text, badge text, fee_is_box boolean, fee_base numeric, fee_proposed numeric, difference numeric, fee_note text, courier_at timestamp with time zone, area text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.cocgo_can_decide_fee(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT o.id, o.order_number, a.id, c.full_name, a.fee_status,
    CASE WHEN a.fee_review = 'pending' THEN 'المندوب حدد مبلغ التوصيل بنفسه — للمراجعة'
         WHEN a.fee_status = 'box_higher_proposed' THEN 'المندوب حدد مبلغ أعلى' ELSE 'المندوب اقترح مبلغاً مختلفاً' END,
    a.fee_is_box, a.fee_base, a.fee_proposed, a.fee_proposed - coalesce(a.fee_base,0), a.fee_note, a.fee_courier_at, ar.area
  FROM public.cocgo_assignments a
  JOIN public.orders o ON o.id = a.order_id
  JOIN public.cocgo_couriers c ON c.id = a.courier_id
  LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
  WHERE (a.status IN ('assigned','out_for_delivery','postponed') AND a.fee_status IN ('proposed','box_higher_proposed'))
     OR (a.fee_review = 'pending' AND a.status NOT IN ('unassigned'))
  ORDER BY a.fee_courier_at DESC NULLS LAST;
END $function$;
