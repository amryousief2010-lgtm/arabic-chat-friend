-- Round 25: report pages were downloading every shipment before drawing a small table.
-- SECURITY INVOKER keeps the caller's shipment RLS and branch scope.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231010000_shipping_report_snapshot_rollback.sql

CREATE OR REPLACE FUNCTION public.shipping_age_bucket(p_days integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_days <= 1 THEN 'يوم 1'
    WHEN p_days <= 3 THEN '2-3'
    WHEN p_days <= 7 THEN '4-7'
    WHEN p_days <= 14 THEN '8-14'
    ELSE 'أكثر من أسبوعين'
  END;
$$;

CREATE OR REPLACE FUNCTION public.shipping_report_snapshot(p_report text, p_month text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_month text := COALESCE(NULLIF(p_month, ''), to_char(now() AT TIME ZONE 'Africa/Cairo', 'YYYY-MM'));
  v_branch uuid := public.shipping_my_scope_branch();
  v_branch_name text;
  v_result jsonb;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'shipping report denied';
  END IF;

  IF v_branch IS NOT NULL THEN
    SELECT b.name INTO v_branch_name FROM public.shipping_branches b WHERE b.id = v_branch;
  END IF;

  IF p_report = 'shipment-ages' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT 'نعام العاصمة' AS "الراسل",
             public.shipping_age_bucket(GREATEST(0, floor(extract(epoch FROM (now() - s.created_at)) / 86400)::int)) AS "العمر",
             count(*)::int AS "العدد",
             COALESCE(sum(COALESCE(s.cod, 0)), 0) AS "التحصيل"
      FROM public.shipping_shipments s
      WHERE s.status_code NOT IN (5, 8, 14)
      GROUP BY 2
    ) x;
  ELSIF p_report = 'monthly-pickup' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb ORDER BY x."اليوم"), '[]'::jsonb) INTO v_result
    FROM (
      SELECT to_char(s.created_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') AS "اليوم",
             count(*)::int AS "العدد"
      FROM public.shipping_shipments s
      WHERE to_char(s.created_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM') = v_month
      GROUP BY 1
    ) x;
  ELSIF p_report = 'sender-monthly' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT COALESCE(s.sender_name, 'نعام العاصمة') AS "الراسل",
             count(*)::int AS "الشحنات",
             count(*) FILTER (WHERE s.status_code = 5)::int AS "المسلم",
             COALESCE(sum(COALESCE(s.cod, 0)) FILTER (WHERE s.status_code = 5), 0) AS "التحصيل",
             CASE WHEN count(*) FILTER (WHERE s.status_code = 5) = 0 THEN 0
                  ELSE round(COALESCE(sum(COALESCE(s.cod, 0)) FILTER (WHERE s.status_code = 5), 0) / count(*) FILTER (WHERE s.status_code = 5))::int
             END AS "المتوسط"
      FROM public.shipping_shipments s
      WHERE to_char(s.created_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM') = v_month
      GROUP BY 1
    ) x;
  ELSIF p_report = 'courier-debt' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT s.display_name AS "المندوب",
             COALESCE(s.imported_balance, 0) AS "الرصيد",
             public.shipping_age_bucket(GREATEST(0, floor(extract(epoch FROM (now() - s.created_at)) / 86400)::int)) AS "العمر"
      FROM public.shipping_safes s
      WHERE s.kind = 'courier'
        AND (v_branch_name IS NULL OR btrim(COALESCE(s.branch_name, '')) = btrim(v_branch_name))
    ) x;
  ELSIF p_report = 'sender-payments' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT COALESCE(r.zodex_report_no, 'محلي') AS "التقرير",
             COALESCE(r.row_net, 0) AS "الصافي",
             public.shipping_age_bucket(GREATEST(0, floor(extract(epoch FROM (now() - r.created_at)) / 86400)::int)) AS "العمر",
             CASE WHEN r.confirmed THEN 'نعم' ELSE 'لا' END AS "مؤكد"
      FROM public.shipping_supply_reports r
    ) x;
  ELSE
    RAISE EXCEPTION 'unknown shipping report %', p_report;
  END IF;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.shipping_age_bucket(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_age_bucket(integer) TO authenticated;
REVOKE ALL ON FUNCTION public.shipping_report_snapshot(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_report_snapshot(text, text) TO authenticated;
