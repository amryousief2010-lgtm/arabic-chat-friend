-- cocgo: اسم المودريتور اللي سجّل الطلب + رقم موبايله (زر اتصال) على كارت الطلب عند المندوب الخاص (طلب م. عمرو يوسف — مكالمة 2026-12-08)
-- المصدر: orders.moderator_id -> cm_moderators.display_name (احتياطي: orders.moderator نص)، والموبايل = خط واتساب المودريتور (cm_lines.owner_moderator_id.phone_norm).
-- لا تغيير في أي عمود قائم ولا في الصلاحيات؛ عمودان جديدان في آخر الجدول المُرجَع فقط (يحتاج DROP لأن نوع الإرجاع يتغير).
-- التراجع: supabase/rollbacks/20261208182404_cocgo_my_orders_moderator_ROLLBACK.sql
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
   return_status text, return_note text, return_decision_note text,
   area_key text, area_governorate text, handover_id uuid, handover_status text, shipping_kept numeric, net_due numeric,
   moderator_name text, moderator_phone text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  IF p_scope NOT IN ('active','history','cash_due') THEN RAISE EXCEPTION 'نطاق غير معروف'; END IF;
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
         public._cocgo_diff_total(o.id),
         coalesce(ap.price, sg.fee),
         CASE WHEN ap.price IS NOT NULL THEN 'approved'::text ELSE sg.source END,
         a.auto_assigned,
         o.created_at, cu.name, cu.phone, cu.phone2, cu.governorate, o.notes, cu.notes,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('name', i.offer_name, 'qty', i.quantity)), '[]'::jsonb)
            FROM public.order_offer_instances i WHERE i.order_id = o.id),
         o.subtotal, o.discount, o.extra_charge, o.total, o.payment_method, o.payment_status, o.status,
         CASE WHEN coalesce(o.delivery_fee,0) <> 0 THEN o.delivery_fee ELSE bs.v END,
         a.outcome_code, (SELECT s.label FROM public.cocgo_status_options s WHERE s.code = a.outcome_code),
         a.return_status, a.return_note, a.return_decision_note,
         public.cocgo_area_key(ar.area), ar.governorate,
         a.handover_id, h.status,
         coalesce(f.shipping_fee_kept, 0)::numeric,
         (CASE WHEN a.payment_method = 'cash' THEN coalesce(a.amount_collected,0) ELSE 0 END - coalesce(f.shipping_fee_kept,0))::numeric,
         coalesce(nullif(btrim(mo.display_name),''), nullif(btrim(o.moderator),'')),
         ml.phone
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN public.customers cu ON cu.id = o.customer_id
    LEFT JOIN public.cocgo_handovers h ON h.id = a.handover_id
    LEFT JOIN public.cm_moderators mo ON mo.id = o.moderator_id
    LEFT JOIN LATERAL (
      SELECT l.phone_norm AS phone FROM public.cm_lines l
       WHERE l.owner_moderator_id = mo.id AND nullif(btrim(l.phone_norm),'') IS NOT NULL
       ORDER BY (l.connection_status = 'connected') DESC, l.is_api_line, l.created_at LIMIT 1) ml ON true
    LEFT JOIN public.cocgo_fee_entries f ON f.assignment_id = a.id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
    LEFT JOIN public.cocgo_area_prices ap ON ap.area_key = public.cocgo_area_key(ar.area)
    LEFT JOIN LATERAL (SELECT public.cocgo_order_box_shipping(o.id) AS v) bs ON true
    LEFT JOIN LATERAL public.cocgo_area_suggested_fee(ar.area) sg ON true
   WHERE a.courier_id = v_c
     AND CASE
           WHEN p_scope = 'history'
             THEN a.status IN ('delivered','cancelled','returned') AND a.updated_at > now() - interval '3 days'
           WHEN p_scope = 'cash_due'
             THEN a.status = 'delivered' AND (a.handover_id IS NULL OR h.status = 'pending')
           ELSE a.status IN ('assigned','out_for_delivery','postponed')
                AND public.cocgo_is_courier_order(o.source_warehouse_id, o.fulfillment_type)
         END
   ORDER BY CASE WHEN p_scope = 'cash_due' THEN a.delivered_at END DESC NULLS LAST, a.assigned_at;
END $function$;

REVOKE ALL ON FUNCTION public.cocgo_my_orders(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_my_orders(text) TO authenticated;
