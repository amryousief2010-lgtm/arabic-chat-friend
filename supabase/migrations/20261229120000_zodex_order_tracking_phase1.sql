-- Phase 1: Zodex order-tracking (sheet replacement). Additive only.
-- No stock movements. Unique waybill keys. Preserve existing tables/data.
-- Rollback: supabase/rollback/20261229120000_zodex_order_tracking_phase1_rollback.sql

-- 1) Latest Zodex status per waybill (portal / official API / webhook).
CREATE TABLE IF NOT EXISTS public.zodex_waybill_status (
  bill_no            text PRIMARY KEY,
  order_id           uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  shipper_id         integer NOT NULL DEFAULT 215,
  status_id          integer,
  status_ar          text,
  status_en          text,
  source             text NOT NULL DEFAULT 'api'
                       CHECK (source IN ('portal', 'api', 'webhook')),
  actual_cod         numeric,
  updated_cod        numeric,
  reason             text,
  scheduled_date     date,
  notes              text,
  store              text,
  client_id          text,
  zodex_order_id     text,
  last_event_at      timestamptz,
  last_synced_at     timestamptz NOT NULL DEFAULT now(),
  settlement_no      text,
  settlement_seq     integer,
  settlement_color   text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zodex_waybill_status_bill_chk CHECK (bill_no ~* '^ZX[0-9]+$'),
  CONSTRAINT zodex_waybill_status_shipper_chk CHECK (shipper_id = 215)
);
CREATE INDEX IF NOT EXISTS zodex_waybill_status_order_idx
  ON public.zodex_waybill_status (order_id);
CREATE INDEX IF NOT EXISTS zodex_waybill_status_status_idx
  ON public.zodex_waybill_status (status_id, last_event_at DESC);
CREATE INDEX IF NOT EXISTS zodex_waybill_status_settlement_idx
  ON public.zodex_waybill_status (settlement_no, settlement_seq)
  WHERE settlement_no IS NOT NULL;

ALTER TABLE public.zodex_waybill_status ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zws_read_roles ON public.zodex_waybill_status;
CREATE POLICY zws_read_roles ON public.zodex_waybill_status
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager',
    'warehouse_supervisor','agouza_warehouse_keeper','accountant','financial_manager',
    'marketing_sales_viewer'
  ]::public.app_role[]));
GRANT SELECT ON public.zodex_waybill_status TO authenticated;
GRANT ALL ON public.zodex_waybill_status TO service_role;

-- 2) Event log. Idempotent per (waybill, status_id, timestamp). Images are never stored.
CREATE TABLE IF NOT EXISTS public.zodex_waybill_status_events (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_no            text NOT NULL,
  status_id          integer NOT NULL,
  event_at           timestamptz NOT NULL,
  source             text NOT NULL CHECK (source IN ('portal', 'api', 'webhook')),
  status_ar          text,
  status_en          text,
  order_id           uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  payload            jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zodex_waybill_status_events_bill_chk CHECK (bill_no ~* '^ZX[0-9]+$'),
  CONSTRAINT zodex_waybill_status_events_idem_uq UNIQUE (bill_no, status_id, event_at)
);
CREATE INDEX IF NOT EXISTS zodex_waybill_status_events_bill_idx
  ON public.zodex_waybill_status_events (bill_no, event_at DESC);

ALTER TABLE public.zodex_waybill_status_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zwse_read_roles ON public.zodex_waybill_status_events;
CREATE POLICY zwse_read_roles ON public.zodex_waybill_status_events
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager',
    'warehouse_supervisor','accountant','financial_manager'
  ]::public.app_role[]));
GRANT SELECT ON public.zodex_waybill_status_events TO authenticated;
GRANT ALL ON public.zodex_waybill_status_events TO service_role;

