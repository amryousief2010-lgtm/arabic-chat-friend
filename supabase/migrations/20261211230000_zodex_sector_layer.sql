-- Zodex sector layer (phase 1). Additive only. REHEARSAL FIRST; prod needs Amr's «انشر».
-- Rollback: supabase/rollback/20261211230000_zodex_sector_layer_rollback.sql
-- Nothing here touches delivery_fee, totals, offer-box prices or any existing order data.

-- ---------- 1) Arabic normalizer (mirrors src/lib/zodexSector.ts normalizeArabic) ----------
CREATE OR REPLACE FUNCTION public.zodex_norm(t text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT btrim(regexp_replace(
           regexp_replace(
             regexp_replace(
               translate(lower(coalesce(t, '')),
                 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩',
                 'اااايهوي0123456789'),
               E'[\\u064B-\\u0652\\u0640]', '', 'g'),
             E'[-_/\\\\.,;:()،؛"''!?؟]+', ' ', 'g'),
           E'\\s+', ' ', 'g'))
$$;

-- ---------- 2) the 474 Zodex sectors (written only by sync-zodex-sectors via service_role) ----------
CREATE TABLE IF NOT EXISTS public.zodex_sectors (
  sector_id    integer PRIMARY KEY,
  name         text NOT NULL,
  key_words    text,
  gov_id       text,
  gov_name     text,
  name_norm    text NOT NULL DEFAULT '',
  kw_norm      text[] NOT NULL DEFAULT '{}',
  gov_norm     text NOT NULL DEFAULT '',
  is_active    boolean NOT NULL DEFAULT true,
  refreshed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zodex_sectors_name_norm_idx ON public.zodex_sectors (name_norm);

CREATE OR REPLACE FUNCTION public.zodex_sectors_fill_norm() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.name_norm := public.zodex_norm(NEW.name);
  NEW.gov_norm  := public.zodex_norm(NEW.gov_name);
  NEW.kw_norm   := COALESCE(
    (SELECT array_agg(DISTINCT k) FROM (
       SELECT public.zodex_norm(x) AS k FROM unnest(string_to_array(COALESCE(NEW.key_words, ''), ',')) x
     ) s WHERE k <> ''), '{}');
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_zodex_sectors_fill_norm ON public.zodex_sectors;
CREATE TRIGGER trg_zodex_sectors_fill_norm BEFORE INSERT OR UPDATE ON public.zodex_sectors
  FOR EACH ROW EXECUTE FUNCTION public.zodex_sectors_fill_norm();

-- ---------- 3) remembered mapping: (governorate, city text) -> sector, taught by moderator confirmations ----------
CREATE TABLE IF NOT EXISTS public.zodex_sector_city_map (
  id                bigserial PRIMARY KEY,
  gov_norm          text NOT NULL DEFAULT '',
  city_norm         text NOT NULL,
  sector_id         integer NOT NULL REFERENCES public.zodex_sectors(sector_id) ON DELETE CASCADE,
  confirmations     integer NOT NULL DEFAULT 1,
  last_confirmed_at timestamptz NOT NULL DEFAULT now(),
  last_confirmed_by uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gov_norm, city_norm, sector_id)
);
CREATE INDEX IF NOT EXISTS zodex_sector_city_map_lookup_idx ON public.zodex_sector_city_map (city_norm, gov_norm);

