-- ROLLBACK t755u (cocgo courier area prices) — يرجّع cocgo_courier_set_fee لنسخة الإنتاج الحالية (PR #166)
-- ويشيل الدوال الجديدة. جدول السجل cocgo_area_price_changes مش بيتشال (عشان مانمسحش سجل) — لو مطلوب مسحه: DROP TABLE public.cocgo_area_price_changes;
-- أسعار المناطق اللي المندوب سجّلها في cocgo_area_prices بتفضل (بيانات) — امسحها يدوياً لو م. عمرو طلب.
CREATE OR REPLACE FUNCTION public.cocgo_courier_set_fee(p_assignment_id uuid, p_fee numeric, p_note text DEFAULT NULL::text, p_no_fee boolean DEFAULT false)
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
END $function$
;
REVOKE ALL ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) TO authenticated;
DROP FUNCTION IF EXISTS public.cocgo_courier_save_area_price(text, numeric, text);
DROP FUNCTION IF EXISTS public.cocgo_area_price_history(integer);
DROP FUNCTION IF EXISTS public._cocgo_save_area_price(uuid, text, text, text, numeric, text, text, uuid, uuid);