-- 3) Unknown waybills from webhook/portal: review list, never auto-created (Phase 2).
CREATE TABLE IF NOT EXISTS public.zodex_unknown_waybill_reviews (
  bill_no            text PRIMARY KEY,
  status_id          integer,
  status_ar          text,
  status_en          text,
  source             text NOT NULL DEFAULT 'webhook',
  client_id          text,
  zodex_order_id     text,
  store              text,
  actual_cod         numeric,
  reason             text,
  notes              text,
  payload            jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_status      text NOT NULL DEFAULT 'pending'
                       CHECK (review_status IN ('pending', 'linked', 'ignored')),
  first_seen_at      timestamptz NOT NULL DEFAULT now(),
  last_seen_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zodex_unknown_waybill_reviews_bill_chk CHECK (bill_no ~* '^ZX[0-9]+$')
);
ALTER TABLE public.zodex_unknown_waybill_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zuwr_read_roles ON public.zodex_unknown_waybill_reviews;
CREATE POLICY zuwr_read_roles ON public.zodex_unknown_waybill_reviews
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager',
    'warehouse_supervisor','accountant'
  ]::public.app_role[]));
GRANT SELECT ON public.zodex_unknown_waybill_reviews TO authenticated;
GRANT ALL ON public.zodex_unknown_waybill_reviews TO service_role;

-- 4) Sync health per source for the tracking screen bar.
CREATE TABLE IF NOT EXISTS public.zodex_sync_health (
  source                     text PRIMARY KEY
                               CHECK (source IN ('portal_pull', 'official_api', 'webhook')),
  last_success_at            timestamptz,
  last_error                 text,
  last_error_at              timestamptz,
  last_error_code            text,
  failures_since_success     integer NOT NULL DEFAULT 0,
  updated_at                 timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.zodex_sync_health (source)
VALUES ('portal_pull'), ('official_api'), ('webhook')
ON CONFLICT (source) DO NOTHING;

ALTER TABLE public.zodex_sync_health ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zsh_read_roles ON public.zodex_sync_health;
CREATE POLICY zsh_read_roles ON public.zodex_sync_health
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager',
    'warehouse_supervisor','agouza_warehouse_keeper','accountant','financial_manager',
    'marketing_sales_viewer'
  ]::public.app_role[]));
GRANT SELECT ON public.zodex_sync_health TO authenticated;
GRANT ALL ON public.zodex_sync_health TO service_role;

-- Seed portal health from the existing scrape state so the bar is not empty after migrate.
INSERT INTO public.zodex_sync_health (source, last_success_at, last_error, last_error_at, failures_since_success)
SELECT
  'portal_pull',
  s.last_successful_zodex_sync_at,
  (SELECT r.error_message FROM public.zodex_sync_runs r
     WHERE r.status = 'failed' ORDER BY r.started_at DESC LIMIT 1),
  (SELECT r.finished_at FROM public.zodex_sync_runs r
     WHERE r.status = 'failed' ORDER BY r.started_at DESC LIMIT 1),
  COALESCE((
    SELECT count(*)::integer FROM public.zodex_sync_runs r
    WHERE r.status = 'failed'
      AND r.started_at > COALESCE(s.last_successful_zodex_sync_at, '1970-01-01'::timestamptz)
  ), 0)
FROM public.zodex_sync_state s
WHERE s.id = true
ON CONFLICT (source) DO UPDATE SET
  last_success_at = COALESCE(EXCLUDED.last_success_at, public.zodex_sync_health.last_success_at),
  last_error = COALESCE(public.zodex_sync_health.last_error, EXCLUDED.last_error),
  last_error_at = COALESCE(public.zodex_sync_health.last_error_at, EXCLUDED.last_error_at),
  failures_since_success = GREATEST(public.zodex_sync_health.failures_since_success, EXCLUDED.failures_since_success),
  updated_at = now();

INSERT INTO public.zodex_sync_health (source, last_success_at)
SELECT 'official_api', max(finished_at)
FROM public.zodex_api_sync_runs
WHERE status IN ('success', 'partial')
ON CONFLICT (source) DO UPDATE SET
  last_success_at = COALESCE(public.zodex_sync_health.last_success_at, EXCLUDED.last_success_at),
  updated_at = now();

