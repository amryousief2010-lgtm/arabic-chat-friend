-- Round 32: deny shipping clerks on remaining non-shipping definer functions that returned data.
-- Apply on rehearsal only. No production apply.

CREATE OR REPLACE FUNCTION public._product_activation_blockers(p_product_id uuid, p_category text, p_barcode text, p_barcode_pending boolean, p_cost numeric, p_pack numeric)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT public._product_activation_blockers(p_product_id, p_category, p_barcode, p_barcode_pending, p_cost, p_pack,
        (SELECT internal_code FROM public.products WHERE id = p_product_id))) END
$function$;

CREATE OR REPLACE FUNCTION public._product_activation_blockers(p_product_id uuid, p_category text, p_barcode text, p_barcode_pending boolean, p_cost numeric, p_pack numeric, p_internal_code text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_b text[] := ARRAY[]::text[]; v_stock numeric;
BEGIN
  PERFORM public.deny_shipping_clerk();
  IF NULLIF(btrim(COALESCE(p_barcode, '')), '') IS NULL THEN
    IF NOT COALESCE(p_barcode_pending, false) AND NULLIF(btrim(COALESCE(p_internal_code, '')), '') IS NULL THEN
      v_b := v_b || 'لا يوجد باركود الشركة ولا «الكود تحت التسجيل» ولا كود داخلي'::text;
    END IF;
  ELSIF btrim(p_barcode) !~ '^622400320[0-9]{4}$' THEN
    v_b := v_b || 'باركود الشركة لازم يكون 13 رقم ويبدأ بـ 622400320'::text;
  END IF;
  IF COALESCE(p_cost, 0) <= 0 THEN v_b := v_b || 'تكلفة المنتج غير مسجلة'::text; END IF;
  IF COALESCE(p_pack, 0) <= 0 THEN v_b := v_b || 'وزن العبوة غير مسجل'::text; END IF;
  IF btrim(COALESCE(p_category, '')) = 'لحوم مصنعة'
     AND COALESCE(array_length(public.product_meat_factory_items(p_product_id), 1), 0) = 0 THEN
    v_b := v_b || 'المنتج غير مربوط بصنف تام في مصنع اللحوم'::text;
  END IF;
  SELECT COALESCE(SUM(stock), 0) INTO v_stock FROM public.inventory_items WHERE product_id = p_product_id AND stock > 0;
  IF v_stock <= 0 THEN v_b := v_b || 'رصيد المنتج صفر في كل المخازن'::text; END IF;
  RETURN v_b;
END $function$;

CREATE OR REPLACE FUNCTION public.ai_asst_moderator_matches(_query text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  q text := public.ai_asst_norm_ar(coalesce(_query, ''));
BEGIN
  PERFORM public.deny_shipping_clerk();
  IF q = '' THEN
    RETURN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id, 'user_id', m.user_id, 'slug', m.slug,
        'display_name', m.display_name, 'canonical_name', m.canonical_name
      ) ORDER BY m.sort_order NULLS LAST, m.display_name, m.slug)
      FROM public.cm_moderators m
      WHERE coalesce(m.is_active, true)
    ), '[]'::jsonb);
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', x.id, 'user_id', x.user_id, 'slug', x.slug,
      'display_name', x.display_name, 'canonical_name', x.canonical_name
    ) ORDER BY x.is_active DESC, x.sort_order NULLS LAST, x.display_name, x.slug)
    FROM (
      SELECT DISTINCT m.id, m.user_id, m.slug, m.display_name, m.canonical_name, m.is_active, m.sort_order
      FROM public.cm_moderators m
      LEFT JOIN public.cm_moderator_aliases a ON a.moderator_id = m.id
      WHERE public.ai_asst_norm_ar(m.display_name) = q
         OR public.ai_asst_norm_ar(m.canonical_name) = q
         OR public.ai_asst_norm_ar(m.slug) = q
         OR public.ai_asst_norm_ar(coalesce(a.alias, '')) = q
         OR public.ai_asst_norm_ar(m.display_name) LIKE '%' || q || '%'
         OR public.ai_asst_norm_ar(m.canonical_name) LIKE '%' || q || '%'
         OR public.ai_asst_norm_ar(coalesce(a.alias, '')) LIKE '%' || q || '%'
    ) x
  ), '[]'::jsonb);
END
$function$;

