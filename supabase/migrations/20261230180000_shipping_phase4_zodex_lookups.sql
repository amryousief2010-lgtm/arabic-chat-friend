-- Replace phase-4 placeholder catalogs with the Zodex portal labels and codes.
-- Additive. No production apply from this change set.
-- Rollback: supabase/rollback/20261230180000_shipping_phase4_zodex_lookups_rollback.sql

ALTER TABLE public.shipping_task_types ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE public.shipping_task_statuses ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE public.shipping_request_types ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE public.shipping_complaint_types ADD COLUMN IF NOT EXISTS code text;
ALTER TABLE public.shipping_complaint_statuses ADD COLUMN IF NOT EXISTS code text;

CREATE TABLE IF NOT EXISTS public.shipping_request_statuses (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS public.shipping_request_transports (
  id integer PRIMARY KEY,
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE
);

ALTER TABLE public.shipping_tasks ADD COLUMN IF NOT EXISTS client_name text;
ALTER TABLE public.shipping_tasks ADD COLUMN IF NOT EXISTS content text;
ALTER TABLE public.shipping_tasks ADD COLUMN IF NOT EXISTS ends_at timestamptz;
ALTER TABLE public.shipping_tasks ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS status_id integer REFERENCES public.shipping_request_statuses(id);
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS transport_id integer REFERENCES public.shipping_request_transports(id);
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS admin_name text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS pickup_area text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS sheet_no text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS operation_type text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS flyer_count integer;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS shipment_count integer;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS received_count integer;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS courier_name text;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS requested_at timestamptz;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS pickup_received_at timestamptz;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS pickup_date date;
ALTER TABLE public.shipping_client_requests ADD COLUMN IF NOT EXISTS notes text;
CREATE INDEX IF NOT EXISTS shipping_client_requests_status_idx ON public.shipping_client_requests (status_id);
CREATE INDEX IF NOT EXISTS shipping_client_requests_transport_idx ON public.shipping_client_requests (transport_id);

ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS complaint_no text;
ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS admin_name text;
ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS complainant text;
ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS status_changed_at timestamptz;
ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.shipping_complaints ADD COLUMN IF NOT EXISTS notes text;

ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS waybill text;
ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS party_one text;
ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS party_two text;
ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS sender_name text;
ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS last_message text;
ALTER TABLE public.shipping_chats ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE public.shipping_chat_messages ADD COLUMN IF NOT EXISTS sender_name text;

ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS sender_number text;
ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS recipient_count integer;
ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;
ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS interval_from_sec integer;
ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS interval_to_sec integer;
ALTER TABLE public.shipping_whatsapp_campaigns ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS keywords text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS message text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS search_type text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS send_to text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS sent_count integer;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS delivered_count integer;
ALTER TABLE public.shipping_whatsapp_bots ADD COLUMN IF NOT EXISTS failed_count integer;

ALTER TABLE public.shipping_whatsapp_templates ADD COLUMN IF NOT EXISTS sms text;

ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS user_name text;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS device_status text;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS send_to_groups boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS send_to_shipment_admin boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS registered_at timestamptz;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS ai_bot boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS courier_routing_bot boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_whatsapp_devices ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.shipping_whatsapp_points ADD COLUMN IF NOT EXISTS admin_name text;
ALTER TABLE public.shipping_whatsapp_points ADD COLUMN IF NOT EXISTS management_name text;
ALTER TABLE public.shipping_whatsapp_points ADD COLUMN IF NOT EXISTS op_type text;
ALTER TABLE public.shipping_whatsapp_points ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.shipping_whatsapp_points ADD COLUMN IF NOT EXISTS balance integer;

ALTER TABLE public.shipping_merchant_categories ADD COLUMN IF NOT EXISTS zodex_category_id integer;
ALTER TABLE public.shipping_merchant_categories ADD COLUMN IF NOT EXISTS sender_name text;
ALTER TABLE public.shipping_merchant_categories ADD COLUMN IF NOT EXISTS parent_name text;
ALTER TABLE public.shipping_merchant_categories ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.shipping_merchant_categories ALTER COLUMN sender_zodex_id DROP NOT NULL;
ALTER TABLE public.shipping_merchant_categories ALTER COLUMN sender_zodex_id DROP DEFAULT;

DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO c
  FROM pg_constraint
  WHERE conrelid = 'public.shipping_merchant_categories'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%sender_zodex_id%';
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.shipping_merchant_categories DROP CONSTRAINT %I', c);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS shipping_merchant_categories_zodex_uidx
  ON public.shipping_merchant_categories (zodex_category_id);

ALTER TABLE public.shipping_merchant_products ADD COLUMN IF NOT EXISTS zodex_product_id integer;
ALTER TABLE public.shipping_merchant_products ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.shipping_merchant_products ADD COLUMN IF NOT EXISTS is_bundle boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_merchant_products ADD COLUMN IF NOT EXISTS bundle_components text;
ALTER TABLE public.shipping_merchant_products ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS shipping_merchant_products_zodex_uidx
  ON public.shipping_merchant_products (zodex_product_id);

ALTER TABLE public.shipping_merchant_stock_tx ADD COLUMN IF NOT EXISTS admin_name text;
ALTER TABLE public.shipping_merchant_stock_tx ADD COLUMN IF NOT EXISTS op_type text;
ALTER TABLE public.shipping_merchant_stock_tx ADD COLUMN IF NOT EXISTS notes text;

UPDATE public.shipping_task_types SET name = v.name, code = v.code
FROM (VALUES
  (1,'استفسار','1'),(2,'شحنات','2'),(3,'تعويض','3'),(4,'تحقيق','4'),
  (5,'استعجال تسليم','5'),(6,'فقد شحنات','6'),(7,'شحنة مكسورة','7'),(8,'شحنة معلقة','8'),
  (9,'طلب توظيف','9'),(10,'طلب شراء','10'),(11,'استقالة','11'),(12,'مكافاء','12'),
  (13,'طلب اجازة','13'),(14,'سلفة','14')
) AS v(id, name, code)
WHERE public.shipping_task_types.id = v.id;

UPDATE public.shipping_task_statuses SET name = v.name, code = v.code
FROM (VALUES
  (1,'قيد الانتظار','pending'),
  (2,'جارى التنفيذ','onhold'),
  (3,'غير قابلة للتنفيذ','cant be executed'),
  (4,'تم التنفيذ','finished'),
  (5,'تم تأكيد التنفيذ','confirm on finished'),
  (6,'تم الالغاء','cancelled'),
  (7,'في انتظار رد الراسل','waiting shipper answer'),
  (8,'تم رد الراسل','shipper answered'),
  (9,'فتح التاسك بعد الانتهاء','open task after completion')
) AS v(id, name, code)
WHERE public.shipping_task_statuses.id = v.id;

UPDATE public.shipping_request_types SET name = v.name, code = v.code
FROM (VALUES
  (1,'البيك أب','بيك أب'),
  (2,'حساب','حساب'),
  (3,'مرتجعات','مرتجعات'),
  (4,'خامات','خامات'),
  (5,'التعديل على شحنة','تعديل على شحنة'),
  (6,'تحديد ميعاد لشحنة','تأجيل شحنة'),
  (7,'الغاء شحنة','الغاء شحنة'),
  (8,'طلب آخر','طلب آخر')
) AS v(id, name, code)
WHERE public.shipping_request_types.id = v.id;

INSERT INTO public.shipping_request_statuses (id, name, code) VALUES
  (1,'قيد الانتظار','pending'),
  (2,'تم تخصيص المندوب','courier notified'),
  (3,'استلام البيك أب في المخزن','delivered to the warehouse'),
  (4,'الغاء','canceled'),
  (5,'استلام بيك أب (عدد فقط)','pickup delivered shipments count'),
  (6,'استلام بيك أب (شحنات فعلية)','pickup delivered shipment ids'),
  (7,'الهاتف لا يرد','phone not answered'),
  (8,'الهاتف مغلق','phone switched off')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, code = EXCLUDED.code;

INSERT INTO public.shipping_request_transports (id, name, code) VALUES
  (1,'موتوسكيل','motorcycle'),
  (2,'ميني فان','minivan'),
  (3,'دبابة','pickup_car'),
  (4,'جامبو','truck')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, code = EXCLUDED.code;

UPDATE public.shipping_complaint_types SET name = v.name, code = v.code
FROM (VALUES
  (1,'شكوى تخص التوصيل','شكوى تخص التوصيل'),
  (2,'شكوى تخص الحسابات','شكوى تخص الحسابات'),
  (3,'شكوى تخص المرتجعات','شكوى تخص المرتجعات'),
  (4,'شكوى تخص أداء المناديب','شكوى تخص أداء المناديب')
) AS v(id, name, code)
WHERE public.shipping_complaint_types.id = v.id;

UPDATE public.shipping_complaint_statuses SET name = v.name, code = v.code
FROM (VALUES
  (1,'قيد الانتظار','pending'),
  (2,'جارى التنفيذ','onhlold'),
  (3,'تم التنفيذ','finished'),
  (4,'تم التعويض','compensated'),
  (5,'تم قبول التعويض','compensation_approved'),
  (6,'تم رفض التعويض','compensation_rejected')
) AS v(id, name, code)
WHERE public.shipping_complaint_statuses.id = v.id;

UPDATE public.shipping_client_requests
SET status_id = 1,
    status = 'قيد الانتظار'
WHERE status_id IS NULL;

INSERT INTO public.shipping_merchant_categories (zodex_category_id, sender_zodex_id, sender_name, name, parent_name, created_at)
SELECT v.id, CASE WHEN v.sender = 'نعام العاصمة' THEN 215 END, v.sender, v.name, NULL, public.shipping_parse_zodex_datetime(v.added)
FROM (VALUES
  (14,'دقة زعتر','غيث','2025-05-22 06:09 PM'),
  (15,'ميرامية','غيث','2025-05-22 06:10 PM'),
  (16,'عجوة','غيث','2025-05-22 06:10 PM'),
  (17,'زعتر برى','غيث','2025-05-22 06:11 PM'),
  (18,'1/4 لتر زجاج','غيث','2025-05-22 06:11 PM'),
  (19,'1/2 لتر زجاج','غيث','2025-05-22 06:12 PM'),
  (20,'1 لتر زجاج','غيث','2025-05-22 06:12 PM'),
  (21,'1/2 لتر بلاستيك','غيث','2025-05-22 06:12 PM'),
  (22,'1 لتر بلاستيك','غيث','2025-05-22 06:14 PM'),
  (23,'لحم نعام مشفى','نعام العاصمة','2025-10-03 09:20 PM'),
  (25,'مصنعات لحم نعام','نعام العاصمة','2025-10-28 04:47 PM')
) AS v(id, name, sender, added)
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_merchant_categories c WHERE c.zodex_category_id = v.id
);