-- 5) Health writer (service role only).
CREATE OR REPLACE FUNCTION public.zodex_record_sync_health(
  p_source text,
  p_ok boolean,
  p_error text DEFAULT NULL,
  p_error_code text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_source NOT IN ('portal_pull', 'official_api', 'webhook') THEN
    RAISE EXCEPTION 'unknown zodex sync source';
  END IF;
  INSERT INTO public.zodex_sync_health (source, last_success_at, last_error, last_error_at, last_error_code, failures_since_success, updated_at)
  VALUES (
    p_source,
    CASE WHEN p_ok THEN now() ELSE NULL END,
    CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'unknown error'), 2000) END,
    CASE WHEN p_ok THEN NULL ELSE now() END,
    CASE WHEN p_ok THEN NULL ELSE p_error_code END,
    CASE WHEN p_ok THEN 0 ELSE 1 END,
    now()
  )
  ON CONFLICT (source) DO UPDATE SET
    last_success_at = CASE WHEN p_ok THEN now() ELSE public.zodex_sync_health.last_success_at END,
    last_error = CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'unknown error'), 2000) END,
    last_error_at = CASE WHEN p_ok THEN public.zodex_sync_health.last_error_at ELSE now() END,
    last_error_code = CASE WHEN p_ok THEN NULL ELSE p_error_code END,
    failures_since_success = CASE WHEN p_ok THEN 0 ELSE public.zodex_sync_health.failures_since_success + 1 END,
    updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.zodex_record_sync_health(text, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_record_sync_health(text, boolean, text, text) TO service_role;

-- 6) Upsert latest status + idempotent event. Never stores image payloads.
CREATE OR REPLACE FUNCTION public.zodex_upsert_waybill_status(p_row jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bill text := upper(btrim(coalesce(p_row->>'bill_no', '')));
  v_status integer := nullif(p_row->>'status_id', '')::integer;
  v_event timestamptz := coalesce(nullif(p_row->>'event_at', '')::timestamptz, now());
  v_source text := coalesce(nullif(p_row->>'source', ''), 'api');
  v_order uuid;
  v_inserted integer := 0;
  v_payload jsonb := coalesce(p_row->'payload', '{}'::jsonb) - 'images' - 'image' - 'photos';
BEGIN
  IF v_bill !~* '^ZX[0-9]+$' THEN
    RAISE EXCEPTION 'invalid waybill';
  END IF;
  IF v_source NOT IN ('portal', 'api', 'webhook') THEN
    RAISE EXCEPTION 'invalid source';
  END IF;
  IF coalesce((p_row->>'shipper_id')::integer, 215) <> 215 THEN
    RETURN jsonb_build_object('ok', false, 'discarded', true, 'reason', 'shipper_not_215');
  END IF;

  SELECT id INTO v_order FROM public.orders WHERE upper(btrim(shipping_bill_no)) = v_bill LIMIT 1;

  IF v_status IS NOT NULL THEN
    INSERT INTO public.zodex_waybill_status_events
      (bill_no, status_id, event_at, source, status_ar, status_en, order_id, payload)
    VALUES (
      v_bill, v_status, v_event, v_source,
      nullif(p_row->>'status_ar', ''), nullif(p_row->>'status_en', ''),
      v_order, v_payload
    )
    ON CONFLICT (bill_no, status_id, event_at) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    -- GET DIAGNOSTICS ROW_COUNT after INSERT ON CONFLICT DO NOTHING is 0 on duplicate.
  END IF;

  INSERT INTO public.zodex_waybill_status AS s (
    bill_no, order_id, shipper_id, status_id, status_ar, status_en, source,
    actual_cod, updated_cod, reason, scheduled_date, notes, store, client_id, zodex_order_id,
    last_event_at, last_synced_at, updated_at
  ) VALUES (
    v_bill, v_order, 215, v_status,
    nullif(p_row->>'status_ar', ''), nullif(p_row->>'status_en', ''), v_source,
    nullif(p_row->>'actual_cod', '')::numeric,
    nullif(p_row->>'updated_cod', '')::numeric,
    nullif(p_row->>'reason', ''),
    nullif(p_row->>'scheduled_date', '')::date,
    nullif(p_row->>'notes', ''),
    nullif(p_row->>'store', ''),
    nullif(p_row->>'client_id', ''),
    nullif(p_row->>'zodex_order_id', ''),
    v_event, now(), now()
  )
  ON CONFLICT (bill_no) DO UPDATE SET
    order_id = coalesce(EXCLUDED.order_id, s.order_id),
    status_id = CASE
      WHEN s.last_event_at IS NULL OR EXCLUDED.last_event_at >= s.last_event_at THEN EXCLUDED.status_id
      ELSE s.status_id END,
    status_ar = CASE
      WHEN s.last_event_at IS NULL OR EXCLUDED.last_event_at >= s.last_event_at THEN EXCLUDED.status_ar
      ELSE s.status_ar END,
    status_en = CASE
      WHEN s.last_event_at IS NULL OR EXCLUDED.last_event_at >= s.last_event_at THEN EXCLUDED.status_en
      ELSE s.status_en END,
    source = CASE
      WHEN s.last_event_at IS NULL OR EXCLUDED.last_event_at >= s.last_event_at THEN EXCLUDED.source
      ELSE s.source END,
    actual_cod = coalesce(EXCLUDED.actual_cod, s.actual_cod),
    updated_cod = coalesce(EXCLUDED.updated_cod, s.updated_cod),
    reason = coalesce(EXCLUDED.reason, s.reason),
    scheduled_date = coalesce(EXCLUDED.scheduled_date, s.scheduled_date),
    notes = coalesce(EXCLUDED.notes, s.notes),
    store = coalesce(EXCLUDED.store, s.store),
    client_id = coalesce(EXCLUDED.client_id, s.client_id),
    zodex_order_id = coalesce(EXCLUDED.zodex_order_id, s.zodex_order_id),
    last_event_at = CASE
      WHEN s.last_event_at IS NULL OR EXCLUDED.last_event_at >= s.last_event_at THEN EXCLUDED.last_event_at
      ELSE s.last_event_at END,
    last_synced_at = now(),
    updated_at = now();

  IF v_order IS NULL THEN
    INSERT INTO public.zodex_unknown_waybill_reviews AS u (
      bill_no, status_id, status_ar, status_en, source, client_id, zodex_order_id, store,
      actual_cod, reason, notes, payload, last_seen_at
    ) VALUES (
      v_bill, v_status, nullif(p_row->>'status_ar', ''), nullif(p_row->>'status_en', ''),
      v_source, nullif(p_row->>'client_id', ''), nullif(p_row->>'zodex_order_id', ''),
      nullif(p_row->>'store', ''), nullif(p_row->>'actual_cod', '')::numeric,
      nullif(p_row->>'reason', ''), nullif(p_row->>'notes', ''), v_payload, now()
    )
    ON CONFLICT (bill_no) DO UPDATE SET
      status_id = coalesce(EXCLUDED.status_id, u.status_id),
      status_ar = coalesce(EXCLUDED.status_ar, u.status_ar),
      status_en = coalesce(EXCLUDED.status_en, u.status_en),
      source = EXCLUDED.source,
      actual_cod = coalesce(EXCLUDED.actual_cod, u.actual_cod),
      reason = coalesce(EXCLUDED.reason, u.reason),
      notes = coalesce(EXCLUDED.notes, u.notes),
      payload = EXCLUDED.payload,
      last_seen_at = now();
  ELSE
    UPDATE public.zodex_unknown_waybill_reviews
       SET review_status = 'linked', last_seen_at = now()
     WHERE bill_no = v_bill AND review_status = 'pending';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'bill_no', v_bill,
    'order_id', v_order,
    'linked', v_order IS NOT NULL,
    'event_inserted', coalesce(v_inserted, 0) > 0
  );
