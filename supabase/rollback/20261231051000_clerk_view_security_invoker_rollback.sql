-- Rollback round 32 view invoker change. Rehearsal only.
ALTER VIEW public.inventory_items_visible SET (security_invoker = false);
ALTER VIEW public.inventory_movements_visible SET (security_invoker = false);
ALTER VIEW public.inventory_report_stock SET (security_invoker = false);
ALTER VIEW public.v_hatchery_lab_ops_kpis SET (security_invoker = false);
