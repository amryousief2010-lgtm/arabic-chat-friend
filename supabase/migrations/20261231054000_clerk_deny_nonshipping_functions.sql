-- Round 32: stop shipping clerks from reading non-shipping definer functions.
-- hr_avatar_directory stays available because the org chart uses it and it returns no salary or phone.
-- Apply on rehearsal only. No production apply.
-- Rollback: reapply the previous function bodies from their original migrations.

CREATE OR REPLACE FUNCTION public.deny_shipping_clerk()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.shipping_clerk_only() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.deny_shipping_clerk() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deny_shipping_clerk() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.feed_factory_dashboard_stats()
 RETURNS TABLE(sales_today numeric, sales_month numeric, sales_year numeric, purchases_today numeric, purchases_month numeric, purchases_year numeric, returns_today numeric, returns_month numeric, returns_year numeric, net_sales_today numeric, net_sales_month numeric, net_sales_year numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
WITH bounds AS (
  SELECT
    CURRENT_DATE AS today_date,
    date_trunc('month', CURRENT_DATE)::date AS month_start,
    date_trunc('year', CURRENT_DATE)::date AS year_start
),
sales AS (
  SELECT
    COALESCE(SUM(CASE WHEN t.txn_date = b.today_date THEN t.amount ELSE 0 END), 0) AS today_total,
    COALESCE(SUM(CASE WHEN t.txn_date >= b.month_start THEN t.amount ELSE 0 END), 0) AS month_total,
    COALESCE(SUM(CASE WHEN t.txn_date >= b.year_start THEN t.amount ELSE 0 END), 0) AS year_total
  FROM public.feed_factory_treasury_txns t
  CROSS JOIN bounds b
  WHERE t.ref_table = 'feed_sales'
    AND t.direction = 'in'
    AND t.kind = 'sale'
),
purchases AS (
  SELECT
    COALESCE(SUM(CASE WHEN t.txn_date = b.today_date THEN t.amount ELSE 0 END), 0) AS today_total,
    COALESCE(SUM(CASE WHEN t.txn_date >= b.month_start THEN t.amount ELSE 0 END), 0) AS month_total,
    COALESCE(SUM(CASE WHEN t.txn_date >= b.year_start THEN t.amount ELSE 0 END), 0) AS year_total
  FROM public.feed_factory_treasury_txns t
  CROSS JOIN bounds b
  WHERE t.ref_table = 'feed_raw_purchases'
    AND t.direction = 'out'
    AND t.kind = 'purchase'
),
returns AS (
  SELECT
    COALESCE(SUM(CASE WHEN r.return_date = b.today_date THEN r.total_amount ELSE 0 END), 0) AS today_total,
    COALESCE(SUM(CASE WHEN r.return_date >= b.month_start THEN r.total_amount ELSE 0 END), 0) AS month_total,
    COALESCE(SUM(CASE WHEN r.return_date >= b.year_start THEN r.total_amount ELSE 0 END), 0) AS year_total
  FROM public.feed_sales_returns r
  CROSS JOIN bounds b
  WHERE r.status = 'approved'
),
result AS (
  SELECT
    sales.today_total AS sales_today,
    sales.month_total AS sales_month,
    sales.year_total AS sales_year,
    purchases.today_total AS purchases_today,
    purchases.month_total AS purchases_month,
    purchases.year_total AS purchases_year,
    returns.today_total AS returns_today,
    returns.month_total AS returns_month,
    returns.year_total AS returns_year
  FROM sales, purchases, returns
)
SELECT
  sales_today,
  sales_month,
  sales_year,
  purchases_today,
  purchases_month,
  purchases_year,
  returns_today,
  returns_month,
  returns_year,
  sales_today - returns_today AS net_sales_today,
  sales_month - returns_month AS net_sales_month,
  sales_year - returns_year AS net_sales_year
FROM result
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.get_farm_idle_threshold()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT COALESCE((SELECT idle_days_threshold FROM public.farm_settings LIMIT 1), 45)) END
$function$;

CREATE OR REPLACE FUNCTION public.list_slaughterhouse_custody_keepers()
 RETURNS TABLE(id uuid, full_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT p.id, p.full_name
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role = 'slaughterhouse_custody_keeper'
  ORDER BY p.full_name
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.list_unreceived_slaughter_outputs()
 RETURNS TABLE(output_id uuid, batch_id uuid, batch_number text, cut_name_ar text, destination text, actual_weight_kg numeric, received_status text, age_days integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT o.id, o.batch_id, b.batch_number, o.cut_name_ar, o.destination,
         o.actual_weight_kg, o.received_status,
         EXTRACT(day FROM now() - COALESCE(b.slaughter_date::timestamptz, o.created_at))::integer
    FROM public.slaughter_batch_outputs o
    JOIN public.slaughter_batches b ON b.id = o.batch_id
   WHERE o.received_status IS DISTINCT FROM 'received'
     AND o.received_status IS DISTINCT FROM 'received_previously'
     AND o.destination IN ('warehouse', 'branch', 'meat_factory')
   ORDER BY o.created_at
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.list_untransferred_production()
 RETURNS TABLE(bucket text, doc_id uuid, doc_no text, product_name text, qty numeric, status text, approved_at timestamp with time zone, age_days integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT 'not_sent'::text, i.id, i.invoice_no, i.product_name, i.finished_qty, i.status, i.approved_at,
         EXTRACT(day FROM now() - COALESCE(i.approved_at, i.created_at))::integer
    FROM public.meat_manufacturing_invoices i
   WHERE i.status = 'approved'
     AND i.status IS DISTINCT FROM 'closed_by_stocktake'
     AND i.transfer_id IS NULL
  UNION ALL
  SELECT 'sent_not_received'::text, t.id, t.transfer_no, p.name_ar, t.quantity, t.status, t.created_at,
         EXTRACT(day FROM now() - t.created_at)::integer
    FROM public.meat_production_transfers t
    LEFT JOIN public.meat_factory_products p ON p.id = t.product_id
   WHERE t.status = 'pending'
     AND t.status IS DISTINCT FROM 'closed_by_stocktake'
  UNION ALL
  SELECT 'sent_not_received'::text, f.id, f.transfer_no, 'تحويل تام قديم', NULL, f.status, f.created_at,
         EXTRACT(day FROM now() - f.created_at)::integer
    FROM public.mf_transfers f
   WHERE f.status = 'awaiting_receipt'
     AND f.status IS DISTINCT FROM 'closed_by_stocktake'
  ORDER BY 7 NULLS LAST
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.packaging_store_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT COALESCE(
    (SELECT w.name
       FROM public.packaging_store_setting s
       JOIN public.warehouses w ON w.id = s.warehouse_id
      WHERE s.id = 1),
    'مخزن أدوات التغليف'
  )) END
$function$;

CREATE OR REPLACE FUNCTION public.packaging_warehouse_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT s.warehouse_id
    FROM public.packaging_store_setting s
   WHERE s.id = 1) END
$function$;