-- ---------- 4) orders: sector + confirmed flag (suggestion stored unconfirmed; only «confirmed» is sendable) ----------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS zodex_sector_id           integer REFERENCES public.zodex_sectors(sector_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS zodex_sector_confirmed    boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS zodex_sector_confirmed_by uuid,
  ADD COLUMN IF NOT EXISTS zodex_sector_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS zodex_sector_basis        text;   -- "<gov_norm>|<city_norm>" at the time of the last set/confirm
CREATE INDEX IF NOT EXISTS orders_zodex_sector_idx ON public.orders (zodex_sector_id) WHERE zodex_sector_id IS NOT NULL;

-- ---------- 5) RLS ----------
ALTER TABLE public.zodex_sectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zodex_sector_city_map ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['zodex_sectors','zodex_sector_city_map'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_read_roles', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (has_any_role(auth.uid(), ARRAY['general_manager'::app_role,'executive_manager'::app_role,'sales_manager'::app_role,'sales_moderator'::app_role,'marketing_sales_manager'::app_role,'marketing_sales_viewer'::app_role,'warehouse_supervisor'::app_role,'agouza_warehouse_keeper'::app_role,'accountant'::app_role,'financial_manager'::app_role]))$p$,
      t || '_read_roles', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;
GRANT USAGE, SELECT ON SEQUENCE public.zodex_sector_city_map_id_seq TO service_role;

-- ---------- 6) suggestion engine (read only) ----------
-- confidence: high = remembered mapping, medium = unique exact name/keyword, low = unique fuzzy/address hit, none = moderator must pick.
CREATE OR REPLACE FUNCTION public.zodex_suggest_sector(p_gov text, p_city text, p_address text DEFAULT NULL)
RETURNS TABLE (sector_id integer, sector_name text, gov_name text, confidence text, reason text, candidates integer)
LANGUAGE plpgsql STABLE
SET search_path = public
AS $$
DECLARE
  g text := public.zodex_norm(p_gov);
  c text := public.zodex_norm(p_city);
  a text := public.zodex_norm(p_address);
  cg boolean := g IN ('القاهره','الجيزه');           -- Cairo/Giza customers may use the satellite Zodex governorates
  n integer;
  sid integer;
BEGIN
  -- 1) remembered mapping (moderator-confirmed), best-confirmed first
  IF c <> '' THEN
    SELECT m.sector_id INTO sid FROM public.zodex_sector_city_map m
     JOIN public.zodex_sectors s ON s.sector_id = m.sector_id AND s.is_active
     WHERE m.city_norm = c AND (m.gov_norm = g OR m.gov_norm = '')
     ORDER BY (m.gov_norm = g) DESC, m.confirmations DESC, m.last_confirmed_at DESC LIMIT 1;
    IF sid IS NOT NULL THEN
      RETURN QUERY SELECT s.sector_id, s.name, s.gov_name, 'high'::text, 'mapping'::text, 1 FROM public.zodex_sectors s WHERE s.sector_id = sid;
      RETURN;
    END IF;
  END IF;

  -- allowed sectors by governorate and rank (0 same governorate, 1 satellite of Cairo/Giza)
  -- 2) unique exact name / keyword
  IF c <> '' THEN
    RETURN QUERY
    WITH cand AS (
      SELECT s.*, CASE WHEN g = '' OR s.gov_norm = g THEN 0
                       WHEN cg AND s.gov_id IN ('56','74','72') THEN 1 ELSE 9 END AS rk
        FROM public.zodex_sectors s
       WHERE s.is_active AND (s.name_norm = c OR c = ANY (s.kw_norm))
    ), best AS (SELECT min(rk) AS r FROM cand WHERE rk < 9), pick AS (
      SELECT cand.* FROM cand, best WHERE cand.rk = best.r
    )
    SELECT CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.sector_id END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.name END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.gov_name END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'medium' ELSE 'none' END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'name' ELSE 'ambiguous' END,
           (SELECT count(*)::int FROM pick)
      FROM pick p ORDER BY p.sector_id LIMIT 1;
    IF FOUND THEN RETURN; END IF;

    -- 3) unique fuzzy (sector name inside the city text as whole words, or city text inside sector name)
    RETURN QUERY
    WITH cand AS (
      SELECT s.*, CASE WHEN g = '' OR s.gov_norm = g THEN 0
                       WHEN cg AND s.gov_id IN ('56','74','72') THEN 1 ELSE 9 END AS rk
        FROM public.zodex_sectors s
       WHERE s.is_active AND length(s.name_norm) >= 4
         AND (position(' ' || s.name_norm || ' ' IN ' ' || c || ' ') > 0
              OR (length(c) >= 4 AND position(' ' || c || ' ' IN ' ' || s.name_norm || ' ') > 0))
    ), best AS (SELECT min(rk) AS r FROM cand WHERE rk < 9), pick AS (
      SELECT cand.* FROM cand, best WHERE cand.rk = best.r
    )
    SELECT CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.sector_id END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.name END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.gov_name END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'low' ELSE 'none' END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'fuzzy' ELSE 'ambiguous' END,
           (SELECT count(*)::int FROM pick)
      FROM pick p ORDER BY p.sector_id LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;

  -- 4) address text mentions exactly one sector name
  IF a <> '' THEN
    RETURN QUERY
    WITH cand AS (
      SELECT s.*, CASE WHEN g = '' OR s.gov_norm = g THEN 0
                       WHEN cg AND s.gov_id IN ('56','74','72') THEN 1 ELSE 9 END AS rk
        FROM public.zodex_sectors s
       WHERE s.is_active AND length(s.name_norm) >= 4
         AND position(' ' || s.name_norm || ' ' IN ' ' || a || ' ') > 0
    ), best AS (SELECT min(rk) AS r FROM cand WHERE rk < 9), pick AS (
      SELECT cand.* FROM cand, best WHERE cand.rk = best.r
    )
    SELECT CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.sector_id END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.name END, CASE WHEN (SELECT count(*) FROM pick) = 1 THEN p.gov_name END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'low' ELSE 'none' END,
           CASE WHEN (SELECT count(*) FROM pick) = 1 THEN 'address' ELSE 'ambiguous' END,
           (SELECT count(*)::int FROM pick)
      FROM pick p ORDER BY p.sector_id LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;

  RETURN QUERY SELECT NULL::integer, NULL::text, NULL::text, 'none'::text, 'no_match'::text, 0;
