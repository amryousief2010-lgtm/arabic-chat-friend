-- Round 32 blocker C: inventory and lab views must honor the caller's RLS.
-- security_invoker makes shipping_clerk_block apply. Cost masking stays inside the view expressions.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231051000_clerk_view_security_invoker_rollback.sql

ALTER VIEW public.inventory_items_visible SET (security_invoker = true);
ALTER VIEW public.inventory_movements_visible SET (security_invoker = true);
ALTER VIEW public.inventory_report_stock SET (security_invoker = true);
ALTER VIEW public.v_hatchery_lab_ops_kpis SET (security_invoker = true);