UPDATE public.shipping_merchant_categories c
SET sender_name = v.sender,
    name = v.name,
    sender_zodex_id = CASE WHEN v.sender = 'نعام العاصمة' THEN 215 END,
    created_at = COALESCE(public.shipping_parse_zodex_datetime(v.added), c.created_at)
FROM (VALUES
  (14,'دقة زعتر','غيث','2025-05-22 06:09 PM'),
  (15,'ميرامية','غيث','2025-05-22 06:10 PM'),
  (16,'عجوة','غيث','2025-05-22 06:10 PM'),
  (17,'زعتر برى','غيث','2025-05-22 06:11 PM'),
  (18,'1/4 لتر زجاج','غيث','2025-05-22 06:11 PM'),
  (19,'1/2 لتر زجاج','غيث','2025-05-22 06:12 PM'),
  (20,'1 لتر زجاج','غيث','2025-05-22 06:12 PM'),
  (21,'1/2 لتر بلاستيك','غيث','2025-05-22 06:12 PM'),
  (22,'1 لتر بلاستيك','غيث','2025-05-22 06:14 PM'),
  (23,'لحم نعام مشفى','نعام العاصمة','2025-10-03 09:20 PM'),
  (25,'مصنعات لحم نعام','نعام العاصمة','2025-10-28 04:47 PM')
) AS v(id, name, sender, added)
WHERE c.zodex_category_id = v.id;