END $$;

-- ---------- 7) set / confirm an order's sector (and teach the mapping) ----------
-- p_confirm = true  -> moderator confirmed: sets confirmed flag and teaches (gov, city) -> sector.
-- p_confirm = false -> stores an unconfirmed suggestion (never sendable).
-- p_sector_id NULL  -> clears sector and confirmation.
CREATE OR REPLACE FUNCTION public.zodex_set_order_sector(p_order_id uuid, p_sector_id integer, p_confirm boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ord record;
  v_gov text; v_city text; v_g text; v_c text;
  v_manager boolean;
BEGIN
  v_manager := v_uid IS NULL OR public.has_any_role(v_uid, ARRAY['general_manager'::app_role,'executive_manager'::app_role,'sales_manager'::app_role,'marketing_sales_manager'::app_role]);
  SELECT o.id, o.status, o.created_by, o.shipping_bill_no, o.customer_id INTO v_ord FROM public.orders o WHERE o.id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF NOT v_manager AND NOT (public.has_role(v_uid, 'sales_moderator'::app_role) AND v_ord.created_by = v_uid) THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;
  IF v_ord.status IN ('delivered','cancelled') AND NOT (v_uid IS NULL OR public.has_any_role(v_uid, ARRAY['general_manager'::app_role,'executive_manager'::app_role])) THEN
    RAISE EXCEPTION 'ORDER_LOCKED';
  END IF;
  IF p_sector_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.zodex_sectors WHERE sector_id = p_sector_id AND is_active) THEN
    RAISE EXCEPTION 'SECTOR_NOT_FOUND';
  END IF;

  SELECT c.governorate, c.city INTO v_gov, v_city FROM public.customers c WHERE c.id = v_ord.customer_id;
  v_g := public.zodex_norm(v_gov); v_c := public.zodex_norm(v_city);

  UPDATE public.orders SET
      zodex_sector_id           = p_sector_id,
      zodex_sector_confirmed    = (p_sector_id IS NOT NULL AND COALESCE(p_confirm, false)),
      zodex_sector_confirmed_by = CASE WHEN p_sector_id IS NOT NULL AND COALESCE(p_confirm, false) THEN v_uid ELSE NULL END,
      zodex_sector_confirmed_at = CASE WHEN p_sector_id IS NOT NULL AND COALESCE(p_confirm, false) THEN now() ELSE NULL END,
      zodex_sector_basis        = CASE WHEN p_sector_id IS NULL THEN NULL ELSE v_g || '|' || v_c END,
      updated_at = now()
   WHERE id = p_order_id;

  -- teach: only confirmed, only for specific city text (generic values like «الجيزة»/«القاهرة» are ambiguous by nature)
  IF p_sector_id IS NOT NULL AND COALESCE(p_confirm, false) AND v_c <> '' AND length(v_c) >= 3
     AND v_c NOT IN ('القاهره','الجيزه','مصر','egypt','cairo','giza') AND v_c <> v_g THEN
    INSERT INTO public.zodex_sector_city_map (gov_norm, city_norm, sector_id, confirmations, last_confirmed_by)
    VALUES (v_g, v_c, p_sector_id, 1, v_uid)
    ON CONFLICT (gov_norm, city_norm, sector_id)
    DO UPDATE SET confirmations = zodex_sector_city_map.confirmations + 1, last_confirmed_at = now(), last_confirmed_by = v_uid;
  END IF;
  RETURN jsonb_build_object('order_id', p_order_id, 'sector_id', p_sector_id, 'confirmed', (p_sector_id IS NOT NULL AND COALESCE(p_confirm, false)));
