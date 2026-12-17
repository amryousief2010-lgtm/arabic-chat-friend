-- =====================================================================
-- 01_unified_product_master.sql  —  «كارت المنتج الموحّد» (coceg)
-- Prepared 2026-12-17 for م. عمرو يوسف's review. NOT applied to prod.
-- Tested on rehearsal (dnhmilojeuvmjazoqlzi) with rollback + re-apply.
--
--  1) product_admins allowlist (exactly 4 people / 5 accounts, looked up by e-mail)
--     + is_product_admin(). Every product write path (RLS, RPCs, SECURITY DEFINER
--     functions) goes through one gate trigger -> only the 4 change master data.
--  2) DELETE on products is banned (RLS + trigger + privilege revoke).
--     Deactivate with is_active = false only.
--  3) Cost: the meat factory no longer overwrites products.cost_price; it writes a
--     suggestion (product_cost_data.suggested_*). Slaughter cost per product_id is
--     also offered as a suggestion. approve_suggested_cost() applies it in 1 click.
--  4) Margin threshold setting (product_master_settings.min_margin_percent, default 15).
--  5) internal_code for non-company items; company barcode must be 622400320xxxx.
--  6) Department links by id: meat_finished_inventory.product_id, feed_products.product_id,
--     slaughter_yield_standards.internal_transfer_price, فخده linked, map synced.
--  7) Audit extended: cost_price, is_active, internal_code, barcode_pending, unit,
--     fixed_weight_kg (+ optional reason).
--  Data cleanup: trimmed names, 5 company products marked «تحت التسجيل».
--  No barcode, cost, price or pack weight is invented. Old slaughter batches untouched.
-- =====================================================================
BEGIN;

-- ── 0. backup schema for the rollback ────────────────────────────────
CREATE SCHEMA IF NOT EXISTS bk_20261217_upm;
REVOKE ALL ON SCHEMA bk_20261217_upm FROM PUBLIC, anon, authenticated;
CREATE TABLE bk_20261217_upm.products_before AS
  SELECT id, name, barcode_pending FROM public.products;
CREATE TABLE bk_20261217_upm.yield_before AS
  SELECT id, product_id FROM public.slaughter_yield_standards;
CREATE TABLE bk_20261217_upm.map_added (cut_name_norm text PRIMARY KEY);

