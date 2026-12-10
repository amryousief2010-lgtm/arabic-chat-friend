-- سجل الطلب: تدقيق كامل لتعديلات الطلبات وبنودها (orders + order_items)
-- يكتب فقط من الـ triggers. القراءة: المدير العام ومديرة المبيعات فقط.

CREATE TABLE IF NOT EXISTS public.order_audit_log (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id     uuid,
  order_number text,
  entity       text NOT NULL CHECK (entity IN ('order','item')),
  entity_id    uuid,
  action       text NOT NULL CHECK (action IN ('insert','update','delete')),
  changes      jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id     uuid,
  actor_name   text,
  actor_kind   text NOT NULL DEFAULT 'user' CHECK (actor_kind IN ('user','system')),
  at           timestamptz NOT NULL DEFAULT clock_timestamp()
);

COMMENT ON TABLE public.order_audit_log IS 'سجل الطلب: كل إنشاء/تعديل/حذف على orders و order_items. يكتب من trigger فقط.';

CREATE INDEX IF NOT EXISTS order_audit_log_order_at_idx ON public.order_audit_log (order_id, at);
CREATE INDEX IF NOT EXISTS order_audit_log_at_idx ON public.order_audit_log (at DESC);
CREATE INDEX IF NOT EXISTS order_audit_log_actor_at_idx ON public.order_audit_log (actor_id, at DESC);

ALTER TABLE public.order_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.order_audit_log FROM anon, authenticated;
GRANT SELECT ON public.order_audit_log TO authenticated;

DROP POLICY IF EXISTS "order_audit_log_read_gm_sales_manager" ON public.order_audit_log;
CREATE POLICY "order_audit_log_read_gm_sales_manager"
  ON public.order_audit_log
  FOR SELECT
  TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['general_manager'::public.app_role, 'sales_manager'::public.app_role]));
-- لا توجد سياسات INSERT/UPDATE/DELETE: لا أحد يكتب أو يعدّل أو يحذف من التطبيق.

CREATE OR REPLACE FUNCTION public.order_audit_log_capture()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid       uuid;
  v_name      text;
  v_kind      text;
  v_old       jsonb;
  v_new       jsonb;
  v_changes   jsonb := '{}'::jsonb;
  v_key       text;
  v_order_id  uuid;
  v_order_no  text;
  v_entity_id uuid;
  v_noise     text[];
  v_item_keys text[] := ARRAY['product_id','product_name','quantity','unit_price','total_price','is_half_kg','is_gift','offer_name'];
  v_order_snapshot text[] := ARRAY['order_number','status','total','moderator','source','shipping_company','payment_method','fulfillment_type'];
BEGIN
  BEGIN
    v_noise := ARRAY[
      'updated_at','zodex_synced_at','stock_router_log','stock_status','moderator_id',
      'update_status_updated_at','update_status_updated_by',
      'collection_updated_at','collection_updated_by',
      'shipping_bill_manual_at','shipping_bill_manual_by',
      'collected_at','duplicate_approved_at','web_attribution'
    ];

    v_uid := auth.uid();
    IF v_uid IS NULL THEN
      v_kind := 'system';
      v_name := 'النظام';
    ELSE
      v_kind := 'user';
      SELECT COALESCE(NULLIF(p.full_name, ''), p.email) INTO v_name FROM public.profiles p WHERE p.id = v_uid;
    END IF;

    IF TG_OP IN ('UPDATE','DELETE') THEN v_old := to_jsonb(OLD); END IF;
    IF TG_OP IN ('UPDATE','INSERT') THEN v_new := to_jsonb(NEW); END IF;

    IF TG_TABLE_NAME = 'orders' THEN
      v_entity_id := COALESCE((v_new->>'id')::uuid, (v_old->>'id')::uuid);
      v_order_id  := v_entity_id;
      v_order_no  := COALESCE(v_new->>'order_number', v_old->>'order_number');

      IF TG_OP = 'UPDATE' THEN
        FOR v_key IN SELECT jsonb_object_keys(v_new) LOOP
          IF v_key = ANY(v_noise) THEN CONTINUE; END IF;
          IF (v_old->v_key) IS DISTINCT FROM (v_new->v_key) THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', v_old->v_key, 'new', v_new->v_key));
          END IF;
        END LOOP;
        IF v_changes = '{}'::jsonb THEN RETURN NULL; END IF;
      ELSIF TG_OP = 'INSERT' THEN
        FOREACH v_key IN ARRAY v_order_snapshot LOOP
          IF v_new ? v_key AND (v_new->v_key) <> 'null'::jsonb THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', NULL, 'new', v_new->v_key));
          END IF;
        END LOOP;
      ELSE
        FOREACH v_key IN ARRAY v_order_snapshot LOOP
          IF v_old ? v_key AND (v_old->v_key) <> 'null'::jsonb THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', v_old->v_key, 'new', NULL));
          END IF;
        END LOOP;
      END IF;

      INSERT INTO public.order_audit_log (order_id, order_number, entity, entity_id, action, changes, actor_id, actor_name, actor_kind)
      VALUES (v_order_id, v_order_no, 'order', v_entity_id, lower(TG_OP), v_changes, v_uid, v_name, v_kind);

    ELSIF TG_TABLE_NAME = 'order_items' THEN
      v_entity_id := COALESCE((v_new->>'id')::uuid, (v_old->>'id')::uuid);
      v_order_id  := COALESCE((v_new->>'order_id')::uuid, (v_old->>'order_id')::uuid);

      IF TG_OP = 'UPDATE' THEN
        FOREACH v_key IN ARRAY v_item_keys LOOP
          IF (v_old->v_key) IS DISTINCT FROM (v_new->v_key) THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', v_old->v_key, 'new', v_new->v_key));
          END IF;
        END LOOP;
        IF v_changes = '{}'::jsonb THEN RETURN NULL; END IF;
        -- اسم الصنف دائماً للسياق
        v_changes := v_changes || jsonb_build_object('_product_name', v_new->'product_name');
      ELSIF TG_OP = 'INSERT' THEN
        FOREACH v_key IN ARRAY v_item_keys LOOP
          IF (v_new->v_key) IS NOT NULL AND (v_new->v_key) <> 'null'::jsonb THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', NULL, 'new', v_new->v_key));
          END IF;
        END LOOP;
      ELSE
        FOREACH v_key IN ARRAY v_item_keys LOOP
          IF (v_old->v_key) IS NOT NULL AND (v_old->v_key) <> 'null'::jsonb THEN
            v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('old', v_old->v_key, 'new', NULL));
          END IF;
        END LOOP;
      END IF;

      SELECT o.order_number INTO v_order_no FROM public.orders o WHERE o.id = v_order_id;

      INSERT INTO public.order_audit_log (order_id, order_number, entity, entity_id, action, changes, actor_id, actor_name, actor_kind)
      VALUES (v_order_id, v_order_no, 'item', v_entity_id, lower(TG_OP), v_changes, v_uid, v_name, v_kind);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- السجل لا يجب أبداً أن يمنع أو يُفشل الكتابة الأصلية
    RAISE WARNING 'order_audit_log_capture skipped: % (%)', SQLERRM, SQLSTATE;
  END;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.order_audit_log_capture() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_zz_order_audit_log ON public.orders;
CREATE TRIGGER trg_zz_order_audit_log
  AFTER INSERT OR UPDATE OR DELETE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.order_audit_log_capture();

DROP TRIGGER IF EXISTS trg_zz_order_items_audit_log ON public.order_items;
CREATE TRIGGER trg_zz_order_items_audit_log
  AFTER INSERT OR UPDATE OR DELETE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.order_audit_log_capture();
