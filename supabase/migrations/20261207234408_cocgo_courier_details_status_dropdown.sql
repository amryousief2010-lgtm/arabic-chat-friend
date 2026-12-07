-- cocgo: full order/customer details for the courier's OWN orders in /go (م. عمرو t713u),
-- and one dropdown «حالة الطلب» shown after «بدء التوصيل», using coceg's own order statuses (م. عمرو t715u):
--   delivered = «تم التوصيل»   pending = «مؤجل» (as the sales Orders page labels it for the private delivery rep)   cancelled = «مرتجع»
-- «العميل استلم» is merged into «تم التوصيل» (t715u). Each choice writes orders.status with the same value the sales section uses.
-- Postponed needs a new date or a note; cancelled (مرتجع) needs a note. Delivered keeps the collection-amount flow and the fee-confirmation gate.

-- 1) dropdown catalogue (labels/values = coceg orders.status). Add / merge / split options = row change.
CREATE TABLE IF NOT EXISTS public.cocgo_status_options (
  code text PRIMARY KEY,                 -- = coceg orders.status value
  label text NOT NULL,                   -- = coceg Arabic label on the sales Orders page
  assignment_status text NOT NULL CHECK (assignment_status IN ('delivered','postponed','cancelled')),
  requires_note boolean NOT NULL DEFAULT false,
  requires_date_or_note boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);
INSERT INTO public.cocgo_status_options(code, label, assignment_status, requires_note, requires_date_or_note, sort) VALUES
  ('delivered', 'تم التوصيل', 'delivered', false, false, 1),
  ('pending',   'مؤجل',       'postponed', false, true,  2),
  ('cancelled', 'مرتجع',      'cancelled', true,  false, 3)
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, assignment_status = EXCLUDED.assignment_status,
  requires_note = EXCLUDED.requires_note, requires_date_or_note = EXCLUDED.requires_date_or_note, sort = EXCLUDED.sort, active = true;
ALTER TABLE public.cocgo_status_options ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cocgo_status_options FROM anon, authenticated;

ALTER TABLE public.cocgo_assignments ADD COLUMN IF NOT EXISTS outcome_code text REFERENCES public.cocgo_status_options(code);

CREATE OR REPLACE FUNCTION public.cocgo_status_options_list()
RETURNS TABLE(code text, label text, assignment_status text, requires_note boolean, requires_date_or_note boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF public.cocgo_current_courier() IS NULL THEN RAISE EXCEPTION 'هذه النافذة للمندوب الخاص فقط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT s.code, s.label, s.assignment_status, s.requires_note, s.requires_date_or_note
    FROM public.cocgo_status_options s WHERE s.active ORDER BY s.sort, s.label;
END $f$;

-- 2) one entry point for the dropdown
CREATE OR REPLACE FUNCTION public.cocgo_set_status(p_assignment_id uuid, p_code text, p_note text DEFAULT NULL,
       p_until date DEFAULT NULL, p_amount_collected numeric DEFAULT NULL, p_payment_method text DEFAULT 'cash')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_assignments; v_opt public.cocgo_status_options; v_res jsonb; v_o record; v_stamp text;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  SELECT * INTO v_opt FROM public.cocgo_status_options WHERE code = p_code AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'حالة غير معروفة'; END IF;
  IF v.status NOT IN ('out_for_delivery','postponed') THEN RAISE EXCEPTION 'اضغط «بدء التوصيل» أولاً'; END IF;
  SELECT id, order_number, status INTO v_o FROM public.orders WHERE id = v.order_id FOR UPDATE;

  IF v_opt.assignment_status = 'delivered' THEN
    -- collection-amount flow + fee-confirmation gate (raises if fee not settled / amount differs without note)
    v_res := public.cocgo_mark_delivered(p_assignment_id, p_amount_collected, p_payment_method, p_note, NULL);

  ELSIF v_opt.assignment_status = 'postponed' THEN
    IF v_opt.requires_date_or_note AND p_until IS NULL AND nullif(btrim(p_note),'') IS NULL THEN
      RAISE EXCEPTION 'اكتب الموعد الجديد أو ملاحظة';
    END IF;
    UPDATE public.cocgo_assignments SET status = 'postponed', reason = coalesce(nullif(btrim(p_note),''), v_opt.label),
           postponed_until = p_until, updated_at = now() WHERE id = v.id;
    -- same coceg status as sales: pending (labelled «مؤجل» for the private delivery rep)
    UPDATE public.orders SET status = 'pending', update_status_marker = 'cocgo', update_status_updated_at = now(),
           update_status_updated_by = auth.uid()
     WHERE id = v.order_id AND status IS DISTINCT FROM 'pending' AND status NOT IN ('delivered','cancelled');
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'postponed',
            jsonb_build_object('outcome', p_code, 'reason', p_note, 'until', p_until, 'order_status', 'pending'));
    v_res := jsonb_build_object('ok', true, 'status', 'postponed', 'order_status', 'pending');

  ELSE -- cancelled → coceg «مرتجع» (orders.status = 'cancelled'), same as the sales status dropdown
    IF v_opt.requires_note AND nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة'; END IF;
    v_stamp := to_char(now() AT TIME ZONE 'Africa/Cairo', 'DD/MM/YYYY HH24:MI');
    UPDATE public.cocgo_assignments SET status = 'cancelled', reason = btrim(p_note), closed_at = now(), updated_at = now()
     WHERE id = v.id;
    UPDATE public.orders
       SET status = 'cancelled',
           notes = coalesce(notes || E'\n', '') || '[مرتجع - ' || v_stamp || '] المندوب الخاص: ' || btrim(p_note),
           update_status_marker = 'cocgo', update_status_updated_at = now(), update_status_updated_by = auth.uid()
     WHERE id = v.order_id AND status IS DISTINCT FROM 'cancelled';
    PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'cancel_requested',
            jsonb_build_object('outcome', p_code, 'reason', p_note, 'order_status', 'cancelled'));
    v_res := jsonb_build_object('ok', true, 'status', 'cancelled', 'order_cancelled', true);
  END IF;

  UPDATE public.cocgo_assignments SET outcome_code = p_code WHERE id = v.id;

  IF v_opt.assignment_status <> 'delivered' THEN
    PERFORM public._cocgo_notify_roles(ARRAY['sales_manager','marketing_sales_manager']::public.app_role[],
      '🛵 المندوب الخاص: ' || v_opt.label,
      'الطلب ' || coalesce(v_o.order_number,'') || ' — المندوب سجّل «' || v_opt.label || '»'
        || coalesce(' — ' || nullif(btrim(p_note),''), '') || coalesce(' — موعد جديد ' || to_char(p_until, 'DD/MM/YYYY'), '')
        || CASE WHEN v_opt.assignment_status = 'cancelled' THEN '. حالة الطلب في coceg أصبحت «مرتجع»' ELSE '. حالة الطلب في coceg: «مؤجل»' END,
      'cocgo_courier_status', v.order_id);
  END IF;
  RETURN v_res || jsonb_build_object('outcome', p_code, 'outcome_label', v_opt.label);