UPDATE public.shipping_merchant_products p
SET zodex_product_id = v.id,
    category_id = c.id,
    name = v.name,
    description = v.description,
    price = v.price,
    sku = NULLIF(v.sku, ''),
    stock = v.stock,
    shelf = v.shelf,
    is_bundle = false,
    bundle_components = NULL,
    created_at = COALESCE(public.shipping_parse_zodex_datetime(v.added), p.created_at)
FROM (VALUES
  (156,'كباب',23,'كباب',190,'',24,'1','2025-11-09 10:37 AM'),
  (131,'لحم نعام مشفي',23,'نص لحمه مشفي',225,'',13,'1','2025-10-27 03:29 PM')
) AS v(id, name, category_id, description, price, sku, stock, shelf, added)
JOIN public.shipping_merchant_categories c ON c.zodex_category_id = v.category_id
WHERE p.zodex_product_id IS NULL AND p.name = v.name;

INSERT INTO public.shipping_merchant_products (
  sender_zodex_id, zodex_product_id, category_id, name, description, price, sku, stock, shelf, is_bundle, bundle_components, created_at
)
SELECT 215, v.id, c.id, v.name, v.description, v.price, NULLIF(v.sku, ''), v.stock, v.shelf, false, NULL,
       public.shipping_parse_zodex_datetime(v.added)
