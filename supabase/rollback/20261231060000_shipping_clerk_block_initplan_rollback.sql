-- Restore the per-row shipping clerk block. Rehearsal only.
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
      'CREATE POLICY shipping_clerk_block ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.shipping_clerk_only()) WITH CHECK (NOT public.shipping_clerk_only())',
      r.tablename
    );
  END LOOP;
END $$;
