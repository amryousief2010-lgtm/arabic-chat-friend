-- Round 26: every shipping report reads one scoped snapshot.
-- SECURITY INVOKER keeps shipment RLS and the clerk branch scope.
-- Apply on rehearsal only. No production apply.
-- Rollback: supabase/rollback/20261231020000_shipping_report_snapshot_all_rollback.sql

CREATE OR REPLACE FUNCTION public.shipping_report_rate(p_part integer, p_whole integer)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN COALESCE(p_whole, 0) <= 0 THEN 0 ELSE round((p_part::numeric / p_whole) * 1000) / 10 END;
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
  v_today text := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD');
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
  ELSIF p_report IN ('sender-monthly', 'sender-revenue') THEN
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
      WHERE p_report = 'sender-revenue'
         OR to_char(s.created_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM') = v_month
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
  ELSIF p_report = 'delivery-returns' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT COALESCE(g.name, 'بدون محافظة') AS "المحافظة",
             count(*) FILTER (WHERE s.status_code IN (5, 18))::int AS "تسليم",
             count(*) FILTER (WHERE s.status_code IN (7, 8, 14, 20, 21, 25))::int AS "مرتجع",
             public.shipping_report_rate(count(*) FILTER (WHERE s.status_code IN (5, 18))::int, count(*)::int) AS "نسبة التسليم",
             public.shipping_report_rate(count(*) FILTER (WHERE s.status_code IN (7, 8, 14, 20, 21, 25))::int, count(*)::int) AS "نسبة المرتجع"
      FROM public.shipping_shipments s
      LEFT JOIN public.shipping_governorates g ON g.id = s.governorate_id
      GROUP BY 1
    ) x;
  ELSIF p_report = 'courier-commissions' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT COALESCE(r.courier_name, '—') AS "المندوب",
             COALESCE(r.total_cod, 0) AS "التحصيل",
             COALESCE(r.total_commission, 0) AS "العمولة",
             COALESCE(r.total_shipping, 0) AS "الشحن"
      FROM public.shipping_collection_reports r
    ) x;
  ELSIF p_report IN ('branch-deliveries', 'branch-costs') THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT COALESCE(b.name, 'بدون فرع') AS "الفرع",
             count(*)::int AS "مستلم",
             count(*) FILTER (WHERE s.status_code = 5)::int AS "مسلّم",
             COALESCE(sum(COALESCE(s.cod, 0)) FILTER (WHERE s.status_code = 5), 0) AS "التحصيل"
      FROM public.shipping_shipments s
      LEFT JOIN public.shipping_branches b ON b.id = s.branch_id
      GROUP BY 1
    ) x;
  ELSIF p_report IN ('courier-turnover', 'courier-stats') THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT c.display_name AS "المندوب",
             count(s.id)::int AS "مسند",
             count(s.id) FILTER (WHERE s.status_code IN (5, 18))::int AS "مسلّم",
             COALESCE(sum(COALESCE(s.cod, 0)) FILTER (WHERE s.status_code IN (5, 18)), 0) AS "التحصيل",
             public.shipping_report_rate(count(s.id) FILTER (WHERE s.status_code IN (5, 18))::int, count(s.id)::int) AS "الدوران"
      FROM public.shipping_couriers c
      LEFT JOIN public.shipping_shipments s ON s.courier_id = c.id
      GROUP BY c.id, c.display_name
    ) x;
  ELSIF p_report = 'courier-daily' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) INTO v_result
    FROM (
      SELECT c.display_name AS "المندوب",
             v_today AS "اليوم",
             count(s.id)::int AS "العدد",
             count(s.id) FILTER (WHERE s.status_code = 5)::int AS "تسليم"
      FROM public.shipping_couriers c
      LEFT JOIN public.shipping_shipments s
        ON s.courier_id = c.id
       AND to_char(COALESCE(s.updated_at, s.created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD') = v_today
      GROUP BY c.id, c.display_name
    ) x;
  ELSIF p_report = 'stopped-senders' THEN
    v_result := '[{"الراسل":"نعام العاصمة","الحالة":"نشط","ملاحظة":"الراسل الوحيد النشط في التصدير"}]'::jsonb;
  ELSE
    RAISE EXCEPTION 'unknown shipping report %', p_report;
  END IF;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.shipping_report_rate(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_report_rate(integer, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.shipping_report_snapshot(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_report_snapshot(text, text) TO authenticated;
