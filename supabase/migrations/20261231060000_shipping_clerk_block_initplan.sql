-- Evaluate the shipping-clerk block once per statement, not once per row.
-- The restrictive policy stays the same: a shipping-clerk-only user still sees no rows.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231060000_shipping_clerk_block_initplan_rollback.sql

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname = 'shipping_clerk_block'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS shipping_clerk_block ON public.%I', r.tablename);
    EXECUTE format(
      'CREATE POLICY shipping_clerk_block ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT NOT public.shipping_clerk_only())) WITH CHECK ((SELECT NOT public.shipping_clerk_only()))',
      r.tablename
    );
  END LOOP;
END $$;
