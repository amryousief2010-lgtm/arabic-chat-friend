-- =====================================================================
-- cocgo — external courier portal (core schema, RLS, RPCs)
-- Couriers never get direct table access: every read/write goes through
-- SECURITY DEFINER RPCs that return masked customer data and only the
-- courier's own active assignments.
-- Does NOT touch: pc_* tables, Zodex, offer_boxes.shipping_cost, catering_*,
-- cm_ad_attributions, or the private_delivery_rep role.
-- =====================================================================

-- ---------- settings ----------
CREATE TABLE IF NOT EXISTS public.cocgo_settings (
  id          boolean PRIMARY KEY DEFAULT true CHECK (id),
  fee_per_kg  numeric(10,2) NOT NULL DEFAULT 5 CHECK (fee_per_kg >= 0),
  include_fat boolean NOT NULL DEFAULT false,   -- دهون: undecided, off by default
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid
);
INSERT INTO public.cocgo_settings(id) VALUES (true) ON CONFLICT DO NOTHING;

-- ---------- product fee classification ----------
CREATE TABLE IF NOT EXISTS public.cocgo_product_fee_class (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  fee_class  text NOT NULL CHECK (fee_class IN ('meat','processed','offal','fat','none','unclassified')),
  note       text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
INSERT INTO public.cocgo_product_fee_class(product_id, fee_class, note)
SELECT p.id,
  CASE
    WHEN p.category IN ('لحوم','لحوم طازجة') THEN 'meat'
    WHEN p.category = 'لحوم مصنعة' THEN 'processed'
    WHEN p.category = 'منتجات أخرى' AND btrim(p.name) IN ('كبدة','رقاب','قلب','قوانص','كوارع','ممبار','نخاع') THEN 'offal'
    WHEN p.category = 'دهون' THEN 'fat'
    WHEN p.category = 'منتجات أخرى' OR p.category LIKE 'منتجات ثانوية%' THEN 'none'
    ELSE 'unclassified'
  END,
  'seed by category (cocgo 2026-12-07)'
FROM public.products p
ON CONFLICT (product_id) DO NOTHING;

-- ---------- couriers ----------
CREATE TABLE IF NOT EXISTS public.cocgo_couriers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  full_name         text NOT NULL,
  phone             text,          -- restricted column (not granted to authenticated)
  phone_last3       text GENERATED ALWAYS AS (right(regexp_replace(coalesce(phone,''),'\D','','g'),3)) STORED,
  active            boolean NOT NULL DEFAULT true,
  legacy_profile_id uuid,          -- optional manual link to an old private_delivery_rep profile; never auto-set
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- ---------- assignments ----------
CREATE TABLE IF NOT EXISTS public.cocgo_assignments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  courier_id       uuid NOT NULL REFERENCES public.cocgo_couriers(id) ON DELETE RESTRICT,
  status           text NOT NULL DEFAULT 'assigned'
                   CHECK (status IN ('assigned','out_for_delivery','delivered','postponed','cancelled','returned','unassigned')),
  reason           text,
  postponed_until  date,
  expected_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (expected_amount >= 0),
  amount_collected numeric(14,2) CHECK (amount_collected IS NULL OR amount_collected >= 0),
  payment_method   text CHECK (payment_method IS NULL OR payment_method IN ('cash','vodafone_cash','instapay','prepaid','none')),
  handover_id      uuid,
  assigned_by      uuid,
  assigned_at      timestamptz NOT NULL DEFAULT now(),
  delivered_at     timestamptz,
  closed_at        timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cocgo_assignments_one_active_per_order
  ON public.cocgo_assignments(order_id) WHERE status IN ('assigned','out_for_delivery','postponed');
CREATE UNIQUE INDEX IF NOT EXISTS cocgo_assignments_one_delivered_per_order
  ON public.cocgo_assignments(order_id) WHERE status = 'delivered';
CREATE INDEX IF NOT EXISTS cocgo_assignments_courier_status ON public.cocgo_assignments(courier_id, status);

-- ---------- audit log ----------
CREATE TABLE IF NOT EXISTS public.cocgo_events (
  id              bigserial PRIMARY KEY,
  assignment_id   uuid,
  order_id        uuid,
  courier_id      uuid,
  actor           uuid,
  event           text NOT NULL,
  payload         jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cocgo_events_assignment ON public.cocgo_events(assignment_id);

-- ---------- cash handovers (courier declares, accountant confirms) ----------
CREATE TABLE IF NOT EXISTS public.cocgo_handovers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id          uuid NOT NULL REFERENCES public.cocgo_couriers(id),
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  cash_collected      numeric(14,2) NOT NULL DEFAULT 0,
  shipping_kept       numeric(14,2) NOT NULL DEFAULT 0,
  expected_cash       numeric(14,2) NOT NULL DEFAULT 0,   -- cash_collected - shipping_kept
  declared_amount     numeric(14,2) NOT NULL CHECK (declared_amount >= 0),
  received_amount     numeric(14,2),
  variance            numeric(14,2),
  declared_by         uuid,
  declared_at         timestamptz NOT NULL DEFAULT now(),
  declare_note        text,
  confirmed_by        uuid,
  confirmed_at        timestamptz,
  confirm_note        text,
  rejection_reason    text,
  treasury_txn_id     uuid,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cocgo_handovers_one_pending_per_courier
  ON public.cocgo_handovers(courier_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.cocgo_handover_lines (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handover_id      uuid NOT NULL REFERENCES public.cocgo_handovers(id) ON DELETE CASCADE,
  assignment_id    uuid NOT NULL REFERENCES public.cocgo_assignments(id),
  order_id         uuid NOT NULL,
  payment_method   text,
  amount_collected numeric(14,2) NOT NULL DEFAULT 0,
  shipping_kept    numeric(14,2) NOT NULL DEFAULT 0,
  UNIQUE (handover_id, assignment_id)
);

-- ---------- courier fees ----------
CREATE TABLE IF NOT EXISTS public.cocgo_fee_entries (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id      uuid NOT NULL UNIQUE REFERENCES public.cocgo_assignments(id),
  order_id           uuid NOT NULL,
  courier_id         uuid NOT NULL REFERENCES public.cocgo_couriers(id),
  shipping_fee_kept  numeric(14,2) NOT NULL DEFAULT 0,  -- orders.delivery_fee, kept by courier from customer
  eligible_kg        numeric(14,3) NOT NULL DEFAULT 0,
  fee_per_kg         numeric(10,2) NOT NULL,
  company_fee        numeric(14,2) NOT NULL DEFAULT 0,  -- paid by company = eligible_kg * fee_per_kg
  include_fat        boolean NOT NULL DEFAULT false,
  unweighed_lines    integer NOT NULL DEFAULT 0,
  unclassified_lines integer NOT NULL DEFAULT 0,
  breakdown          jsonb NOT NULL DEFAULT '[]'::jsonb,
  status             text NOT NULL DEFAULT 'accrued' CHECK (status IN ('accrued','paid','void')),
  paid_at            timestamptz,
  paid_by            uuid,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- helpers
-- =====================================================================
CREATE OR REPLACE FUNCTION public.cocgo_current_courier()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id FROM public.cocgo_couriers c
   WHERE c.user_id = auth.uid() AND c.active
     AND public.has_role(auth.uid(), 'cocgo_courier'::public.app_role)
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.cocgo_is_staff(_uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND public.has_any_role(_uid, ARRAY[
    'general_manager','executive_manager','accountant','financial_manager','main_treasury_approver',
    'main_treasury_accountant','sales_manager','marketing_sales_manager','warehouse_supervisor','agouza_warehouse_keeper'
  ]::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.cocgo_is_dispatcher(_uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND public.has_any_role(_uid, ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager','warehouse_supervisor','agouza_warehouse_keeper'
  ]::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.cocgo_is_cash_approver(_uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND public.has_any_role(_uid, ARRAY[
    'accountant','financial_manager','main_treasury_approver','general_manager'
  ]::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.cocgo_mask_phone(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN coalesce(regexp_replace(p,'\D','','g'),'') = '' THEN NULL
              ELSE '•••••••' || right(regexp_replace(p,'\D','','g'),3) END;
$$;

-- Fee breakdown for one order: kg-unit lines count their quantity (already kg);
-- other units use quantity * pack_weight_kg; missing weight -> unweighed.
CREATE OR REPLACE FUNCTION public.cocgo_order_fee_calc(p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_set public.cocgo_settings;
  v_kg numeric := 0; v_unw int := 0; v_uncl int := 0;
  v_lines jsonb := '[]'::jsonb;
  r record; v_line_kg numeric; v_eligible boolean; v_class text;
BEGIN
  SELECT * INTO v_set FROM public.cocgo_settings WHERE id;
  FOR r IN
    SELECT oi.id, oi.product_id, oi.quantity, p.name, p.unit, p.pack_weight_kg, fc.fee_class
      FROM public.order_items oi
      LEFT JOIN public.products p ON p.id = oi.product_id
      LEFT JOIN public.cocgo_product_fee_class fc ON fc.product_id = oi.product_id
     WHERE oi.order_id = p_order_id AND coalesce(oi.quantity,0) > 0
  LOOP
    v_class := coalesce(r.fee_class, 'unclassified');
    v_eligible := v_class IN ('meat','processed','offal') OR (v_class = 'fat' AND v_set.include_fat);
    v_line_kg := NULL;
    IF v_class = 'unclassified' THEN
      v_uncl := v_uncl + 1;
    ELSIF v_eligible THEN
      IF btrim(coalesce(r.unit,'')) IN ('كيلو','كجم','كيلوجرام','kg','KG','Kg') THEN
        v_line_kg := r.quantity;
      ELSIF r.pack_weight_kg IS NOT NULL THEN
        v_line_kg := r.quantity * r.pack_weight_kg;
      ELSE
        v_unw := v_unw + 1;
      END IF;
      v_kg := v_kg + coalesce(v_line_kg, 0);
    END IF;
    v_lines := v_lines || jsonb_build_object('item_id', r.id, 'product', r.name, 'class', v_class,
                 'qty', r.quantity, 'unit', r.unit, 'kg', v_line_kg, 'eligible', v_eligible);
  END LOOP;
  RETURN jsonb_build_object('eligible_kg', round(v_kg,3), 'fee_per_kg', v_set.fee_per_kg,
    'company_fee', round(v_kg * v_set.fee_per_kg, 2), 'include_fat', v_set.include_fat,
    'unweighed_lines', v_unw, 'unclassified_lines', v_uncl, 'lines', v_lines);
END $$;

-- Amount the courier should collect: 0 if already paid, else total minus prepaid parts.
CREATE OR REPLACE FUNCTION public.cocgo_expected_amount(p_order_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN o.payment_status = 'paid' THEN 0
    ELSE greatest(coalesce(o.total,0) - coalesce(o.deposit_amount,0) - coalesce(o.instapay_amount,0)
                  - coalesce(o.vodafone_cash_amount,0) - coalesce(o.bank_transfer_amount,0), 0) END
  FROM public.orders o WHERE o.id = p_order_id;
$$;

CREATE OR REPLACE FUNCTION public._cocgo_log(p_assignment uuid, p_order uuid, p_courier uuid, p_event text,
                                             p_payload jsonb DEFAULT '{}'::jsonb, p_key text DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.cocgo_events(assignment_id, order_id, courier_id, actor, event, payload, idempotency_key)
  VALUES (p_assignment, p_order, p_courier, auth.uid(), p_event, coalesce(p_payload,'{}'::jsonb), p_key);
$$;

-- =====================================================================
-- RLS: courier has NO direct access; staff read-only; writes via RPC only
-- =====================================================================
ALTER TABLE public.cocgo_settings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_product_fee_class ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_couriers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_assignments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_events            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_handovers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_handover_lines    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocgo_fee_entries       ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cocgo_settings, public.cocgo_product_fee_class, public.cocgo_couriers, public.cocgo_assignments,
  public.cocgo_events, public.cocgo_handovers, public.cocgo_handover_lines, public.cocgo_fee_entries FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.cocgo_events_id_seq FROM anon, authenticated;

GRANT SELECT ON public.cocgo_settings, public.cocgo_product_fee_class, public.cocgo_assignments,
  public.cocgo_events, public.cocgo_handovers, public.cocgo_handover_lines, public.cocgo_fee_entries TO authenticated;
-- phone column deliberately excluded
GRANT SELECT (id, user_id, full_name, phone_last3, active, legacy_profile_id, notes, created_at, created_by, updated_at)
  ON public.cocgo_couriers TO authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cocgo_settings','cocgo_product_fee_class','cocgo_couriers','cocgo_assignments',
                           'cocgo_events','cocgo_handovers','cocgo_handover_lines','cocgo_fee_entries'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_staff_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.cocgo_is_staff(auth.uid()))',
                   t || '_staff_read', t);
  END LOOP;
END $$;

-- =====================================================================
-- RPCs — management
-- =====================================================================
CREATE OR REPLACE FUNCTION public.cocgo_register_courier(p_user_id uuid, p_full_name text, p_phone text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'صلاحية غير كافية لتسجيل مندوب' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(p_full_name),'') IS NULL THEN RAISE EXCEPTION 'اسم المندوب مطلوب'; END IF;
  INSERT INTO public.cocgo_couriers(user_id, full_name, phone, created_by)
  VALUES (p_user_id, btrim(p_full_name), nullif(btrim(p_phone),''), auth.uid())
  ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name,
     phone = coalesce(EXCLUDED.phone, public.cocgo_couriers.phone), active = true, updated_at = now()
  RETURNING id INTO v_id;
  INSERT INTO public.user_roles(user_id, role)
  SELECT p_user_id, 'cocgo_courier'::public.app_role
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = 'cocgo_courier');
  -- handle_new_user() gives every new user sales_moderator; a courier must not keep it
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'sales_moderator';
  PERFORM public._cocgo_log(NULL, NULL, v_id, 'courier_registered', jsonb_build_object('name', p_full_name));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_assign_order(p_order_id uuid, p_courier_id uuid,
  p_expected_amount numeric DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_o record; v_id uuid; v_old record;
BEGIN
  IF NOT public.cocgo_is_dispatcher(auth.uid()) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'صلاحية غير كافية لإسناد الطلبات' USING ERRCODE = '42501';
  END IF;
  SELECT id, status INTO v_o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  IF v_o.status IN ('delivered','cancelled') THEN RAISE EXCEPTION 'لا يمكن إسناد طلب حالته %', v_o.status; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cocgo_couriers WHERE id = p_courier_id AND active) THEN
    RAISE EXCEPTION 'المندوب غير موجود أو غير نشط';
  END IF;
  FOR v_old IN SELECT id, courier_id FROM public.cocgo_assignments
                WHERE order_id = p_order_id AND status IN ('assigned','out_for_delivery','postponed') FOR UPDATE LOOP
    UPDATE public.cocgo_assignments SET status = 'unassigned', closed_at = now(), updated_at = now(),
           reason = coalesce(p_note, 'أعيد الإسناد') WHERE id = v_old.id;
    PERFORM public._cocgo_log(v_old.id, p_order_id, v_old.courier_id, 'unassigned', '{}'::jsonb);
  END LOOP;
  INSERT INTO public.cocgo_assignments(order_id, courier_id, expected_amount, assigned_by, reason)
  VALUES (p_order_id, p_courier_id, coalesce(p_expected_amount, public.cocgo_expected_amount(p_order_id), 0), auth.uid(), p_note)
  RETURNING id INTO v_id;
  PERFORM public._cocgo_log(v_id, p_order_id, p_courier_id, 'assigned', jsonb_build_object('note', p_note));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_set_settings(p_fee_per_kg numeric DEFAULT NULL, p_include_fat boolean DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_settings;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'general_manager'::public.app_role) THEN
    RAISE EXCEPTION 'تعديل إعدادات أجر المندوب للمدير العام فقط' USING ERRCODE = '42501';
  END IF;
  UPDATE public.cocgo_settings SET fee_per_kg = coalesce(p_fee_per_kg, fee_per_kg),
         include_fat = coalesce(p_include_fat, include_fat), updated_at = now(), updated_by = auth.uid()
   WHERE id RETURNING * INTO v;
  RETURN to_jsonb(v);
END $$;

-- =====================================================================
-- RPCs — courier (masked, own active orders only)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.cocgo_my_orders(p_scope text DEFAULT 'active')
RETURNS TABLE (
  assignment_id uuid, order_number text, status text, customer_first_name text, area text,
  phone_masked text, address text, items jsonb, expected_amount numeric, amount_collected numeric,
  payment_method text, delivery_fee numeric, postponed_until date, reason text, assigned_at timestamptz, delivered_at timestamptz
) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_c uuid := public.cocgo_current_courier();
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT a.id, o.order_number, a.status,
         split_part(btrim(coalesce(cu.name,'')), ' ', 1),
         coalesce(nullif(cu.area,''), nullif(cu.city,''), cu.governorate),
         public.cocgo_mask_phone(cu.phone),
         CASE WHEN a.status IN ('assigned','out_for_delivery','postponed')
              THEN coalesce(nullif(o.delivery_address,''), cu.address) END,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(p.name,'صنف'), 'qty', oi.quantity, 'unit', p.unit)
                                    ORDER BY p.name), '[]'::jsonb)
            FROM public.order_items oi LEFT JOIN public.products p ON p.id = oi.product_id
           WHERE oi.order_id = o.id AND coalesce(oi.quantity,0) > 0),
         a.expected_amount, a.amount_collected, a.payment_method, coalesce(o.delivery_fee,0),
         a.postponed_until, a.reason, a.assigned_at, a.delivered_at
    FROM public.cocgo_assignments a
    JOIN public.orders o ON o.id = a.order_id
    LEFT JOIN public.customers cu ON cu.id = o.customer_id
   WHERE a.courier_id = v_c
     AND CASE WHEN p_scope = 'history'
              THEN a.status IN ('delivered','cancelled','returned') AND a.updated_at > now() - interval '3 days'
              ELSE a.status IN ('assigned','out_for_delivery','postponed') END
   ORDER BY a.assigned_at;
END $$;

CREATE OR REPLACE FUNCTION public._cocgo_own_active(p_assignment_id uuid)
RETURNS public.cocgo_assignments LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_c uuid := public.cocgo_current_courier(); v public.cocgo_assignments;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v FROM public.cocgo_assignments WHERE id = p_assignment_id AND courier_id = v_c FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير مسند لك' USING ERRCODE = '42501'; END IF;
  IF v.status NOT IN ('assigned','out_for_delivery','postponed') THEN
    RAISE EXCEPTION 'الطلب لم يعد نشطاً (الحالة: %)', v.status;
  END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_reveal_phone(p_assignment_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_assignments; v_phone text;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  SELECT cu.phone INTO v_phone FROM public.orders o JOIN public.customers cu ON cu.id = o.customer_id WHERE o.id = v.order_id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'phone_revealed', '{}'::jsonb);
  RETURN v_phone;
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_start_delivery(p_assignment_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_assignments;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  UPDATE public.cocgo_assignments SET status = 'out_for_delivery', updated_at = now() WHERE id = v.id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'out_for_delivery');
  RETURN jsonb_build_object('ok', true, 'status', 'out_for_delivery');
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_mark_delivered(p_assignment_id uuid, p_amount_collected numeric,
  p_payment_method text DEFAULT 'cash', p_note text DEFAULT NULL, p_idempotency_key text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_assignments; v_fee jsonb; v_ship numeric; v_prev record;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT payload INTO v_prev FROM public.cocgo_events WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN RETURN jsonb_build_object('ok', true, 'idempotent', true); END IF;
  END IF;
  v := public._cocgo_own_active(p_assignment_id);
  IF p_amount_collected IS NULL OR p_amount_collected < 0 THEN RAISE EXCEPTION 'المبلغ المحصّل مطلوب'; END IF;
  IF p_payment_method NOT IN ('cash','vodafone_cash','instapay','prepaid','none') THEN
    RAISE EXCEPTION 'طريقة دفع غير معروفة';
  END IF;
  IF abs(p_amount_collected - v.expected_amount) > 0.01 AND nullif(btrim(p_note),'') IS NULL THEN
    RAISE EXCEPTION 'المبلغ المحصّل (%) يختلف عن المطلوب (%) — اكتب السبب', p_amount_collected, v.expected_amount;
  END IF;

  UPDATE public.cocgo_assignments
     SET status = 'delivered', amount_collected = p_amount_collected, payment_method = p_payment_method,
         reason = nullif(btrim(p_note),''), delivered_at = now(), closed_at = now(), updated_at = now()
   WHERE id = v.id;

  -- same effect as the app's updateOrderStatusShared(): status change fires stock/audit/notify triggers
  UPDATE public.orders
     SET status = 'delivered', delivered_by = auth.uid(),
         update_status_marker = 'cocgo', update_status_updated_at = now(), update_status_updated_by = auth.uid()
   WHERE id = v.order_id AND status IS DISTINCT FROM 'delivered';

  SELECT coalesce(delivery_fee,0) INTO v_ship FROM public.orders WHERE id = v.order_id;
  v_fee := public.cocgo_order_fee_calc(v.order_id);
  INSERT INTO public.cocgo_fee_entries(assignment_id, order_id, courier_id, shipping_fee_kept, eligible_kg, fee_per_kg,
         company_fee, include_fat, unweighed_lines, unclassified_lines, breakdown)
  VALUES (v.id, v.order_id, v.courier_id, v_ship, (v_fee->>'eligible_kg')::numeric, (v_fee->>'fee_per_kg')::numeric,
          (v_fee->>'company_fee')::numeric, (v_fee->>'include_fat')::boolean, (v_fee->>'unweighed_lines')::int,
          (v_fee->>'unclassified_lines')::int, v_fee->'lines')
  ON CONFLICT (assignment_id) DO NOTHING;

  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'delivered',
    jsonb_build_object('amount', p_amount_collected, 'method', p_payment_method, 'note', p_note), p_idempotency_key);
  RETURN jsonb_build_object('ok', true, 'shipping_fee_kept', v_ship, 'eligible_kg', v_fee->'eligible_kg',
                            'company_fee', v_fee->'company_fee');
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_mark_postponed(p_assignment_id uuid, p_reason text, p_until date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_assignments;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  IF nullif(btrim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'سبب التأجيل مطلوب'; END IF;
  UPDATE public.cocgo_assignments SET status = 'postponed', reason = btrim(p_reason), postponed_until = p_until, updated_at = now()
   WHERE id = v.id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'postponed', jsonb_build_object('reason', p_reason, 'until', p_until));
  RETURN jsonb_build_object('ok', true, 'status', 'postponed');
END $$;

-- Courier "cancel" = customer refused/unreachable. The ORDER is not cancelled here;
-- sales decides (re-assign or cancel in coceg). Goods go back to the warehouse.
CREATE OR REPLACE FUNCTION public.cocgo_mark_cancelled(p_assignment_id uuid, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cocgo_assignments;
BEGIN
  v := public._cocgo_own_active(p_assignment_id);
  IF nullif(btrim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'سبب الإلغاء مطلوب'; END IF;
  UPDATE public.cocgo_assignments SET status = 'cancelled', reason = btrim(p_reason), closed_at = now(), updated_at = now()
   WHERE id = v.id;
  PERFORM public._cocgo_log(v.id, v.order_id, v.courier_id, 'cancel_requested', jsonb_build_object('reason', p_reason));
  RETURN jsonb_build_object('ok', true, 'status', 'cancelled', 'order_cancelled', false);
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_my_summary()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_c uuid := public.cocgo_current_courier(); r jsonb;
BEGIN
  IF v_c IS NULL THEN RAISE EXCEPTION 'هذا الحساب ليس مندوب cocgo نشط' USING ERRCODE = '42501'; END IF;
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
    'pending_handover', (SELECT to_jsonb(h) - 'courier_id' FROM public.cocgo_handovers h WHERE courier_id = v_c AND status = 'pending')
  ) INTO r;
  RETURN r;
END $$;

-- =====================================================================
-- RPCs — two-sided cash handover
-- =====================================================================
CREATE OR REPLACE FUNCTION public.cocgo_declare_handover(p_declared_amount numeric, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_c uuid := public.cocgo_current_courier(); v_id uuid; v_cash numeric; v_ship numeric; v_n int;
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
  RETURN jsonb_build_object('ok', true, 'handover_id', v_id, 'orders', v_n, 'cash_collected', v_cash,
                            'shipping_kept', v_ship, 'expected_cash', v_cash - v_ship, 'declared', p_declared_amount);
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_confirm_handover(p_handover_id uuid, p_received_amount numeric,
  p_note text DEFAULT NULL, p_post_treasury boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_h public.cocgo_handovers; v_var numeric; v_txn uuid; v_name text;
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

  -- mark the orders collected (same columns the existing collection screens use)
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
  RETURN jsonb_build_object('ok', true, 'handover_id', p_handover_id, 'received', p_received_amount,
                            'expected', v_h.expected_cash, 'variance', v_var, 'treasury_txn_id', v_txn);
END $$;

CREATE OR REPLACE FUNCTION public.cocgo_reject_handover(p_handover_id uuid, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_h public.cocgo_handovers;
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
  RETURN jsonb_build_object('ok', true, 'status', 'rejected');
END $$;

-- =====================================================================
-- Existing function fix: approve_courier_cash_handover
--   * add 'accountant' (cash receipt is confirmed by the accountant)
--   * drop the 'admin' literal: it is not an app_role value, and comparing the
--     enum column to it raises 22P02, so the old check failed for every caller.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.approve_courier_cash_handover(p_txn_id uuid, p_note text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_txn RECORD;
BEGIN
  IF p_txn_id IS NULL THEN RAISE EXCEPTION 'txn_id is required'; END IF;

  IF NOT public.has_any_role(v_user, ARRAY['financial_manager','main_treasury_approver','general_manager','accountant']::public.app_role[]) THEN
    RAISE EXCEPTION 'صلاحية غير كافية لاعتماد التوريد';
  END IF;

  SELECT * INTO v_txn FROM public.main_warehouse_treasury_txns WHERE id = p_txn_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الحركة غير موجودة'; END IF;
  IF v_txn.category <> 'courier_deposit' THEN
    RAISE EXCEPTION 'هذه الحركة ليست توريد نقدية مندوب';
  END IF;

  IF v_txn.status IN ('posted', 'approved') THEN
    UPDATE public.main_warehouse_treasury_txns
    SET approved_by = COALESCE(approved_by, v_user),
        approved_at = COALESCE(approved_at, now()),
        notes = CASE WHEN NULLIF(p_note,'') IS NULL THEN notes
                     ELSE COALESCE(notes,'') || ' | تأكيد اعتماد: ' || p_note END
    WHERE id = p_txn_id
      AND (approved_by IS NULL OR approved_at IS NULL OR NULLIF(p_note,'') IS NOT NULL);
    RETURN jsonb_build_object('ok', true, 'txn_id', p_txn_id, 'amount', v_txn.amount, 'idempotent', true, 'status', v_txn.status);
  END IF;

  IF v_txn.status <> 'pending_approval' THEN
    RAISE EXCEPTION 'هذه الحركة ليست بانتظار الاعتماد (الحالة: %)', v_txn.status;
  END IF;

  UPDATE public.main_warehouse_treasury_txns
  SET status = 'posted', approved_by = v_user, approved_at = now(),
      notes = CASE WHEN NULLIF(p_note,'') IS NULL THEN notes ELSE COALESCE(notes,'') || ' | اعتماد: ' || p_note END
  WHERE id = p_txn_id;

  BEGIN
    INSERT INTO public.notifications(user_id, type, title, message, read)
    SELECT DISTINCT user_id, 'courier_cash_handover_approved', 'تم اعتماد التوريد',
      'تم اعتماد توريد ' || v_txn.amount::text || ' ج.م من المندوب ' || COALESCE(v_txn.courier_name,''), false
    FROM public.user_roles WHERE role IN ('warehouse_supervisor','financial_manager','accountant');
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN jsonb_build_object('ok', true, 'txn_id', p_txn_id, 'amount', v_txn.amount, 'idempotent', false);
END;
$function$;

-- =====================================================================
-- function privileges: no anon; internal helpers not callable by clients
-- =====================================================================
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'cocgo_current_courier()','cocgo_is_staff(uuid)','cocgo_is_dispatcher(uuid)','cocgo_is_cash_approver(uuid)',
    'cocgo_mask_phone(text)','cocgo_order_fee_calc(uuid)','cocgo_expected_amount(uuid)',
    '_cocgo_log(uuid,uuid,uuid,text,jsonb,text)','_cocgo_own_active(uuid)',
    'cocgo_register_courier(uuid,text,text)','cocgo_assign_order(uuid,uuid,numeric,text)','cocgo_set_settings(numeric,boolean)',
    'cocgo_my_orders(text)','cocgo_reveal_phone(uuid)','cocgo_start_delivery(uuid)',
    'cocgo_mark_delivered(uuid,numeric,text,text,text)','cocgo_mark_postponed(uuid,text,date)','cocgo_mark_cancelled(uuid,text)',
    'cocgo_my_summary()','cocgo_declare_handover(numeric,text)','cocgo_confirm_handover(uuid,numeric,text,boolean)',
    'cocgo_reject_handover(uuid,text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['_cocgo_log(uuid,uuid,uuid,text,jsonb,text)','_cocgo_own_active(uuid)',
                           'cocgo_expected_amount(uuid)','cocgo_order_fee_calc(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY[
    'cocgo_current_courier()','cocgo_is_staff(uuid)','cocgo_is_dispatcher(uuid)','cocgo_is_cash_approver(uuid)','cocgo_mask_phone(text)',
    'cocgo_register_courier(uuid,text,text)','cocgo_assign_order(uuid,uuid,numeric,text)','cocgo_set_settings(numeric,boolean)',
    'cocgo_my_orders(text)','cocgo_reveal_phone(uuid)','cocgo_start_delivery(uuid)',
    'cocgo_mark_delivered(uuid,numeric,text,text,text)','cocgo_mark_postponed(uuid,text,date)','cocgo_mark_cancelled(uuid,text)',
    'cocgo_my_summary()','cocgo_declare_handover(numeric,text)','cocgo_confirm_handover(uuid,numeric,text,boolean)',
    'cocgo_reject_handover(uuid,text)'] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;
