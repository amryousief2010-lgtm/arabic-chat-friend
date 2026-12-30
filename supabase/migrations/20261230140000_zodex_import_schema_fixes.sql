-- Zodex sender-215 import schema fixes. Additive and idempotent for rehearsal,
-- where zodex_import_rows / zodex_import_flags were created by hand.
-- No production apply from this change set.
-- Rollback: supabase/rollback/20261230140000_zodex_import_schema_fixes_rollback.sql

-- 1. Staging tables matching rehearsal.
CREATE TABLE IF NOT EXISTS public.zodex_import_rows (
  dataset text NOT NULL,
  source_key text NOT NULL,
  seq integer,
  waybill text,
  zodex_shipment_id text,
  payload jsonb NOT NULL,
  flags text[] NOT NULL DEFAULT '{}',
  imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (dataset, source_key)
);
CREATE INDEX IF NOT EXISTS zodex_import_rows_waybill_idx ON public.zodex_import_rows (waybill);
CREATE INDEX IF NOT EXISTS zodex_import_rows_shipid_idx ON public.zodex_import_rows (zodex_shipment_id);

CREATE TABLE IF NOT EXISTS public.zodex_import_flags (
  flag text PRIMARY KEY,
  dataset text,
  source_key text,
  waybill text,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.zodex_import_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zodex_import_flags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.zodex_import_rows FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.zodex_import_flags FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.zodex_import_rows TO service_role;
GRANT ALL ON public.zodex_import_flags TO service_role;

-- 2. Explicit unknown status for imported rows with a blank Zodex status.
INSERT INTO public.shipping_statuses (code, name_ar, name_en, color, next_codes)
VALUES (0, 'بدون حالة', 'Unknown', '#6b7280', '{}')
ON CONFLICT (code) DO NOTHING;

-- 3–4. Areas may lack a governorate; Zodex sector id is the stable key.
ALTER TABLE public.shipping_areas ALTER COLUMN governorate_id DROP NOT NULL;
ALTER TABLE public.shipping_areas ADD COLUMN IF NOT EXISTS zodex_sector_id integer;
ALTER TABLE public.shipping_areas ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_areas ADD COLUMN IF NOT EXISTS review_reason text;

ALTER TABLE public.shipping_areas DROP CONSTRAINT IF EXISTS shipping_areas_governorate_id_name_key;
CREATE INDEX IF NOT EXISTS shipping_areas_name_idx ON public.shipping_areas (name);
CREATE INDEX IF NOT EXISTS shipping_areas_governorate_idx ON public.shipping_areas (governorate_id);
CREATE UNIQUE INDEX IF NOT EXISTS shipping_areas_zodex_sector_uidx
  ON public.shipping_areas (zodex_sector_id) WHERE zodex_sector_id IS NOT NULL;

-- 5. Per-sender price list. Sender 215 prices win over the default area price.
CREATE TABLE IF NOT EXISTS public.shipping_sender_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  area_id uuid REFERENCES public.shipping_areas(id),
  zodex_sector_id integer,
  delivery_fee numeric,
  return_fee numeric,
  exchange_fee numeric,
  partial_fee numeric,
  refused_paid_fee numeric,
  refused_unpaid_fee numeric,
  overweight_fee numeric,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sender_zodex_id, zodex_sector_id)
);
CREATE INDEX IF NOT EXISTS shipping_sender_prices_area_idx ON public.shipping_sender_prices (area_id);

ALTER TABLE public.shipping_sender_prices ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shipping_sender_prices TO authenticated;
GRANT ALL ON public.shipping_sender_prices TO service_role;
DROP POLICY IF EXISTS shipping_sender_prices_read ON public.shipping_sender_prices;
CREATE POLICY shipping_sender_prices_read ON public.shipping_sender_prices
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

