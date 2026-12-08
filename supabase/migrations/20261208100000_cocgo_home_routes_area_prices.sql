-- cocgo v2 (م. عمرو t720u/t721u — كارت t721s3521: «نعتمد الأسعار القديمة من الطلبات (130 لطنطا)»، «كيمو يقترح والمبيعات أو الإدارة توافق»):
--  1) الشاشة الرئيسية بمراحل: طلباتي / في الطريق / المبالغ المستحقة / خط السير — عدّادات منفصلة في cocgo_my_summary
--  2) «المبالغ المستحقة»: نطاق 'cash_due' في cocgo_my_orders (طلب مسلَّم لم يُورَّد أو توريده بانتظار المحاسب؛ يختفي بعد تأكيد المحاسب)
--  3) «خط السير»: المحافظات ← المناطق، السعر الحالي = cocgo_area_suggested_fee (أسعار الطلبات القديمة بدون شحن البوكس)،
--     واقتراح سعر من المندوب ← موافقة المبيعات/الإدارة (نفس أدوار قرار المرتجع) ← cocgo_area_prices + ملاحظة تعلّم.
--  السعر المعتمد للمنطقة = اقتراح افتراضي فقط في خانة مبلغ التوصيل لكل طلب؛ مسار تأكيد الطلب كما هو.
--  لا كتابة على orders.delivery_fee / offer_boxes / private_delivery_pricing / Zodex / المحتسب / cm_ad_attributions.

-- ---------- tables ----------
CREATE TABLE IF NOT EXISTS public.cocgo_area_prices (
  area_key    text PRIMARY KEY,                 -- cocgo_area_key(area)
  area        text NOT NULL,
  governorate text NOT NULL DEFAULT '',
  price       numeric(10,2) NOT NULL CHECK (price > 0),
  courier_id  uuid REFERENCES public.cocgo_couriers(id) ON DELETE SET NULL,
  proposal_id uuid,
  approved_by uuid,
  approved_at timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cocgo_area_price_proposals (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id     uuid NOT NULL REFERENCES public.cocgo_couriers(id) ON DELETE CASCADE,
  area_key       text NOT NULL,
  area           text NOT NULL,
  governorate    text NOT NULL DEFAULT '',
  current_price  numeric(10,2),                  -- السعر الحالي من النظام وقت الاقتراح
  approved_price numeric(10,2),                  -- السعر المعتمد السابق وقت الاقتراح
  proposed_price numeric(10,2) NOT NULL CHECK (proposed_price > 0 AND proposed_price < 5000),
  note           text NOT NULL CHECK (btrim(note) <> ''),
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  decided_by     uuid,
  decided_at     timestamptz,
  decision_note  text
);
CREATE UNIQUE INDEX IF NOT EXISTS cocgo_area_price_proposals_one_pending
  ON public.cocgo_area_price_proposals(area_key) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS cocgo_area_price_proposals_courier ON public.cocgo_area_price_proposals(courier_id, created_at DESC);

ALTER TABLE public.cocgo_area_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_area_price_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cocgo_area_prices, public.cocgo_area_price_proposals FROM anon, authenticated;
GRANT SELECT ON public.cocgo_area_prices, public.cocgo_area_price_proposals TO authenticated;
DROP POLICY IF EXISTS cocgo_area_prices_staff_read ON public.cocgo_area_prices;
CREATE POLICY cocgo_area_prices_staff_read ON public.cocgo_area_prices FOR SELECT TO authenticated USING (public.cocgo_is_staff(auth.uid()));
DROP POLICY IF EXISTS cocgo_area_price_proposals_staff_read ON public.cocgo_area_price_proposals;
CREATE POLICY cocgo_area_price_proposals_staff_read ON public.cocgo_area_price_proposals FOR SELECT TO authenticated USING (public.cocgo_is_staff(auth.uid()));

-- ---------- 1) courier orders: + 'cash_due' scope, + approved area price as the fee-box default ----------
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
   area_key text, area_governorate text, handover_id uuid, handover_status text, shipping_kept numeric, net_due numeric)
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
         (CASE WHEN a.payment_method = 'cash' THEN coalesce(a.amount_collected,0) ELSE 0 END - coalesce(f.shipping_fee_kept,0))::numeric
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN public.customers cu ON cu.id = o.customer_id
    LEFT JOIN public.cocgo_handovers h ON h.id = a.handover_id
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

