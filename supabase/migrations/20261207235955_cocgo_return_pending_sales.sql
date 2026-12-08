-- cocgo: «مرتجع» من المندوب يستنى تأكيد المبيعات (م. عمرو — كارت t715s3471):
--   Kimo picks «مرتجع» (note required) → assignment gets return_status='pending_sales'; orders.status and stock unchanged.
--   Sales (same roles as cocgo_can_decide_fee) → «تأكيد المرتجع»: orders.status='cancelled' via the normal UPDATE (stock trigger runs
--   exactly as when sales cancels) + note in orders.notes. «رفض» (note required): order stays pending, assignment goes back to Kimo.
--   Sales notified on request; Kimo notified on decision. Config: cocgo_status_options.needs_sales_confirm.

ALTER TABLE public.cocgo_status_options ADD COLUMN IF NOT EXISTS needs_sales_confirm boolean NOT NULL DEFAULT false;
UPDATE public.cocgo_status_options SET needs_sales_confirm = true WHERE code = 'cancelled';

ALTER TABLE public.cocgo_assignments
  ADD COLUMN IF NOT EXISTS return_status text,
  ADD COLUMN IF NOT EXISTS return_note text,
  ADD COLUMN IF NOT EXISTS return_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS return_decided_by uuid,
  ADD COLUMN IF NOT EXISTS return_decided_at timestamptz,
  ADD COLUMN IF NOT EXISTS return_decision_note text;
ALTER TABLE public.cocgo_assignments DROP CONSTRAINT IF EXISTS cocgo_assignments_return_status_chk;
ALTER TABLE public.cocgo_assignments ADD CONSTRAINT cocgo_assignments_return_status_chk
  CHECK (return_status IS NULL OR return_status IN ('pending_sales','confirmed','rejected'));

-- roles that get the "return request" notification = roles allowed to decide
CREATE OR REPLACE FUNCTION public._cocgo_fee_decider_roles()
RETURNS public.app_role[] LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $f$
  SELECT ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager','warehouse_supervisor',
               'agouza_warehouse_keeper','sales_moderator']::public.app_role[];
$f$;

