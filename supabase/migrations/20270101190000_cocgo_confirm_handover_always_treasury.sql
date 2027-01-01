-- cocgo: accountant confirmation of a private-courier cash handover always
-- posts the received amount into main_warehouse_treasury_txns.
-- p_post_treasury is kept for signature compatibility and ignored.
-- A received amount of 0 or less is rejected: reject the handover or enter
-- the amount actually received.
-- Approvers stay cocgo_is_cash_approver (accountant, financial_manager,
-- main_treasury_approver, general_manager). SECURITY DEFINER and grants unchanged.

CREATE OR REPLACE FUNCTION public.cocgo_confirm_handover(p_handover_id uuid, p_received_amount numeric, p_note text DEFAULT NULL::text, p_post_treasury boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_h public.cocgo_handovers; v_var numeric; v_txn uuid; v_name text; v_cuser uuid;
BEGIN
  -- Signature compatibility: posting is no longer optional.
  PERFORM p_post_treasury;

  IF NOT public.cocgo_is_cash_approver(auth.uid()) THEN
    RAISE EXCEPTION 'تأكيد استلام النقدية للمحاسب أو المدير المالي فقط' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_h FROM public.cocgo_handovers WHERE id = p_handover_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'التسليم غير موجود'; END IF;
  IF v_h.status = 'confirmed' THEN RETURN jsonb_build_object('ok', true, 'idempotent', true); END IF;
  IF v_h.status <> 'pending' THEN RAISE EXCEPTION 'التسليم ليس بانتظار التأكيد (الحالة: %)', v_h.status; END IF;
  IF p_received_amount IS NULL THEN RAISE EXCEPTION 'المبلغ المستلم مطلوب'; END IF;
  IF p_received_amount <= 0 THEN
    RAISE EXCEPTION 'لا يمكن تأكيد توريد بمبلغ صفر — ارفض التوريد أو اكتب المبلغ المستلم فعلاً';
  END IF;
  v_var := p_received_amount - v_h.expected_cash;
  IF abs(v_var) > 0.01 AND nullif(btrim(p_note),'') IS NULL THEN
    RAISE EXCEPTION 'يوجد فرق % ج.م عن المستحق — اكتب ملاحظة', v_var;
  END IF;

  UPDATE public.orders o
     SET collection_status = 'collected', collected_by = auth.uid(), collected_at = now(),
         collection_method = CASE l.payment_method WHEN 'cash' THEN 'cash_courier' WHEN 'vodafone_cash' THEN 'vodafone_cash'
                               WHEN 'instapay' THEN 'instapay' WHEN 'prepaid' THEN 'prepaid' ELSE 'none' END,
         courier_cash_due = l.amount_collected, payment_status = 'paid',
         collection_updated_at = now(), collection_updated_by = auth.uid(),
         collection_note = coalesce(o.collection_note || ' | ', '') || 'cocgo تسليم ' || left(p_handover_id::text, 8)
    FROM public.cocgo_handover_lines l
   WHERE l.handover_id = p_handover_id AND l.order_id = o.id;

  IF p_received_amount > 0 THEN
    SELECT id INTO v_txn
      FROM public.main_warehouse_treasury_txns
     WHERE reference = 'cocgo:' || p_handover_id::text
     ORDER BY created_at
     LIMIT 1;
    IF v_txn IS NULL THEN
      SELECT full_name INTO v_name FROM public.cocgo_couriers WHERE id = v_h.courier_id;
      INSERT INTO public.main_warehouse_treasury_txns(direction, category, amount, reference, notes, performed_by,
             performed_at, status, courier_name, approved_by, approved_at)
      VALUES ('in', 'courier_deposit', p_received_amount, 'cocgo:' || p_handover_id::text,
              'توريد مندوب cocgo' || coalesce(' — ' || nullif(btrim(p_note),''), ''), auth.uid(), now(), 'posted',
              v_name, auth.uid(), now())
      RETURNING id INTO v_txn;
    END IF;
  END IF;

  UPDATE public.cocgo_handovers SET status = 'confirmed', received_amount = p_received_amount, variance = v_var,
         confirmed_by = auth.uid(), confirmed_at = now(), confirm_note = nullif(btrim(p_note),''), treasury_txn_id = v_txn
   WHERE id = p_handover_id;
  PERFORM public._cocgo_log(NULL, NULL, v_h.courier_id, 'handover_confirmed',
    jsonb_build_object('handover_id', p_handover_id, 'received', p_received_amount, 'variance', v_var, 'treasury_txn', v_txn));
  SELECT user_id INTO v_cuser FROM public.cocgo_couriers WHERE id = v_h.courier_id;
  INSERT INTO public.notifications(title, description, type, target_user_id)
  VALUES ('✅ المحاسب أكّد استلام النقدية', 'المستلم ' || p_received_amount || ' ج.م' ||
          CASE WHEN abs(v_var) > 0.01 THEN ' (فرق ' || v_var || ' ج.م)' ELSE '' END || coalesce(' — ' || nullif(btrim(p_note),''), ''),
          'cocgo_handover_confirmed', v_cuser);
  RETURN jsonb_build_object('ok', true, 'handover_id', p_handover_id, 'received', p_received_amount,
                            'expected', v_h.expected_cash, 'variance', v_var, 'treasury_txn_id', v_txn);
END $function$;

REVOKE ALL ON FUNCTION public.cocgo_confirm_handover(uuid, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_confirm_handover(uuid, numeric, text, boolean) TO authenticated;