-- ── 1. allowlist ─────────────────────────────────────────────────────
CREATE TABLE public.product_admins (
  user_id   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email     text NOT NULL,
  full_name text,
  added_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_admins FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_admins TO authenticated;

INSERT INTO public.product_admins (user_id, email, full_name)
SELECT u.id, lower(u.email), v.full_name
  FROM (VALUES
    ('amr.youssef@coceg.net',    'عمرو يوسف'),
    ('amryousief2010@gmail.com', 'عمرو يوسف'),
    ('ahmed.elgamal@coceg.net',  'أحمد الجمل'),
    ('alaa.elqenawy@coceg.net',  'م. آلاء حامد'),
    ('mohamed.shaala@coceg.net', 'محمد شعلة')
  ) AS v(email, full_name)
  JOIN auth.users u ON lower(u.email) = v.email;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.product_admins) <> 5 THEN
    RAISE EXCEPTION 'UPM_SEED: expected 5 product_admins accounts, found %', (SELECT count(*) FROM public.product_admins);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_product_admin(_uid uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT _uid IS NOT NULL AND EXISTS (SELECT 1 FROM public.product_admins WHERE user_id = _uid) $$;
REVOKE ALL ON FUNCTION public.is_product_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_product_admin(uuid) TO authenticated, service_role;

-- every signed-in user may see the list (names only, no secrets), so the UI can say who manages products
CREATE POLICY product_admins_read ON public.product_admins FOR SELECT TO authenticated USING (true);

-- ── 2. new columns / settings ────────────────────────────────────────
ALTER TABLE public.products ADD COLUMN internal_code text;
GRANT SELECT (internal_code) ON public.products TO anon, authenticated;
CREATE UNIQUE INDEX products_internal_code_unique ON public.products (lower(internal_code)) WHERE internal_code IS NOT NULL;

ALTER TABLE public.product_cost_data
  ADD COLUMN suggested_cost_price  numeric,
  ADD COLUMN suggested_cost_source text,
  ADD COLUMN suggested_cost_ref    text,
  ADD COLUMN suggested_cost_at     timestamptz;

ALTER TABLE public.slaughter_yield_standards
  ADD COLUMN internal_transfer_price numeric CHECK (internal_transfer_price IS NULL OR internal_transfer_price >= 0);
ALTER TABLE public.meat_finished_inventory ADD COLUMN product_id uuid REFERENCES public.products(id);
CREATE INDEX meat_finished_inventory_product_id_idx ON public.meat_finished_inventory(product_id);
ALTER TABLE public.feed_products ADD COLUMN product_id uuid REFERENCES public.products(id);

CREATE TABLE public.product_master_settings (
  singleton          boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  min_margin_percent numeric NOT NULL DEFAULT 15 CHECK (min_margin_percent >= 0 AND min_margin_percent < 100),
  updated_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.product_master_settings (singleton) VALUES (true);
ALTER TABLE public.product_master_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_master_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_master_settings TO authenticated;
CREATE POLICY product_master_settings_read ON public.product_master_settings FOR SELECT TO authenticated USING (true);

ALTER TABLE public.product_edit_audit ADD COLUMN reason text;
ALTER TABLE public.product_edit_audit DROP CONSTRAINT IF EXISTS product_edit_audit_field_check;
ALTER TABLE public.product_edit_audit ADD CONSTRAINT product_edit_audit_field_check CHECK (field = ANY (ARRAY[
  'name','price','barcode','category','pack_weight_kg',
  'cost_price','is_active','internal_code','barcode_pending','unit','fixed_weight_kg'
]));

-- ── 3. the single gate on products ───────────────────────────────────
CREATE OR REPLACE FUNCTION public.products_master_gate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'PRODUCT_DELETE_BANNED: حذف المنتجات ممنوع — أوقف المنتج بدل الحذف'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- system context (migrations, service-role jobs) has no auth.uid()
  IF v_uid IS NULL OR public.is_product_admin(v_uid) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT'
     OR NEW.name            IS DISTINCT FROM OLD.name
     OR NEW.description     IS DISTINCT FROM OLD.description
     OR NEW.price           IS DISTINCT FROM OLD.price
     OR NEW.old_price       IS DISTINCT FROM OLD.old_price
     OR NEW.cost_price      IS DISTINCT FROM OLD.cost_price
     OR NEW.barcode         IS DISTINCT FROM OLD.barcode
     OR NEW.barcode_pending IS DISTINCT FROM OLD.barcode_pending
     OR NEW.internal_code   IS DISTINCT FROM OLD.internal_code
     OR NEW.category        IS DISTINCT FROM OLD.category
     OR NEW.unit            IS DISTINCT FROM OLD.unit
     OR NEW.pack_weight_kg  IS DISTINCT FROM OLD.pack_weight_kg
     OR NEW.fixed_weight_kg IS DISTINCT FROM OLD.fixed_weight_kg
     OR NEW.is_active       IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: إضافة المنتجات وتعديل أسعارها وتكلفتها وأكوادها وتفعيلها مقصور على مسؤولي المنتجات'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.products_master_gate() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_000_products_master_gate
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_master_gate();
CREATE TRIGGER trg_000_products_no_delete
  BEFORE DELETE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_master_gate();

-- RLS on products
DROP POLICY IF EXISTS "Warehouse and managers can manage products" ON public.products;
DROP POLICY IF EXISTS "Accountant can update product costs" ON public.products;
DROP POLICY IF EXISTS mkt_only_no_delete ON public.products;
CREATE POLICY products_admin_insert ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.is_product_admin());
CREATE POLICY products_admin_update ON public.products FOR UPDATE TO authenticated
  USING (public.is_product_admin()) WITH CHECK (public.is_product_admin());
CREATE POLICY products_no_delete ON public.products AS RESTRICTIVE FOR DELETE TO authenticated USING (false);
REVOKE DELETE, TRUNCATE ON public.products FROM anon, authenticated;

-- product_cost_data: read = cost viewers + the 4; write = the 4 (triggers/RPCs are SECURITY DEFINER)
DROP POLICY IF EXISTS product_cost_data_select ON public.product_cost_data;
DROP POLICY IF EXISTS product_cost_data_insert ON public.product_cost_data;
DROP POLICY IF EXISTS product_cost_data_update ON public.product_cost_data;
DROP POLICY IF EXISTS product_cost_data_delete ON public.product_cost_data;
CREATE POLICY product_cost_data_select ON public.product_cost_data FOR SELECT TO authenticated
  USING (public.inv_can_view_cost() OR public.is_product_admin());
CREATE POLICY product_cost_data_insert ON public.product_cost_data FOR INSERT TO authenticated
  WITH CHECK (public.is_product_admin());
CREATE POLICY product_cost_data_update ON public.product_cost_data FOR UPDATE TO authenticated
  USING (public.is_product_admin()) WITH CHECK (public.is_product_admin());
CREATE POLICY product_cost_data_delete ON public.product_cost_data FOR DELETE TO authenticated
  USING (public.is_product_admin());

DROP POLICY IF EXISTS product_edit_audit_read ON public.product_edit_audit;
CREATE POLICY product_edit_audit_read ON public.product_edit_audit FOR SELECT TO authenticated
  USING (public.is_product_admin() OR has_any_role(( SELECT auth.uid() AS uid), ARRAY['general_manager'::app_role, 'executive_manager'::app_role, 'sales_manager'::app_role]));

-- slaughter mapping / prices and meat-factory product links: only the 4
CREATE OR REPLACE FUNCTION public.dept_product_link_gate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_uid uuid := auth.uid(); v_changed boolean;
BEGIN
  IF v_uid IS NULL OR public.is_product_admin(v_uid) THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'slaughter_yield_standards' THEN
    IF TG_OP = 'INSERT' THEN
      v_changed := NEW.product_id IS NOT NULL OR NEW.internal_transfer_price IS NOT NULL OR NEW.price_per_kg IS NOT NULL;
    ELSE
      v_changed := NEW.product_id IS DISTINCT FROM OLD.product_id
                OR NEW.internal_transfer_price IS DISTINCT FROM OLD.internal_transfer_price
                OR NEW.price_per_kg IS DISTINCT FROM OLD.price_per_kg
                OR NEW.barcode IS DISTINCT FROM OLD.barcode;
    END IF;
  ELSE
    v_changed := CASE WHEN TG_OP = 'INSERT' THEN NEW.product_id IS NOT NULL
                      ELSE NEW.product_id IS DISTINCT FROM OLD.product_id END;
  END IF;
  IF v_changed THEN
    RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: ربط الأصناف بالمنتجات وأسعار التحويل مقصورة على مسؤولي المنتجات'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.dept_product_link_gate() FROM PUBLIC, anon, authenticated;
-- the 4 product admins may edit the product link / transfer price on yield standards
-- (the existing policy only covers GM / EM / slaughterhouse / production managers)
CREATE POLICY yield_standards_product_admin_update ON public.slaughter_yield_standards FOR UPDATE TO authenticated
  USING (public.is_product_admin()) WITH CHECK (public.is_product_admin());
CREATE TRIGGER trg_000_yield_product_link_gate BEFORE INSERT OR UPDATE ON public.slaughter_yield_standards
  FOR EACH ROW EXECUTE FUNCTION public.dept_product_link_gate();
CREATE TRIGGER trg_000_mfi_product_link_gate BEFORE INSERT OR UPDATE ON public.meat_finished_inventory
  FOR EACH ROW EXECUTE FUNCTION public.dept_product_link_gate();
CREATE TRIGGER trg_000_feed_product_link_gate BEFORE INSERT OR UPDATE ON public.feed_products
  FOR EACH ROW EXECUTE FUNCTION public.dept_product_link_gate();

-- ── 4. activation / required fields / codes ──────────────────────────
CREATE OR REPLACE FUNCTION public._product_activation_blockers(
  p_product_id uuid, p_category text, p_barcode text, p_barcode_pending boolean,
  p_cost numeric, p_pack numeric, p_internal_code text)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_b text[] := ARRAY[]::text[]; v_stock numeric;
BEGIN
  IF NULLIF(btrim(COALESCE(p_barcode, '')), '') IS NULL THEN
    IF NOT COALESCE(p_barcode_pending, false) AND NULLIF(btrim(COALESCE(p_internal_code, '')), '') IS NULL THEN
      v_b := v_b || 'لا يوجد باركود الشركة ولا «الكود تحت التسجيل» ولا كود داخلي'::text;
    END IF;
  ELSIF btrim(p_barcode) !~ '^622400320[0-9]{4}$' THEN
    v_b := v_b || 'باركود الشركة لازم يكون 13 رقم ويبدأ بـ 622400320'::text;
  END IF;
  IF COALESCE(p_cost, 0) <= 0 THEN v_b := v_b || 'تكلفة المنتج غير مسجلة'::text; END IF;
  IF COALESCE(p_pack, 0) <= 0 THEN v_b := v_b || 'وزن العبوة غير مسجل'::text; END IF;
  IF btrim(COALESCE(p_category, '')) = 'لحوم مصنعة'
     AND COALESCE(array_length(public.product_meat_factory_items(p_product_id), 1), 0) = 0 THEN
    v_b := v_b || 'المنتج غير مربوط بصنف تام في مصنع اللحوم'::text;
  END IF;
  SELECT COALESCE(SUM(stock), 0) INTO v_stock FROM public.inventory_items WHERE product_id = p_product_id AND stock > 0;
  IF v_stock <= 0 THEN v_b := v_b || 'رصيد المنتج صفر في كل المخازن'::text; END IF;
  RETURN v_b;
END $$;

-- old 6-argument signature kept for existing callers; reads internal_code from the row
CREATE OR REPLACE FUNCTION public._product_activation_blockers(
  p_product_id uuid, p_category text, p_barcode text, p_barcode_pending boolean, p_cost numeric, p_pack numeric)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$ SELECT public._product_activation_blockers(p_product_id, p_category, p_barcode, p_barcode_pending, p_cost, p_pack,
        (SELECT internal_code FROM public.products WHERE id = p_product_id)) $$;
REVOKE ALL ON FUNCTION public._product_activation_blockers(uuid,text,text,boolean,numeric,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._product_activation_blockers(uuid,text,text,boolean,numeric,numeric,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.products_enforce_required_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_dup text;
  v_blockers text[];
  v_check_barcode boolean;
  v_check_cost boolean;
  v_check_pack boolean;
BEGIN
  NEW.barcode := NULLIF(btrim(COALESCE(NEW.barcode, '')), '');
  NEW.barcode_pending := COALESCE(NEW.barcode_pending, false);
  NEW.internal_code := NULLIF(btrim(COALESCE(NEW.internal_code, '')), '');
  NEW.name := regexp_replace(btrim(COALESCE(NEW.name, '')), '\s+', ' ', 'g');

  IF TG_OP = 'INSERT' THEN
    NEW.is_active := false;  -- new products always start inactive
    v_check_barcode := true; v_check_cost := true; v_check_pack := true;
  ELSE
    v_check_barcode := NEW.barcode IS DISTINCT FROM OLD.barcode
                    OR NEW.barcode_pending IS DISTINCT FROM OLD.barcode_pending
                    OR NEW.internal_code IS DISTINCT FROM OLD.internal_code;
    v_check_cost := NEW.cost_price IS DISTINCT FROM OLD.cost_price;
    v_check_pack := NEW.pack_weight_kg IS DISTINCT FROM OLD.pack_weight_kg;
  END IF;

  IF NEW.internal_code IS NOT NULL AND char_length(NEW.internal_code) > 30 THEN
    RAISE EXCEPTION 'PRODUCT_INTERNAL_CODE_INVALID: الكود الداخلي أقصاه 30 حرف' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.internal_code IS NOT NULL AND NEW.internal_code ~ '^622400320' THEN
    RAISE EXCEPTION 'PRODUCT_INTERNAL_CODE_INVALID: الكود الداخلي لا يبدأ بـ 622400320 — ده مكان باركود الشركة' USING ERRCODE = 'check_violation';
  END IF;

  IF v_check_barcode THEN
    IF NEW.barcode IS NULL THEN
      IF NOT NEW.barcode_pending AND NEW.internal_code IS NULL THEN
        RAISE EXCEPTION 'PRODUCT_BARCODE_REQUIRED: اكتب باركود الشركة (13 رقم يبدأ بـ 622400320) أو علّم «الكود تحت التسجيل» أو اكتب كود داخلي'
          USING ERRCODE = 'check_violation';
      END IF;
    ELSE
      IF NEW.barcode !~ '^622400320[0-9]{4}$' THEN
        RAISE EXCEPTION 'PRODUCT_BARCODE_INVALID: باركود الشركة لازم يكون 13 رقم ويبدأ بـ 622400320'
          USING ERRCODE = 'check_violation';
      END IF;
      SELECT name INTO v_dup FROM public.products WHERE barcode = NEW.barcode AND id <> NEW.id LIMIT 1;
      IF v_dup IS NOT NULL THEN
        RAISE EXCEPTION 'PRODUCT_BARCODE_DUPLICATE: الكود مستخدم بالفعل للمنتج «%»', v_dup
          USING ERRCODE = 'unique_violation';
      END IF;
      NEW.barcode_pending := false;
    END IF;
  END IF;

  IF v_check_cost AND COALESCE(NEW.cost_price, 0) <= 0 THEN
    RAISE EXCEPTION 'PRODUCT_COST_REQUIRED: تكلفة المنتج لازم تكون أكبر من صفر' USING ERRCODE = 'check_violation';
  END IF;
  IF v_check_pack AND COALESCE(NEW.pack_weight_kg, 0) <= 0 THEN
    RAISE EXCEPTION 'PRODUCT_PACK_WEIGHT_REQUIRED: وزن العبوة (كجم) لازم يكون أكبر من صفر' USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'UPDATE' AND COALESCE(OLD.is_active, false) = false AND NEW.is_active = true THEN
    IF v_uid IS NOT NULL AND NOT public.is_product_admin(v_uid) THEN
      RAISE EXCEPTION 'PRODUCT_ACTIVATION_NOT_ALLOWED: تفعيل المنتج لمسؤولي المنتجات فقط' USING ERRCODE = 'insufficient_privilege';
    END IF;
    v_blockers := public._product_activation_blockers(
      NEW.id, NEW.category, NEW.barcode, NEW.barcode_pending, NEW.cost_price, NEW.pack_weight_kg, NEW.internal_code);
    IF COALESCE(array_length(v_blockers, 1), 0) > 0 THEN
      RAISE EXCEPTION 'PRODUCT_ACTIVATION_BLOCKED: %', array_to_string(v_blockers, ' — ') USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.product_readiness(p_product_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  p public.products%ROWTYPE;
  v_stock numeric;
BEGIN
  -- EXECUTE is granted to authenticated and service_role only.
  SELECT * INTO p FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;

  SELECT COALESCE(SUM(stock), 0) INTO v_stock
  FROM public.inventory_items WHERE product_id = p.id AND stock > 0;

  RETURN jsonb_build_object(
    'product_id', p.id,
    'is_active', p.is_active,
    'has_barcode', NULLIF(btrim(COALESCE(p.barcode, '')), '') IS NOT NULL,
    'barcode_pending', p.barcode_pending,
    'cost_ok', COALESCE(p.cost_price, 0) > 0,
    'pack_weight_kg', p.pack_weight_kg,
    'is_processed', btrim(COALESCE(p.category, '')) = 'لحوم مصنعة',
    'factory_items', to_jsonb(public.product_meat_factory_items(p.id)),
    'stock_total', v_stock,
    'can_activate_role', v_uid IS NULL OR public.is_product_admin(v_uid),
    'internal_code', p.internal_code,
    'blockers', to_jsonb(public._product_activation_blockers(
       p.id, p.category, p.barcode, p.barcode_pending, p.cost_price, p.pack_weight_kg, p.internal_code))
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.activate_product(p_product_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_uid uuid := auth.uid(); p public.products%ROWTYPE; v_blockers text[];
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.is_product_admin(v_uid) THEN
    RAISE EXCEPTION 'PRODUCT_ACTIVATION_NOT_ALLOWED: تفعيل المنتج لمسؤولي المنتجات فقط' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO p FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;
  IF p.is_active THEN RETURN jsonb_build_object('ok', true, 'already_active', true); END IF;
  v_blockers := public._product_activation_blockers(p.id, p.category, p.barcode, p.barcode_pending, p.cost_price, p.pack_weight_kg, p.internal_code);
  IF COALESCE(array_length(v_blockers, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PRODUCT_ACTIVATION_BLOCKED: %', array_to_string(v_blockers, ' — ') USING ERRCODE = 'check_violation';
  END IF;
  UPDATE public.products SET is_active = true, updated_at = now() WHERE id = p.id;
  RETURN jsonb_build_object('ok', true, 'already_active', false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_product_cost_price(p_product_id uuid, p_cost numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_product_admin() THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED: تعديل التكلفة لمسؤولي المنتجات فقط';
  END IF;
  IF p_cost IS NULL OR p_cost <= 0 THEN RAISE EXCEPTION 'INVALID_COST'; END IF;
  UPDATE public.products SET cost_price = p_cost, updated_at = now() WHERE id = p_product_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_product_cost_price(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_product_cost_price(uuid, numeric) TO authenticated;

-- website / data-quality RPCs: same bodies, guard switched to is_product_admin()
CREATE OR REPLACE FUNCTION public.website_set_coc_product_price(_product_id uuid, _price numeric, _expected numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_before numeric;
BEGIN
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: تعديل المنتجات وأسعارها وتكلفتها مقصور على مسؤولي المنتجات الأربعة' USING ERRCODE = '42501'; END IF;
  IF _price IS NULL OR _price <= 0 OR _price > 1000000 THEN RAISE EXCEPTION 'WEB_PRICE_INVALID'; END IF;
  SELECT price INTO v_before FROM public.products WHERE id = _product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WEB_TARGET_NOT_FOUND'; END IF;
  IF v_before IS DISTINCT FROM _expected THEN RAISE EXCEPTION 'WOO_CHANGED_SINCE_PREVIEW'; END IF;
  IF v_before = round(_price, 2) THEN RETURN; END IF;
  UPDATE public.products SET price = round(_price, 2) WHERE id = _product_id;
  INSERT INTO public.woo_sync_log (actor, action, product_id, before, after)
  VALUES (auth.uid(), 'coc_price', _product_id, jsonb_build_object('price', v_before), jsonb_build_object('price', round(_price, 2)));
END $function$
;
CREATE OR REPLACE FUNCTION public.woo_catalog_pull_price(_woo_product_id bigint, _woo_variation_id bigint, _expected_coc_price numeric, _expected_site_price numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_var bigint := coalesce(_woo_variation_id, 0);
  v_map public.woo_product_map;
  v_site numeric;
  v_old numeric;
  v_new numeric;
BEGIN
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: تعديل المنتجات وأسعارها وتكلفتها مقصور على مسؤولي المنتجات الأربعة' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_map FROM public.woo_product_map WHERE woo_product_id = _woo_product_id AND woo_variation_id = v_var;
  IF NOT FOUND THEN RAISE EXCEPTION 'WOO_NOT_MAPPED'; END IF;
  IF v_map.kind = 'offer_box' THEN RAISE EXCEPTION 'WOO_BOX_PRICE_PULL_BLOCKED'; END IF;

  SELECT price INTO v_site FROM public.woo_site_products
  WHERE woo_product_id = _woo_product_id AND woo_variation_id = v_var AND removed_at IS NULL;
  IF v_site IS NULL OR v_site <= 0 THEN RAISE EXCEPTION 'WOO_SITE_PRICE_MISSING'; END IF;
  IF v_site IS DISTINCT FROM _expected_site_price THEN RAISE EXCEPTION 'WOO_CHANGED_SINCE_PREVIEW'; END IF;

  SELECT price INTO v_old FROM public.products WHERE id = v_map.product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WOO_PRODUCT_NOT_FOUND'; END IF;
  IF v_old IS DISTINCT FROM _expected_coc_price THEN RAISE EXCEPTION 'WOO_CHANGED_SINCE_PREVIEW'; END IF;
  v_new := round(v_site / coalesce(nullif(v_map.site_pack_qty, 0), 1), 2);
  IF v_old = v_new THEN RETURN jsonb_build_object('changed', false, 'price', v_old); END IF;

  UPDATE public.products SET old_price = v_old, price = v_new WHERE id = v_map.product_id;

  INSERT INTO public.woo_sync_log (actor, action, direction, woo_product_id, woo_variation_id, product_id, before, after)
  VALUES (auth.uid(), 'pull_price', 'site_to_coc', _woo_product_id, v_var, v_map.product_id,
          jsonb_build_object('price', v_old),
          jsonb_build_object('price', v_new, 'site_price', v_site, 'site_pack_qty', v_map.site_pack_qty));
  RETURN jsonb_build_object('changed', true, 'before', v_old, 'after', v_new);
END $function$
;
CREATE OR REPLACE FUNCTION public.woo_catalog_import_product(_woo_product_id bigint, _woo_variation_id bigint, _name text, _price numeric, _cost_price numeric, _pack_weight_kg numeric, _barcode text, _barcode_pending boolean, _unit text, _category text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_var bigint := coalesce(_woo_variation_id, 0);
  v_missing text[] := ARRAY[]::text[];
  v_barcode text := nullif(btrim(coalesce(_barcode, '')), '');
  v_id uuid;
BEGIN
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: تعديل المنتجات وأسعارها وتكلفتها مقصور على مسؤولي المنتجات الأربعة' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.woo_site_products WHERE woo_product_id = _woo_product_id AND woo_variation_id = v_var) THEN
    RAISE EXCEPTION 'WOO_SITE_PRODUCT_NOT_FOUND';
  END IF;
  IF EXISTS (SELECT 1 FROM public.woo_product_map WHERE woo_product_id = _woo_product_id AND woo_variation_id = v_var) THEN
    RAISE EXCEPTION 'WOO_ALREADY_MAPPED';
  END IF;

  IF nullif(btrim(coalesce(_name, '')), '') IS NULL THEN v_missing := v_missing || 'الاسم'::text; END IF;
  IF coalesce(_price, 0) <= 0 THEN v_missing := v_missing || 'سعر البيع'::text; END IF;
  IF coalesce(_cost_price, 0) <= 0 THEN v_missing := v_missing || 'التكلفة'::text; END IF;
  IF coalesce(_pack_weight_kg, 0) <= 0 THEN v_missing := v_missing || 'وزن العبوة'::text; END IF;
  IF v_barcode IS NULL AND NOT coalesce(_barcode_pending, false) THEN
    v_missing := v_missing || 'الباركود أو «الكود تحت التسجيل»'::text;
  END IF;
  IF array_length(v_missing, 1) > 0 THEN
    RAISE EXCEPTION 'WOO_IMPORT_MISSING: %', array_to_string(v_missing, '، ');
  END IF;
  IF v_barcode IS NOT NULL AND v_barcode !~ '^622400320[0-9]{4}$' THEN RAISE EXCEPTION 'WOO_BARCODE_INVALID'; END IF;
  IF v_barcode IS NOT NULL AND EXISTS (SELECT 1 FROM public.products WHERE barcode = v_barcode) THEN
    RAISE EXCEPTION 'WOO_BARCODE_DUPLICATE';
  END IF;

  -- يبدأ غير نشط؛ التفعيل من شاشة المنتجات حسب قاعدة التفعيل الحالية.
  INSERT INTO public.products (name, price, cost_price, pack_weight_kg, barcode, barcode_pending, unit, category, is_active, stock)
  VALUES (btrim(_name), _price, _cost_price, _pack_weight_kg, v_barcode, v_barcode IS NULL AND coalesce(_barcode_pending, false),
          coalesce(nullif(btrim(coalesce(_unit, '')), ''), 'كيلو'), nullif(btrim(coalesce(_category, '')), ''), false, 0)
  RETURNING id INTO v_id;

  INSERT INTO public.woo_product_map (woo_product_id, woo_variation_id, kind, product_id, woo_name, mapped_by, mapped_at)
  SELECT _woo_product_id, v_var, 'product', v_id, s.name, auth.uid(), now()
  FROM public.woo_site_products s WHERE s.woo_product_id = _woo_product_id AND s.woo_variation_id = v_var;

  INSERT INTO public.woo_sync_log (actor, action, direction, woo_product_id, woo_variation_id, product_id, before, after)
  VALUES (auth.uid(), 'import_to_coc', 'site_to_coc', _woo_product_id, v_var, v_id, NULL,
          jsonb_build_object('name', btrim(_name), 'price', _price, 'cost_price', _cost_price,
            'pack_weight_kg', _pack_weight_kg, 'barcode', v_barcode, 'barcode_pending', v_barcode IS NULL,
            'is_active', false));
  RETURN v_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.mr_assign_barcode(p_task_id uuid, p_product_id uuid, p_barcode text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_old text; v_exists boolean; v_task public.data_quality_tasks%ROWTYPE;
BEGIN
  IF NOT public.mr_can_admin(auth.uid()) THEN RAISE EXCEPTION 'NOT_AUTHORIZED'; END IF;
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: تعديل المنتجات وأسعارها وتكلفتها مقصور على مسؤولي المنتجات الأربعة' USING ERRCODE = '42501'; END IF;
  IF p_task_id IS NULL THEN RAISE EXCEPTION 'TASK_REQUIRED'; END IF;
  IF p_product_id IS NULL THEN RAISE EXCEPTION 'INVALID_TARGET'; END IF;
  IF p_barcode IS NULL OR length(trim(p_barcode)) = 0 THEN RAISE EXCEPTION 'BARCODE_REQUIRED'; END IF;

  SELECT * INTO v_task FROM public.data_quality_tasks WHERE id = p_task_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TASK_NOT_FOUND'; END IF;
  IF v_task.status NOT IN ('open','in_progress') THEN RAISE EXCEPTION 'TASK_NOT_OPEN'; END IF;
  IF v_task.task_type <> 'missing_barcode' THEN RAISE EXCEPTION 'TASK_TYPE_MISMATCH'; END IF;
  IF v_task.reference_table <> 'products' OR v_task.reference_id IS NULL
     OR v_task.reference_id <> p_product_id::text THEN
    RAISE EXCEPTION 'TARGET_MISMATCH';
  END IF;

  SELECT EXISTS(SELECT 1 FROM public.products WHERE barcode = trim(p_barcode) AND id <> p_product_id) INTO v_exists;
  IF v_exists THEN RAISE EXCEPTION 'BARCODE_DUPLICATE'; END IF;

  SELECT barcode INTO v_old FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_TARGET'; END IF;

  UPDATE public.products
    SET barcode = trim(p_barcode), is_active = true, updated_at = now()
    WHERE id = p_product_id;

  UPDATE public.data_quality_tasks
    SET status='resolved', resolved_by=auth.uid(), resolved_at=now(),
        resolution_notes=COALESCE(p_reason,'تم تعيين باركود')
    WHERE id = p_task_id;

  INSERT INTO public.manager_review_audit(task_id, action, module, target_table, target_id, old_value, new_value, reason, performed_by)
  VALUES (p_task_id, 'assign_barcode', COALESCE(v_task.module,'shared'), 'products', p_product_id::text,
          jsonb_build_object('barcode', v_old),
          jsonb_build_object('barcode', trim(p_barcode), 'is_active', true),
          p_reason, auth.uid());

  RETURN jsonb_build_object('success', true);
END $function$
;

-- ── 5. audit (extended) ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.log_product_edit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := NULLIF(current_setting('app.product_edit_reason', true), '');
BEGIN
  INSERT INTO public.product_edit_audit (product_id, field, old_value, new_value, changed_by, reason)
  SELECT NEW.id, f.field, f.o, f.n, v_uid, v_reason
    FROM (VALUES
      ('name',            OLD.name,                    NEW.name),
      ('price',           OLD.price::text,             NEW.price::text),
      ('barcode',         OLD.barcode,                 NEW.barcode),
      ('category',        OLD.category,                NEW.category),
      ('pack_weight_kg',  OLD.pack_weight_kg::text,    NEW.pack_weight_kg::text),
      ('cost_price',      OLD.cost_price::text,        NEW.cost_price::text),
      ('is_active',       OLD.is_active::text,         NEW.is_active::text),
      ('internal_code',   OLD.internal_code,           NEW.internal_code),
      ('barcode_pending', OLD.barcode_pending::text,   NEW.barcode_pending::text),
      ('unit',            OLD.unit,                    NEW.unit),
      ('fixed_weight_kg', OLD.fixed_weight_kg::text,   NEW.fixed_weight_kg::text)
    ) AS f(field, o, n)
   WHERE f.o IS DISTINCT FROM f.n;
  RETURN NULL;
END;
$function$;
DROP TRIGGER IF EXISTS trg_zz_log_product_edit ON public.products;
CREATE TRIGGER trg_zz_log_product_edit
  AFTER UPDATE OF name, price, barcode, category, pack_weight_kg, cost_price, is_active,
                  internal_code, barcode_pending, unit, fixed_weight_kg
  ON public.products FOR EACH ROW EXECUTE FUNCTION public.log_product_edit();

-- ── 6. the one product-card RPC (create / update / activate / deactivate) ─
CREATE OR REPLACE FUNCTION public.product_master_save(p_product_id uuid, p jsonb, p_reason text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_id uuid; v_active boolean;
BEGIN
  IF NOT public.is_product_admin() THEN
    RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: كارت المنتج لمسؤولي المنتجات فقط' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.product_edit_reason', COALESCE(btrim(p_reason), ''), true);
  IF p_product_id IS NULL THEN
    IF NULLIF(p->>'price','') IS NULL OR (p->>'price')::numeric <= 0 THEN
      RAISE EXCEPTION 'PRODUCT_PRICE_REQUIRED: سعر البيع لازم يكون أكبر من صفر';
    END IF;
    INSERT INTO public.products (name, description, price, cost_price, unit, category, pack_weight_kg, fixed_weight_kg,
                                 barcode, barcode_pending, internal_code, image_url, is_active, stock)
    VALUES (p->>'name', p->>'description', NULLIF(p->>'price','')::numeric, NULLIF(p->>'cost_price','')::numeric,
            COALESCE(NULLIF(p->>'unit',''), 'كجم'), NULLIF(p->>'category',''),
            NULLIF(p->>'pack_weight_kg','')::numeric, NULLIF(p->>'fixed_weight_kg','')::numeric,
            p->>'barcode', COALESCE((p->>'barcode_pending')::boolean, false), p->>'internal_code',
            NULLIF(p->>'image_url',''), false, 0)
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  IF p ? 'price' AND (NULLIF(p->>'price','') IS NULL OR (p->>'price')::numeric <= 0) THEN
    RAISE EXCEPTION 'PRODUCT_PRICE_REQUIRED: سعر البيع لازم يكون أكبر من صفر';
  END IF;
  UPDATE public.products SET
    name            = CASE WHEN p ? 'name'            THEN p->>'name' ELSE name END,
    description     = CASE WHEN p ? 'description'     THEN p->>'description' ELSE description END,
    old_price       = CASE WHEN p ? 'price' AND (p->>'price')::numeric IS DISTINCT FROM price THEN price ELSE old_price END,
    price           = CASE WHEN p ? 'price'           THEN (p->>'price')::numeric ELSE price END,
    cost_price      = CASE WHEN p ? 'cost_price'      THEN NULLIF(p->>'cost_price','')::numeric ELSE cost_price END,
    unit            = CASE WHEN p ? 'unit'            THEN COALESCE(NULLIF(p->>'unit',''), unit) ELSE unit END,
    category        = CASE WHEN p ? 'category'        THEN NULLIF(p->>'category','') ELSE category END,
    pack_weight_kg  = CASE WHEN p ? 'pack_weight_kg'  THEN NULLIF(p->>'pack_weight_kg','')::numeric ELSE pack_weight_kg END,
    fixed_weight_kg = CASE WHEN p ? 'fixed_weight_kg' THEN NULLIF(p->>'fixed_weight_kg','')::numeric ELSE fixed_weight_kg END,
    barcode         = CASE WHEN p ? 'barcode'         THEN p->>'barcode' ELSE barcode END,
    barcode_pending = CASE WHEN p ? 'barcode_pending' THEN COALESCE((p->>'barcode_pending')::boolean, false) ELSE barcode_pending END,
    internal_code   = CASE WHEN p ? 'internal_code'   THEN p->>'internal_code' ELSE internal_code END,
    image_url       = CASE WHEN p ? 'image_url'       THEN NULLIF(p->>'image_url','') ELSE image_url END,
    is_active       = CASE WHEN p ? 'is_active'       THEN (p->>'is_active')::boolean ELSE is_active END,
    updated_at      = now()
  WHERE id = p_product_id
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'product_not_found'; END IF;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.product_master_save(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.product_master_save(uuid, jsonb, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.product_master_set_active(p_product_id uuid, p_active boolean, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NOT public.is_product_admin() THEN
    RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY: التفعيل والإيقاف لمسؤولي المنتجات فقط' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.product_edit_reason', COALESCE(btrim(p_reason), ''), true);
  IF p_active THEN RETURN public.activate_product(p_product_id); END IF;
  UPDATE public.products SET is_active = false, updated_at = now() WHERE id = p_product_id AND is_active;
  RETURN jsonb_build_object('ok', true, 'is_active', false);
END $$;
REVOKE ALL ON FUNCTION public.product_master_set_active(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.product_master_set_active(uuid, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_min_margin_percent(p_percent numeric)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY' USING ERRCODE = '42501'; END IF;
  IF p_percent IS NULL OR p_percent < 0 OR p_percent >= 100 THEN RAISE EXCEPTION 'INVALID_MARGIN'; END IF;
  UPDATE public.product_master_settings SET min_margin_percent = round(p_percent, 2), updated_by = auth.uid(), updated_at = now()
   WHERE singleton;
  RETURN round(p_percent, 2);
END $$;
REVOKE ALL ON FUNCTION public.set_min_margin_percent(numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_min_margin_percent(numeric) TO authenticated;

-- ── 7. suggested cost (meat factory + slaughterhouse) ─────────────────
CREATE OR REPLACE FUNCTION public.mf_recalc_finished_cost(p_product_name text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_canon text; v_cost numeric;
BEGIN
  IF p_product_name IS NULL OR btrim(p_product_name) = '' THEN RETURN NULL; END IF;
  v_canon := public.canonical_wh_item_name(p_product_name);
  SELECT round(sum(COALESCE(i.total_manufacturing_cost, i.materials_total_cost, 0)) / NULLIF(sum(COALESCE(i.finished_qty,0)),0), 3)
    INTO v_cost
    FROM public.meat_manufacturing_invoices i
   WHERE lower(COALESCE(i.status,'')) IN ('approved','transferred')
     AND COALESCE(i.finished_qty,0) > 0
     AND public.canonical_wh_item_name(i.product_name) = v_canon;
  IF v_cost IS NULL OR v_cost <= 0 THEN RETURN NULL; END IF;

  UPDATE public.meat_finished_inventory f SET avg_prod_cost = v_cost, updated_at = now()
   WHERE public.canonical_wh_item_name(f.name_ar) = v_canon AND COALESCE(f.avg_prod_cost,0) IS DISTINCT FROM v_cost;

  -- products.cost_price is NOT touched any more: the cost becomes a suggestion for the 4 product admins,
  -- matched through meat_finished_inventory.product_id (not by product name).
  INSERT INTO public.product_cost_data (product_id, cost_price, suggested_cost_price, suggested_cost_source, suggested_cost_ref, suggested_cost_at)
  SELECT DISTINCT ON (f.product_id) f.product_id, p.cost_price, v_cost, 'meat_factory', COALESCE(f.code, f.name_ar), now()
    FROM public.meat_finished_inventory f JOIN public.products p ON p.id = f.product_id
   WHERE public.canonical_wh_item_name(f.name_ar) = v_canon AND f.product_id IS NOT NULL
  ON CONFLICT (product_id) DO UPDATE
     SET suggested_cost_price = EXCLUDED.suggested_cost_price,
         suggested_cost_source = EXCLUDED.suggested_cost_source,
         suggested_cost_ref = EXCLUDED.suggested_cost_ref,
         suggested_cost_at = EXCLUDED.suggested_cost_at
   WHERE public.product_cost_data.suggested_cost_price IS DISTINCT FROM EXCLUDED.suggested_cost_price;
  RETURN v_cost;
END;
$function$;

CREATE OR REPLACE FUNCTION public.list_product_suggested_costs()
RETURNS TABLE(product_id uuid, product_name text, current_cost numeric, price numeric,
              mf_cost numeric, mf_ref text, mf_at timestamptz,
              sh_cost numeric, sh_ref text, sh_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (public.is_product_admin() OR public.inv_can_view_cost()) THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH sh AS (
    SELECT DISTINCT ON (o.product_id) o.product_id,
           round(COALESCE(o.manual_cost_per_kg, o.auto_cost_per_kg, o.unit_cost), 2) AS cost,
           b.batch_number::text AS ref, o.created_at AS at
      FROM public.slaughter_batch_outputs o
      JOIN public.slaughter_batches b ON b.id = o.batch_id
     WHERE o.product_id IS NOT NULL AND o.reversed_at IS NULL
       AND COALESCE(o.quality_status, 'accepted') = 'accepted'
       AND COALESCE(o.actual_weight_kg, 0) > 0
       AND COALESCE(o.manual_cost_per_kg, o.auto_cost_per_kg, o.unit_cost, 0) > 0
     ORDER BY o.product_id, o.created_at DESC
  )
  SELECT p.id, p.name, p.cost_price, p.price,
         CASE WHEN abs(COALESCE(cd.suggested_cost_price,0) - COALESCE(p.cost_price,0)) > 0.005 THEN cd.suggested_cost_price END,
         cd.suggested_cost_ref, cd.suggested_cost_at,
         CASE WHEN abs(COALESCE(sh.cost,0) - COALESCE(p.cost_price,0)) > 0.005 THEN sh.cost END,
         sh.ref, sh.at
    FROM public.products p
    LEFT JOIN public.product_cost_data cd ON cd.product_id = p.id AND cd.suggested_cost_source = 'meat_factory'
    LEFT JOIN sh ON sh.product_id = p.id
   WHERE (cd.suggested_cost_price IS NOT NULL AND abs(cd.suggested_cost_price - COALESCE(p.cost_price,0)) > 0.005)
      OR (sh.cost IS NOT NULL AND abs(sh.cost - COALESCE(p.cost_price,0)) > 0.005);
END $$;
REVOKE ALL ON FUNCTION public.list_product_suggested_costs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_product_suggested_costs() TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_suggested_cost(p_product_id uuid, p_source text, p_expected_cost numeric)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_new numeric; v_ref text;
BEGIN
  IF NOT public.is_product_admin() THEN RAISE EXCEPTION 'PRODUCT_ADMIN_ONLY' USING ERRCODE = '42501'; END IF;
  SELECT CASE p_source WHEN 'meat_factory' THEN s.mf_cost WHEN 'slaughterhouse' THEN s.sh_cost END,
         CASE p_source WHEN 'meat_factory' THEN s.mf_ref  WHEN 'slaughterhouse' THEN s.sh_ref  END
    INTO v_new, v_ref
    FROM public.list_product_suggested_costs() s WHERE s.product_id = p_product_id;
  IF v_new IS NULL OR v_new <= 0 THEN RAISE EXCEPTION 'NO_SUGGESTION: مفيش تكلفة مقترحة للمنتج ده'; END IF;
  IF p_expected_cost IS NOT NULL AND abs(v_new - p_expected_cost) > 0.005 THEN
    RAISE EXCEPTION 'SUGGESTION_CHANGED: التكلفة المقترحة اتغيرت — حدّث الصفحة';
  END IF;
  PERFORM set_config('app.product_edit_reason',
    'موافقة على تكلفة مقترحة من ' || CASE p_source WHEN 'meat_factory' THEN 'مصنع اللحوم' ELSE 'المجزر' END || COALESCE(' (' || v_ref || ')', ''), true);
  UPDATE public.products SET cost_price = v_new, updated_at = now() WHERE id = p_product_id;
  IF p_source = 'meat_factory' THEN
    UPDATE public.product_cost_data SET suggested_cost_price = NULL, suggested_cost_source = NULL,
           suggested_cost_ref = NULL, suggested_cost_at = NULL WHERE product_id = p_product_id;
  END IF;
  RETURN v_new;
END $$;
REVOKE ALL ON FUNCTION public.approve_suggested_cost(uuid, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_suggested_cost(uuid, text, numeric) TO authenticated;

-- ── 8. data: names, «تحت التسجيل», department links ─────────────────
UPDATE public.products SET name = regexp_replace(btrim(name), '\s+', ' ', 'g')
 WHERE name IS DISTINCT FROM regexp_replace(btrim(name), '\s+', ' ', 'g');

UPDATE public.products SET barcode_pending = true
 WHERE is_active AND barcode IS NULL AND NOT barcode_pending
   AND name IN ('بان فلت', 'فخدة بالعظم', 'برجر جبنة', 'شغت نعام', 'فرم نعام');

-- meat factory finished items -> products by id
UPDATE public.meat_finished_inventory f SET product_id = m.pid
  FROM (
    SELECT f2.id, (array_agg(p.id))[1] AS pid
      FROM public.meat_finished_inventory f2
      JOIN public.products p ON public.canonical_wh_item_name(p.name) = public.canonical_wh_item_name(f2.name_ar)
     WHERE f2.product_id IS NULL
     GROUP BY f2.id HAVING count(*) = 1
  ) m
 WHERE f.id = m.id;
UPDATE public.meat_finished_inventory f SET product_id = p.id
  FROM public.products p
 WHERE f.product_id IS NULL
   AND ((btrim(f.name_ar) = 'شاورما متبلة' AND p.name = 'شاورما')
     OR (btrim(f.name_ar) = 'شيش متبل'     AND p.name = 'شيش'));

-- slaughter: فخده -> فخدة بالعظم, then keep the fallback map in sync with the standards
UPDATE public.slaughter_yield_standards s SET product_id = p.id
  FROM public.products p
 WHERE s.product_id IS NULL AND btrim(s.cut_name_ar) = 'فخده' AND p.name = 'فخدة بالعظم';

WITH ins AS (
  INSERT INTO public.slaughter_output_product_map (cut_name_norm, cut_name_sample, product_id, seeded)
  SELECT DISTINCT ON (public.normalize_ar_name(s.cut_name_ar)) public.normalize_ar_name(s.cut_name_ar), s.cut_name_ar, s.product_id, false
    FROM public.slaughter_yield_standards s
   WHERE s.product_id IS NOT NULL
  ON CONFLICT (cut_name_norm) DO NOTHING
  RETURNING cut_name_norm
)
INSERT INTO bk_20261217_upm.map_added SELECT cut_name_norm FROM ins;

COMMIT;
