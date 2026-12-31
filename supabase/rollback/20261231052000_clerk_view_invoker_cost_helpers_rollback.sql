-- Rollback the cost-helper view rewrite. Rehearsal only.
-- Reapply supabase/migrations/20261231051000_clerk_view_security_invoker.sql after restoring the previous view bodies from 20260927170000 and 20261002010000.
DROP FUNCTION IF EXISTS public.inventory_item_unit_cost(uuid);
DROP FUNCTION IF EXISTS public.inventory_movement_unit_cost(uuid);
DROP FUNCTION IF EXISTS public.inventory_movement_total_cost(uuid);