END;
$$;
REVOKE ALL ON FUNCTION public.zodex_upsert_waybill_status(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_upsert_waybill_status(jsonb) TO service_role;

-- 7) Tracking rows for «متابعة الأوردرات». Role-gated. Phone masked for marketing-only viewers.
CREATE OR REPLACE FUNCTION public.zodex_order_tracking_rows(
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_include_cancelled boolean DEFAULT true
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_mask boolean := false;
  v_rows jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.has_any_role(v_uid, ARRAY[
    'general_manager','executive_manager','sales_manager','marketing_sales_manager',
    'warehouse_supervisor','agouza_warehouse_keeper','accountant','financial_manager',
    'marketing_sales_viewer'
  ]::public.app_role[]) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  -- Same masking rule as customers_masked: marketing_sales_manager with no other role,
  -- plus marketing_sales_viewer.
  SELECT
    (public.has_any_role(v_uid, ARRAY['marketing_sales_viewer']::public.app_role[])
      AND NOT public.has_any_role(v_uid, ARRAY[
        'general_manager','executive_manager','sales_manager','accountant',
        'warehouse_supervisor','agouza_warehouse_keeper','financial_manager'
      ]::public.app_role[]))
    OR (
      public.has_any_role(v_uid, ARRAY['marketing_sales_manager']::public.app_role[])
      AND NOT public.has_any_role(v_uid, ARRAY[
        'general_manager','executive_manager','sales_manager','accountant',
        'warehouse_supervisor','agouza_warehouse_keeper','financial_manager',
        'marketing_sales_viewer'
      ]::public.app_role[])
    )
  INTO v_mask;

  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.created_at DESC), '[]'::jsonb)
    INTO v_rows
  FROM (
    SELECT
      o.id AS order_id,
      o.order_number,
      upper(btrim(o.shipping_bill_no)) AS bill_no,
      o.created_at,
      o.status AS coceg_status,
      o.collection_status,
      o.delivery_confirmation,
      c.name AS customer_name,
      CASE WHEN v_mask THEN
        CASE WHEN length(regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g')) >= 7
          THEN substr(regexp_replace(c.phone, '[^0-9]', '', 'g'), 1, 3) || '*****' || right(regexp_replace(c.phone, '[^0-9]', '', 'g'), 3)
          ELSE '***' END
        ELSE c.phone END AS phone,
      coalesce(nullif(c.area, ''), nullif(c.city, ''), nullif(c.governorate, ''), o.delivery_address) AS area,
      o.moderator,
      o.moderator_id,
      o.discount,
      o.total AS coceg_total,
      o.delivery_fee,
      o.deposit_amount,
      o.vodafone_cash_amount,
      o.instapay_amount,
      o.bank_transfer_amount,
      o.other_amount,
      o.notes,
      s.status_id,
      s.status_ar,
      s.status_en,
      s.source AS status_source,
      s.actual_cod,
      s.updated_cod,
      s.last_event_at,
      s.last_synced_at,
      s.settlement_no,
      s.settlement_seq,
      snap.cod AS snapshot_cod,
      snap.product_text,
      inv.invoice_no AS closed_invoice_no,
      (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'name', coalesce(nullif(i.offer_name, ''), i.product_name),
          'qty', i.quantity,
          'unit_price', i.unit_price,
          'list_price', p.price,
          'is_gift', i.is_gift
        ) ORDER BY i.created_at), '[]'::jsonb)
        FROM public.order_items i
        LEFT JOIN public.products p ON p.id = i.product_id
        WHERE i.order_id = o.id
      ) AS items
    FROM public.orders o
    LEFT JOIN public.customers c ON c.id = o.customer_id
    LEFT JOIN public.zodex_waybill_status s ON s.bill_no = upper(btrim(o.shipping_bill_no))
    LEFT JOIN public.zodex_shipment_snapshots snap ON snap.bill_no = upper(btrim(o.shipping_bill_no))
    LEFT JOIN LATERAL (
      SELECT ci.invoice_no
      FROM public.zodex_closed_invoice_orders cio
      JOIN public.zodex_closed_invoices ci ON ci.id = cio.invoice_id
      WHERE cio.order_id = o.id OR upper(cio.bill_no) = upper(btrim(o.shipping_bill_no))
      ORDER BY ci.last_synced_at DESC NULLS LAST
      LIMIT 1
    ) inv ON true
    WHERE o.shipping_bill_no IS NOT NULL
      AND btrim(o.shipping_bill_no) <> ''
      AND o.shipping_bill_no ~* '^ZX'
      AND (p_from IS NULL OR o.created_at >= p_from)
      AND (p_to IS NULL OR o.created_at < p_to)
      AND (p_include_cancelled OR o.status NOT IN ('cancelled', 'ملغى', 'ملغي'))
  ) t;

  RETURN jsonb_build_object('rows', v_rows, 'phone_masked', v_mask);
END;
$$;
REVOKE ALL ON FUNCTION public.zodex_order_tracking_rows(timestamptz, timestamptz, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zodex_order_tracking_rows(timestamptz, timestamptz, boolean) TO authenticated;

-- Realtime for the tracking screen (status changes move rows between colour groups).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'zodex_waybill_status'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.zodex_waybill_status;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'zodex_sync_health'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.zodex_sync_health;
  END IF;
END $$;
