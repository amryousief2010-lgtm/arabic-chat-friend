-- t752u: «يتزود على العميل بشرط أن المبلغ ميتغيرش عن المبلغ المسجّل لدينا بالتطبيق»
-- مبلغ توصيل يكتبه المندوب = سعر المنطقة المعتمد (cocgo_area_prices) بالظبط. غير كده السيرفر بيرفض.
-- المنطقة من غير سعر معتمد → مفيش إدخال ذاتي: لازم اقتراح + موافقة المبيعات (cocgo_propose_fee / cocgo_decide_fee زي ما هم).
-- «بدون مصاريف توصيل» اتشال (صفر ≠ السعر المسجّل). الملاحظة اختيارية.
-- t753u: تسجيل الشحن شغل المندوب العادي (المبيعات بتسجّل الطلبات العادية من غير شحن) → مفيش مراجعة ولا إشعار لما المبلغ = سعر المنطقة؛
-- بيتسجّل في cocgo_events (fee_courier_entered) وfee_note بس. مراجعة المبيعات فاضلة للحالات القديمة (fee_review = pending) وللاقتراحات (cocgo_propose_fee).
-- مفيش أي تعديل على: cocgo_area_prices / cocgo_area_suggested_fee / الشحن / البوكس / الأسعار الخاصة / cocgo_mark_delivered.
CREATE OR REPLACE FUNCTION public.cocgo_courier_set_fee(p_assignment_id uuid, p_fee numeric, p_note text DEFAULT NULL, p_no_fee boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_o record; v_box numeric; v_fee numeric; v_note text := nullif(btrim(p_note),''); v_area record; v_price numeric;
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
    RAISE EXCEPTION 'مفيش «بدون مصاريف توصيل» — مبلغ التوصيل لازم يساوي سعر المنطقة المعتمد';
  END IF;
  SELECT ar.area_key, ar.area INTO v_area FROM public.cocgo_order_area(v.order_id) ar LIMIT 1;
  -- نفس مفتاح البحث اللي cocgo_my_orders بيستخدمه لعرض السعر المعتمد للمندوب (cocgo_area_key(اسم المنطقة))
  SELECT ap.price INTO v_price FROM public.cocgo_area_prices ap WHERE ap.area_key = public.cocgo_area_key(v_area.area);
  IF v_price IS NULL OR v_price <= 0 THEN
    RAISE EXCEPTION 'منطقة «%» ملهاش سعر توصيل معتمد — اقترح المبلغ والمبيعات توافق', coalesce(v_area.area, 'غير محدد');
  END IF;
  IF p_fee IS NULL OR abs(p_fee - v_price) > 0.009 THEN
    RAISE EXCEPTION 'مبلغ التوصيل لازم يكون سعر المنطقة المعتمد (% ج.م) — مينفعش تغيّره', v_price;
  END IF;
  v_fee := v_price;
  UPDATE public.cocgo_assignments
     SET fee_status = 'confirmed', fee_is_box = false, fee_base = 0, fee_proposed = v_fee,
         fee_note = coalesce(v_note, CASE WHEN v.fee_status = 'rejected' THEN v.fee_note END),
         fee_courier_at = now(), fee_courier_entered = true,
         fee_review = NULL, fee_reviewed_by = NULL, fee_reviewed_at = NULL, fee_review_note = NULL, updated_at = now()
   WHERE id = v.id RETURNING * INTO v;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_courier_entered',
    jsonb_build_object('fee', v_fee, 'area', v_area.area, 'registered_price', v_price, 'note', v_note));
  RETURN jsonb_build_object('ok', true, 'fee_status', 'confirmed', 'fee', v_fee, 'review', NULL);
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) TO authenticated;