FROM (VALUES
  (156,'كباب',23,'كباب',190,'',24,'1','2025-11-09 10:37 AM'),
  (155,'دبوس بالعضم',23,'دبوس 7 ك بالعضم',2450,'',0,'1','2025-10-28 05:01 PM'),
  (154,'دهن',23,'نص دهن',50,'',5,'1','2025-10-28 05:00 PM'),
  (153,'موزه',23,'نص موزه',225,'',2,'1','2025-10-28 04:58 PM'),
  (151,'شيش',25,'نص شيش',190,'',5,'1','2025-10-28 04:57 PM'),
  (150,'شاورما',25,'نص شاورما',195,'',5,'1','2025-10-28 04:56 PM'),
  (149,'مفروم',25,'نص مفروم',150,'',98,'1','2025-10-28 04:55 PM'),
  (148,'سجق',25,'نص سجق',150,'',35,'1','2025-10-28 04:54 PM'),
  (147,'برجر',25,'نص برجر',150,'',65,'1','2025-10-28 04:51 PM'),
  (146,'كفته',25,'نص كفته',150,'',71,'1','2025-10-28 04:50 PM'),
  (145,'حواوشى',25,'نص حواوشى',110,'',50,'1','2025-10-28 04:49 PM'),
  (144,'طرب',25,'نص طرب',195,'',4,'1','2025-10-28 04:49 PM'),
  (143,'شرائح رول',23,'نص شرائح رول',225,'',4,'1','2025-10-28 04:46 PM'),
  (142,'كوارع',23,'نص كوارع',130,'',9,'1','2025-10-28 04:45 PM'),
  (141,'رقاب',23,'نص رقاب',150,'',3,'1','2025-10-28 04:44 PM'),
  (140,'قوانص',23,'نص قوانص',130,'',8,'1','2025-10-28 04:42 PM'),
  (139,'قلب',23,'نص قلب',130,'',10,'1','2025-10-28 04:42 PM'),
  (138,'كبده',23,'نص كبده',225,'',10,'1','2025-10-28 04:41 PM'),
  (137,'اسكالوب',23,'نص اسكالوب',225,'',2,'1','2025-10-28 04:41 PM'),
  (136,'تلبيانكو',23,'نص تلبيانكو',225,'',9,'1','2025-10-28 04:40 PM'),
  (135,'قطعية الدبوس',23,'نص كيلو قطعية الدبوس',225,'',3,'1','2025-10-28 04:35 PM'),
  (133,'فراشة نعام',23,'نص فراشة نعام',225,'',2,'1','2025-10-28 04:26 PM'),
  (132,'نص استيك نعام',23,'نص استيك نعام',225,'',11,'1','2025-10-28 04:25 PM'),
  (131,'لحم نعام مشفي',23,'نص لحمه مشفي',225,'',13,'1','2025-10-27 03:29 PM')
) AS v(id, name, category_id, description, price, sku, stock, shelf, added)
JOIN public.shipping_merchant_categories c ON c.zodex_category_id = v.category_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_merchant_products p WHERE p.zodex_product_id = v.id
);

