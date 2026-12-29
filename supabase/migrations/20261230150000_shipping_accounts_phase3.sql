-- COC shipping phase 3: accounts, safes, collection, supply. Additive.
-- No production apply from this change set.
-- Rollback: supabase/rollback/20261230150000_shipping_accounts_phase3_rollback.sql

CREATE TABLE IF NOT EXISTS public.shipping_payment_methods (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.shipping_fin_op_types (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE,
  nature text NOT NULL CHECK (nature IN ('payment','revenue','expense','transfer')),
  payment_method text REFERENCES public.shipping_payment_methods(name)
);

CREATE TABLE IF NOT EXISTS public.shipping_safes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_code text UNIQUE,
  display_name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('courier','manager','sender','company')),
  branch_name text,
  imported_balance numeric,
  imported_advances numeric,
  imported_commissions numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_fin_ops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zodex_op_id text UNIQUE,
  op_type text NOT NULL,
  payment_method text,
  amount numeric NOT NULL,
  shipping_cost numeric,
  commission numeric,
  from_name text,
  to_name text,
  from_code text,
  to_code text,
  from_branch text,
  to_branch text,
  expense_branch text,
  sender_branch text,
  waybill text,
  order_ref text,
  area_name text,
  confirmed boolean NOT NULL DEFAULT false,
  notes text,
  supply_report_no text,
  collection_report_no text,
  reverse_of uuid REFERENCES public.shipping_fin_ops(id),
  source_dataset text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_fin_ops_waybill_idx ON public.shipping_fin_ops (waybill);
CREATE INDEX IF NOT EXISTS shipping_fin_ops_type_idx ON public.shipping_fin_ops (op_type, created_at DESC);
CREATE INDEX IF NOT EXISTS shipping_fin_ops_reverse_idx ON public.shipping_fin_ops (reverse_of);

CREATE TABLE IF NOT EXISTS public.shipping_safe_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_safe_id uuid REFERENCES public.shipping_safes(id),
  to_safe_id uuid REFERENCES public.shipping_safes(id),
  amount numeric NOT NULL,
  fin_op_id uuid REFERENCES public.shipping_fin_ops(id),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_safe_transfers_from_idx ON public.shipping_safe_transfers (from_safe_id);
CREATE INDEX IF NOT EXISTS shipping_safe_transfers_to_idx ON public.shipping_safe_transfers (to_safe_id);

CREATE TABLE IF NOT EXISTS public.shipping_collection_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zodex_report_no text UNIQUE,
  courier_name text,
  courier_id uuid REFERENCES public.shipping_couriers(id),
  admin_name text,
  total_cod numeric NOT NULL DEFAULT 0,
  total_shipping numeric NOT NULL DEFAULT 0,
  total_commission numeric NOT NULL DEFAULT 0,
  notes text,
  confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_collection_items (
  report_id uuid NOT NULL REFERENCES public.shipping_collection_reports(id),
  shipment_id uuid REFERENCES public.shipping_shipments(id),
  waybill text NOT NULL,
  cod numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  commission numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (report_id, waybill)
);

CREATE TABLE IF NOT EXISTS public.shipping_supply_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zodex_report_no text UNIQUE,
  sender_name text NOT NULL DEFAULT 'نعام العاصمة',
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  admin_name text,
  payment_method text,
  bank_name text,
  header_amount numeric,
  row_cod numeric NOT NULL DEFAULT 0,
  row_shipping numeric NOT NULL DEFAULT 0,
  row_net numeric NOT NULL DEFAULT 0,
  confirmed boolean NOT NULL DEFAULT false,
  cash_received boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_supply_items (
  report_id uuid NOT NULL REFERENCES public.shipping_supply_reports(id),
  shipment_id uuid REFERENCES public.shipping_shipments(id),
  waybill text NOT NULL,
  cod numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  return_cost numeric NOT NULL DEFAULT 0,
  net numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (report_id, waybill)
);

CREATE TABLE IF NOT EXISTS public.shipping_expense_categories (
  name text PRIMARY KEY,
  nature text NOT NULL DEFAULT 'expense'
);

CREATE TABLE IF NOT EXISTS public.shipping_cash_totals (
  item text PRIMARY KEY,
  portal_total numeric,
  exported_total numeric,
  difference numeric
);