END $f$;

-- 3) courier list: full details of his own orders (no masking); scoped to his assignments and main-warehouse delivery
DROP FUNCTION IF EXISTS public.cocgo_my_orders(text);
CREATE FUNCTION public.cocgo_my_orders(p_scope text DEFAULT 'active'::text)
 RETURNS TABLE(assignment_id uuid, order_number text, status text, customer_first_name text, area text, phone_masked text,
   address text, items jsonb, expected_amount numeric, amount_collected numeric, payment_method text, delivery_fee numeric,
   postponed_until date, reason text, assigned_at timestamptz, delivered_at timestamptz,
   fee_status text, fee_is_box boolean, box_shipping numeric, fee_proposed numeric, fee_note text, fee_decision_note text,
   courier_diff numeric, suggested_fee numeric, suggested_source text, auto_assigned boolean,
   order_date timestamptz, customer_name text, customer_phone text, customer_phone2 text, governorate text, order_notes text,
   customer_notes text, offers jsonb, subtotal numeric, discount numeric, extra_charge numeric, order_total numeric,
   order_payment_method text, payment_status text, order_status text, shipping_amount numeric, outcome_code text, outcome_label text)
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
         a.outcome_code, (SELECT s.label FROM public.cocgo_status_options s WHERE s.code = a.outcome_code)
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

-- 4) coceg badge: courier state, with the postpone label matching coceg «مؤجل»
CREATE OR REPLACE FUNCTION public._cocgo_courier_state(p_a public.cocgo_assignments)
RETURNS TABLE(courier_state text, courier_state_label text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT s.k,
    CASE s.k WHEN 'assigned' THEN 'مسند للمندوب'
             WHEN 'out_for_delivery' THEN 'المندوب في الطريق'
             WHEN 'postponed' THEN 'مؤجل عند المندوب'
             WHEN 'cancel_requested' THEN 'مرتجع — سجّله المندوب'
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

REVOKE ALL ON FUNCTION public.cocgo_status_options_list(), public.cocgo_set_status(uuid, text, text, date, numeric, text),
  public.cocgo_my_orders(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_status_options_list(), public.cocgo_set_status(uuid, text, text, date, numeric, text),
  public.cocgo_my_orders(text) TO authenticated;
