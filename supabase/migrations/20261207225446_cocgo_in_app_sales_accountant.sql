-- cocgo: /go is for the private courier only; sales and the accountant work inside coceg.
--  * sales queue (fee proposals + box higher-fee) for the orders list «الطلبات»
--  * courier progress / cash state per order (badge)
--  * accountant handover list + notify accountants when the courier declares cash
--  * notifications: cocgo_* types become informational for the bell (no «يتطلب رد فوري»)

-- 1) notifications to a set of roles
CREATE OR REPLACE FUNCTION public._cocgo_notify_roles(p_roles public.app_role[], p_title text, p_desc text, p_type text, p_order uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $f$
  INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
  SELECT p_title, p_desc, p_type, p_order, ur.user_id
    FROM (SELECT DISTINCT user_id FROM public.user_roles WHERE role = ANY (p_roles)) ur;
$f$;
REVOKE ALL ON FUNCTION public._cocgo_notify_roles(public.app_role[], text, text, text, uuid) FROM PUBLIC, anon, authenticated;

-- 2) courier declares cash -> accountants are told inside coceg
CREATE OR REPLACE FUNCTION public.cocgo_declare_handover(p_declared_amount numeric, p_note text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_c uuid := public.cocgo_current_courier(); v_id uuid; v_cash numeric; v_ship numeric; v_n int; v_name text;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  IF p_declared_amount IS NULL OR p_declared_amount < 0 THEN RAISE EXCEPTION 'المبلغ المسلَّم مطلوب'; END IF;
  IF EXISTS (SELECT 1 FROM public.cocgo_handovers WHERE courier_id = v_c AND status = 'pending') THEN
    RAISE EXCEPTION 'يوجد تسليم نقدية بانتظار تأكيد المحاسب';
  END IF;
  INSERT INTO public.cocgo_handovers(courier_id, declared_amount, declared_by, declare_note)
  VALUES (v_c, p_declared_amount, auth.uid(), nullif(btrim(p_note),'')) RETURNING id INTO v_id;

  INSERT INTO public.cocgo_handover_lines(handover_id, assignment_id, order_id, payment_method, amount_collected, shipping_kept)
  SELECT v_id, a.id, a.order_id, a.payment_method,
         CASE WHEN a.payment_method = 'cash' THEN coalesce(a.amount_collected,0) ELSE 0 END,
         coalesce(f.shipping_fee_kept,0)
    FROM public.cocgo_assignments a LEFT JOIN public.cocgo_fee_entries f ON f.assignment_id = a.id
   WHERE a.courier_id = v_c AND a.status = 'delivered' AND a.handover_id IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN RAISE EXCEPTION 'لا توجد طلبات مسلَّمة لم تُورَّد'; END IF;

  UPDATE public.cocgo_assignments a SET handover_id = v_id, updated_at = now()
    FROM public.cocgo_handover_lines l WHERE l.handover_id = v_id AND l.assignment_id = a.id;

  SELECT sum(amount_collected), sum(shipping_kept) INTO v_cash, v_ship FROM public.cocgo_handover_lines WHERE handover_id = v_id;
  UPDATE public.cocgo_handovers SET cash_collected = v_cash, shipping_kept = v_ship, expected_cash = v_cash - v_ship WHERE id = v_id;
  PERFORM public._cocgo_log(NULL, NULL, v_c, 'handover_declared',
    jsonb_build_object('handover_id', v_id, 'declared', p_declared_amount, 'expected', v_cash - v_ship, 'orders', v_n));
  SELECT full_name INTO v_name FROM public.cocgo_couriers WHERE id = v_c;
  PERFORM public._cocgo_notify_roles(ARRAY['accountant','financial_manager','main_treasury_approver']::public.app_role[],
    '💵 توريد نقدية من المندوب الخاص',
    'المندوب ' || coalesce(v_name,'') || ' سلّم ' || p_declared_amount || ' ج.م عن ' || v_n || ' طلب — المستحق ' || (v_cash - v_ship)
      || ' ج.م. التأكيد من: تقرير التحصيل ← توريدات المندوب الخاص (cocgo)',
    'cocgo_handover_declared', NULL);
  RETURN jsonb_build_object('ok', true, 'handover_id', v_id, 'orders', v_n, 'cash_collected', v_cash,
                            'shipping_kept', v_ship, 'expected_cash', v_cash - v_ship, 'declared', p_declared_amount);
END $function$;

-- 3) accountant confirms / rejects -> the courier is told in /go (notification targeted to him)
CREATE OR REPLACE FUNCTION public.cocgo_confirm_handover(p_handover_id uuid, p_received_amount numeric, p_note text DEFAULT NULL::text, p_post_treasury boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_h public.cocgo_handovers; v_var numeric; v_txn uuid; v_name text; v_cuser uuid;
BEGIN
  IF NOT public.cocgo_is_cash_approver(auth.uid()) THEN
    RAISE EXCEPTION 'تأكيد استلام النقدية للمحاسب أو المدير المالي فقط' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_h FROM public.cocgo_handovers WHERE id = p_handover_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'التسليم غير موجود'; END IF;
  IF v_h.status = 'confirmed' THEN RETURN jsonb_build_object('ok', true, 'idempotent', true); END IF;
  IF v_h.status <> 'pending' THEN RAISE EXCEPTION 'التسليم ليس بانتظار التأكيد (الحالة: %)', v_h.status; END IF;
  IF p_received_amount IS NULL OR p_received_amount < 0 THEN RAISE EXCEPTION 'المبلغ المستلم مطلوب'; END IF;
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

  IF p_post_treasury AND p_received_amount > 0 THEN
    SELECT full_name INTO v_name FROM public.cocgo_couriers WHERE id = v_h.courier_id;
    INSERT INTO public.main_warehouse_treasury_txns(direction, category, amount, reference, notes, performed_by,
           performed_at, status, courier_name, approved_by, approved_at)
    VALUES ('in', 'courier_deposit', p_received_amount, 'cocgo:' || p_handover_id::text,
            'توريد مندوب cocgo' || coalesce(' — ' || nullif(btrim(p_note),''), ''), auth.uid(), now(), 'posted',
            v_name, auth.uid(), now())
    RETURNING id INTO v_txn;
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

CREATE OR REPLACE FUNCTION public.cocgo_reject_handover(p_handover_id uuid, p_reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_h public.cocgo_handovers; v_cuser uuid;
BEGIN
  IF NOT public.cocgo_is_cash_approver(auth.uid()) THEN
    RAISE EXCEPTION 'رفض التسليم للمحاسب أو المدير المالي فقط' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'سبب الرفض مطلوب'; END IF;
  SELECT * INTO v_h FROM public.cocgo_handovers WHERE id = p_handover_id FOR UPDATE;
  IF NOT FOUND OR v_h.status <> 'pending' THEN RAISE EXCEPTION 'التسليم ليس بانتظار التأكيد'; END IF;
  UPDATE public.cocgo_handovers SET status = 'rejected', rejection_reason = btrim(p_reason),
         confirmed_by = auth.uid(), confirmed_at = now() WHERE id = p_handover_id;
  UPDATE public.cocgo_assignments SET handover_id = NULL, updated_at = now() WHERE handover_id = p_handover_id;
  PERFORM public._cocgo_log(NULL, NULL, v_h.courier_id, 'handover_rejected',
    jsonb_build_object('handover_id', p_handover_id, 'reason', p_reason));
  SELECT user_id INTO v_cuser FROM public.cocgo_couriers WHERE id = v_h.courier_id;
  INSERT INTO public.notifications(title, description, type, target_user_id)
  VALUES ('↩️ المحاسب رفض توريد النقدية', 'السبب: ' || btrim(p_reason) || ' — راجع المبلغ وأعد التوريد', 'cocgo_handover_rejected', v_cuser);
  RETURN jsonb_build_object('ok', true, 'status', 'rejected');
END $function$;

-- 4) courier state of an order (for coceg badges)
CREATE OR REPLACE FUNCTION public._cocgo_courier_state(p_a public.cocgo_assignments)
RETURNS TABLE(courier_state text, courier_state_label text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT s.k,
    CASE s.k WHEN 'assigned' THEN 'مسند للمندوب'
             WHEN 'out_for_delivery' THEN 'المندوب في الطريق'
             WHEN 'postponed' THEN 'مؤجل عند المندوب'
             WHEN 'cancel_requested' THEN 'المندوب أبلغ: لم يُسلَّم'
             WHEN 'returned' THEN 'مرتجع مع المندوب'
             WHEN 'delivered_cash_with_courier' THEN 'تم التوصيل — النقدية مع المندوب'
             WHEN 'delivered_handover_pending' THEN 'تم التوصيل — توريد بانتظار المحاسب'
             WHEN 'collected' THEN 'تم التحصيل — المحاسب أكّد الاستلام'
             ELSE NULL END
  FROM (SELECT CASE
      WHEN p_a.status = 'assigned' THEN 'assigned'
      WHEN p_a.status = 'out_for_delivery' THEN 'out_for_delivery'
      WHEN p_a.status = 'postponed' THEN 'postponed'
      WHEN p_a.status = 'cancelled' THEN 'cancel_requested'
      WHEN p_a.status = 'returned' THEN 'returned'
      WHEN p_a.status = 'delivered' THEN
        CASE WHEN p_a.handover_id IS NULL THEN 'delivered_cash_with_courier'
             WHEN (SELECT h.status FROM public.cocgo_handovers h WHERE h.id = p_a.handover_id) = 'confirmed' THEN 'collected'
             ELSE 'delivered_handover_pending' END
      ELSE NULL END AS k) s;
$f$;
REVOKE ALL ON FUNCTION public._cocgo_courier_state(public.cocgo_assignments) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.cocgo_order_fee_badges(uuid[]);
CREATE FUNCTION public.cocgo_order_fee_badges(p_order_ids uuid[])
RETURNS TABLE(order_id uuid, assignment_id uuid, courier_name text, assignment_status text, fee_status text, badge text, tone text,
              fee_is_box boolean, fee_base numeric, fee_proposed numeric, difference numeric, fee_note text, fee_decision_note text,
              can_decide boolean, courier_state text, courier_state_label text)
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
    v_can AND a.status IN ('assigned','out_for_delivery','postponed') AND a.fee_status IN ('proposed','box_higher_proposed'),
    st.courier_state, st.courier_state_label
  FROM public.cocgo_assignments a JOIN public.cocgo_couriers c ON c.id = a.courier_id
  LEFT JOIN LATERAL public._cocgo_courier_state(a) st ON true
  WHERE a.order_id = ANY(p_order_ids) AND a.status <> 'unassigned'
  ORDER BY a.order_id, a.created_at DESC;
END $f$;

-- 5) sales queue: proposals waiting for a sales decision (orders list «اقتراحات المندوب»)
CREATE OR REPLACE FUNCTION public.cocgo_sales_fee_queue()
RETURNS TABLE(order_id uuid, order_number text, assignment_id uuid, courier_name text, fee_status text, badge text,
              fee_is_box boolean, fee_base numeric, fee_proposed numeric, difference numeric, fee_note text,
              courier_at timestamptz, area text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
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
END $f$;

-- 6) accountant: cocgo handovers (تقرير التحصيل)
CREATE OR REPLACE FUNCTION public.cocgo_staff_handovers(p_status text DEFAULT NULL)
RETURNS TABLE(handover_id uuid, courier_name text, status text, declared_amount numeric, cash_collected numeric, shipping_kept numeric,
              expected_cash numeric, received_amount numeric, variance numeric, orders_count int, order_numbers text,
              declared_at timestamptz, declare_note text, confirmed_at timestamptz, confirm_note text, rejection_reason text,
              posted_to_treasury boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF NOT (public.cocgo_is_cash_approver(auth.uid()) OR public.cocgo_is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT h.id, c.full_name, h.status, h.declared_amount, h.cash_collected, h.shipping_kept, h.expected_cash, h.received_amount,
         h.variance, (SELECT count(*)::int FROM public.cocgo_handover_lines l WHERE l.handover_id = h.id),
         (SELECT string_agg(o.order_number, '، ' ORDER BY o.order_number) FROM public.cocgo_handover_lines l
            JOIN public.orders o ON o.id = l.order_id WHERE l.handover_id = h.id),
         h.declared_at, h.declare_note, h.confirmed_at, h.confirm_note, h.rejection_reason, h.treasury_txn_id IS NOT NULL
    FROM public.cocgo_handovers h JOIN public.cocgo_couriers c ON c.id = h.courier_id
   WHERE p_status IS NULL OR h.status = p_status
   ORDER BY (h.status = 'pending') DESC, h.declared_at DESC
   LIMIT 200;
END $f$;

-- 7) courier's own cocgo notifications (shown in /go «حسابي»)
CREATE OR REPLACE FUNCTION public.cocgo_my_notifications()
RETURNS TABLE(id uuid, title text, description text, type text, is_read boolean, created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذه النافذة للمندوب الخاص فقط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT n.id, n.title, n.description, n.type, coalesce(n.is_read,false), n.created_at
    FROM public.notifications n WHERE n.target_user_id = auth.uid() AND n.type LIKE 'cocgo%'
   ORDER BY n.created_at DESC LIMIT 30;
END $f$;

REVOKE ALL ON FUNCTION public.cocgo_order_fee_badges(uuid[]), public.cocgo_sales_fee_queue(), public.cocgo_staff_handovers(text),
  public.cocgo_my_notifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_order_fee_badges(uuid[]), public.cocgo_sales_fee_queue(), public.cocgo_staff_handovers(text),
  public.cocgo_my_notifications() TO authenticated;
