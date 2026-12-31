-- Store the prepaid deposit method on the order instead of only inside collection_note.
-- Backfill only when the note names exactly one known method.
-- Apply on rehearsal only until the production plan is approved.

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS deposit_method text;

UPDATE public.orders
   SET deposit_method = CASE
     WHEN collection_note LIKE '%فودافون كاش%' AND collection_note NOT LIKE '%إنستاباي%' AND collection_note NOT LIKE '%تحويل بنكي%' AND collection_note NOT LIKE '%نقدي في الشركة%' THEN 'vodafone_cash'
     WHEN collection_note LIKE '%إنستاباي%' AND collection_note NOT LIKE '%فودافون كاش%' AND collection_note NOT LIKE '%تحويل بنكي%' AND collection_note NOT LIKE '%نقدي في الشركة%' THEN 'instapay'
     WHEN collection_note LIKE '%تحويل بنكي%' AND collection_note NOT LIKE '%فودافون كاش%' AND collection_note NOT LIKE '%إنستاباي%' AND collection_note NOT LIKE '%نقدي في الشركة%' THEN 'bank_transfer'
     WHEN collection_note LIKE '%نقدي في الشركة%' AND collection_note NOT LIKE '%فودافون كاش%' AND collection_note NOT LIKE '%إنستاباي%' AND collection_note NOT LIKE '%تحويل بنكي%' THEN 'cash_office'
     ELSE deposit_method
   END
 WHERE deposit_method IS NULL
   AND collection_note IS NOT NULL
   AND (
     (collection_note LIKE '%فودافون كاش%')::int
     + (collection_note LIKE '%إنستاباي%')::int
     + (collection_note LIKE '%تحويل بنكي%')::int
     + (collection_note LIKE '%نقدي في الشركة%')::int
   ) = 1;

CREATE OR REPLACE FUNCTION public.order_set_prepaid_deposit(p_order_id uuid, p_amount numeric, p_method text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); o public.orders; v_label text; v_line text; v_exp numeric;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'سجّل الدخول أولاً' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;

  IF NOT (public.has_any_role(v_uid, ARRAY['general_manager','executive_manager','sales_manager','accountant','warehouse_supervisor']::public.app_role[])
          OR (public.has_role(v_uid, 'sales_moderator'::public.app_role) AND o.created_by = v_uid)) THEN
    RAISE EXCEPTION 'ليس لديك صلاحية تسجيل عربون على هذا الطلب' USING ERRCODE = '42501';
  END IF;

  IF o.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'العربون يتسجّل قبل التسليم فقط (حالة الطلب: %)', o.status;
  END IF;
  IF o.collection_status = 'collected' THEN RAISE EXCEPTION 'الطلب محصَّل بالفعل'; END IF;
  IF EXISTS (SELECT 1 FROM public.cocgo_assignments a WHERE a.order_id = o.id AND a.status = 'delivered') THEN
    RAISE EXCEPTION 'المندوب سجّل تسليم الطلب — العربون يتسجّل قبل التسليم فقط';
  END IF;
  IF o.collection_method = 'mixed_payment' THEN
    RAISE EXCEPTION 'الطلب عليه توزيع تحصيل مختلط — عدّل العربون من «ضبط التحصيل»';
  END IF;

  IF p_amount IS NULL OR p_amount < 0 THEN RAISE EXCEPTION 'مبلغ العربون مطلوب'; END IF;
  IF p_amount > coalesce(o.total,0) + 0.01 THEN
    RAISE EXCEPTION 'العربون (%) أكبر من إجمالي الطلب (%)', p_amount, coalesce(o.total,0);
  END IF;
  v_label := CASE p_method WHEN 'vodafone_cash' THEN 'فودافون كاش' WHEN 'instapay' THEN 'إنستاباي'
                           WHEN 'bank_transfer' THEN 'تحويل بنكي' WHEN 'cash_office' THEN 'نقدي في الشركة'
                           WHEN 'other' THEN 'أخرى' END;
  IF v_label IS NULL THEN RAISE EXCEPTION 'طريقة دفع العربون غير معروفة'; END IF;
  IF p_method = 'other' AND nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة لطريقة «أخرى»'; END IF;

  v_line := CASE WHEN p_amount = 0 THEN 'إلغاء العربون' ELSE 'عربون مقدّم ' || trim(to_char(p_amount, 'FM999999990.##')) || ' ج.م — ' || v_label END
            || coalesce(' — ' || nullif(btrim(p_note),''), '');

  UPDATE public.orders
     SET deposit_amount = p_amount,
         deposit_method = CASE WHEN p_amount = 0 THEN NULL ELSE p_method END,
         collection_note = left(coalesce(nullif(collection_note,'') || ' | ', '') || v_line, 1000),
         collection_updated_at = now(), collection_updated_by = v_uid
   WHERE id = o.id;

  INSERT INTO public.order_payment_breakdown_audit(order_id, old_collection_method, new_collection_method,
         old_deposit_amount, new_deposit_amount, note, changed_by)
  VALUES (o.id, o.collection_method, o.collection_method, coalesce(o.deposit_amount,0), p_amount,
          'order_set_prepaid_deposit: ' || v_line, v_uid);

  v_exp := public.cocgo_expected_amount(o.id);
  RETURN jsonb_build_object('ok', true, 'deposit_amount', p_amount, 'method', p_method,
                            'total', o.total, 'remaining_due', v_exp);
END
$function$;