-- ---------- 2) summary: separate stage counts (old keys kept) ----------
CREATE OR REPLACE FUNCTION public.cocgo_my_summary()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_c uuid := public.cocgo_current_courier(); r jsonb; s jsonb; cd jsonb;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  SELECT jsonb_build_object(
    'assigned_count', count(*) FILTER (WHERE a.status = 'assigned' AND a.return_status IS DISTINCT FROM 'pending_sales'),
    'on_road_count', count(*) FILTER (WHERE a.status IN ('out_for_delivery','postponed') OR a.return_status = 'pending_sales'),
    'postponed_count', count(*) FILTER (WHERE a.status = 'postponed'),
    'return_pending_count', count(*) FILTER (WHERE a.return_status = 'pending_sales'),
    'route_governorates', count(DISTINCT coalesce(nullif(ar.governorate,''), 'غير محدد')),
    'route_areas', count(DISTINCT public.cocgo_area_key(ar.area)))
    INTO s
    FROM public.cocgo_assignments a JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
   WHERE a.courier_id = v_c AND a.status IN ('assigned','out_for_delivery','postponed')
     AND public.cocgo_is_courier_order(o.source_warehouse_id, o.fulfillment_type);

  SELECT jsonb_build_object(
    'cash_due_count', count(*),
    'cash_due_unhanded_count', count(*) FILTER (WHERE a.handover_id IS NULL),
    'cash_due_pending_count', count(*) FILTER (WHERE a.handover_id IS NOT NULL),
    'cash_due_net', coalesce(sum(CASE WHEN a.payment_method = 'cash' THEN coalesce(a.amount_collected,0) ELSE 0 END
                                 - coalesce(f.shipping_fee_kept,0)), 0),
    'cash_due_unhanded_net', coalesce(sum(CASE WHEN a.payment_method = 'cash' THEN coalesce(a.amount_collected,0) ELSE 0 END
                                 - coalesce(f.shipping_fee_kept,0)) FILTER (WHERE a.handover_id IS NULL), 0))
    INTO cd
    FROM public.cocgo_assignments a
    LEFT JOIN public.cocgo_handovers h ON h.id = a.handover_id
    LEFT JOIN public.cocgo_fee_entries f ON f.assignment_id = a.id
   WHERE a.courier_id = v_c AND a.status = 'delivered' AND (a.handover_id IS NULL OR h.status = 'pending');

  SELECT jsonb_build_object(
    'full_name', (SELECT full_name FROM public.cocgo_couriers WHERE id = v_c),
    'active', (SELECT count(*) FROM public.cocgo_assignments WHERE courier_id = v_c AND status IN ('assigned','out_for_delivery','postponed')),
    'to_handover_count', (SELECT count(*) FROM public.cocgo_assignments WHERE courier_id = v_c AND status = 'delivered' AND handover_id IS NULL),
    'cash_in_hand', (SELECT coalesce(sum(CASE WHEN a.payment_method = 'cash' THEN a.amount_collected ELSE 0 END),0)
                          - coalesce(sum(f.shipping_fee_kept),0)
                       FROM public.cocgo_assignments a LEFT JOIN public.cocgo_fee_entries f ON f.assignment_id = a.id
                      WHERE a.courier_id = v_c AND a.status = 'delivered' AND a.handover_id IS NULL),
    'shipping_kept_total', (SELECT coalesce(sum(shipping_fee_kept),0) FROM public.cocgo_fee_entries WHERE courier_id = v_c AND status <> 'void'),
    'company_fee_accrued', (SELECT coalesce(sum(company_fee),0) FROM public.cocgo_fee_entries WHERE courier_id = v_c AND status = 'accrued'),
    'eligible_kg_accrued', (SELECT coalesce(sum(eligible_kg),0) FROM public.cocgo_fee_entries WHERE courier_id = v_c AND status = 'accrued'),
    'pending_handover', (SELECT to_jsonb(h) - 'courier_id' FROM public.cocgo_handovers h WHERE courier_id = v_c AND status = 'pending'),
    'area_price_pending', (SELECT count(*) FROM public.cocgo_area_price_proposals WHERE courier_id = v_c AND status = 'pending')
  ) || s || cd INTO r;
  RETURN r;
END $function$;