CREATE OR REPLACE FUNCTION public.shipping_sender_price(p_sender_zodex_id integer, p_area_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender public.shipping_sender_prices%ROWTYPE;
  v_area public.shipping_areas%ROWTYPE;
BEGIN
  SELECT * INTO v_area FROM public.shipping_areas WHERE id = p_area_id;
  SELECT * INTO v_sender
    FROM public.shipping_sender_prices
   WHERE sender_zodex_id = p_sender_zodex_id
     AND (area_id = p_area_id OR (v_area.zodex_sector_id IS NOT NULL AND zodex_sector_id = v_area.zodex_sector_id))
   LIMIT 1;
  IF v_sender.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'source', 'sender',
      'delivery_fee', v_sender.delivery_fee,
      'return_fee', v_sender.return_fee,
      'exchange_fee', v_sender.exchange_fee
    );
  END IF;
  RETURN jsonb_build_object(
    'source', 'default',
    'delivery_fee', v_area.delivery_fee,
    'return_fee', v_area.return_fee,
    'exchange_fee', v_area.exchange_fee
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_sender_price(integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_sender_price(integer, uuid) TO authenticated, service_role;

-- 6. Deleted Zodex shipments live apart from active waybills, which stay unique.
CREATE TABLE IF NOT EXISTS public.shipping_deleted_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  waybill text NOT NULL,
  zodex_shipment_id text,
  sender_zodex_id integer NOT NULL DEFAULT 215 CHECK (sender_zodex_id = 215),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_deleted_shipments_waybill_idx
  ON public.shipping_deleted_shipments (waybill);
CREATE UNIQUE INDEX IF NOT EXISTS shipping_deleted_shipments_zodex_uidx
  ON public.shipping_deleted_shipments (zodex_shipment_id) WHERE zodex_shipment_id IS NOT NULL;

ALTER TABLE public.shipping_deleted_shipments ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shipping_deleted_shipments TO authenticated;
GRANT ALL ON public.shipping_deleted_shipments TO service_role;
DROP POLICY IF EXISTS shipping_deleted_shipments_read ON public.shipping_deleted_shipments;
CREATE POLICY shipping_deleted_shipments_read ON public.shipping_deleted_shipments
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

-- 8. Egyptian mobile normalizer for import. Restores a leading 0 dropped by numeric export.
CREATE OR REPLACE FUNCTION public.shipping_normalize_eg_phone(p_phone text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v text;
BEGIN
  IF p_phone IS NULL OR btrim(p_phone) = '' THEN
    RETURN NULL;
  END IF;
  v := regexp_replace(p_phone, '[^0-9]', '', 'g');
  IF v LIKE '0020%' THEN
    v := substr(v, 5);
  ELSIF v LIKE '20%' AND length(v) = 12 THEN
    v := substr(v, 3);
  END IF;
  IF length(v) = 10 AND v LIKE '1%' THEN
    v := '0' || v;
  END IF;
  RETURN NULLIF(v, '');
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_normalize_eg_phone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_normalize_eg_phone(text) TO authenticated, service_role;

-- 7. Idempotent link of imported shipments to COC orders by waybill.
-- Does not overwrite an existing orders.shipping_bill_no or a shipment already linked elsewhere.
CREATE OR REPLACE FUNCTION public.shipping_link_orders_by_waybill()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_linked integer := 0;
  v_already integer := 0;
  v_unmatched integer := 0;
  v_conflict integer := 0;
BEGIN
  WITH matched AS (
    SELECT s.id AS shipment_id, o.id AS order_id, s.order_id AS current_order_id
      FROM public.shipping_shipments s
      JOIN public.orders o
        ON upper(btrim(o.shipping_bill_no)) = upper(btrim(s.waybill))
  ),
  todo AS (
    SELECT * FROM matched WHERE current_order_id IS NULL
  ),
  upd AS (
    UPDATE public.shipping_shipments s
       SET order_id = todo.order_id,
           updated_at = now()
      FROM todo
     WHERE s.id = todo.shipment_id
       AND s.order_id IS NULL
    RETURNING s.id
  )
  SELECT count(*) INTO v_linked FROM upd;

  SELECT count(*) INTO v_already
    FROM public.shipping_shipments s
    JOIN public.orders o ON upper(btrim(o.shipping_bill_no)) = upper(btrim(s.waybill))
   WHERE s.order_id = o.id;

  SELECT count(*) INTO v_conflict
    FROM public.shipping_shipments s
    JOIN public.orders o ON upper(btrim(o.shipping_bill_no)) = upper(btrim(s.waybill))
   WHERE s.order_id IS NOT NULL AND s.order_id <> o.id;

  SELECT count(*) INTO v_unmatched
    FROM public.shipping_shipments s
   WHERE NOT EXISTS (
     SELECT 1 FROM public.orders o
      WHERE upper(btrim(o.shipping_bill_no)) = upper(btrim(s.waybill))
   );

  RETURN jsonb_build_object(
    'linked', v_linked,
    'already_linked', v_already,
    'conflicts', v_conflict,
    'unmatched', v_unmatched
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_link_orders_by_waybill() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_link_orders_by_waybill() TO service_role;
