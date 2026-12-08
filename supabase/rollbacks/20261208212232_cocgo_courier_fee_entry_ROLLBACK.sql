-- ROLLBACK for cocgo_courier_fee_entry (t750u)
DROP FUNCTION IF EXISTS public.cocgo_courier_set_fee(uuid, numeric, text, boolean);
DROP FUNCTION IF EXISTS public.cocgo_review_courier_fee(uuid, text);

CREATE OR REPLACE FUNCTION public.cocgo_mark_delivered(p_assignment_id uuid, p_amount_collected numeric, p_payment_method text DEFAULT 'cash'::text, p_note text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    CASE a.fee_status WHEN 'box_higher_proposed' THEN 'المندوب حدد مبلغ أعلى' ELSE 'المندوب اقترح مبلغاً مختلفاً' END,
    a.fee_is_box, a.fee_base, a.fee_proposed, a.fee_proposed - coalesce(a.fee_base,0), a.fee_note, a.fee_courier_at, ar.area
  FROM public.cocgo_assignments a
  JOIN public.orders o ON o.id = a.order_id
  JOIN public.cocgo_couriers c ON c.id = a.courier_id
  LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
  WHERE a.status IN ('assigned','out_for_delivery','postponed') AND a.fee_status IN ('proposed','box_higher_proposed')
  ORDER BY a.fee_courier_at DESC NULLS LAST;
END $function$;

-- الأعمدة بتفضل (بيانات المراجعة/التدقيق)؛ لحذفها يدوياً بعد التأكد:
-- ALTER TABLE public.cocgo_assignments DROP CONSTRAINT IF EXISTS cocgo_assignments_fee_review_chk,
--   DROP COLUMN IF EXISTS fee_courier_entered, DROP COLUMN IF EXISTS fee_review, DROP COLUMN IF EXISTS fee_reviewed_by,
--   DROP COLUMN IF EXISTS fee_reviewed_at, DROP COLUMN IF EXISTS fee_review_note;