CREATE TABLE IF NOT EXISTS public.shipping_fin_review (
  flag text PRIMARY KEY,
  label text NOT NULL,
  detail text,
  amount numeric,
  reviewed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.shipping_payment_methods (id, name) VALUES
  ('cash','كاش'),('fawry','فوري'),('bank','تحويل بنكي'),('wallet','محفظة موبايل'),('cheque','شيك بنكي')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_fin_op_types (id, name, nature, payment_method) VALUES
  (1,'كاش','payment','كاش'),(2,'فوري','payment','فوري'),(3,'تحويل بنكي','payment','تحويل بنكي'),
  (4,'محفظة موبايل','payment','محفظة موبايل'),(5,'شيك بنكي','payment','شيك بنكي'),
  (6,'فاتورة خدمات اضافية','revenue',NULL),(7,'رسوم المتجر الإلكتروني','revenue',NULL),
  (8,'تكلفة التوصيل','revenue',NULL),(9,'تكلفة الارتجاع','revenue',NULL),
  (10,'أجور و مرتبات','expense',NULL),(11,'عمولات مناديب','expense',NULL),
  (12,'ايجار','expense',NULL),(13,'مرافق','expense',NULL),(14,'مصروفات اخرى','expense',NULL),
  (15,'سلف','transfer',NULL),(16,'توزيعات ارباح','expense',NULL),(17,'تكلفة وزن زائد','revenue',NULL),
  (18,'تسليم جزئي أو استبدال','revenue',NULL),(19,'ايرادات اخرى','revenue',NULL),
  (20,'عمولات المرتجعات','expense',NULL),(21,'دفعة مقدمة','transfer',NULL),
  (22,'بنزين و سولار','expense',NULL),(23,'مصروف عمولات البيك أب','expense',NULL),
  (24,'مصروفات صيانة','expense',NULL),(25,'خامات تغليف','expense',NULL),
  (26,'عهدة توريد نقدية','transfer',NULL),(27,'مصروفات - دعاية و اعلانات','expense',NULL),
  (28,'سداد مستحقات','transfer',NULL),(29,'مواد و خامات','expense',NULL),
  (30,'مكافاه','expense',NULL),(31,'عمولات مبيعات','expense',NULL),(32,'kpi مصروفات','expense',NULL),
  (33,'فرق عموله لمندوب','expense',NULL),(34,'مرتبات','expense',NULL),
  (35,'مصروفات مرتبات العربيات','expense',NULL),(36,'توريد رد عهده','transfer',NULL),
  (37,'نسبة تحصيل','revenue',NULL),(38,'مديونية عهدة','transfer',NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_expense_categories (name, nature)
SELECT name, nature FROM public.shipping_fin_op_types WHERE nature = 'expense'
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.shipping_safes (member_code, display_name, kind)
VALUES ('215', 'نعام العاصمة', 'sender')
ON CONFLICT (member_code) DO NOTHING;

CREATE OR REPLACE FUNCTION public.shipping_import_accounts_from_staging()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ops integer := 0;
  v_supply integer := 0;
  v_collect integer := 0;
  v_safes integer := 0;
  v_cash integer := 0;
BEGIN
  INSERT INTO public.shipping_fin_ops (
    zodex_op_id, op_type, payment_method, amount, shipping_cost, commission,
    from_name, to_name, from_code, to_code, from_branch, to_branch, expense_branch, sender_branch,
    waybill, order_ref, area_name, confirmed, notes, supply_report_no, source_dataset, created_at
  )
  SELECT
    payload->>'رقم',
    COALESCE(payload->>'نوع العملية', 'مصروفات اخرى'),
    CASE WHEN payload->>'نوع العملية' IN ('كاش','فوري','تحويل بنكي','محفظة موبايل','شيك بنكي')
      THEN payload->>'نوع العملية' END,
    COALESCE(NULLIF(payload->>'قيمة','')::numeric, 0),
    NULLIF(payload->>'تكلفة الشحن','')::numeric,
    NULLIF(payload->>'العمولة','')::numeric,
    NULLIF(payload->>'من',''),
    NULLIF(payload->>'إلي',''),
    NULLIF(payload->>'كود التسويق من',''),
    NULLIF(payload->>'كود التسويق إلي',''),
    NULLIF(payload->>'فرع العضو من',''),
    NULLIF(payload->>'فرع العضو إلى',''),
    NULLIF(payload->>'فرع المصروف',''),
    NULLIF(payload->>'فرع الراسل',''),
    COALESCE(waybill, NULLIF(payload->>'رقم البوليصة','')),
    NULLIF(payload->>'رقم الطلب',''),
    NULLIF(payload->>'المنطقة',''),
    COALESCE(payload->>'التأكيد','') IN ('نعم','yes','true'),
    NULLIF(payload->>'الملاحظات',''),
    NULLIF(payload->>'تقارير التوريد النقدي',''),
    dataset,
    now()
  FROM public.zodex_import_rows
  WHERE dataset IN ('fin_ops_from_215','fin_ops_to_215','expenses')
    AND COALESCE(payload->>'رقم', source_key) IS NOT NULL
  ON CONFLICT (zodex_op_id) DO NOTHING;
  GET DIAGNOSTICS v_ops = ROW_COUNT;

  INSERT INTO public.shipping_supply_reports (
    zodex_report_no, sender_name, admin_name, payment_method, bank_name, header_amount, confirmed, notes, created_at
  )
  SELECT
    COALESCE(payload->>'رقم التقرير', source_key),
    COALESCE(payload->>'الراسل', 'نعام العاصمة'),
    payload->>'الأدمن',
    payload->>'طرق الدفع',
    payload->>'اسم البنك',
    NULLIF(payload->>'مبلغ التقرير','')::numeric,
    COALESCE(payload->>'التأكيد','') <> '',
    payload->>'اسم التقرير',
    now()
  FROM public.zodex_import_rows
  WHERE dataset IN ('supply_reports_215','supply_reports_all')
    AND COALESCE(payload->>'الراسل','نعام العاصمة') = 'نعام العاصمة'
  ON CONFLICT (zodex_report_no) DO NOTHING;
  GET DIAGNOSTICS v_supply = ROW_COUNT;

  INSERT INTO public.shipping_collection_reports (
    zodex_report_no, courier_name, admin_name, total_cod, total_shipping, total_commission, notes, confirmed
  )
  SELECT
    COALESCE(payload->>'مسلسل', source_key),
    payload->>'المندوب',
    payload->>'الأدمن',
    COALESCE(NULLIF(payload->>'الاجمالي','')::numeric, 0),
    COALESCE(NULLIF(payload->>'تكلفة الشحن','')::numeric, 0),
    COALESCE(NULLIF(payload->>'العمولة','')::numeric, 0),
    payload->>'الملاحظات',
    true
  FROM public.zodex_import_rows
  WHERE dataset = 'collection_reports_all'
  ON CONFLICT (zodex_report_no) DO NOTHING;
  GET DIAGNOSTICS v_collect = ROW_COUNT;

  INSERT INTO public.shipping_safes (member_code, display_name, kind, branch_name, imported_balance, imported_advances, imported_commissions)
  SELECT payload->>'كود العضوية', COALESCE(payload->>'الاسم', source_key), 'courier', btrim(payload->>'فرع'),
         NULLIF(payload->>'الرصيد (شامل السلف)','')::numeric,
         NULLIF(payload->>'السلف','')::numeric,
         NULLIF(payload->>'العمولات','')::numeric
    FROM public.zodex_import_rows WHERE dataset = 'courier_balances'
  ON CONFLICT (member_code) DO UPDATE SET
    imported_balance = EXCLUDED.imported_balance,
    imported_advances = EXCLUDED.imported_advances,
    imported_commissions = EXCLUDED.imported_commissions,
    display_name = EXCLUDED.display_name;

  INSERT INTO public.shipping_safes (member_code, display_name, kind, branch_name, imported_balance, imported_advances)
  SELECT payload->>'كود العضوية', COALESCE(payload->>'الاسم', source_key), 'manager', btrim(payload->>'فرع'),
         NULLIF(payload->>'الرصيد','')::numeric,
         NULLIF(payload->>'السلف','')::numeric
    FROM public.zodex_import_rows WHERE dataset = 'manager_balances'
  ON CONFLICT (member_code) DO UPDATE SET
    imported_balance = EXCLUDED.imported_balance,
    imported_advances = EXCLUDED.imported_advances,
    display_name = EXCLUDED.display_name;
  GET DIAGNOSTICS v_safes = ROW_COUNT;

  INSERT INTO public.shipping_cash_totals (item, portal_total, exported_total, difference)
  SELECT source_key,
         NULLIF(payload->>'portal_total_EGP','')::numeric,
         NULLIF(payload->>'exported_data_EGP','')::numeric,
         NULLIF(payload->>'difference','')::numeric
    FROM public.zodex_import_rows WHERE dataset = 'cash_totals'
  ON CONFLICT (item) DO UPDATE SET
    portal_total = EXCLUDED.portal_total,
    exported_total = EXCLUDED.exported_total,
    difference = EXCLUDED.difference;
  GET DIAGNOSTICS v_cash = ROW_COUNT;

  INSERT INTO public.shipping_fin_review (flag, label, detail, amount)
  SELECT flag,
         COALESCE(detail, flag),
         detail,
         NULL
    FROM public.zodex_import_flags
   WHERE flag IN (
     'fin_ops_blank_source_2074',
     'cash_report_vs_supply_reports_12156',
     'courier_commission_88472_vs_unpaid_0',
     'expenses_blank_source_10'
   )
  ON CONFLICT (flag) DO UPDATE SET detail = EXCLUDED.detail, label = EXCLUDED.label;

  INSERT INTO public.shipping_fin_review (flag, label, detail, amount) VALUES
    ('fin_ops_blank_source_2074', 'عمليات بلا مصدر', 'تظهر للمراجعة ولا تُصحح تلقائيًا', 2074),
    ('cash_report_vs_supply_reports_12156', 'فرق تقرير الخزنة عن تقارير التوريد', 'فرق ظاهر للمحاسب محمد شعلة', 12156),
    ('courier_commission_88472_vs_unpaid_0', 'عمولة المناديب 88472 مقابل غير مدفوع 0', 'عمود العمولة لا يطابق غير المدفوع', 88472)
  ON CONFLICT (flag) DO NOTHING;

  RETURN jsonb_build_object(
    'ops_inserted', v_ops,
    'supply_inserted', v_supply,
    'collection_inserted', v_collect,
    'safes_upserted', v_safes,
    'cash_rows', v_cash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_import_accounts_from_staging() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_import_accounts_from_staging() TO service_role;

CREATE OR REPLACE FUNCTION public.shipping_reverse_fin_op(p_op_id uuid, p_note text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.shipping_fin_ops%ROWTYPE;
  v_id uuid;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT * INTO v_src FROM public.shipping_fin_ops WHERE id = p_op_id;
  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'operation not found';
  END IF;
  INSERT INTO public.shipping_fin_ops (
    op_type, payment_method, amount, shipping_cost, commission,
    from_name, to_name, waybill, notes, reverse_of, confirmed, created_by
  ) VALUES (
    v_src.op_type, v_src.payment_method, -v_src.amount, v_src.shipping_cost, v_src.commission,
    v_src.to_name, v_src.from_name, v_src.waybill, COALESCE(p_note, 'قيد عكسي'), v_src.id, true, auth.uid()
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_reverse_fin_op(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_reverse_fin_op(uuid, text) TO authenticated, service_role;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_payment_methods','shipping_fin_op_types','shipping_safes','shipping_fin_ops',
    'shipping_safe_transfers','shipping_collection_reports','shipping_collection_items',
    'shipping_supply_reports','shipping_supply_items','shipping_expense_categories',
    'shipping_cash_totals','shipping_fin_review'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_accounts_access ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY shipping_accounts_access ON public.%I FOR ALL TO authenticated USING (public.shipping_staff_access()) WITH CHECK (public.shipping_staff_access())',
      t
    );
  END LOOP;
END $$;

REVOKE DELETE ON public.shipping_fin_ops FROM authenticated;
REVOKE DELETE ON public.shipping_safe_transfers FROM authenticated;
REVOKE DELETE ON public.shipping_collection_reports FROM authenticated;
REVOKE DELETE ON public.shipping_supply_reports FROM authenticated;
