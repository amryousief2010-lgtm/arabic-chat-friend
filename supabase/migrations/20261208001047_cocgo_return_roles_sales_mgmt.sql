-- cocgo: قرار «مرتجع» من المندوب وإشعاره للمبيعات والإدارة فقط (م. عمرو t716s3485):
-- المدير العام، المدير التنفيذي، sales_manager، marketing_sales_manager، sales_moderator.
-- مستبعد: مسؤول المخزن، أمين مخزن العجوزة، المحاسب. قرار مبلغ التوصيل (cocgo_can_decide_fee) لا يتغير.

CREATE OR REPLACE FUNCTION public._cocgo_return_decider_roles()
RETURNS public.app_role[] LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $r$
  SELECT ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager','sales_moderator']::public.app_role[];
$r$;

CREATE OR REPLACE FUNCTION public.cocgo_can_decide_return(_uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $r$
  SELECT _uid IS NOT NULL AND public.has_any_role(_uid, public._cocgo_return_decider_roles());
$r$;

CREATE OR REPLACE FUNCTION public.cocgo_decide_return(p_assignment_id uuid, p_decision text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_o record; v_stamp text; v_courier_user uuid;
BEGIN
  IF NOT public.cocgo_can_decide_return(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح — قرار المرتجع للمبيعات' USING ERRCODE = '42501'; END IF;
  IF p_decision NOT IN ('confirm','reject') THEN RAISE EXCEPTION 'قرار غير معروف'; END IF;
  SELECT * INTO v FROM public.cocgo_assignments WHERE id = p_assignment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الإسناد غير موجود'; END IF;
  IF v.return_status IS DISTINCT FROM 'pending_sales' THEN RAISE EXCEPTION 'لا يوجد طلب مرتجع بانتظار المبيعات'; END IF;
  SELECT id, order_number, status, notes INTO v_o FROM public.orders WHERE id = v.order_id FOR UPDATE;
  SELECT user_id INTO v_courier_user FROM public.cocgo_couriers WHERE id = v.courier_id;
  v_stamp := to_char(now() AT TIME ZONE 'Africa/Cairo', 'DD/MM/YYYY HH24:MI');

  IF p_decision = 'confirm' THEN
    -- same path as sales changing the status in «الطلبات»: UPDATE orders.status='cancelled' → stock trigger returns dispatched stock
    UPDATE public.orders
       SET status = 'cancelled',
           notes = coalesce(notes || E'\n', '') || '[مرتجع - ' || v_stamp || '] المندوب الخاص: ' || coalesce(v.return_note,'')
                   || coalesce(' — أكدته المبيعات: ' || nullif(btrim(p_note),''), ''),
           update_status_marker = 'cancelled', update_status_updated_at = now(), update_status_updated_by = auth.uid()
     WHERE id = v.order_id AND status IS DISTINCT FROM 'cancelled';
    UPDATE public.cocgo_assignments SET return_status = 'confirmed', status = 'cancelled', closed_at = now(),
           return_decided_by = auth.uid(), return_decided_at = now(), return_decision_note = nullif(btrim(p_note),''), updated_at = now()
     WHERE id = v.id;
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'return_confirmed', jsonb_build_object('note', p_note));
    INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
    VALUES ('✅ المبيعات أكدت المرتجع', 'الطلب ' || coalesce(v_o.order_number,'') || ' أصبح «مرتجع»' || coalesce(' — ' || nullif(btrim(p_note),''), ''),
            'cocgo_return_decision', v.order_id, v_courier_user);
  ELSE
    IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب سبب الرفض'; END IF;
    -- order stays as it is (pending); assignment goes back to Kimo in the same state it had
    UPDATE public.cocgo_assignments SET return_status = 'rejected', outcome_code = NULL,
           return_decided_by = auth.uid(), return_decided_at = now(), return_decision_note = btrim(p_note), updated_at = now()
     WHERE id = v.id;
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'return_rejected', jsonb_build_object('note', p_note));
    INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
    VALUES ('↩️ المبيعات رفضت المرتجع', 'الطلب ' || coalesce(v_o.order_number,'') || ' رجع لك — السبب: ' || btrim(p_note),
            'cocgo_return_decision', v.order_id, v_courier_user);
  END IF;
  RETURN jsonb_build_object('ok', true, 'decision', p_decision);
END $function$;

CREATE OR REPLACE FUNCTION public.cocgo_sales_return_queue()
 RETURNS TABLE(order_id uuid, order_number text, assignment_id uuid, courier_name text, return_note text, requested_at timestamp with time zone, order_status text, area text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.cocgo_can_decide_return(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT o.id, o.order_number, a.id, c.full_name, a.return_note, a.return_requested_at, o.status, ar.area
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    JOIN public.cocgo_couriers c ON c.id = a.courier_id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
   WHERE a.return_status = 'pending_sales'
   ORDER BY a.return_requested_at DESC NULLS LAST;
END $function$;

CREATE OR REPLACE FUNCTION public.cocgo_set_status(p_assignment_id uuid, p_code text, p_note text DEFAULT NULL::text, p_until date DEFAULT NULL::date, p_amount_collected numeric DEFAULT NULL::numeric, p_payment_method text DEFAULT 'cash'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.cocgo_assignments; v_opt public.cocgo_status_options; v_res jsonb; v_o record;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  SELECT * INTO v_opt FROM public.cocgo_status_options WHERE code = p_code AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'حالة غير معروفة'; END IF;
  IF v.status NOT IN ('out_for_delivery','postponed') THEN RAISE EXCEPTION 'اضغط «بدء التوصيل» أولاً'; END IF;
  IF v.return_status = 'pending_sales' THEN RAISE EXCEPTION 'المرتجع بانتظار تأكيد المبيعات'; END IF;
  SELECT id, order_number, status INTO v_o FROM public.orders WHERE id = v.order_id FOR UPDATE;

  IF v_opt.assignment_status = 'delivered' THEN
    v_res := public.cocgo_mark_delivered(p_assignment_id, p_amount_collected, p_payment_method, p_note, NULL);

  ELSIF v_opt.assignment_status = 'postponed' THEN
    IF v_opt.requires_date_or_note AND p_until IS NULL AND nullif(btrim(p_note),'') IS NULL THEN
      RAISE EXCEPTION 'اكتب الموعد الجديد أو ملاحظة';
    END IF;
    UPDATE public.cocgo_assignments SET status = 'postponed', reason = coalesce(nullif(btrim(p_note),''), v_opt.label),
           postponed_until = p_until, updated_at = now() WHERE id = v.id;
    UPDATE public.orders SET status = 'pending', update_status_marker = 'cocgo', update_status_updated_at = now(),
           update_status_updated_by = auth.uid()
     WHERE id = v.order_id AND status IS DISTINCT FROM 'pending' AND status NOT IN ('delivered','cancelled');
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'postponed',
            jsonb_build_object('outcome', p_code, 'reason', p_note, 'until', p_until, 'order_status', 'pending'));
    v_res := jsonb_build_object('ok', true, 'status', 'postponed', 'order_status', 'pending');

  ELSIF v_opt.needs_sales_confirm THEN
    -- return request: order + stock untouched until sales confirms
    IF v_opt.requires_note AND nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة'; END IF;
    UPDATE public.cocgo_assignments SET return_status = 'pending_sales', return_note = btrim(p_note), return_requested_at = now(),
           return_decided_by = NULL, return_decided_at = NULL, return_decision_note = NULL, updated_at = now()
     WHERE id = v.id;
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'return_requested',
            jsonb_build_object('outcome', p_code, 'reason', p_note, 'order_status', v_o.status));
    PERFORM public._cocgo_notify_roles(public._cocgo_return_decider_roles(),
      '🛵 مرتجع من المندوب — بانتظار تأكيد المبيعات',
      'الطلب ' || coalesce(v_o.order_number,'') || ' — المندوب سجّل «' || v_opt.label || '» — ' || btrim(p_note)
        || '. الطلب لسه زي ما هو لحد ما المبيعات تأكد أو ترفض: الطلبات ← اقتراحات المندوب الخاص',
      'cocgo_return_requested', v.order_id);
    v_res := jsonb_build_object('ok', true, 'status', v.status, 'return_status', 'pending_sales', 'order_status', v_o.status);

  ELSE -- legacy: direct cancel of the order (not used by the current options)
    IF v_opt.requires_note AND nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة'; END IF;
    UPDATE public.cocgo_assignments SET status = 'cancelled', reason = btrim(p_note), closed_at = now(), updated_at = now() WHERE id = v.id;
    UPDATE public.orders SET status = 'cancelled' WHERE id = v.order_id AND status IS DISTINCT FROM 'cancelled';
    v_res := jsonb_build_object('ok', true, 'status', 'cancelled', 'order_cancelled', true);
  END IF;

  UPDATE public.cocgo_assignments SET outcome_code = p_code WHERE id = v.id;

  IF v_opt.assignment_status = 'postponed' THEN
    PERFORM public._cocgo_notify_roles(ARRAY['sales_manager','marketing_sales_manager']::public.app_role[],
      '🛵 المندوب الخاص: ' || v_opt.label,
      'الطلب ' || coalesce(v_o.order_number,'') || ' — المندوب سجّل «' || v_opt.label || '»'
        || coalesce(' — ' || nullif(btrim(p_note),''), '') || coalesce(' — موعد جديد ' || to_char(p_until, 'DD/MM/YYYY'), ''),
      'cocgo_courier_status', v.order_id);
  END IF;
  RETURN v_res || jsonb_build_object('outcome', p_code, 'outcome_label', v_opt.label);
END $function$;

DROP FUNCTION IF EXISTS public._cocgo_fee_decider_roles();

REVOKE ALL ON FUNCTION public._cocgo_return_decider_roles(), public.cocgo_can_decide_return(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_can_decide_return(uuid) TO authenticated;
