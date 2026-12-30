-- COC shipping phase 2: couriers, commissions, dispatch, COD capture, locations.
-- Additive. No safe/ledger posting (phase 3). No production apply from this change set.
-- Rollback: supabase/rollback/20261230121000_shipping_couriers_phase2_rollback.sql

ALTER TABLE public.shipping_couriers
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS phone2 text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS national_id text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS area_text text,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS courier_type text NOT NULL DEFAULT 'delivery',
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS max_out_for_delivery integer,
  ADD COLUMN IF NOT EXISTS delivery_hours text,
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS lat numeric,
  ADD COLUMN IF NOT EXISTS lng numeric,
  ADD COLUMN IF NOT EXISTS last_location_at timestamptz,
  ADD COLUMN IF NOT EXISTS rating numeric,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'shipping_couriers_type_chk'
  ) THEN
    ALTER TABLE public.shipping_couriers
      ADD CONSTRAINT shipping_couriers_type_chk
      CHECK (courier_type IN ('delivery', 'integration', 'external_company'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS shipping_couriers_phone_uidx
  ON public.shipping_couriers (phone) WHERE phone IS NOT NULL AND phone <> '';
CREATE UNIQUE INDEX IF NOT EXISTS shipping_couriers_user_uidx
  ON public.shipping_couriers (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS shipping_couriers_branch_idx ON public.shipping_couriers (branch_id);
CREATE INDEX IF NOT EXISTS shipping_shipments_courier_idx ON public.shipping_shipments (courier_id, status_code);

CREATE TABLE IF NOT EXISTS public.shipping_commission_rules (
  outcome text PRIMARY KEY CHECK (outcome IN (
    'delivery','exchange','partial','returns','refused','returned_shipping_paid','pickup'
  )),
  status_codes integer[] NOT NULL,
  courier_amount numeric NOT NULL,
  company_amount numeric NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_courier_commission_overrides (
  courier_id uuid NOT NULL REFERENCES public.shipping_couriers(id),
  outcome text NOT NULL REFERENCES public.shipping_commission_rules(outcome),
  courier_amount numeric,
  company_amount numeric,
  PRIMARY KEY (courier_id, outcome)
);

CREATE TABLE IF NOT EXISTS public.shipping_courier_work_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid NOT NULL REFERENCES public.shipping_couriers(id),
  governorate_id uuid REFERENCES public.shipping_governorates(id),
  area_id uuid REFERENCES public.shipping_areas(id),
  commission_delivery numeric,
  commission_exchange numeric,
  commission_returns numeric,
  commission_refused numeric,
  commission_returned_paid numeric,
  commission_pickup numeric,
  company_delivery numeric,
  UNIQUE (courier_id, governorate_id, area_id)
);
CREATE INDEX IF NOT EXISTS shipping_courier_work_areas_courier_idx
  ON public.shipping_courier_work_areas (courier_id);

CREATE TABLE IF NOT EXISTS public.shipping_dispatch_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipping_shipments(id),
  courier_id uuid NOT NULL REFERENCES public.shipping_couriers(id),
  sheet_id uuid REFERENCES public.shipping_sheets(id),
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','received','returned','delivered')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  returned_at timestamptz,
  assigned_by uuid
);
CREATE INDEX IF NOT EXISTS shipping_dispatch_assignments_courier_idx
  ON public.shipping_dispatch_assignments (courier_id, status);
CREATE INDEX IF NOT EXISTS shipping_dispatch_assignments_shipment_idx
  ON public.shipping_dispatch_assignments (shipment_id);
CREATE INDEX IF NOT EXISTS shipping_dispatch_assignments_sheet_idx
  ON public.shipping_dispatch_assignments (sheet_id);

CREATE TABLE IF NOT EXISTS public.shipping_cod_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipping_shipments(id),
  courier_id uuid NOT NULL REFERENCES public.shipping_couriers(id),
  amount numeric NOT NULL,
  collected_at timestamptz NOT NULL DEFAULT now(),
  settled boolean NOT NULL DEFAULT false,
  note text,
  created_by uuid
);
CREATE INDEX IF NOT EXISTS shipping_cod_collections_courier_idx
  ON public.shipping_cod_collections (courier_id, collected_at DESC);
CREATE INDEX IF NOT EXISTS shipping_cod_collections_shipment_idx
  ON public.shipping_cod_collections (shipment_id);

CREATE TABLE IF NOT EXISTS public.shipping_courier_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid NOT NULL REFERENCES public.shipping_couriers(id),
  shipment_id uuid REFERENCES public.shipping_shipments(id),
  lat numeric NOT NULL,
  lng numeric NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_courier_locations_courier_idx
  ON public.shipping_courier_locations (courier_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS public.shipping_staff_role_map (
  zodex_level text PRIMARY KEY,
  coc_role public.app_role NOT NULL,
  label_ar text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.shipping_member_login_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid REFERENCES public.shipping_couriers(id),
  user_id uuid,
  ip text,
  user_agent text,
  lat numeric,
  lng numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_member_login_log_courier_idx
  ON public.shipping_member_login_log (courier_id, created_at DESC);

INSERT INTO public.shipping_commission_rules (outcome, status_codes, courier_amount, company_amount) VALUES
  ('delivery', ARRAY[5], 100, 20),
  ('exchange', ARRAY[17,22], 100, 20),
  ('partial', ARRAY[18,21], 100, 20),
  ('returns', ARRAY[7,8,14,24,28,31], 0, 0),
  ('refused', ARRAY[25], 0, 0),
  ('returned_shipping_paid', ARRAY[20], 0, 120),
  ('pickup', ARRAY[2,32], 0, 0)
ON CONFLICT (outcome) DO NOTHING;

INSERT INTO public.shipping_staff_role_map (zodex_level, coc_role, label_ar) VALUES
  ('متابعة', 'shipping_clerk', 'موظفة الشحن'),
  ('Operations Manager', 'shipping_ops_manager', 'مدير التشغيل'),
  ('حسابات', 'accountant', 'محاسب'),
  ('Admin', 'general_manager', 'المدير العام'),
  ('Help Desk', 'shipping_helpdesk', 'مكتب المساعدة'),
  ('مندوب توصيل', 'shipping_courier', 'مندوب الشحن')
ON CONFLICT (zodex_level) DO NOTHING;

INSERT INTO public.shipping_couriers (display_name, branch_id, courier_type, company_name, commission_delivery, company_share_delivery, active)
SELECT v.name, b.id, v.ctype, v.company, 100, 20, true
FROM (VALUES
  ('ادم عبدالعال','فرع المهندسين','delivery',NULL),
  ('محمد سمير','فرع المهندسين','delivery',NULL),
  ('مازن','فرع المهندسين','delivery',NULL),
  ('مازن عاطف','فرع المهندسين','delivery',NULL),
  ('كيرلس حربى (عربية)','فرع المهندسين','delivery',NULL),
  ('هانى حسام (جوكر)','فرع المهندسين','delivery',NULL),
  ('على السيد (عربية)','فرع المهندسين','delivery',NULL),
  ('عمر خالد','فرع المهندسين','delivery',NULL),
  ('احمد صلاح محمد','فرع المهندسين','delivery',NULL),
  ('ابو بكر على احمد','فرع المهندسين','delivery',NULL),
  ('مصطفي محمود','فرع المهندسين','delivery',NULL),
  ('وان اكسبريس','فرع المهندسين','external_company','وان اكسبريس'),
  ('ايجل الصعيد','فرع المهندسين','external_company','ايجل الصعيد'),
  ('فريد الخواجة','فرع المهندسين','delivery',NULL),
  ('دهب للشحن','فرع المهندسين','external_company','دهب للشحن'),
  ('احمد خالد','فرع المهندسين','delivery',NULL),
  ('عماد الشاعر','فرع المهندسين','delivery',NULL),
  ('محمد رافت مندوب','مصر','delivery',NULL),
  ('محمد حسين','مصر','delivery',NULL),
  ('تامر راضي','مصر','delivery',NULL),
  ('كريم','مصر','delivery',NULL),
  ('محمود مجدي','مصر','delivery',NULL)
) AS v(name, branch, ctype, company)
JOIN public.shipping_branches b ON b.name = v.branch
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_couriers c WHERE c.display_name = v.name
);

CREATE OR REPLACE FUNCTION public.shipping_staff_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_any_role(auth.uid(), ARRAY[
    'shipping_clerk','shipping_ops_manager','shipping_helpdesk','accountant',
    'general_manager','executive_manager','warehouse_supervisor','agouza_warehouse_keeper'
  ]::public.app_role[]);
$$;
REVOKE ALL ON FUNCTION public.shipping_staff_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_staff_access() TO authenticated;

CREATE OR REPLACE FUNCTION public.shipping_can_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.shipping_staff_access();
$$;

CREATE OR REPLACE FUNCTION public.shipping_my_courier_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id
    FROM public.shipping_couriers c
   WHERE c.user_id = auth.uid()
     AND c.active
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.shipping_my_courier_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_my_courier_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.shipping_resolve_commission(p_courier_id uuid, p_status_code integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_outcome text;
  v_courier numeric;
  v_company numeric;
  v_override public.shipping_courier_commission_overrides%ROWTYPE;
  v_rule public.shipping_commission_rules%ROWTYPE;
  v_area public.shipping_courier_work_areas%ROWTYPE;
BEGIN
  SELECT * INTO v_rule
    FROM public.shipping_commission_rules
   WHERE p_status_code = ANY (status_codes)
   LIMIT 1;
  v_outcome := v_rule.outcome;

  SELECT * INTO v_override
    FROM public.shipping_courier_commission_overrides
   WHERE courier_id = p_courier_id AND outcome = v_outcome;

  IF v_override.courier_id IS NOT NULL THEN
    v_courier := COALESCE(v_override.courier_amount, v_rule.courier_amount, 0);
    v_company := COALESCE(v_override.company_amount, v_rule.company_amount, 0);
    RETURN jsonb_build_object('outcome', v_outcome, 'courier', v_courier, 'company', v_company, 'source', 'courier_override');
  END IF;

  SELECT * INTO v_area
    FROM public.shipping_courier_work_areas
   WHERE courier_id = p_courier_id
   ORDER BY area_id NULLS LAST
   LIMIT 1;

  IF v_area.id IS NOT NULL AND v_outcome = 'delivery' AND v_area.commission_delivery IS NOT NULL THEN
    RETURN jsonb_build_object(
      'outcome', v_outcome,
      'courier', v_area.commission_delivery,
      'company', COALESCE(v_area.company_delivery, 20),
      'source', 'work_area'
    );
  END IF;

  IF v_rule.outcome IS NOT NULL THEN
    RETURN jsonb_build_object(
      'outcome', v_rule.outcome,
      'courier', v_rule.courier_amount,
      'company', v_rule.company_amount,
      'source', 'status_rule'
    );
  END IF;

  RETURN jsonb_build_object('outcome', NULL, 'courier', 0, 'company', 0, 'source', 'default');
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_resolve_commission(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_resolve_commission(uuid, integer) TO authenticated, service_role;

-- Staff keep full access. Couriers get scoped policies below.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_commission_rules','shipping_courier_commission_overrides','shipping_courier_work_areas',
    'shipping_dispatch_assignments','shipping_cod_collections','shipping_courier_locations',
    'shipping_staff_role_map','shipping_member_login_log'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_access ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY shipping_access ON public.%I FOR ALL TO authenticated USING (public.shipping_staff_access()) WITH CHECK (public.shipping_staff_access())',
      t
    );
  END LOOP;
END $$;

-- Refresh phase 1 staff policy to the expanded staff helper (courier is excluded).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_branches','shipping_governorates','shipping_areas','shipping_statuses',
    'shipping_failure_reasons','shipping_service_types','shipping_couriers',
    'shipping_shipments','shipping_status_history','shipping_notes','shipping_audit_log',
    'shipping_sheets','shipping_sheet_items','shipping_inventory_counts',
    'shipping_import_batches','shipping_import_rows','shipping_role_permissions'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS shipping_access ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY shipping_access ON public.%I FOR ALL TO authenticated USING (public.shipping_staff_access()) WITH CHECK (public.shipping_staff_access())',
      t
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS shipping_courier_own_row ON public.shipping_couriers;
CREATE POLICY shipping_courier_own_row ON public.shipping_couriers
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS shipping_courier_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_own_shipments ON public.shipping_shipments
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_update_own_shipments ON public.shipping_shipments;
CREATE POLICY shipping_courier_update_own_shipments ON public.shipping_shipments
  FOR UPDATE TO authenticated
  USING (courier_id = public.shipping_my_courier_id())
  WITH CHECK (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_own_history ON public.shipping_status_history;
CREATE POLICY shipping_courier_own_history ON public.shipping_status_history
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.shipping_shipments s
     WHERE s.id = shipment_id AND s.courier_id = public.shipping_my_courier_id()
  ));

DROP POLICY IF EXISTS shipping_courier_insert_history ON public.shipping_status_history;
CREATE POLICY shipping_courier_insert_history ON public.shipping_status_history
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.shipping_shipments s
     WHERE s.id = shipment_id AND s.courier_id = public.shipping_my_courier_id()
  ));

