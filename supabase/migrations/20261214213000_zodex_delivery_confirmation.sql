-- Zodex DELIVERY CONFIRMATION (2026-12-14, م. عمرو يوسف). Additive only.
-- Linked waybill + Zodex delivered:
--   amount (and item signals) match the coc order → confirmed receipt automatically (collection_status='collected',
--   delivery_confirmation='auto_confirmed').
--   otherwise → delivered with its waybill, delivery_confirmation='pending_review' («قيد المراجعة»), a review row and
--   an in-app notification for م. آلاء حامد; confirmed receipt only after she confirms (confirm_zodex_delivery_review).
-- Link rules are not touched. Rollback: supabase/rollback/20261214213000_zodex_delivery_confirmation_rollback.sql

-- 1) order flag
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_confirmation text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_delivery_confirmation_chk') THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_confirmation_chk
      CHECK (delivery_confirmation IS NULL OR delivery_confirmation IN ('auto_confirmed','pending_review','review_confirmed'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS orders_delivery_confirmation_pending_idx ON public.orders (delivery_confirmation)
  WHERE delivery_confirmation = 'pending_review';

-- 2) switches on the existing single-row settings table
ALTER TABLE public.zodex_api_auto_settings
  ADD COLUMN IF NOT EXISTS apply_delivery_confirmation boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS review_partial_codes        boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS shipping_fee_allowances     numeric[] NOT NULL DEFAULT '{}'::numeric[];

-- 3) latest scraped shippings-page row per waybill (COD, product text, service/task type). Written by sync-zodex-shipments.
CREATE TABLE IF NOT EXISTS public.zodex_shipment_snapshots (
  bill_no        text PRIMARY KEY,
  cod            numeric,
  cod_first      numeric,
  cod_changed_at timestamptz,
  status_text    text,
  product_text   text,
  service_type   text,
  task_type      text,
  payment_status text,
  moderator_text text,
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.zodex_shipment_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zss_read_roles ON public.zodex_shipment_snapshots;
CREATE POLICY zss_read_roles ON public.zodex_shipment_snapshots FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager','warehouse_supervisor','accountant']::public.app_role[]));

CREATE OR REPLACE FUNCTION public.upsert_zodex_shipment_snapshots(p_rows jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.zodex_shipment_snapshots AS s
    (bill_no, cod, cod_first, status_text, product_text, service_type, task_type, payment_status, moderator_text)
  SELECT upper(btrim(r->>'bill_no')), nullif(r->>'cod','')::numeric, nullif(r->>'cod','')::numeric,
         nullif(r->>'status_text',''), nullif(r->>'product_text',''), nullif(r->>'service_type',''),
         nullif(r->>'task_type',''), nullif(r->>'payment_status',''), nullif(r->>'moderator_text','')
  FROM jsonb_array_elements(coalesce(p_rows,'[]'::jsonb)) r
  WHERE coalesce(btrim(r->>'bill_no'),'') ~* '^ZX\d+$'
  ON CONFLICT (bill_no) DO UPDATE SET
    cod            = coalesce(EXCLUDED.cod, s.cod),
    cod_changed_at = CASE WHEN EXCLUDED.cod IS NOT NULL AND s.cod IS NOT NULL AND EXCLUDED.cod <> s.cod THEN now() ELSE s.cod_changed_at END,
    cod_first      = coalesce(s.cod_first, EXCLUDED.cod),
    status_text    = coalesce(EXCLUDED.status_text, s.status_text),
    product_text   = coalesce(EXCLUDED.product_text, s.product_text),
    service_type   = coalesce(EXCLUDED.service_type, s.service_type),
    task_type      = coalesce(EXCLUDED.task_type, s.task_type),
    payment_status = coalesce(EXCLUDED.payment_status, s.payment_status),
    moderator_text = coalesce(EXCLUDED.moderator_text, s.moderator_text),
    last_seen_at   = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.upsert_zodex_shipment_snapshots(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_zodex_shipment_snapshots(jsonb) TO service_role;

-- COD per waybill: latest snapshot, else the COD recorded when sync-zodex-shipments linked it (zodex_sync_runs.summary.linked_examples).
CREATE OR REPLACE FUNCTION public.zodex_bill_cod(p_bills text[])
RETURNS TABLE (bill_no text, cod numeric, cod_first numeric, product_text text, service_type text, task_type text, source text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH b AS (SELECT DISTINCT upper(btrim(x)) bill_no FROM unnest(p_bills) x),
  ex AS (
    SELECT DISTINCT ON (upper(e->>'bill_no')) upper(e->>'bill_no') bill_no, nullif(e->>'cod','')::numeric cod
    FROM public.zodex_sync_runs r,
         jsonb_array_elements(CASE WHEN jsonb_typeof(r.summary->'linked_examples') = 'array' THEN r.summary->'linked_examples' ELSE '[]'::jsonb END) e
    WHERE upper(e->>'bill_no') IN (SELECT bill_no FROM b)
    ORDER BY upper(e->>'bill_no'), r.started_at DESC
  )
  SELECT b.bill_no,
         coalesce(s.cod, ex.cod), coalesce(s.cod_first, ex.cod), s.product_text, s.service_type, s.task_type,
         CASE WHEN s.cod IS NOT NULL THEN 'snapshot' WHEN ex.cod IS NOT NULL THEN 'link_time' ELSE NULL END
  FROM b LEFT JOIN public.zodex_shipment_snapshots s ON s.bill_no = b.bill_no LEFT JOIN ex ON ex.bill_no = b.bill_no;
$$;
REVOKE ALL ON FUNCTION public.zodex_bill_cod(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_bill_cod(text[]) TO service_role;

-- 4) review entries for م. آلاء (delivery differences + open waybill sync conflicts)
CREATE TABLE IF NOT EXISTS public.zodex_delivery_reviews (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind               text NOT NULL DEFAULT 'delivery' CHECK (kind IN ('delivery','sync_conflict')),
  order_id           uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  bill_no            text,
  conflict_id        uuid UNIQUE,
  status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed')),
  reasons            text[] NOT NULL DEFAULT '{}',
  order_number       text,
  customer_name      text,
  moderator_name     text,
  original_amount    numeric,
  delivered_amount   numeric,
  original_items     text,
  delivered_items    text,
  zodex_status_code  smallint,
  zodex_status_ar    text,
  source             text NOT NULL DEFAULT 'sync-zodex-api-status',
  created_at         timestamptz NOT NULL DEFAULT now(),
  confirmed_at       timestamptz,
  confirmed_by       uuid,
  confirm_note       text
);
CREATE UNIQUE INDEX IF NOT EXISTS zodex_delivery_reviews_delivery_uq ON public.zodex_delivery_reviews (order_id, bill_no) WHERE kind = 'delivery';
CREATE INDEX IF NOT EXISTS zodex_delivery_reviews_pending_idx ON public.zodex_delivery_reviews (created_at DESC) WHERE status = 'pending';
ALTER TABLE public.zodex_delivery_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zdr_read_roles ON public.zodex_delivery_reviews;
CREATE POLICY zdr_read_roles ON public.zodex_delivery_reviews FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager','warehouse_supervisor','accountant']::public.app_role[]));
-- writes only via the service role (sync) and the confirm RPC below.

-- 5) confirm (م. آلاء / sales manager / general or executive manager)
CREATE OR REPLACE FUNCTION public.confirm_zodex_delivery_review(p_review_id uuid, p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.zodex_delivery_reviews%ROWTYPE; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_any_role(v_uid, ARRAY['general_manager','executive_manager','sales_manager','marketing_sales_manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.zodex_delivery_reviews WHERE id = p_review_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'review not found'; END IF;
  IF r.status = 'confirmed' THEN RETURN jsonb_build_object('ok', true, 'already', true); END IF;
  UPDATE public.zodex_delivery_reviews
     SET status = 'confirmed', confirmed_at = now(), confirmed_by = v_uid, confirm_note = nullif(btrim(coalesce(p_note,'')),'')
   WHERE id = p_review_id;
  IF r.kind = 'delivery' AND r.order_id IS NOT NULL THEN
    UPDATE public.orders
       SET delivery_confirmation = 'review_confirmed',
           collection_status = 'collected',
           collected_at = coalesce(collected_at, now()),
           collected_by = coalesce(collected_by, v_uid),
           collection_updated_at = now(),
           collection_updated_by = v_uid
     WHERE id = r.order_id AND status = 'delivered';
  ELSIF r.kind = 'sync_conflict' AND r.conflict_id IS NOT NULL THEN
    UPDATE public.waybill_sync_conflicts SET resolved_at = now(), resolved_by = v_uid
     WHERE id = r.conflict_id AND resolved_at IS NULL;
  END IF;
  UPDATE public.notifications SET is_read = true
   WHERE type = 'zodex_delivery_review' AND order_id IS NOT DISTINCT FROM r.order_id AND is_read = false;
  RETURN jsonb_build_object('ok', true);
END $$;
REVOKE ALL ON FUNCTION public.confirm_zodex_delivery_review(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_zodex_delivery_review(uuid, text) TO authenticated;

-- 6) decision log: what the confirmation step decided
ALTER TABLE public.zodex_api_status_actions
  ADD COLUMN IF NOT EXISTS confirmation text,
  ADD COLUMN IF NOT EXISTS confirmation_reasons text[];

-- 7) last logged Zodex API status per waybill (used by the one-time backlog pass; no Zodex API calls)
CREATE OR REPLACE FUNCTION public.zodex_api_last_status_codes()
RETURNS TABLE (bill_no text, api_status_code smallint, api_status_ar text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT ON (upper(a.bill_no)) upper(a.bill_no), a.api_status_code, a.api_status_ar
  FROM public.zodex_api_status_actions a
  WHERE a.api_status_code IS NOT NULL
  ORDER BY upper(a.bill_no), a.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.zodex_api_last_status_codes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_api_last_status_codes() TO service_role;