-- ---------- 3) «خط السير»: governorate → area, prices and today's open orders ----------
-- area universe = canonical areas of cocgo_area_aliases + areas of the courier's own orders + areas with a price/proposal.
CREATE OR REPLACE FUNCTION public.cocgo_my_routes()
RETURNS TABLE(governorate text, area_key text, area text, is_aliased boolean,
              open_assigned int, open_on_road int, open_total int, delivered_total int,
              current_price numeric, current_source text, current_observations int,
              approved_price numeric, approved_at timestamptz,
              pending_id uuid, pending_price numeric, pending_note text, pending_at timestamptz,
              last_decision text, last_decision_note text, last_decision_at timestamptz,
              last_updated timestamptz, price_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذه النافذة للمندوب الخاص فقط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  WITH mine AS (
    SELECT public.cocgo_area_key(ar.area) k, ar.area a, coalesce(nullif(ar.governorate,''),'') g,
           x.status st, x.return_status rs,
           public.cocgo_is_courier_order(o.source_warehouse_id, o.fulfillment_type) ok
      FROM public.cocgo_assignments x JOIN public.orders o ON o.id = x.order_id
      LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
     WHERE x.courier_id = v_c AND x.status <> 'unassigned'),
  names AS (
    SELECT DISTINCT public.cocgo_area_key(al.area) k, al.area a, al.governorate g, 0 AS pri FROM public.cocgo_area_aliases al
    UNION ALL SELECT DISTINCT m.k, m.a, m.g, 1 FROM mine m
    UNION ALL SELECT p.area_key, p.area, p.governorate, 2 FROM public.cocgo_area_prices p
    UNION ALL SELECT DISTINCT q.area_key, q.area, q.governorate, 3 FROM public.cocgo_area_price_proposals q WHERE q.courier_id = v_c),
  areas AS (
    SELECT DISTINCT ON (n.k) n.k, n.a, n.g FROM names n WHERE coalesce(n.k,'') <> ''
     ORDER BY n.k, n.pri, (n.g = '') ),
  cnt AS (
    SELECT m.k,
           count(*) FILTER (WHERE m.ok AND m.st = 'assigned' AND m.rs IS DISTINCT FROM 'pending_sales')::int c_as,
           count(*) FILTER (WHERE m.ok AND (m.st IN ('out_for_delivery','postponed') OR (m.st = 'assigned' AND m.rs = 'pending_sales')))::int c_rd,
           count(*) FILTER (WHERE m.st = 'delivered')::int c_dl
      FROM mine m GROUP BY m.k),
  pend AS (
    SELECT DISTINCT ON (q.area_key) q.area_key, q.id, q.proposed_price, q.note, q.updated_at
      FROM public.cocgo_area_price_proposals q WHERE q.status = 'pending' ORDER BY q.area_key, q.updated_at DESC),
  dcs AS (
    SELECT DISTINCT ON (q.area_key) q.area_key, q.status, q.decision_note, q.decided_at
      FROM public.cocgo_area_price_proposals q WHERE q.status <> 'pending' AND q.courier_id = v_c
     ORDER BY q.area_key, q.decided_at DESC NULLS LAST)
  SELECT coalesce(nullif(ar.g,''), 'غير محدد'), ar.k, ar.a,
         EXISTS (SELECT 1 FROM public.cocgo_area_aliases al WHERE al.area = ar.a OR al.area_key = ar.k),
         coalesce(c.c_as,0), coalesce(c.c_rd,0), coalesce(c.c_as,0) + coalesce(c.c_rd,0), coalesce(c.c_dl,0),
         sg.fee, sg.source, sg.observations,
         ap.price, ap.approved_at,
         pd.id, pd.proposed_price, pd.note, pd.updated_at,
         dc.status, dc.decision_note, dc.decided_at,
         greatest(ap.approved_at, pd.updated_at, dc.decided_at),
         CASE WHEN pd.id IS NOT NULL THEN 'pending' WHEN ap.price IS NOT NULL THEN 'approved' ELSE 'none' END
    FROM areas ar
    LEFT JOIN cnt c ON c.k = ar.k
    LEFT JOIN public.cocgo_area_prices ap ON ap.area_key = ar.k
    LEFT JOIN pend pd ON pd.area_key = ar.k
    LEFT JOIN dcs dc ON dc.area_key = ar.k
    LEFT JOIN LATERAL public.cocgo_area_suggested_fee(ar.a) sg ON true
   ORDER BY coalesce(nullif(ar.g,''), 'غير محدد'), (coalesce(c.c_as,0) + coalesce(c.c_rd,0)) DESC, ar.a;
END $f$;

-- ---------- 4) courier proposes an area price (note required) ----------
CREATE OR REPLACE FUNCTION public.cocgo_propose_area_price(p_area_key text, p_price numeric, p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_c uuid := public.cocgo_current_courier(); v_row record; v_id uuid; v_name text; v_updated boolean := false;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذه النافذة للمندوب الخاص فقط' USING ERRCODE = '42501'; END IF;
  IF p_price IS NULL OR p_price <= 0 OR p_price >= 5000 THEN RAISE EXCEPTION 'اكتب سعر توصيل صحيح'; END IF;
  IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب ملاحظة توضح سبب السعر'; END IF;
  SELECT * INTO v_row FROM public.cocgo_my_routes() r WHERE r.area_key = p_area_key;
  IF NOT FOUND THEN RAISE EXCEPTION 'المنطقة غير موجودة في خط السير'; END IF;
  IF v_row.approved_price IS NOT NULL AND abs(v_row.approved_price - p_price) < 0.01 AND v_row.pending_id IS NULL THEN
    RAISE EXCEPTION 'نفس السعر المعتمد للمنطقة';
  END IF;

  UPDATE public.cocgo_area_price_proposals SET proposed_price = p_price, note = btrim(p_note), updated_at = now(),
         current_price = v_row.current_price, approved_price = v_row.approved_price
   WHERE area_key = p_area_key AND status = 'pending' AND courier_id = v_c
   RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN v_updated := true;
  ELSE
    IF EXISTS (SELECT 1 FROM public.cocgo_area_price_proposals WHERE area_key = p_area_key AND status = 'pending') THEN
      RAISE EXCEPTION 'يوجد اقتراح آخر لهذه المنطقة بانتظار الموافقة';
    END IF;
    INSERT INTO public.cocgo_area_price_proposals(courier_id, area_key, area, governorate, current_price, approved_price, proposed_price, note)
    VALUES (v_c, p_area_key, v_row.area, CASE WHEN v_row.governorate = 'غير محدد' THEN '' ELSE v_row.governorate END,
            v_row.current_price, v_row.approved_price, p_price, btrim(p_note))
    RETURNING id INTO v_id;
  END IF;

  PERFORM public._cocgo_log(NULL, NULL, v_c, 'area_price_proposed',
    jsonb_build_object('proposal_id', v_id, 'area', v_row.area, 'price', p_price, 'current', v_row.current_price,
                       'approved', v_row.approved_price, 'updated', v_updated));
  SELECT full_name INTO v_name FROM public.cocgo_couriers WHERE id = v_c;
  PERFORM public._cocgo_notify_roles(public._cocgo_return_decider_roles(),
    '🛵 اقتراح سعر منطقة من المندوب الخاص',
    'المندوب ' || coalesce(v_name,'') || ' اقترح ' || trim_scale(p_price) || ' ج.م لمنطقة ' || v_row.area
      || coalesce(' (' || nullif(v_row.governorate,'غير محدد') || ')', '')
      || coalesce(' — السعر الحالي ' || trim_scale(v_row.current_price) || ' ج.م', '') || ' — ' || btrim(p_note)
      || '. القرار من: الطلبات ← أسعار مناطق المندوب الخاص',
    'cocgo_area_price_proposal', NULL);
  RETURN jsonb_build_object('ok', true, 'proposal_id', v_id, 'updated', v_updated);
END $f$;

-- ---------- 5) sales / management decide (same roles as the return decision) ----------
CREATE OR REPLACE FUNCTION public.cocgo_area_price_queue()
RETURNS TABLE(proposal_id uuid, courier_name text, area_key text, area text, governorate text,
              current_price numeric, approved_price numeric, proposed_price numeric, note text,
              created_at timestamptz, updated_at timestamptz, open_orders int)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF NOT public.cocgo_can_decide_return(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT q.id, c.full_name, q.area_key, q.area, q.governorate, q.current_price, ap.price, q.proposed_price, q.note,
         q.created_at, q.updated_at,
         (SELECT count(*)::int FROM public.cocgo_assignments a JOIN public.orders o ON o.id = a.order_id
            LEFT JOIN LATERAL public.cocgo_order_area(o.id) ar ON true
           WHERE a.courier_id = q.courier_id AND a.status IN ('assigned','out_for_delivery','postponed')
             AND public.cocgo_area_key(ar.area) = q.area_key)
    FROM public.cocgo_area_price_proposals q
    JOIN public.cocgo_couriers c ON c.id = q.courier_id
    LEFT JOIN public.cocgo_area_prices ap ON ap.area_key = q.area_key
   WHERE q.status = 'pending'
   ORDER BY q.updated_at DESC;
END $f$;

CREATE OR REPLACE FUNCTION public.cocgo_decide_area_price(p_proposal_id uuid, p_decision text, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v public.cocgo_area_price_proposals; v_cuser uuid;
BEGIN
  IF NOT public.cocgo_can_decide_return(auth.uid()) THEN
    RAISE EXCEPTION 'غير مصرح — قرار سعر المنطقة للمبيعات أو الإدارة' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approve','reject') THEN RAISE EXCEPTION 'قرار غير معروف'; END IF;
  SELECT * INTO v FROM public.cocgo_area_price_proposals WHERE id = p_proposal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الاقتراح غير موجود'; END IF;
  IF v.status <> 'pending' THEN RAISE EXCEPTION 'الاقتراح ليس بانتظار القرار'; END IF;
  SELECT user_id INTO v_cuser FROM public.cocgo_couriers WHERE id = v.courier_id;

  IF p_decision = 'approve' THEN
    INSERT INTO public.cocgo_area_prices(area_key, area, governorate, price, courier_id, proposal_id, approved_by, approved_at, updated_at)
    VALUES (v.area_key, v.area, v.governorate, v.proposed_price, v.courier_id, v.id, auth.uid(), now(), now())
    ON CONFLICT (area_key) DO UPDATE SET area = EXCLUDED.area, governorate = EXCLUDED.governorate, price = EXCLUDED.price,
       courier_id = EXCLUDED.courier_id, proposal_id = EXCLUDED.proposal_id, approved_by = EXCLUDED.approved_by,
       approved_at = now(), updated_at = now();
    -- learning row: the approved price counts as one courier observation for the area suggestion
    INSERT INTO public.cocgo_area_fee_observations(order_id, assignment_id, courier_id, area_key, area, governorate, kind, fee,
           is_box, box_shipping, note, actor)
    VALUES (NULL, NULL, v.courier_id, v.area_key, v.area, v.governorate, 'accepted', v.proposed_price, false, NULL,
            'سعر منطقة معتمد' || coalesce(' — ' || nullif(btrim(p_note),''), ''), auth.uid());
    UPDATE public.cocgo_area_price_proposals SET status = 'approved', decided_by = auth.uid(), decided_at = now(),
           decision_note = nullif(btrim(p_note),''), updated_at = now() WHERE id = v.id;
    INSERT INTO public.notifications(title, description, type, target_user_id)
    VALUES ('✅ تم اعتماد سعر المنطقة', v.area || ': ' || trim_scale(v.proposed_price) || ' ج.م' || coalesce(' — ' || nullif(btrim(p_note),''), ''),
            'cocgo_area_price_decision', v_cuser);
  ELSE
    IF nullif(btrim(p_note),'') IS NULL THEN RAISE EXCEPTION 'اكتب سبب الرفض'; END IF;
    UPDATE public.cocgo_area_price_proposals SET status = 'rejected', decided_by = auth.uid(), decided_at = now(),
           decision_note = btrim(p_note), updated_at = now() WHERE id = v.id;
    INSERT INTO public.notifications(title, description, type, target_user_id)
    VALUES ('↩️ تم رفض سعر المنطقة', v.area || ': ' || trim_scale(v.proposed_price) || ' ج.م — السبب: ' || btrim(p_note),
            'cocgo_area_price_decision', v_cuser);
  END IF;
  PERFORM public._cocgo_log(NULL, NULL, v.courier_id, 'area_price_' || p_decision || 'd',
    jsonb_build_object('proposal_id', v.id, 'area', v.area, 'price', v.proposed_price, 'note', p_note));
  RETURN jsonb_build_object('ok', true, 'decision', p_decision, 'area', v.area, 'price', v.proposed_price);
END $f$;

REVOKE ALL ON FUNCTION public.cocgo_my_orders(text), public.cocgo_my_summary(), public.cocgo_my_routes(),
  public.cocgo_propose_area_price(text, numeric, text), public.cocgo_area_price_queue(),
  public.cocgo_decide_area_price(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_my_orders(text), public.cocgo_my_summary(), public.cocgo_my_routes(),
  public.cocgo_propose_area_price(text, numeric, text), public.cocgo_area_price_queue(),
  public.cocgo_decide_area_price(uuid, text, text) TO authenticated;