CREATE OR REPLACE FUNCTION public.ai_asst_resolve_moderators(_query text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  matches jsonb;
  n int;
  q text := btrim(coalesce(_query, ''));
BEGIN
  PERFORM public.deny_shipping_clerk();
  matches := public.ai_asst_moderator_matches(NULLIF(q, ''));
  n := coalesce(jsonb_array_length(matches), 0);
  IF q <> '' AND n = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'query', q,
      'hint', 'لا يوجد مودريتور بهذا الاسم');
  END IF;
  IF q <> '' AND n > 1 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ambiguous', 'query', q,
      'candidates', matches,
      'hint', 'في أكثر من مودريتور بنفس الاسم. حدّدي الاسم بدقة');
  END IF;
  RETURN jsonb_build_object('ok', true, 'matches', matches, 'all_active', q = '');
END
$function$;

CREATE OR REPLACE FUNCTION public.get_production_dashboard(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_today date := current_date;
  v_month_start date := date_trunc('month', current_date)::date;
  v_year_start date := date_trunc('year', current_date)::date;
  v_from date := COALESCE(p_from, v_year_start);
  v_to date := COALESCE(p_to, v_today);
  v_eggs_today int; v_eggs_month int; v_eggs_year int; v_eggs_range int;
  v_chicks_today int; v_chicks_month int; v_chicks_year int; v_chicks_range int;
  v_sold_today int; v_sold_month int; v_sold_year int; v_sold_range int;
  v_rev_month numeric; v_rev_year numeric; v_rev_range numeric;
  v_daily jsonb;
BEGIN
  PERFORM public.deny_shipping_clerk();
  SELECT
    COALESCE(SUM(CASE WHEN production_date = v_today THEN egg_count END),0),
    COALESCE(SUM(CASE WHEN production_date >= v_month_start THEN egg_count END),0),
    COALESCE(SUM(CASE WHEN production_date >= v_year_start THEN egg_count END),0),
    COALESCE(SUM(CASE WHEN production_date BETWEEN v_from AND v_to THEN egg_count END),0)
  INTO v_eggs_today, v_eggs_month, v_eggs_year, v_eggs_range
  FROM farm_egg_production WHERE production_date >= LEAST(v_year_start, v_from);

  SELECT
    COALESCE(SUM(CASE WHEN exit_date = v_today THEN hatched_chicks END),0),
    COALESCE(SUM(CASE WHEN exit_date >= v_month_start THEN hatched_chicks END),0),
    COALESCE(SUM(CASE WHEN exit_date >= v_year_start THEN hatched_chicks END),0),
    COALESCE(SUM(CASE WHEN exit_date BETWEEN v_from AND v_to THEN hatched_chicks END),0)
  INTO v_chicks_today, v_chicks_month, v_chicks_year, v_chicks_range
  FROM hatch_batches WHERE exit_date IS NOT NULL AND exit_date >= LEAST(v_year_start, v_from);

  SELECT
    COALESCE(SUM(CASE WHEN movement_date = v_today THEN sold END),0),
    COALESCE(SUM(CASE WHEN movement_date >= v_month_start THEN sold END),0),
    COALESCE(SUM(CASE WHEN movement_date >= v_year_start THEN sold END),0),
    COALESCE(SUM(CASE WHEN movement_date BETWEEN v_from AND v_to THEN sold END),0),
    COALESCE(SUM(CASE WHEN movement_date >= v_month_start THEN sold * unit_price END),0),
    COALESCE(SUM(CASE WHEN movement_date >= v_year_start THEN sold * unit_price END),0),
    COALESCE(SUM(CASE WHEN movement_date BETWEEN v_from AND v_to THEN sold * unit_price END),0)
  INTO v_sold_today, v_sold_month, v_sold_year, v_sold_range, v_rev_month, v_rev_year, v_rev_range
  FROM chick_movements WHERE movement_date >= LEAST(v_year_start, v_from);

  WITH days AS (
    SELECT generate_series(v_month_start, v_today, '1 day'::interval)::date AS d
  ),
  c AS (
    SELECT exit_date AS d, SUM(hatched_chicks)::int AS chicks
    FROM hatch_batches WHERE exit_date BETWEEN v_month_start AND v_today GROUP BY exit_date
  ),
  s AS (
    SELECT movement_date AS d, SUM(sold)::int AS sold, SUM(sold * unit_price)::numeric AS revenue
    FROM chick_movements WHERE movement_date BETWEEN v_month_start AND v_today GROUP BY movement_date
  ),
  e AS (
    SELECT production_date AS d, SUM(egg_count)::int AS eggs
    FROM farm_egg_production WHERE production_date BETWEEN v_month_start AND v_today GROUP BY production_date
  )
  SELECT jsonb_agg(jsonb_build_object(
    'date', to_char(days.d, 'YYYY-MM-DD'),
    'eggs', COALESCE(e.eggs,0),
    'chicks', COALESCE(c.chicks,0),
    'sold', COALESCE(s.sold,0),
    'revenue', COALESCE(s.revenue,0)
  ) ORDER BY days.d)
  INTO v_daily
  FROM days LEFT JOIN c ON c.d = days.d LEFT JOIN s ON s.d = days.d LEFT JOIN e ON e.d = days.d;

  RETURN jsonb_build_object(
    'eggs', jsonb_build_object('today', v_eggs_today, 'month', v_eggs_month, 'year', v_eggs_year, 'range', v_eggs_range),
    'chicks', jsonb_build_object('today', v_chicks_today, 'month', v_chicks_month, 'year', v_chicks_year, 'range', v_chicks_range),
    'sales', jsonb_build_object('sold_today', v_sold_today, 'sold_month', v_sold_month, 'sold_year', v_sold_year, 'sold_range', v_sold_range,
                                'revenue_month', v_rev_month, 'revenue_year', v_rev_year, 'revenue_range', v_rev_range),
    'daily', COALESCE(v_daily, '[]'::jsonb),
    'range', jsonb_build_object('from', to_char(v_from,'YYYY-MM-DD'), 'to', to_char(v_to,'YYYY-MM-DD'))
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_slaughterhouse_summary(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_birds_received int := 0;
  v_total_dead_on_arrival int := 0;
  v_total_birds_slaughtered int := 0;
  v_total_pre_slaughter_dead int := 0;
  v_total_rejected int := 0;

  v_period_birds_slaughtered int := 0;
  v_period_live_weight numeric := 0;
  v_period_meat numeric := 0;
  v_period_cost numeric := 0;

  v_outputs jsonb := '[]'::jsonb;
BEGIN
  PERFORM public.deny_shipping_clerk();
  -- Lifetime totals (for the standing balance)
  SELECT COALESCE(SUM(bird_count),0), COALESCE(SUM(dead_on_arrival),0)
    INTO v_total_birds_received, v_total_dead_on_arrival
  FROM public.slaughter_live_receipts;

  SELECT COALESCE(SUM(birds_slaughtered),0),
         COALESCE(SUM(pre_slaughter_dead),0),
         COALESCE(SUM(rejected_birds),0)
    INTO v_total_birds_slaughtered, v_total_pre_slaughter_dead, v_total_rejected
  FROM public.slaughter_batches
  WHERE status <> 'cancelled';

  -- Period stats
  SELECT COALESCE(SUM(birds_slaughtered),0),
         COALESCE(SUM(total_live_weight_kg),0),
         COALESCE(SUM(total_meat_kg),0)
    INTO v_period_birds_slaughtered, v_period_live_weight, v_period_meat
  FROM public.slaughter_batches
  WHERE status <> 'cancelled'
    AND (p_from IS NULL OR slaughter_date >= p_from)
    AND (p_to   IS NULL OR slaughter_date <= p_to);

  -- Period cost (from outputs)
  SELECT COALESCE(SUM(o.total_cost),0)
    INTO v_period_cost
  FROM public.slaughter_batch_outputs o
  JOIN public.slaughter_batches b ON b.id = o.batch_id
  WHERE b.status <> 'cancelled'
    AND (p_from IS NULL OR b.slaughter_date >= p_from)
    AND (p_to   IS NULL OR b.slaughter_date <= p_to);

  -- Outputs breakdown for period
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_outputs FROM (
    SELECT
      o.cut_name_ar AS cut_name,
      SUM(o.actual_weight_kg) AS total_kg,
      SUM(o.package_count)    AS total_packages,
      SUM(o.total_cost)       AS total_cost
    FROM public.slaughter_batch_outputs o
    JOIN public.slaughter_batches b ON b.id = o.batch_id
    WHERE b.status <> 'cancelled'
      AND (p_from IS NULL OR b.slaughter_date >= p_from)
      AND (p_to   IS NULL OR b.slaughter_date <= p_to)
    GROUP BY o.cut_name_ar
    ORDER BY SUM(o.actual_weight_kg) DESC
  ) t;

  RETURN jsonb_build_object(
    'live_balance', GREATEST(
      v_total_birds_received
      - v_total_dead_on_arrival
      - v_total_birds_slaughtered
      - v_total_pre_slaughter_dead
      - v_total_rejected, 0
    ),
    'lifetime', jsonb_build_object(
      'received', v_total_birds_received,
      'dead_on_arrival', v_total_dead_on_arrival,
      'slaughtered', v_total_birds_slaughtered,
      'pre_slaughter_dead', v_total_pre_slaughter_dead,
      'rejected', v_total_rejected
    ),
    'period', jsonb_build_object(
      'from', p_from,
      'to', p_to,
      'birds_slaughtered', v_period_birds_slaughtered,
      'live_weight_kg',  v_period_live_weight,
      'meat_kg',         v_period_meat,
      'total_cost',      v_period_cost,
      'avg_yield_pct',   CASE WHEN v_period_live_weight > 0
                              THEN (v_period_meat / v_period_live_weight) * 100
                              ELSE 0 END,
      'outputs_breakdown', v_outputs
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_chicksales_by_batch(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS TABLE(batch_ref text, sales_count bigint, total_chicks numeric, total_amount numeric, approved_amount numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT COALESCE(m.source_ref,'(بدون مرجع)') AS batch_ref,
    COUNT(*) AS sales_count,
    SUM(m.units_count) AS total_chicks,
    SUM(m.amount) AS total_amount,
    SUM(m.amount) FILTER (WHERE m.status='approved') AS approved_amount
  FROM public.lab_treasury_movements m
  WHERE m.income_category='chick_sales'
    AND (p_from IS NULL OR m.movement_date >= p_from)
    AND (p_to IS NULL OR m.movement_date <= p_to)
    AND m.status <> 'rejected'
  GROUP BY 1 ORDER BY total_amount DESC NULLS LAST
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_chicksales_by_customer(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS TABLE(customer_name text, sales_count bigint, total_chicks numeric, total_amount numeric, approved_amount numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT COALESCE(m.customer_name,'(بدون اسم)') AS customer_name,
    COUNT(*) AS sales_count,
    SUM(m.units_count) AS total_chicks,
    SUM(m.amount) AS total_amount,
    SUM(m.amount) FILTER (WHERE m.status='approved') AS approved_amount
  FROM public.lab_treasury_movements m
  WHERE m.income_category='chick_sales'
    AND (p_from IS NULL OR m.movement_date >= p_from)
    AND (p_to IS NULL OR m.movement_date <= p_to)
    AND m.status <> 'rejected'
  GROUP BY 1 ORDER BY total_amount DESC NULLS LAST
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_daily_report(p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  opening numeric;
  income_total numeric;
  expense_total numeric;
  pending_count int;
  rejected_count int;
  by_method jsonb;
  closing numeric;
BEGIN
  PERFORM public.deny_shipping_clerk();
  SELECT COALESCE(SUM(
    CASE WHEN movement_type = 'income' AND status = 'approved' THEN amount
         WHEN movement_type = 'expense' AND status = 'approved' THEN -amount
         ELSE 0 END), 0)
  INTO opening
  FROM public.lab_treasury_movements
  WHERE movement_date < p_date;

  SELECT
    COALESCE(SUM(CASE WHEN movement_type='income' AND status='approved' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN movement_type='expense' AND status='approved' THEN amount ELSE 0 END), 0),
    COUNT(*) FILTER (WHERE status='pending'),
    COUNT(*) FILTER (WHERE status='rejected')
  INTO income_total, expense_total, pending_count, rejected_count
  FROM public.lab_treasury_movements
  WHERE movement_date = p_date;

  closing := opening + income_total - expense_total;

  SELECT jsonb_object_agg(payment_method, balance_approved)
  INTO by_method
  FROM (
    SELECT payment_method,
      COALESCE(SUM(
        CASE WHEN movement_type='income' AND status='approved' AND movement_date <= p_date THEN amount
             WHEN movement_type='expense' AND status='approved' AND movement_date <= p_date THEN -amount
             ELSE 0 END), 0) AS balance_approved
    FROM public.lab_treasury_movements
    GROUP BY payment_method
  ) t;

  RETURN jsonb_build_object(
    'date', p_date,
    'opening_balance', opening,
    'income_total', income_total,
    'expense_total', expense_total,
    'net_movement', income_total - expense_total,
    'closing_balance', closing,
    'pending_count', pending_count,
    'rejected_count', rejected_count,
    'by_method', COALESCE(by_method, '{}'::jsonb)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_hatching_by_batch(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS TABLE(batch_ref text, customer_name text, movements_count bigint, total_amount numeric, approved_amount numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT COALESCE(m.source_ref,'(بدون مرجع)') AS batch_ref,
    COALESCE(m.customer_name,'(بدون اسم)') AS customer_name,
    COUNT(*) AS movements_count,
    SUM(m.amount) AS total_amount,
    SUM(m.amount) FILTER (WHERE m.status='approved') AS approved_amount
  FROM public.lab_treasury_movements m
  WHERE m.income_category='hatching'
    AND (p_from IS NULL OR m.movement_date >= p_from)
    AND (p_to IS NULL OR m.movement_date <= p_to)
    AND m.status <> 'rejected'
  GROUP BY 1,2 ORDER BY total_amount DESC NULLS LAST
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_hatching_by_customer(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS TABLE(customer_name text, movements_count bigint, total_amount numeric, approved_amount numeric, pending_amount numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT COALESCE(customer_name,'(بدون اسم)') AS customer_name,
    COUNT(*) AS movements_count,
    SUM(amount) AS total_amount,
    SUM(amount) FILTER (WHERE status='approved') AS approved_amount,
    SUM(amount) FILTER (WHERE status='pending') AS pending_amount
  FROM public.lab_treasury_movements
  WHERE income_category='hatching'
    AND (p_from IS NULL OR movement_date >= p_from)
    AND (p_to IS NULL OR movement_date <= p_to)
    AND status <> 'rejected'
  GROUP BY 1 ORDER BY total_amount DESC NULLS LAST
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;

CREATE OR REPLACE FUNCTION public.lab_treasury_net_operation(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT jsonb_build_object(
    'hatching_income', COALESCE(SUM(CASE WHEN income_category='hatching' AND status='approved' THEN amount END),0),
    'chick_sales_income', COALESCE(SUM(CASE WHEN income_category='chick_sales' AND status='approved' THEN amount END),0),
    'other_income', COALESCE(SUM(CASE WHEN income_category='other' AND status='approved' THEN amount END),0),
    'total_income', COALESCE(SUM(CASE WHEN movement_type='income' AND status='approved' THEN amount END),0),
    'total_expense', COALESCE(SUM(CASE WHEN movement_type='expense' AND status='approved' THEN amount END),0),
    'net_operation', COALESCE(SUM(CASE WHEN movement_type='income' AND status='approved' THEN amount
                                       WHEN movement_type='expense' AND status='approved' THEN -amount END),0),
    'pending_income', COALESCE(SUM(CASE WHEN movement_type='income' AND status='pending' THEN amount END),0),
    'pending_expense', COALESCE(SUM(CASE WHEN movement_type='expense' AND status='pending' THEN amount END),0)
  )
  FROM public.lab_treasury_movements
  WHERE (p_from IS NULL OR movement_date >= p_from)
    AND (p_to IS NULL OR movement_date <= p_to)) END
$function$;

CREATE OR REPLACE FUNCTION public.stock_report_totals(p_warehouse_id uuid)
 RETURNS TABLE(card_kg numeric, mirror_kg numeric, daily_report_kg numeric, reconciliation_kg numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT * FROM (
SELECT
    round(COALESCE((
      SELECT SUM(i.stock) FROM public.inventory_items i
       WHERE i.warehouse_id = p_warehouse_id AND COALESCE(i.is_active, true)
    ), 0), 3) AS card_kg,
    round(COALESCE((
      SELECT SUM(s.stock)
        FROM public.inventory_sublocation_items s
        JOIN public.warehouse_sublocations w ON w.id = s.sublocation_id
       WHERE w.warehouse_id = p_warehouse_id
         AND s.is_card_mirror
    ), 0), 3) AS mirror_kg,
    round(COALESCE((
      SELECT SUM(r.stock) FROM public.inventory_report_stock r
       WHERE r.warehouse_id = p_warehouse_id
    ), 0), 3) AS daily_report_kg,
    round(COALESCE((
      SELECT SUM(i.stock) FROM public.inventory_items i
       WHERE i.warehouse_id = p_warehouse_id AND COALESCE(i.is_active, true)
    ), 0), 3) AS reconciliation_kg
) clerk_guard WHERE public.deny_shipping_clerk()
$function$;
