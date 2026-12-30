-- Round 22 rehearsal performance and clerk write guard.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261230260000_shipping_clerk_dashboard_perf_rollback.sql

CREATE INDEX IF NOT EXISTS shipping_shipments_branch_id_idx
  ON public.shipping_shipments (branch_id);

CREATE INDEX IF NOT EXISTS shipping_fin_ops_created_at_idx
  ON public.shipping_fin_ops (created_at DESC);

CREATE INDEX IF NOT EXISTS shipping_collection_items_waybill_idx
  ON public.shipping_collection_items (waybill);

CREATE INDEX IF NOT EXISTS shipping_supply_items_waybill_idx
  ON public.shipping_supply_items (waybill);

DROP POLICY IF EXISTS shipping_access ON public.shipping_shipments;
CREATE POLICY shipping_access ON public.shipping_shipments
  FOR ALL TO authenticated
  USING (
    (courier_id = (SELECT public.shipping_my_courier_id()))
    OR (
      (SELECT public.shipping_staff_access())
      AND (
        (SELECT public.shipping_my_scope_branch()) IS NULL
        OR branch_id IS NULL
        OR branch_id = (SELECT public.shipping_my_scope_branch())
      )
    )
  )
  WITH CHECK (
    (SELECT public.shipping_staff_access())
    AND (
      (SELECT public.shipping_my_scope_branch()) IS NULL
      OR branch_id IS NULL
      OR branch_id = (SELECT public.shipping_my_scope_branch())
    )
  );

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_fin_ops;
CREATE POLICY shipping_accounts_read ON public.shipping_fin_ops
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_collection_items;
CREATE POLICY shipping_accounts_read ON public.shipping_collection_items
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_supply_items;
CREATE POLICY shipping_accounts_read ON public.shipping_supply_items
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_collection_reports;
CREATE POLICY shipping_accounts_read ON public.shipping_collection_reports
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_supply_reports;
CREATE POLICY shipping_accounts_read ON public.shipping_supply_reports
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_access ON public.shipping_status_history;
CREATE POLICY shipping_access ON public.shipping_status_history
  FOR ALL TO authenticated
  USING ((SELECT public.shipping_staff_access()))
  WITH CHECK ((SELECT public.shipping_staff_access()));