DROP POLICY IF EXISTS shipping_courier_own_notes ON public.shipping_notes;
CREATE POLICY shipping_courier_own_notes ON public.shipping_notes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.shipping_shipments s
     WHERE s.id = shipment_id AND s.courier_id = public.shipping_my_courier_id()
  ));

DROP POLICY IF EXISTS shipping_courier_insert_notes ON public.shipping_notes;
CREATE POLICY shipping_courier_insert_notes ON public.shipping_notes
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.shipping_shipments s
     WHERE s.id = shipment_id AND s.courier_id = public.shipping_my_courier_id()
  ));

DROP POLICY IF EXISTS shipping_courier_own_assignments ON public.shipping_dispatch_assignments;
CREATE POLICY shipping_courier_own_assignments ON public.shipping_dispatch_assignments
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_update_assignments ON public.shipping_dispatch_assignments;
CREATE POLICY shipping_courier_update_assignments ON public.shipping_dispatch_assignments
  FOR UPDATE TO authenticated
  USING (courier_id = public.shipping_my_courier_id())
  WITH CHECK (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_own_cod ON public.shipping_cod_collections;
CREATE POLICY shipping_courier_own_cod ON public.shipping_cod_collections
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_insert_cod ON public.shipping_cod_collections;
CREATE POLICY shipping_courier_insert_cod ON public.shipping_cod_collections
  FOR INSERT TO authenticated
  WITH CHECK (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_insert_location ON public.shipping_courier_locations;
CREATE POLICY shipping_courier_insert_location ON public.shipping_courier_locations
  FOR INSERT TO authenticated
  WITH CHECK (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_own_locations ON public.shipping_courier_locations;
CREATE POLICY shipping_courier_own_locations ON public.shipping_courier_locations
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

DROP POLICY IF EXISTS shipping_courier_read_statuses ON public.shipping_statuses;
CREATE POLICY shipping_courier_read_statuses ON public.shipping_statuses
  FOR SELECT TO authenticated
  USING (public.shipping_my_courier_id() IS NOT NULL);

DROP POLICY IF EXISTS shipping_courier_read_reasons ON public.shipping_failure_reasons;
CREATE POLICY shipping_courier_read_reasons ON public.shipping_failure_reasons
  FOR SELECT TO authenticated
  USING (public.shipping_my_courier_id() IS NOT NULL);

DROP POLICY IF EXISTS shipping_courier_read_sheets ON public.shipping_sheets;
CREATE POLICY shipping_courier_read_sheets ON public.shipping_sheets
  FOR SELECT TO authenticated
  USING (courier_id = public.shipping_my_courier_id());

REVOKE DELETE ON public.shipping_cod_collections FROM authenticated;
REVOKE DELETE ON public.shipping_dispatch_assignments FROM authenticated;
REVOKE DELETE ON public.shipping_courier_locations FROM authenticated;
REVOKE UPDATE, DELETE ON public.shipping_member_login_log FROM authenticated;
REVOKE DELETE ON public.shipping_couriers FROM authenticated;
