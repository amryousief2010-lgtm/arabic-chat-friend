-- Zodex API shadow sync (READ-ONLY, REHEARSAL FIRST) — tables, pick RPC, mapping fn, compare views.
-- Additive only. Nothing here touches orders or any existing zodex_* table.
-- Rollback: supabase/rollback/20261209100734_zodex_api_shadow_sync_rollback.sql

-- ---------- 1) status snapshot per waybill (written only by sync-zodex-api-status via service_role) ----------
CREATE TABLE IF NOT EXISTS public.zodex_api_shipments (
  bill_no               text PRIMARY KEY,
  order_id              uuid,                 -- informational copy; no FK on purpose (never locks/touches orders)
  status_ar             text,
  status_en             text,
  status_norm           text,                 -- normalised Arabic status text (see _shared/zodexApiStatus.ts)
  status_code           smallint,             -- Zodex code from the official list; NULL when the text is not mapped yet
  prev_status_code      smallint,
  status_changed_at     timestamptz,          -- when OUR sync first saw this status
  status_date           timestamptz,          -- statusHistory.date_created (Africa/Cairo → UTC), when fetched
  scheduled_date        timestamptz,
  reason_ar             text,
  reason_en             text,
  history               jsonb,                -- statusHistory rows (no PII)
  history_fetched_at    timestamptz,
  coceg_status_at_fetch text,                 -- orders.status when fetched (read only)
  fetch_error           text,                 -- e.g. not_returned
  raw                   jsonb,                -- last getCurrentStatus row
  first_seen_at         timestamptz NOT NULL DEFAULT now(),
  fetched_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zodex_api_shipments_order_idx   ON public.zodex_api_shipments (order_id);
CREATE INDEX IF NOT EXISTS zodex_api_shipments_fetched_idx ON public.zodex_api_shipments (fetched_at);
CREATE INDEX IF NOT EXISTS zodex_api_shipments_code_idx    ON public.zodex_api_shipments (status_code);

-- ---------- 2) sectors + delivery cost reference (weekly) ----------
CREATE TABLE IF NOT EXISTS public.zodex_api_reference (
  sector_id        integer PRIMARY KEY,
  sector_name      text,
  gov_id           text,
  gov_name         text,
  key_words        text,
  costing_delivery numeric,
  costing_replace  numeric,
  in_sector_list   boolean NOT NULL DEFAULT false,
  in_cost_list     boolean NOT NULL DEFAULT false,
  refreshed_at     timestamptz NOT NULL DEFAULT now()
);

-- ---------- 3) run log for this sync only (we never write zodex_sync_runs) ----------
CREATE TABLE IF NOT EXISTS public.zodex_api_sync_runs (
  id              bigserial PRIMARY KEY,
  mode            text NOT NULL,                       -- status | reference
  trigger_source  text NOT NULL DEFAULT 'schedule',
  status          text NOT NULL DEFAULT 'running',     -- running | success | partial | auth_failed | failed
  started_at      timestamptz NOT NULL DEFAULT now(),
  finished_at     timestamptz,
  calls_status    integer NOT NULL DEFAULT 0,
  calls_history   integer NOT NULL DEFAULT 0,
  calls_reference integer NOT NULL DEFAULT 0,
  bills_requested integer NOT NULL DEFAULT 0,
  bills_returned  integer NOT NULL DEFAULT 0,
  unmapped_count  integer NOT NULL DEFAULT 0,
  error_message   text,
  summary         jsonb
);
CREATE INDEX IF NOT EXISTS zodex_api_sync_runs_started_idx ON public.zodex_api_sync_runs (started_at DESC);