CREATE OR REPLACE FUNCTION public.shipping_performance_snapshot(
  p_from date,
  p_to date,
  p_scope text DEFAULT 'company',
  p_scope_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_branch uuid := public.shipping_my_scope_branch();
  v_from timestamptz := (p_from::timestamp AT TIME ZONE 'Africa/Cairo');
  v_to timestamptz := ((p_to + 1)::timestamp AT TIME ZONE 'Africa/Cairo');
  v_scope text := COALESCE(NULLIF(p_scope, ''), 'company');
  v_scope_id text := NULLIF(p_scope_id, '');
  v_result jsonb;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'invalid period';
  END IF;

  WITH scoped AS (
    SELECT s.id, s.waybill, s.status_code, s.cod, s.created_at, s.courier_id, s.branch_id, s.sender_name, s.failure_reason_id
    FROM public.shipping_shipments s
    WHERE s.created_at >= v_from
      AND s.created_at < v_to
      AND (v_branch IS NULL OR s.branch_id IS NULL OR s.branch_id = v_branch)
      AND (
        v_branch IS NOT NULL
        OR v_scope = 'company'
        OR v_scope_id IS NULL
        OR (v_scope = 'client' AND COALESCE(s.sender_name, '') = v_scope_id)
        OR (v_scope = 'courier' AND s.courier_id::text = v_scope_id)
        OR (v_scope = 'branch' AND s.branch_id::text = v_scope_id)
      )
  ),
  delivered_at AS (
    SELECT DISTINCT ON (h.shipment_id) h.shipment_id, h.created_at
    FROM public.shipping_status_history h
    JOIN scoped s ON s.id = h.shipment_id
    WHERE h.to_code = 5
    ORDER BY h.shipment_id, h.created_at
  ),
  returned_at AS (
    SELECT DISTINCT ON (h.shipment_id) h.shipment_id, h.created_at
    FROM public.shipping_status_history h
    JOIN scoped s ON s.id = h.shipment_id
    WHERE h.to_code IN (7, 8, 14, 20, 21, 22, 24, 25, 28, 31)
    ORDER BY h.shipment_id, h.created_at
  ),
  delivery_hours AS (
    SELECT EXTRACT(EPOCH FROM (d.created_at - s.created_at)) / 3600.0 AS hours
    FROM delivered_at d
    JOIN scoped s ON s.id = d.shipment_id
    WHERE d.created_at >= s.created_at
  ),
  return_hours AS (
    SELECT EXTRACT(EPOCH FROM (r.created_at - s.created_at)) / 3600.0 AS hours
    FROM returned_at r
    JOIN scoped s ON s.id = r.shipment_id
    WHERE r.created_at >= s.created_at
  ),
  period_collections AS (
    SELECT c.id, c.total_cod, c.courier_id
    FROM public.shipping_collection_reports c
    WHERE c.created_at >= v_from AND c.created_at < v_to
      AND (v_branch IS NOT NULL OR v_scope <> 'courier' OR v_scope_id IS NULL OR c.courier_id::text = v_scope_id)
  ),
  period_supplies AS (
    SELECT s.id, s.row_net, s.header_amount, s.sender_name
    FROM public.shipping_supply_reports s
    WHERE s.created_at >= v_from AND s.created_at < v_to
      AND (v_branch IS NOT NULL OR v_scope <> 'client' OR v_scope_id IS NULL OR s.sender_name = v_scope_id)
  )
  SELECT jsonb_build_object(
    'orders', (SELECT count(*) FROM scoped),
    'delivered', (SELECT count(*) FROM scoped WHERE status_code = 5),
    'returned', (SELECT count(*) FROM scoped WHERE status_code IN (7, 8, 14, 20, 21, 22, 24, 25, 28, 31)),
    'arrived', (SELECT count(*) FROM scoped WHERE status_code IN (4, 5, 6, 7, 8, 13, 14, 17, 18, 19, 20, 21, 22, 24, 25, 27, 28, 31)),
    'exchanges', (SELECT count(*) FROM scoped WHERE status_code IN (17, 22)),
    'partial', (SELECT count(*) FROM scoped WHERE status_code = 18),
    'cancelled', (SELECT count(*) FROM scoped WHERE failure_reason_id = 2),
    'refusedUnpaid', (SELECT count(*) FROM scoped WHERE status_code = 25),
    'returnedPaid', (SELECT count(*) FROM scoped WHERE status_code = 20),
    'day1', (SELECT count(*) FROM delivery_hours WHERE hours / 24.0 <= 1),
    'day2', (SELECT count(*) FROM delivery_hours WHERE hours / 24.0 > 1 AND hours / 24.0 <= 2),
    'day3', (SELECT count(*) FROM delivery_hours WHERE hours / 24.0 > 2 AND hours / 24.0 <= 3),
    'avgDeliveryHours', COALESCE((SELECT round(avg(hours)::numeric, 1) FROM delivery_hours), 0),
    'avgReturnHours', COALESCE((SELECT round(avg(hours)::numeric, 1) FROM return_hours), 0),
    'deliveryOnTime', (SELECT count(*) FROM delivery_hours WHERE hours / 24.0 <= 3),
    'deliverySlaBase', (SELECT count(*) FROM delivery_hours),
    'returnOnTime', (SELECT count(*) FROM return_hours WHERE hours / 24.0 <= 3),
    'returnSlaBase', (SELECT count(*) FROM return_hours),
    'historyCount', (SELECT count(*) FROM public.shipping_status_history),
    'collected', CASE WHEN v_branch IS NULL THEN COALESCE((SELECT sum(total_cod) FROM period_collections), 0)
      ELSE COALESCE((
        SELECT sum(i.cod)
        FROM public.shipping_collection_items i
        JOIN period_collections c ON c.id = i.report_id
        JOIN scoped s ON s.waybill = i.waybill
      ), 0) END,
    'remitted', CASE WHEN v_branch IS NULL THEN COALESCE((SELECT sum(COALESCE(row_net, header_amount, 0)) FROM period_supplies), 0)
      ELSE COALESCE((
        SELECT sum(i.net)
        FROM public.shipping_supply_items i
        JOIN period_supplies s ON s.id = i.report_id
        JOIN scoped sh ON sh.waybill = i.waybill
      ), 0) END,
    'awaitingCollect', COALESCE((
      SELECT sum(COALESCE(s.cod, 0))
      FROM scoped s
      WHERE s.status_code = 5
        AND NOT EXISTS (SELECT 1 FROM public.shipping_collection_items i WHERE i.waybill = s.waybill)
    ), 0),
    'awaitingRemit', COALESCE((
      SELECT sum(COALESCE(i.cod, 0))
      FROM public.shipping_collection_items i
      JOIN scoped s ON s.waybill = i.waybill
      WHERE NOT EXISTS (SELECT 1 FROM public.shipping_supply_items x WHERE x.waybill = i.waybill)
    ), 0)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.shipping_performance_snapshot(date, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_performance_snapshot(date, date, text, text) TO authenticated;
