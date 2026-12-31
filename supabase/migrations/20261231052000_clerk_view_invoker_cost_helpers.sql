-- Round 32 blocker C follow-up.
-- Invoker views cannot read unit_cost directly: authenticated has no SELECT on that column.
-- Cost stays behind definer helpers. The lab KPI view returns no row when the caller cannot read hatch batches.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231052000_clerk_view_invoker_cost_helpers_rollback.sql

CREATE OR REPLACE FUNCTION public.inventory_item_unit_cost(p_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN public.can_view_inventory_cost(auth.uid()) THEN i.unit_cost ELSE NULL END
  FROM public.inventory_items i
  WHERE i.id = p_id;
$$;

CREATE OR REPLACE FUNCTION public.inventory_movement_unit_cost(p_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN public.can_view_inventory_cost(auth.uid()) THEN m.unit_cost ELSE NULL END
  FROM public.inventory_movements m
  WHERE m.id = p_id;
$$;

CREATE OR REPLACE FUNCTION public.inventory_movement_total_cost(p_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN public.can_view_inventory_cost(auth.uid()) THEN m.total_cost ELSE NULL END
  FROM public.inventory_movements m
  WHERE m.id = p_id;
$$;

REVOKE ALL ON FUNCTION public.inventory_item_unit_cost(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inventory_movement_unit_cost(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inventory_movement_total_cost(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inventory_item_unit_cost(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.inventory_movement_unit_cost(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.inventory_movement_total_cost(uuid) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.inventory_items_visible
WITH (security_barrier = true, security_invoker = true) AS
SELECT
  id, warehouse_id, name, category, sku, unit, stock, low_stock_threshold,
  public.inventory_item_unit_cost(id) AS unit_cost,
  expiry_date, notes, is_active, created_at, updated_at, reserved_qty, blocked_qty,
  module, item_code, last_movement_date, product_id, pack_weight_kg
FROM public.inventory_items;

CREATE OR REPLACE VIEW public.inventory_movements_visible
WITH (security_barrier = true, security_invoker = true) AS
SELECT
  id, item_id, warehouse_id, movement_type, quantity, destination_warehouse_id,
  reference, party,
  public.inventory_movement_unit_cost(id) AS unit_cost,
  notes, performed_by, performed_at, created_at, movement_no, module,
  source_warehouse_id, reference_type, reference_id, batch_id, reason,
  approval_status, approved_by, approved_at,
  public.inventory_movement_total_cost(id) AS total_cost,
  order_item_id, product_id, package_count, package_weight_kg, quantity_kg,
  stock_before, stock_after, effect_mode, period_lock_override_reason,
  source_type, source_id, source_line_id, reverses_movement_id
FROM public.inventory_movements;

CREATE OR REPLACE VIEW public.v_hatchery_lab_ops_kpis
WITH (security_invoker = true) AS
WITH ops AS (
  SELECT
    b.*,
    COALESCE(c.customer_type, '') AS customer_type,
    COALESCE(c.name, '') AS customer_name
  FROM public.hatch_batches b
  LEFT JOIN public.hatch_customers c ON c.id = b.customer_id
  WHERE COALESCE(b.is_test, false) = false
    AND (b.customer_id IS NOT NULL OR b.entry_date IS NOT NULL OR b.machine IS NOT NULL)
),
open_ops AS (
  SELECT *
  FROM ops
  WHERE COALESCE(exit_date::text, '') = ''
    AND LOWER(COALESCE(status, '')) NOT IN (
      'completed','closed','delivered','received_by_customer','finished','settled','cancelled','exited','done'
    )
    AND COALESCE(hatched_chicks, 0) = 0
    AND COALESCE(candle1_fertile, 0) = 0
    AND COALESCE(candle1_infertile, 0) = 0
    AND COALESCE(candle2_fertile, 0) = 0
    AND COALESCE(candle2_dead, 0) = 0
    AND COALESCE(hatcher_dead, 0) = 0
)
SELECT
  (SELECT COALESCE(sum(received_eggs), 0) FROM open_ops) AS eggs_in_lab,
  (SELECT COALESCE(sum(received_eggs), 0) FROM open_ops
    WHERE customer_type IN ('ostrich','internal','capital_ostrich')
       OR customer_name ~ 'نعام|عاصمة') AS internal_eggs,
  (SELECT COALESCE(sum(received_eggs), 0) FROM open_ops
    WHERE NOT (
      customer_type IN ('ostrich','internal','capital_ostrich')
      OR customer_name ~ 'نعام|عاصمة'
    )) AS external_eggs,
  (SELECT count(*) FROM open_ops) AS open_batches,
  (SELECT COALESCE(sum(hatched_chicks), 0) FROM ops
    WHERE exit_date >= date_trunc('month', CURRENT_DATE)::date) AS chicks_this_month,
  (SELECT
      CASE WHEN sum(COALESCE(candle1_fertile, 0)) > 0
        THEN round(sum(COALESCE(hatched_chicks, 0))::numeric / sum(COALESCE(candle1_fertile, 0))::numeric * 100, 1)
        ELSE 0::numeric
      END
    FROM ops
    WHERE LOWER(COALESCE(status, '')) IN ('completed','closed','finished','settled','done')
       OR exit_date IS NOT NULL
  ) AS hatch_rate_pct
WHERE EXISTS (SELECT 1 FROM public.hatch_batches LIMIT 1);

GRANT SELECT ON public.inventory_items_visible TO authenticated, anon, service_role;
GRANT SELECT ON public.inventory_movements_visible TO authenticated, anon, service_role;
GRANT SELECT ON public.v_hatchery_lab_ops_kpis TO authenticated, anon;