-- ---------- 4) RLS: read for authenticated admins/managers (same roles as zodex_sync_runs, minus shipping_company); writes = service_role only ----------
ALTER TABLE public.zodex_api_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zodex_api_reference ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zodex_api_sync_runs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['zodex_api_shipments','zodex_api_reference','zodex_api_sync_runs'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_read_roles', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (has_any_role(auth.uid(), ARRAY['general_manager'::app_role,'executive_manager'::app_role,'sales_manager'::app_role,'warehouse_supervisor'::app_role,'marketing_sales_manager'::app_role,'accountant'::app_role,'financial_manager'::app_role]))$p$,
      t || '_read_roles', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;
GRANT USAGE, SELECT ON SEQUENCE public.zodex_api_sync_runs_id_seq TO service_role;

-- ---------- 5) pick RPC: which waybills to ask Zodex about (READ ONLY on orders) ----------
-- priority 1: order not final; 2: never fetched (newest first); 3: recent final order, stale > p_recheck_hours
CREATE OR REPLACE FUNCTION public.zodex_api_pick_bills(p_limit integer DEFAULT 500, p_recheck_hours integer DEFAULT 24)
RETURNS TABLE (bill_no text, order_id uuid, order_status text, priority integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT x.bill, x.id, x.status, x.prio FROM (
    SELECT o.shipping_bill_no AS bill, o.id, o.status::text AS status, o.created_at,
      CASE
        WHEN o.status::text NOT IN ('delivered','cancelled') THEN 1
        WHEN s.bill_no IS NULL THEN 2
        WHEN o.created_at > now() - interval '7 days'
             AND s.fetched_at < now() - make_interval(hours => p_recheck_hours) THEN 3
        ELSE NULL
      END AS prio
    FROM public.orders o
    LEFT JOIN public.zodex_api_shipments s ON s.bill_no = o.shipping_bill_no
    WHERE o.shipping_bill_no IS NOT NULL AND btrim(o.shipping_bill_no) <> ''
  ) x
  WHERE x.prio IS NOT NULL
  ORDER BY x.prio, x.created_at DESC
  LIMIT GREATEST(1, LEAST(p_limit, 1000));
$$;
REVOKE ALL ON FUNCTION public.zodex_api_pick_bills(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zodex_api_pick_bills(integer, integer) TO service_role;

-- ---------- 6) Zodex status code → coceg bucket (official list from the Zodex API docs) ----------
-- delivered: 5 | cancelled(returned): 7 8 14 | open(pending): 1 2 3 4 6 13 100 | review (no coceg equivalent): 18 19 20 21 25
CREATE OR REPLACE FUNCTION public.zodex_api_status_to_coceg(p_code integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT CASE
    WHEN p_code = 5                            THEN 'delivered'
    WHEN p_code IN (7, 8, 14)                  THEN 'cancelled'
    WHEN p_code IN (1, 2, 3, 4, 6, 13, 100)    THEN 'pending'
    WHEN p_code IN (18, 19, 20, 21, 25)        THEN 'review'
    ELSE NULL
  END;
$$;

-- ---------- 7) compare views (security_invoker: the caller's RLS applies; no phones exposed) ----------
CREATE OR REPLACE VIEW public.zodex_api_vs_scrape WITH (security_invoker = true) AS
SELECT
  s.bill_no,
  o.order_number,
  o.status::text                                   AS coceg_status,
  CASE WHEN o.status::text IN ('delivered','cancelled') THEN o.status::text ELSE 'pending' END AS coceg_bucket,
  o.collection_status::text                        AS coceg_collection_status,
  s.status_ar, s.status_en, s.status_code,
  public.zodex_api_status_to_coceg(s.status_code)  AS api_bucket,
  s.status_date                                    AS api_status_date,
  o.delivered_at                                   AS coceg_delivered_at,
  o.total, o.delivery_fee, o.zodex_synced_at,
  s.fetched_at,
  CASE
    WHEN o.id IS NULL                                              THEN 'no_order'
    WHEN s.status_code IS NULL                                     THEN 'unknown'
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'review' THEN 'review'
    WHEN public.zodex_api_status_to_coceg(s.status_code) =
         (CASE WHEN o.status::text IN ('delivered','cancelled') THEN o.status::text ELSE 'pending' END) THEN 'match'
    ELSE 'mismatch'
  END AS agreement,
  CASE
    WHEN o.id IS NULL OR s.status_code IS NULL THEN NULL
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'delivered' AND o.status::text NOT IN ('delivered','cancelled')
      THEN 'Zodex delivered but order still open: scrape/deliveries sync did not advance it (COD/amount review flag, unlinked closed invoice, or sync stopped)'
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'cancelled' AND o.status::text NOT IN ('delivered','cancelled')
      THEN 'Zodex returned but order still open: return step skipped (guard: only confident links are cancelled) or scrape had no return text'
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'cancelled' AND o.status::text = 'delivered'
      THEN 'Order delivered in coceg but returned at Zodex: later return, duplicate waybill, or manual delivery'
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'delivered' AND o.status::text = 'cancelled'
      THEN 'Order cancelled in coceg but delivered at Zodex: cancelled by mistake or waybill linked to the wrong order'
    WHEN public.zodex_api_status_to_coceg(s.status_code) = 'pending' AND o.status::text IN ('delivered','cancelled')
      THEN 'Zodex still in transit but coceg closed it: manual close or stale Zodex status'
    ELSE NULL
  END AS likely_cause
FROM public.zodex_api_shipments s
LEFT JOIN public.orders o ON o.shipping_bill_no = s.bill_no;

CREATE OR REPLACE VIEW public.zodex_api_vs_scrape_summary WITH (security_invoker = true) AS
SELECT
  count(*)                                              AS bills_compared,
  count(*) FILTER (WHERE agreement = 'match')           AS matches,
  count(*) FILTER (WHERE agreement = 'mismatch')        AS mismatches,
  count(*) FILTER (WHERE agreement = 'review')          AS review_codes,
  count(*) FILTER (WHERE agreement = 'unknown')         AS unmapped_status,
  count(*) FILTER (WHERE agreement = 'no_order')        AS no_order,
  round(100.0 * count(*) FILTER (WHERE agreement = 'match')
        / NULLIF(count(*) FILTER (WHERE agreement IN ('match','mismatch')), 0), 1) AS agreement_pct,
  max(fetched_at)                                       AS last_fetch
FROM public.zodex_api_vs_scrape;

REVOKE ALL ON public.zodex_api_vs_scrape, public.zodex_api_vs_scrape_summary FROM anon;
GRANT SELECT ON public.zodex_api_vs_scrape, public.zodex_api_vs_scrape_summary TO authenticated, service_role;