END $$;
REVOKE ALL ON FUNCTION public.zodex_set_order_sector(uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zodex_set_order_sector(uuid, integer, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.zodex_suggest_sector(text, text, text) TO authenticated, service_role;

-- ---------- 8) manager-only backfill of UNCONFIRMED suggestions on open Zodex delivery orders ----------
-- p_apply = false is a pure report. Never confirms, never touches orders that already have a sector or a waybill.
CREATE OR REPLACE FUNCTION public.zodex_prefill_order_sectors(p_limit integer DEFAULT 500, p_apply boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rep jsonb;
  v_applied integer := 0;
BEGIN
  IF v_uid IS NOT NULL AND NOT public.has_any_role(v_uid, ARRAY['general_manager'::app_role,'executive_manager'::app_role]) THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED';
  END IF;
  CREATE TEMP TABLE IF NOT EXISTS _zp (order_id uuid, sector_id integer, confidence text, reason text, basis text) ON COMMIT DROP;
  TRUNCATE _zp;
  INSERT INTO _zp
  SELECT o.id, s.sector_id, s.confidence, s.reason, public.zodex_norm(c.governorate) || '|' || public.zodex_norm(c.city)
    FROM public.orders o
    JOIN public.customers c ON c.id = o.customer_id
    CROSS JOIN LATERAL public.zodex_suggest_sector(c.governorate, c.city, o.delivery_address) s
   WHERE o.shipping_company IS NULL AND o.fulfillment_type = 'delivery'
     AND o.shipping_bill_no IS NULL AND o.zodex_sector_id IS NULL
     AND o.status NOT IN ('delivered','cancelled')
   ORDER BY o.created_at DESC LIMIT GREATEST(1, LEAST(p_limit, 5000));
  SELECT jsonb_build_object('considered', (SELECT count(*) FROM _zp),
           'with_suggestion', (SELECT count(*) FROM _zp WHERE sector_id IS NOT NULL),
           'by_confidence', COALESCE((SELECT jsonb_object_agg(confidence, n) FROM (SELECT confidence, count(*) AS n FROM _zp GROUP BY 1) q), '{}'::jsonb))
    INTO v_rep;
  IF p_apply THEN
    UPDATE public.orders o SET zodex_sector_id = z.sector_id, zodex_sector_confirmed = false, zodex_sector_basis = z.basis
      FROM _zp z WHERE z.order_id = o.id AND z.sector_id IS NOT NULL AND o.zodex_sector_id IS NULL;
    GET DIAGNOSTICS v_applied = ROW_COUNT;
  END IF;
  RETURN COALESCE(v_rep, '{}'::jsonb) || jsonb_build_object('applied', v_applied, 'dry_run', NOT p_apply);
END $$;
REVOKE ALL ON FUNCTION public.zodex_prefill_order_sectors(integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zodex_prefill_order_sectors(integer, boolean) TO authenticated, service_role;
