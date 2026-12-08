-- t755u: «المندوب يدخل يسجل الأسعار ويحدثها اول بأول … متخليش للمبيعات دور في الاعتماد او الموافقه يبقي معرفه فقط»
-- 1) سجل تغييرات أسعار المناطق (قديم/جديد/مين/امتى/منين)
-- 2) cocgo_courier_save_area_price: المندوب يحفظ/يعدّل سعر المنطقة مباشرة في cocgo_area_prices (معتمد فوراً، عام لكل المناديب — المفتاح الأساسي area_key)
-- 3) cocgo_courier_set_fee: الطلب العادي = سعر المنطقة الحالي (مقفول). لو المنطقة ملهاش سعر → المبلغ اللي المندوب كتبه في شاشة التسليم
--    بيبقى سعر المنطقة (يتسجل في cocgo_area_prices + السجل) ويتسلّم. حالة proposed لطلب عادي: المندوب يسجّل بنفسه من غير موافقة المبيعات.
-- 4) إشعار غير معطِّل للمبيعات والإدارة عند كل تغيير سعر. 5) تقرير سجل التغييرات للإدارة/المبيعات (قراءة فقط).
-- لا تعديل على: cocgo_mark_delivered / cocgo_propose_fee / cocgo_decide_fee / شحن البوكسات / الأسعار.

CREATE TABLE IF NOT EXISTS public.cocgo_area_price_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_key text NOT NULL,
  area text NOT NULL,
  governorate text NOT NULL DEFAULT '',
  old_price numeric,
  new_price numeric NOT NULL CHECK (new_price > 0 AND new_price < 5000),
  courier_id uuid REFERENCES public.cocgo_couriers(id) ON DELETE SET NULL,
  changed_by uuid,
  source text NOT NULL CHECK (source IN ('courier_screen','delivery_screen')),
  assignment_id uuid,
  order_id uuid,
  note text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cocgo_area_price_changes_area_idx ON public.cocgo_area_price_changes(area_key, changed_at DESC);
CREATE INDEX IF NOT EXISTS cocgo_area_price_changes_at_idx ON public.cocgo_area_price_changes(changed_at DESC);
ALTER TABLE public.cocgo_area_price_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cocgo_area_price_changes FROM PUBLIC, anon, authenticated;

