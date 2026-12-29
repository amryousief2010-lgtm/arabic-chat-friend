-- Rollback phase 2 courier tables. Does not drop enum values.
DROP POLICY IF EXISTS shipping_courier_own_row ON public.shipping_couriers;
DROP POLICY IF EXISTS shipping_courier_own_shipments ON public.shipping_shipments;
DROP POLICY IF EXISTS shipping_courier_update_own_shipments ON public.shipping_shipments;
DROP POLICY IF EXISTS shipping_courier_own_history ON public.shipping_status_history;
DROP POLICY IF EXISTS shipping_courier_insert_history ON public.shipping_status_history;
DROP POLICY IF EXISTS shipping_courier_own_notes ON public.shipping_notes;
DROP POLICY IF EXISTS shipping_courier_insert_notes ON public.shipping_notes;
DROP POLICY IF EXISTS shipping_courier_own_assignments ON public.shipping_dispatch_assignments;
DROP POLICY IF EXISTS shipping_courier_update_assignments ON public.shipping_dispatch_assignments;
DROP POLICY IF EXISTS shipping_courier_own_cod ON public.shipping_cod_collections;
DROP POLICY IF EXISTS shipping_courier_insert_cod ON public.shipping_cod_collections;
DROP POLICY IF EXISTS shipping_courier_insert_location ON public.shipping_courier_locations;
DROP POLICY IF EXISTS shipping_courier_own_locations ON public.shipping_courier_locations;
DROP POLICY IF EXISTS shipping_courier_read_statuses ON public.shipping_statuses;
DROP POLICY IF EXISTS shipping_courier_read_reasons ON public.shipping_failure_reasons;
DROP POLICY IF EXISTS shipping_courier_read_sheets ON public.shipping_sheets;

DROP TABLE IF EXISTS public.shipping_member_login_log;
DROP TABLE IF EXISTS public.shipping_staff_role_map;
DROP TABLE IF EXISTS public.shipping_courier_locations;
DROP TABLE IF EXISTS public.shipping_cod_collections;
DROP TABLE IF EXISTS public.shipping_dispatch_assignments;
DROP TABLE IF EXISTS public.shipping_courier_work_areas;
DROP TABLE IF EXISTS public.shipping_courier_commission_overrides;
DROP TABLE IF EXISTS public.shipping_commission_rules;

DROP FUNCTION IF EXISTS public.shipping_resolve_commission(uuid, integer);
DROP FUNCTION IF EXISTS public.shipping_my_courier_id();
DROP FUNCTION IF EXISTS public.shipping_staff_access();