UPDATE public.shipping_merchant_products p
SET category_id = c.id,
    name = v.name,
    description = v.description,
    price = v.price,
    sku = NULLIF(v.sku, ''),
    stock = v.stock,
    shelf = v.shelf,
    is_bundle = false,
    bundle_components = NULL,
    created_at = COALESCE(public.shipping_parse_zodex_datetime(v.added), p.created_at)
FROM (VALUES
  (156,'كباب',23,'كباب',190,'',24,'1','2025-11-09 10:37 AM'),
  (155,'دبوس بالعضم',23,'دبوس 7 ك بالعضم',2450,'',0,'1','2025-10-28 05:01 PM'),
  (154,'دهن',23,'نص دهن',50,'',5,'1','2025-10-28 05:00 PM'),
  (153,'موزه',23,'نص موزه',225,'',2,'1','2025-10-28 04:58 PM'),
  (151,'شيش',25,'نص شيش',190,'',5,'1','2025-10-28 04:57 PM'),
  (150,'شاورما',25,'نص شاورما',195,'',5,'1','2025-10-28 04:56 PM'),
  (149,'مفروم',25,'نص مفروم',150,'',98,'1','2025-10-28 04:55 PM'),
  (148,'سجق',25,'نص سجق',150,'',35,'1','2025-10-28 04:54 PM'),
  (147,'برجر',25,'نص برجر',150,'',65,'1','2025-10-28 04:51 PM'),
  (146,'كفته',25,'نص كفته',150,'',71,'1','2025-10-28 04:50 PM'),
  (145,'حواوشى',25,'نص حواوشى',110,'',50,'1','2025-10-28 04:49 PM'),
  (144,'طرب',25,'نص طرب',195,'',4,'1','2025-10-28 04:49 PM'),
  (143,'شرائح رول',23,'نص شرائح رول',225,'',4,'1','2025-10-28 04:46 PM'),
  (142,'كوارع',23,'نص كوارع',130,'',9,'1','2025-10-28 04:45 PM'),
  (141,'رقاب',23,'نص رقاب',150,'',3,'1','2025-10-28 04:44 PM'),
  (140,'قوانص',23,'نص قوانص',130,'',8,'1','2025-10-28 04:42 PM'),
  (139,'قلب',23,'نص قلب',130,'',10,'1','2025-10-28 04:42 PM'),
  (138,'كبده',23,'نص كبده',225,'',10,'1','2025-10-28 04:41 PM'),
  (137,'اسكالوب',23,'نص اسكالوب',225,'',2,'1','2025-10-28 04:41 PM'),
  (136,'تلبيانكو',23,'نص تلبيانكو',225,'',9,'1','2025-10-28 04:40 PM'),
  (135,'قطعية الدبوس',23,'نص كيلو قطعية الدبوس',225,'',3,'1','2025-10-28 04:35 PM'),
  (133,'فراشة نعام',23,'نص فراشة نعام',225,'',2,'1','2025-10-28 04:26 PM'),
  (132,'نص استيك نعام',23,'نص استيك نعام',225,'',11,'1','2025-10-28 04:25 PM'),
  (131,'لحم نعام مشفي',23,'نص لحمه مشفي',225,'',13,'1','2025-10-27 03:29 PM')
) AS v(id, name, category_id, description, price, sku, stock, shelf, added)
JOIN public.shipping_merchant_categories c ON c.zodex_category_id = v.category_id
WHERE p.zodex_product_id = v.id;

DELETE FROM public.shipping_merchant_products p
WHERE p.zodex_product_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.shipping_merchant_stock_tx t WHERE t.product_id = p.id
  );

DELETE FROM public.shipping_merchant_categories c
WHERE c.name = 'منتجات نعام'
  AND c.zodex_category_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.shipping_merchant_products p WHERE p.category_id = c.id
  );

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['shipping_request_statuses', 'shipping_request_transports']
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
