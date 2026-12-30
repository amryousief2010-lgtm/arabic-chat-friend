-- Optional per-user shipping branch/warehouse scope. Unset = all branches.
-- Additive. No production apply from this change set.
-- Rollback: supabase/rollback/20261230130000_shipping_user_branch_scope_rollback.sql

CREATE TABLE IF NOT EXISTS public.shipping_user_scopes (
  user_id uuid PRIMARY KEY,
  branch_id uuid REFERENCES public.shipping_branches(id),
  warehouse_id uuid REFERENCES public.warehouses(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
CREATE INDEX IF NOT EXISTS shipping_user_scopes_branch_idx ON public.shipping_user_scopes (branch_id);

ALTER TABLE public.shipping_user_scopes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_user_scopes TO authenticated;
GRANT ALL ON public.shipping_user_scopes TO service_role;

CREATE OR REPLACE FUNCTION public.shipping_my_scope_branch()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.branch_id
    FROM public.shipping_user_scopes s
   WHERE s.user_id = (select auth.uid())
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.shipping_my_scope_branch() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_my_scope_branch() TO authenticated;

CREATE OR REPLACE FUNCTION public.shipping_branch_visible(p_branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.shipping_my_scope_branch() IS NULL
      OR p_branch_id IS NULL
      OR p_branch_id = public.shipping_my_scope_branch();
$$;
REVOKE ALL ON FUNCTION public.shipping_branch_visible(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_branch_visible(uuid) TO authenticated;

DROP POLICY IF EXISTS shipping_scope_read ON public.shipping_user_scopes;
CREATE POLICY shipping_scope_read ON public.shipping_user_scopes
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.has_any_role((select auth.uid()), ARRAY['general_manager','executive_manager']::public.app_role[])
  );

DROP POLICY IF EXISTS shipping_scope_write ON public.shipping_user_scopes;
CREATE POLICY shipping_scope_write ON public.shipping_user_scopes
  FOR ALL TO authenticated
  USING (public.has_any_role((select auth.uid()), ARRAY['general_manager','executive_manager']::public.app_role[]))
  WITH CHECK (public.has_any_role((select auth.uid()), ARRAY['general_manager','executive_manager']::public.app_role[]));

-- Staff shipment/courier/sheet access stays role-gated, then narrowed by optional branch scope.
DROP POLICY IF EXISTS shipping_access ON public.shipping_shipments;
CREATE POLICY shipping_access ON public.shipping_shipments
  FOR ALL TO authenticated
  USING (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id))
  WITH CHECK (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id));

DROP POLICY IF EXISTS shipping_access ON public.shipping_couriers;
CREATE POLICY shipping_access ON public.shipping_couriers
  FOR ALL TO authenticated
  USING (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id))
  WITH CHECK (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id));

DROP POLICY IF EXISTS shipping_access ON public.shipping_sheets;
CREATE POLICY shipping_access ON public.shipping_sheets
  FOR ALL TO authenticated
  USING (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id))
  WITH CHECK (public.shipping_staff_access() AND public.shipping_branch_visible(branch_id));
