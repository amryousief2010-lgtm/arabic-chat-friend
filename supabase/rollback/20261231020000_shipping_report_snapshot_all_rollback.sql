-- Restore the round 25 snapshot by reapplying 20261231010000 after dropping the rate helper.
DROP FUNCTION IF EXISTS public.shipping_report_rate(integer, integer);
