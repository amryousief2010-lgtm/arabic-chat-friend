-- COC shipping clerk phase 1. Additive. Sender going forward: نعام العاصمة only.
-- فرع المهندسين links to the existing Agouza warehouse; no duplicate stock location.
-- No production apply from this change set. Rollback: supabase/rollback/20261230100000_shipping_clerk_phase1_rollback.sql

CREATE TABLE IF NOT EXISTS public.shipping_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zodex_id integer UNIQUE,
  name text NOT NULL UNIQUE,
  warehouse_id uuid REFERENCES public.warehouses(id),
  is_agouza_alias boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_governorates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  default_delivery_fee numeric,
  sla_hours integer NOT NULL DEFAULT 48
);

CREATE TABLE IF NOT EXISTS public.shipping_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  governorate_id uuid NOT NULL REFERENCES public.shipping_governorates(id),
  name text NOT NULL,
  delivery_fee numeric,
  return_fee numeric,
  exchange_fee numeric,
  keywords text,
  UNIQUE (governorate_id, name)
);

CREATE TABLE IF NOT EXISTS public.shipping_statuses (
  code integer PRIMARY KEY,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  color text,
  next_codes integer[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public.shipping_failure_reasons (
  id integer PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.shipping_service_types (
  id integer PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.shipping_role_permissions (
  role public.app_role NOT NULL,
  perm text NOT NULL,
  allowed boolean NOT NULL,
  PRIMARY KEY (role, perm)
);

-- Phase 2 groundwork: courier commission. Screens come later.
CREATE TABLE IF NOT EXISTS public.shipping_couriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  branch_id uuid REFERENCES public.shipping_branches(id),
  commission_delivery numeric NOT NULL DEFAULT 100,
  company_share_delivery numeric NOT NULL DEFAULT 20,
  commission_override numeric,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  waybill text NOT NULL UNIQUE,
  parent_waybill text,
  order_id uuid REFERENCES public.orders(id),
  sender_name text NOT NULL DEFAULT 'نعام العاصمة',
  sender_zodex_id integer NOT NULL DEFAULT 215,
  recipient_name text,
  phone1 text,
  phone2 text,
  address text,
  governorate_id uuid REFERENCES public.shipping_governorates(id),
  area_id uuid REFERENCES public.shipping_areas(id),
  branch_id uuid REFERENCES public.shipping_branches(id),
  status_code integer NOT NULL DEFAULT 1 REFERENCES public.shipping_statuses(code),
  service_type_id integer REFERENCES public.shipping_service_types(id),
  failure_reason_id integer REFERENCES public.shipping_failure_reasons(id),
  cod numeric,
  shipping_fee numeric,
  return_fee numeric,
  product_text text,
  pieces integer DEFAULT 1,
  notes text,
  postpone_date date,
  courier_id uuid REFERENCES public.shipping_couriers(id),
  source text NOT NULL DEFAULT 'coc',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shipping_shipments_sender_chk CHECK (sender_zodex_id = 215)
);
CREATE INDEX IF NOT EXISTS shipping_shipments_status_idx ON public.shipping_shipments (status_code, updated_at DESC);
CREATE INDEX IF NOT EXISTS shipping_shipments_phone_idx ON public.shipping_shipments (phone1);

CREATE TABLE IF NOT EXISTS public.shipping_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipping_shipments(id),
  from_code integer,
  to_code integer NOT NULL,
  reason_id integer,
  postpone_date date,
  note text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipping_shipments(id),
  body text NOT NULL,
  notify_sender boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Before/after audit. Corrections are reverse entries; rows are never deleted.
CREATE TABLE IF NOT EXISTS public.shipping_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid REFERENCES public.shipping_shipments(id),
  action text NOT NULL,
  before_row jsonb,
  after_row jsonb,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sheet_no serial,
  sheet_type text NOT NULL CHECK (sheet_type IN ('pickup','courier','returned','travel','returned_travel')),
  branch_id uuid REFERENCES public.shipping_branches(id),
  courier_id uuid REFERENCES public.shipping_couriers(id),
  status text NOT NULL DEFAULT 'open',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_sheet_items (
  sheet_id uuid NOT NULL REFERENCES public.shipping_sheets(id),
  shipment_id uuid NOT NULL REFERENCES public.shipping_shipments(id),
  PRIMARY KEY (sheet_id, shipment_id)
);

CREATE TABLE IF NOT EXISTS public.shipping_inventory_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.shipping_branches(id),
  scanned_waybills text[] NOT NULL DEFAULT '{}',
  missing_waybills text[] NOT NULL DEFAULT '{}',
  extra_waybills text[] NOT NULL DEFAULT '{}',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Import groundwork only. No data load in this phase.
CREATE TABLE IF NOT EXISTS public.shipping_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('shipments','notes','history')),
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  row_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.shipping_import_batches(id),
  waybill text,
  payload jsonb NOT NULL,
  applied boolean NOT NULL DEFAULT false
);

CREATE OR REPLACE FUNCTION public.shipping_import_reconcile(p_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows integer;
  v_matched integer;
BEGIN
  SELECT count(*) INTO v_rows FROM public.shipping_import_rows WHERE batch_id = p_batch_id;
  SELECT count(*) INTO v_matched
    FROM public.shipping_import_rows r
    JOIN public.shipping_shipments s ON s.waybill = r.waybill
   WHERE r.batch_id = p_batch_id;
  RETURN jsonb_build_object(
    'batch_id', p_batch_id,
    'rows', v_rows,
    'matched', v_matched,
    'difference', v_rows - v_matched
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_import_reconcile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_import_reconcile(uuid) TO authenticated, service_role;

-- Seed statuses, reasons, services, branches, governorates.
INSERT INTO public.shipping_statuses (code, name_ar, name_en, color) VALUES
  (1,'طلب بيك أب','Pickup Request','#c800ff'),
  (2,'تم استلام البيك أب','Pickup Done','#ff6600'),
  (3,'تم الاستلام في المخزن','Warehouse Received','#3337a3'),
  (4,'قيد التوصيل','Out For Delivery','#01901f'),
  (5,'تسليم ناجح','Success Delivery','#999100'),
  (6,'شحنة مؤجلة','Time Scheduled','#01dad7'),
  (7,'تم الارتجاع للمخزن','Returned to Warehouse','#006894'),
  (8,'تقفيل المرتجع','Returns Closing','#000000'),
  (13,'فشل التسليم','Un-Delivered','#e9021d'),
  (14,'تم الارتجاع للراسل','Returned to Shipper','#999999'),
  (16,'في الطريق للمخزن','Dispatch to Warehouse','#000000'),
  (17,'استبدال او استلام طرد','Replacement / Cargo Receiving','#000000'),
  (18,'تسليم جزئي','Partial Delivery','#000000'),
  (19,'تهرب بعد الوصول و التنسيق','Escaped','#000000'),
  (20,'رفض الاستلام و تم دفع الشحن','Returned & Cost Paid','#000000'),
  (21,'مرتجع جزئي','Partial Return','#000000'),
  (22,'مرتجع استبدال','Replacement - Return','#e1ff00'),
  (24,'طرد مرتجع','Cargo - Return','#000000'),
  (25,'رفض الاستلام و رفض والدفع','Refused Received & Payment','#e9021d'),
  (26,'في الطريق إلي الفرع','Dispatch to Store','#000000'),
  (27,'في الطريق للتاجر','Dispatch to Shipper','#000000'),
  (28,'مرتجعات الى','Return to','#000000'),
  (31,'مرتجعات بالفرع','Returned in Bransh','#000000'),
  (32,'تخصيص البيك أب','Pickup Assignment','#000000'),
  (100,'معلقة (متابعة مع الراسل)','Hold (Follow with Shipper)','#000000'),
  (105,'مرتجعات انتجريشن','Integration Returns','#000000'),
  (110,'خروج للمخزن وعدم وصول','Out to Branch & didn''t arrive','#000000'),
  (115,'استلام انتجريشن','Receive Integration','#000000'),
  (120,'وصول لمخزن خطأ','Receive in wrong Branch','#000000'),
  (125,'استلام في الفرع','Branch Received','#000000'),
  (135,'تم تاكيد الافادة','for sure','#1e1414'),
  (155,'جاهز للاستلام (بواسطة الراسل)','Ready for Receiving (by Shipper)','#000000'),
  (330,'تخصيص البيك أب','Customizing the pickup','#e9021d'),
  (400,'توجيه إلى منطقة التوزيع','توجيه إلى منطقة التوزيع','#000000'),
  (450,'توجيه من منطقة التوزيع','توجيه من منطقة التوزيع','#000000'),
  (700,'تأكيد الاستلام - واتساب','تأكيد الاستلام - واتساب','#00b344'),
  (750,'جاهز للاستلام (واتساب)','جاهز للاستلام (واتساب)','#000000'),
  (800,'تأجيل (عبر الواتساب)','تأجيل (عبر الواتساب)','#000000')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.shipping_failure_reasons (id, name) VALUES
  (1,'رفض الاستلام و رفض الدفع'),(2,'شحنة ملغاه'),(3,'رقم خاطئ'),
  (4,'تهرب قبل الوصول والتنسيق'),(5,'شحنة مرتجع'),(6,'جودة المنتج غير مقبولة'),
  (12,'التليفون مغلق باستمرار'),(13,'العميل لا يرد'),(14,'العميل لم يطلب شىء'),
  (15,'العميل بيكنسل'),(17,'العميل لغى الاوردر'),(18,'اختلاف سعر المنتج')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_service_types (id, name) VALUES
  (1,'تسليم و تحصيل'),(2,'استبدال'),(3,'جلب مرتجع'),
  (4,'تحصيل فقط'),(5,'تسليم بريدي'),(6,'تسليم نفس اليوم')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_branches (zodex_id, name, is_agouza_alias) VALUES
  (1,'اسيوط',false),
  (3,'مخزن المؤجلات',false),
  (4,'مخزن المرتجعات',false),
  (5,'فرع المهندسين',true),
  (6,'مخزن الشحن',false),
  (11,'فرع الاسكندرية',false),
  (12,'فرع السلف',false),
  (13,'مصر',false)
ON CONFLICT (name) DO NOTHING;

UPDATE public.shipping_branches b
   SET warehouse_id = w.id
  FROM public.warehouses w
 WHERE b.name = 'فرع المهندسين'
   AND w.id = 'a970d469-37df-40e1-b99f-a49195a3778e';

INSERT INTO public.shipping_governorates (name, default_delivery_fee) VALUES
  ('القاهرة',65),('الجيزة',75),('الإسكندرية',NULL),('الدقهلية',NULL),('البحر الأحمر',NULL),
  ('البحيرة',NULL),('الفيوم',NULL),('الغربية',NULL),('الإسماعيلية',NULL),('المنوفية',NULL),
  ('المنيا',NULL),('القليوبية',NULL),('الوادي الجديد',NULL),('السويس',NULL),('أسوان',NULL),
  ('أسيوط',NULL),('بني سويف',NULL),('بورسعيد',NULL),('دمياط',NULL),('الشرقية',NULL),
  ('جنوب سيناء',NULL),('كفر الشيخ',NULL),('مطروح',NULL),('الأقصر',NULL),('قنا',NULL),
  ('شمال سيناء',NULL),('سوهاج',NULL)
ON CONFLICT (name) DO NOTHING;

-- RLS
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_branches','shipping_governorates','shipping_areas','shipping_statuses',
    'shipping_failure_reasons','shipping_service_types','shipping_role_permissions',
    'shipping_couriers','shipping_shipments','shipping_status_history','shipping_notes',
    'shipping_audit_log','shipping_sheets','shipping_sheet_items','shipping_inventory_counts',
    'shipping_import_batches','shipping_import_rows'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- shipping_clerk cannot be referenced in policies in the same transaction as ADD VALUE
-- on some Postgres versions if the enum value is new. Use text compare via role name
-- through has_any_role after commit; for this migration, grant managers + warehouse roles
-- and shipping_clerk via a stable helper created after the enum add.
CREATE OR REPLACE FUNCTION public.shipping_can_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_any_role(auth.uid(), ARRAY[
    'shipping_clerk','general_manager','executive_manager',
    'warehouse_supervisor','agouza_warehouse_keeper'
  ]::public.app_role[]);
$$;
REVOKE ALL ON FUNCTION public.shipping_can_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_can_access() TO authenticated;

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
      'CREATE POLICY shipping_access ON public.%I FOR ALL TO authenticated USING (public.shipping_can_access()) WITH CHECK (public.shipping_can_access())',
      t
    );
  END LOOP;
END $$;

-- Audit log is append-only for authenticated users.
REVOKE UPDATE, DELETE ON public.shipping_audit_log FROM authenticated;
REVOKE DELETE ON public.shipping_shipments FROM authenticated;
REVOKE DELETE ON public.shipping_notes FROM authenticated;
REVOKE DELETE ON public.shipping_status_history FROM authenticated;