-- 1) courier dropdown: cancelled + needs_sales_confirm → request only
CREATE OR REPLACE FUNCTION public.cocgo_set_status(p_assignment_id uuid, p_code text, p_note text DEFAULT NULL,
       p_until date DEFAULT NULL, p_amount_collected numeric DEFAULT NULL, p_payment_method text DEFAULT 'cash')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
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
    PERFORM public._cocgo_notify_roles(public._cocgo_fee_decider_roles(),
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
END $f$;

-- 2) sales decision
CREATE OR REPLACE FUNCTION public.cocgo_decide_return(p_assignment_id uuid, p_decision text, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_assignments; v_o record; v_stamp text; v_courier_user uuid;
BEGIN
  IF NOT public.cocgo_can_decide_fee(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح — قرار المرتجع للمبيعات' USING ERRCODE = '42501'; END IF;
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
END $f$;

-- 3) sales panel queue
CREATE OR REPLACE FUNCTION public.cocgo_sales_return_queue()
RETURNS TABLE(order_id uuid, order_number text, assignment_id uuid, courier_name text, return_note text,
              requested_at timestamptz, order_status text, area text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF NOT public.cocgo_can_decide_fee(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT o.id, o.order_number, a.id, c.full_name, a.return_note, a.return_requested_at, o.status, ar.area
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    JOIN public.cocgo_couriers c ON c.id = a.courier_id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
   WHERE a.return_status = 'pending_sales'
   ORDER BY a.return_requested_at DESC NULLS LAST;
END $f$;

-- 4) badge
CREATE OR REPLACE FUNCTION public._cocgo_courier_state(p_a public.cocgo_assignments)
RETURNS TABLE(courier_state text, courier_state_label text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT s.k,
    CASE s.k WHEN 'assigned' THEN 'مسند للمندوب'
             WHEN 'out_for_delivery' THEN 'المندوب في الطريق'
             WHEN 'postponed' THEN 'مؤجل عند المندوب'
             WHEN 'return_pending_sales' THEN 'مرتجع من المندوب — بانتظار تأكيد المبيعات'
             WHEN 'cancel_requested' THEN 'مرتجع — سجّله المندوب'
             WHEN 'returned' THEN 'مرتجع مع المندوب'
             WHEN 'delivered_cash_with_courier' THEN 'تم التوصيل — النقدية مع المندوب'
             WHEN 'delivered_handover_pending' THEN 'تم التوصيل — توريد بانتظار المحاسب'
             WHEN 'collected' THEN 'تم التحصيل — المحاسب أكّد الاستلام'
             ELSE NULL END
  FROM (SELECT CASE
      WHEN p_a.return_status = 'pending_sales' AND p_a.status IN ('assigned','out_for_delivery','postponed') THEN 'return_pending_sales'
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

-- 5) courier list: add return fields
DROP FUNCTION IF EXISTS public.cocgo_my_orders(text);
CREATE FUNCTION public.cocgo_my_orders(p_scope text DEFAULT 'active'::text)
 RETURNS TABLE(assignment_id uuid, order_number text, status text, customer_first_name text, area text, phone_masked text,
   address text, items jsonb, expected_amount numeric, amount_collected numeric, payment_method text, delivery_fee numeric,
   postponed_until date, reason text, assigned_at timestamptz, delivered_at timestamptz,
   fee_status text, fee_is_box boolean, box_shipping numeric, fee_proposed numeric, fee_note text, fee_decision_note text,
   courier_diff numeric, suggested_fee numeric, suggested_source text, auto_assigned boolean,
   order_date timestamptz, customer_name text, customer_phone text, customer_phone2 text, governorate text, order_notes text,
   customer_notes text, offers jsonb, subtotal numeric, discount numeric, extra_charge numeric, order_total numeric,
   order_payment_method text, payment_status text, order_status text, shipping_amount numeric, outcome_code text, outcome_label text,
   return_status text, return_note text, return_decision_note text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT a.id, o.order_number, a.status,
         btrim(coalesce(cu.name,'')),
         ar.area,
         cu.phone,
         coalesce(nullif(o.delivery_address,''), cu.address),
         (SELECT coalesce(jsonb_agg(jsonb_build_object(
                    'name', coalesce(p.name, oi.product_name, 'صنف'), 'qty', oi.quantity, 'unit', p.unit,
                    'unit_price', oi.unit_price, 'line_total', oi.total_price, 'offer', oi.offer_name,
                    'kg', CASE WHEN btrim(coalesce(p.unit,'')) IN ('كيلو','كجم','كيلوجرام','kg','KG','Kg') THEN oi.quantity
                               WHEN p.pack_weight_kg IS NOT NULL THEN oi.quantity * p.pack_weight_kg END,
                    'is_diff', (oi.product_id IS NULL AND btrim(coalesce(oi.product_name,'')) = 'فرق توصيل مندوب خاص'),
                    'is_gift', coalesce(oi.is_gift, false))
                  ORDER BY (oi.product_id IS NULL), oi.created_at), '[]'::jsonb)
            FROM public.order_items oi LEFT JOIN public.products p ON p.id = oi.product_id
           WHERE oi.order_id = o.id AND coalesce(oi.quantity,0) > 0
             AND NOT (oi.product_id IS NULL AND btrim(coalesce(oi.product_name,'')) = 'تكلفة الشحن')),
         CASE WHEN a.status IN ('assigned','out_for_delivery','postponed')
              THEN coalesce(public.cocgo_expected_amount(o.id), 0) ELSE a.expected_amount END,
         a.amount_collected, a.payment_method, coalesce(o.delivery_fee,0),
         a.postponed_until, a.reason, a.assigned_at, a.delivered_at,
         a.fee_status, (bs.v > 0), bs.v, a.fee_proposed, a.fee_note, a.fee_decision_note,
         public._cocgo_diff_total(o.id), sg.fee, sg.source, a.auto_assigned,
         o.created_at, cu.name, cu.phone, cu.phone2, cu.governorate, o.notes, cu.notes,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('name', i.offer_name, 'qty', i.quantity)), '[]'::jsonb)
            FROM public.order_offer_instances i WHERE i.order_id = o.id),
         o.subtotal, o.discount, o.extra_charge, o.total, o.payment_method, o.payment_status, o.status,
         CASE WHEN coalesce(o.delivery_fee,0) <> 0 THEN o.delivery_fee ELSE bs.v END,
         a.outcome_code, (SELECT s.label FROM public.cocgo_status_options s WHERE s.code = a.outcome_code),
         a.return_status, a.return_note, a.return_decision_note
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN public.customers cu ON cu.id = o.customer_id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
    LEFT JOIN LATERAL (SELECT public.cocgo_order_box_shipping(o.id) AS v) bs ON true
    LEFT JOIN LATERAL public.cocgo_area_suggested_fee(ar.area) sg ON true
   WHERE a.courier_id = v_c
     AND public.cocgo_is_courier_order(o.source_warehouse_id, o.fulfillment_type)
     AND CASE WHEN p_scope = 'history'
              THEN a.status IN ('delivered','cancelled','returned') AND a.updated_at > now() - interval '3 days'
              ELSE a.status IN ('assigned','out_for_delivery','postponed') END
   ORDER BY a.assigned_at;
END $function$;

REVOKE ALL ON FUNCTION public.cocgo_set_status(uuid, text, text, date, numeric, text), public.cocgo_decide_return(uuid, text, text),
  public.cocgo_sales_return_queue(), public.cocgo_my_orders(text), public._cocgo_fee_decider_roles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_set_status(uuid, text, text, date, numeric, text), public.cocgo_decide_return(uuid, text, text),
  public.cocgo_sales_return_queue(), public.cocgo_my_orders(text) TO authenticated;