-- داخلية: تحفظ سعر المنطقة (upsert) + سجل + إشعار. مش متاحة للعميل مباشرة.
CREATE OR REPLACE FUNCTION public._cocgo_save_area_price(p_courier uuid, p_area_key text, p_area text, p_gov text,
    p_price numeric, p_source text, p_note text, p_assignment uuid, p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_old numeric; v_name text; v_key text := nullif(btrim(p_area_key),'');
BEGIN
  IF v_key IS NULL THEN RAISE EXCEPTION 'المنطقة غير محددة'; END IF;
  IF p_price IS NULL OR p_price <= 0 OR p_price >= 5000 THEN
    RAISE EXCEPTION 'سعر الشحن لازم يكون أكبر من صفر';
  END IF;
  SELECT price INTO v_old FROM public.cocgo_area_prices WHERE area_key = v_key FOR UPDATE;
  IF v_old IS NOT NULL AND abs(v_old - p_price) < 0.005 THEN
    RETURN jsonb_build_object('ok', true, 'changed', false, 'area_key', v_key, 'old_price', v_old, 'new_price', v_old);
  END IF;
  INSERT INTO public.cocgo_area_prices(area_key, area, governorate, price, courier_id, approved_by, approved_at, updated_at)
  VALUES (v_key, coalesce(nullif(btrim(p_area),''), v_key), coalesce(p_gov,''), p_price, p_courier, auth.uid(), now(), now())
  ON CONFLICT (area_key) DO UPDATE SET price = EXCLUDED.price, courier_id = EXCLUDED.courier_id,
     approved_by = EXCLUDED.approved_by, approved_at = now(), updated_at = now();
  INSERT INTO public.cocgo_area_price_changes(area_key, area, governorate, old_price, new_price, courier_id, changed_by, source, assignment_id, order_id, note)
  VALUES (v_key, coalesce(nullif(btrim(p_area),''), v_key), coalesce(p_gov,''), v_old, p_price, p_courier, auth.uid(), p_source, p_assignment, p_order, nullif(btrim(p_note),''));
  SELECT full_name INTO v_name FROM public.cocgo_couriers WHERE id = p_courier;
  PERFORM public._cocgo_notify_roles(public._cocgo_return_decider_roles(),
    '🚚 المندوب ' || CASE WHEN v_old IS NULL THEN 'سجّل' ELSE 'عدّل' END || ' سعر شحن منطقة',
    coalesce(nullif(btrim(p_area),''), v_key) || CASE WHEN coalesce(p_gov,'') <> '' THEN ' — ' || p_gov ELSE '' END || ': '
      || CASE WHEN v_old IS NULL THEN 'سعر جديد ' ELSE trim_scale(v_old) || ' ← ' END || trim_scale(p_price) || ' ج.م'
      || coalesce(' — المندوب: ' || v_name, '')
      || CASE WHEN p_source = 'delivery_screen' THEN ' (من شاشة التسليم)' ELSE '' END
      || ' — للمعرفة فقط، مفيش موافقة مطلوبة',
    'cocgo_area_price_changed', p_order);
  PERFORM public._cocgo_log(p_assignment, p_order, p_courier, 'area_price_saved',
    jsonb_build_object('area_key', v_key, 'area', p_area, 'old_price', v_old, 'new_price', p_price, 'source', p_source, 'note', p_note));
  RETURN jsonb_build_object('ok', true, 'changed', true, 'area_key', v_key, 'old_price', v_old, 'new_price', p_price);
END $function$;
REVOKE ALL ON FUNCTION public._cocgo_save_area_price(uuid, text, text, text, numeric, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- شاشة «أسعار الشحن» للمندوب
CREATE OR REPLACE FUNCTION public.cocgo_courier_save_area_price(p_area_key text, p_price numeric, p_note text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_c uuid := public.cocgo_current_courier(); v_area text; v_gov text;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذه النافذة للمندوب الخاص فقط' USING ERRCODE = '42501'; END IF;
  -- المنطقة لازم تكون معروفة: في جدول المناطق الموحّد أو في أسعار/طلبات سابقة
  SELECT x.a, x.g INTO v_area, v_gov FROM (
    SELECT al.area a, al.governorate g, 0 pri FROM public.cocgo_area_aliases al WHERE public.cocgo_area_key(al.area) = p_area_key
    UNION ALL SELECT p.area, p.governorate, 1 FROM public.cocgo_area_prices p WHERE p.area_key = p_area_key
  ) x ORDER BY x.pri LIMIT 1;
  IF v_area IS NULL THEN
    SELECT ar.area, ar.governorate INTO v_area, v_gov
      FROM public.cocgo_assignments x JOIN public.orders o ON o.id = x.order_id
      LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
     WHERE x.courier_id = v_c AND public.cocgo_area_key(ar.area) = p_area_key LIMIT 1;
  END IF;
  IF v_area IS NULL THEN RAISE EXCEPTION 'المنطقة غير موجودة في جدول المناطق'; END IF;
  RETURN public._cocgo_save_area_price(v_c, p_area_key, v_area, v_gov, p_price, 'courier_screen', p_note, NULL, NULL);
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_courier_save_area_price(text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_courier_save_area_price(text, numeric, text) TO authenticated;

-- تقرير سجل تغييرات الأسعار — للإدارة والمبيعات (قراءة فقط / للمعرفة)
CREATE OR REPLACE FUNCTION public.cocgo_area_price_history(p_limit integer DEFAULT 300)
 RETURNS TABLE(id uuid, area_key text, area text, governorate text, old_price numeric, new_price numeric,
               courier_name text, changed_by_name text, source text, order_number text, note text, changed_at timestamptz)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.cocgo_can_decide_return(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT h.id, h.area_key, h.area, h.governorate, h.old_price, h.new_price, c.full_name, p.full_name, h.source, o.order_number, h.note, h.changed_at
    FROM public.cocgo_area_price_changes h
    LEFT JOIN public.cocgo_couriers c ON c.id = h.courier_id
    LEFT JOIN public.profiles p ON p.id = h.changed_by
    LEFT JOIN public.orders o ON o.id = h.order_id
   ORDER BY h.changed_at DESC
   LIMIT greatest(1, least(coalesce(p_limit, 300), 2000));
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_area_price_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_area_price_history(integer) TO authenticated;

-- مبلغ الشحن للطلب العادي من شاشة التسليم
CREATE OR REPLACE FUNCTION public.cocgo_courier_set_fee(p_assignment_id uuid, p_fee numeric, p_note text DEFAULT NULL, p_no_fee boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_o record; v_box numeric; v_fee numeric; v_note text := nullif(btrim(p_note),'');
        v_area record; v_price numeric; v_key text; v_saved boolean := false;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  -- t755u: اقتراح قديم لطلب عادي (proposed) المندوب يحسمه بنفسه — مفيش موافقة مبيعات
  IF v.fee_status NOT IN ('pending_courier','rejected','proposed') THEN
    RAISE EXCEPTION 'مبلغ التوصيل ليس بانتظارك (الحالة: %)', v.fee_status;
  END IF;
  SELECT order_number, coalesce(delivery_fee,0) AS fee, created_by INTO v_o FROM public.orders WHERE id = v.order_id;
  v_box := public.cocgo_order_box_shipping(v.order_id);
  IF v_o.fee > 0 OR v_box > 0 OR coalesce(v.fee_is_box, false) THEN
    RAISE EXCEPTION 'فيه مبلغ توصيل مسجّل (% ج.م) — استخدم «تأكيد»', greatest(v_o.fee, v_box);
  END IF;
  IF coalesce(p_no_fee, false) THEN
    RAISE EXCEPTION 'مفيش «بدون مصاريف توصيل» — اكتب مبلغ الشحن حسب المنطقة';
  END IF;
  SELECT ar.area_key, ar.area, ar.governorate INTO v_area FROM public.cocgo_order_area(v.order_id) ar LIMIT 1;
  -- نفس مفتاح البحث اللي cocgo_my_orders / cocgo_my_routes بيستخدموه (cocgo_area_key(اسم المنطقة))
  v_key := public.cocgo_area_key(v_area.area);
  SELECT ap.price INTO v_price FROM public.cocgo_area_prices ap WHERE ap.area_key = v_key;
  IF v_price IS NOT NULL AND v_price > 0 THEN
    IF p_fee IS NULL OR abs(p_fee - v_price) > 0.009 THEN
      RAISE EXCEPTION 'مبلغ الشحن لازم يكون سعر المنطقة الحالي (% ج.م) — عدّل سعر المنطقة من «أسعار الشحن» لو اتغيّر', v_price;
    END IF;
    v_fee := v_price;
  ELSE
    IF coalesce(v_key,'') = '' OR coalesce(nullif(btrim(v_area.area),''),'غير محدد') = 'غير محدد' THEN
      RAISE EXCEPTION 'منطقة الطلب غير محددة — راجع المبيعات';
    END IF;
    IF p_fee IS NULL OR p_fee <= 0 OR p_fee >= 5000 THEN
      RAISE EXCEPTION 'منطقة «%» ملهاش سعر شحن — اكتب سعر الشحن للمنطقة (أكبر من صفر)', coalesce(v_area.area, 'غير محدد');
    END IF;
    PERFORM public._cocgo_save_area_price(v.courier_id, v_key, v_area.area, v_area.governorate, p_fee, 'delivery_screen', v_note, v.id, v.order_id);
    v_fee := p_fee;
    v_saved := true;
  END IF;
  UPDATE public.cocgo_assignments
     SET fee_status = 'confirmed', fee_is_box = false, fee_base = 0, fee_proposed = v_fee,
         fee_note = coalesce(v_note, CASE WHEN v.fee_status IN ('rejected','proposed') THEN v.fee_note END),
         fee_courier_at = now(), fee_courier_entered = true,
         fee_review = NULL, fee_reviewed_by = NULL, fee_reviewed_at = NULL, fee_review_note = NULL, updated_at = now()
   WHERE id = v.id RETURNING * INTO v;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'fee_courier_entered',
    jsonb_build_object('fee', v_fee, 'area', v_area.area, 'registered_price', v_fee, 'area_price_saved_now', v_saved, 'note', v_note));
  RETURN jsonb_build_object('ok', true, 'fee_status', 'confirmed', 'fee', v_fee, 'review', NULL, 'area_price_saved', v_saved);
END $function$;
REVOKE ALL ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_courier_set_fee(uuid, numeric, text, boolean) TO authenticated;
