-- Restrict add/edit/delete on breeder farm families (farm_families) to:
--   general_manager (م. عمرو يوسف), executive_manager (أحمد الجمل), production_manager (السيد الجمل)
-- RLS only — no data changes. SELECT policy "auth_view_farm_families" stays intact.
-- Other farm tables (farm_egg_production, farm_transfers, farm_feed_log, farm_medications) are untouched.

DROP POLICY IF EXISTS "manage_farm_families" ON public.farm_families;
CREATE POLICY "manage_farm_families"
  ON public.farm_families
  FOR ALL
  TO authenticated
  USING (
    has_any_role(auth.uid(), ARRAY['general_manager'::app_role, 'executive_manager'::app_role, 'production_manager'::app_role])
  )
  WITH CHECK (
    has_any_role(auth.uid(), ARRAY['general_manager'::app_role, 'executive_manager'::app_role, 'production_manager'::app_role])
  );
