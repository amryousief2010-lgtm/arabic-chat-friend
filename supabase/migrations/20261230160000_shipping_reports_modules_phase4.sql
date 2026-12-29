-- Phase 4 catalogs and unused-but-required modules. Additive. No production apply.
-- Rollback: supabase/rollback/20261230160000_shipping_reports_modules_phase4_rollback.sql

CREATE TABLE IF NOT EXISTS public.shipping_task_types (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_task_statuses (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_id integer REFERENCES public.shipping_task_types(id),
  status_id integer REFERENCES public.shipping_task_statuses(id),
  title text NOT NULL,
  waybill text,
  assignee text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  member_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.shipping_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.shipping_chats(id),
  body text NOT NULL,
  author text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_chat_messages_chat_idx ON public.shipping_chat_messages (chat_id, created_at);

CREATE TABLE IF NOT EXISTS public.shipping_request_types (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_client_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_id integer REFERENCES public.shipping_request_types(id),
  sender_name text NOT NULL DEFAULT 'نعام العاصمة',
  body text,
  status text NOT NULL DEFAULT 'جديد',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_complaint_types (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_complaint_statuses (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_id integer REFERENCES public.shipping_complaint_types(id),
  status_id integer REFERENCES public.shipping_complaint_statuses(id),
  waybill text,
  body text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_whatsapp_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  body text,
  status text NOT NULL DEFAULT 'مسودة',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.shipping_whatsapp_bots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.shipping_whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  body text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.shipping_whatsapp_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.shipping_whatsapp_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_name text,
  points integer NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_merchant_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  name text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.shipping_merchant_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  category_id uuid REFERENCES public.shipping_merchant_categories(id),
  name text NOT NULL,
  sku text,
  price numeric,
  shelf text,
  stock numeric NOT NULL DEFAULT 0,
  reserved numeric NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.shipping_merchant_stock_tx (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.shipping_merchant_products(id),
  qty numeric NOT NULL,
  reason text,
  waybill text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_merchant_stock_tx_product_idx ON public.shipping_merchant_stock_tx (product_id, created_at DESC);

INSERT INTO public.shipping_task_types (id, name) VALUES
  (1,'متابعة شحنة'),(2,'تعديل بيانات'),(3,'تأجيل'),(4,'مرتجع'),(5,'تحصيل'),(6,'شكوى'),(7,'بيك أب'),
  (8,'تأكيد عنوان'),(9,'اتصال بالعميل'),(10,'مراجعة سعر'),(11,'استبدال'),(12,'إلغاء'),(13,'تحديث حالة'),(14,'أخرى')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.shipping_task_statuses (id, name) VALUES
  (1,'جديدة'),(2,'قيد التنفيذ'),(3,'بانتظار العميل'),(4,'بانتظار المندوب'),(5,'مؤجلة'),
  (6,'مكتملة'),(7,'ملغاة'),(8,'مرفوضة'),(9,'معاد فتحها')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.shipping_request_types (id, name) VALUES
  (1,'بيك أب'),(2,'حساب'),(3,'مرتجعات'),(4,'خامات'),(5,'تعديل شحنة'),(6,'جدولة'),(7,'إلغاء'),(8,'أخرى')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.shipping_complaint_types (id, name) VALUES
  (1,'تأخير'),(2,'تلف'),(3,'سلوك المندوب'),(4,'أخرى')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.shipping_complaint_statuses (id, name) VALUES
  (1,'جديدة'),(2,'قيد المتابعة'),(3,'بانتظار الراسل'),(4,'تم الحل'),(5,'مغلقة'),(6,'مرفوضة')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_merchant_categories (sender_zodex_id, name)
SELECT 215, 'منتجات نعام'
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_merchant_categories WHERE name = 'منتجات نعام');

INSERT INTO public.shipping_merchant_products (sender_zodex_id, name, price, stock)
SELECT 215, v.name, v.price, v.stock
FROM (VALUES ('كباب', 190, 24), ('لحم نعام مشفي', 225, 13)) AS v(name, price, stock)
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_merchant_products p WHERE p.name = v.name);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shipping_task_types','shipping_task_statuses','shipping_tasks',
    'shipping_chats','shipping_chat_messages','shipping_request_types','shipping_client_requests',
    'shipping_complaint_types','shipping_complaint_statuses','shipping_complaints',
    'shipping_whatsapp_campaigns','shipping_whatsapp_bots','shipping_whatsapp_templates',
    'shipping_whatsapp_devices','shipping_whatsapp_points',
    'shipping_merchant_categories','shipping_merchant_products','shipping_merchant_stock_tx'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS shipping_phase4_access ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY shipping_phase4_access ON public.%I FOR ALL TO authenticated USING (public.shipping_staff_access()) WITH CHECK (public.shipping_staff_access())',
      t
    );
  END LOOP;
END $$;

REVOKE DELETE ON public.shipping_merchant_stock_tx FROM authenticated;
REVOKE DELETE ON public.shipping_tasks FROM authenticated;
REVOKE DELETE ON public.shipping_complaints FROM authenticated;
