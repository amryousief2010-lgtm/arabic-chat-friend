-- Cash report opening figures come from the imported Zodex cash report.
-- COC operations created after cutover are added on top. Idempotent.
-- No staging-data changes. No production apply from this change set.
-- Rollback: supabase/rollback/20261230200000_shipping_cash_report_opening_rollback.sql

CREATE OR REPLACE FUNCTION public.shipping_cash_report()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shipping numeric := 0;
  v_returns numeric := 0;
  v_exchange numeric := 0;
  v_overweight numeric := 0;
  v_extra numeric := 0;
  v_other numeric := 0;
  v_commissions numeric := 0;
  v_expenses numeric := 0;
  v_revenue numeric := 0;
  v_net numeric := 0;
  v_coc_shipping numeric := 0;
  v_coc_returns numeric := 0;
  v_coc_exchange numeric := 0;
  v_coc_overweight numeric := 0;
  v_coc_extra numeric := 0;
  v_coc_other numeric := 0;
  v_coc_commissions numeric := 0;
  v_coc_expenses numeric := 0;
  v_coc_revenue numeric := 0;
  v_coc_ops integer := 0;
  v_history boolean := false;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT
    coalesce(max(portal_total) FILTER (WHERE item = 'Shipping revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Returns revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Exchange revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Overweight revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Extra services revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Other revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Courier commissions (cash report)'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Total expenses'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Total revenue'), 0),
    coalesce(max(portal_total) FILTER (WHERE item = 'Net profit'), 0),
    count(*) FILTER (WHERE item = 'Total revenue') > 0
  INTO v_shipping, v_returns, v_exchange, v_overweight, v_extra, v_other,
       v_commissions, v_expenses, v_revenue, v_net, v_history
  FROM public.shipping_cash_totals;

  SELECT
    coalesce(sum(shipping_cost) FILTER (WHERE op_type = 'تكلفة التوصيل'), 0),
    coalesce(sum(shipping_cost) FILTER (WHERE op_type = 'تكلفة الارتجاع'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'تسليم جزئي أو استبدال'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'تكلفة وزن زائد'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'فاتورة خدمات اضافية'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type IN ('ايرادات اخرى', 'نسبة تحصيل', 'رسوم المتجر الإلكتروني')), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'عمولات مناديب'), 0),
    coalesce(sum(amount) FILTER (WHERE public.shipping_is_expense_op(op_type, source_dataset)), 0),
    count(*)
  INTO v_coc_shipping, v_coc_returns, v_coc_exchange, v_coc_overweight, v_coc_extra, v_coc_other,
       v_coc_commissions, v_coc_expenses, v_coc_ops
  FROM public.shipping_fin_ops
  WHERE zodex_op_id IS NULL;

  v_coc_revenue := v_coc_shipping + v_coc_returns + v_coc_exchange + v_coc_overweight + v_coc_extra + v_coc_other;

  IF NOT v_history THEN
    v_shipping := v_coc_shipping;
    v_returns := v_coc_returns;
    v_exchange := v_coc_exchange;
    v_overweight := v_coc_overweight;
    v_extra := v_coc_extra;
    v_other := v_coc_other;
    v_commissions := v_coc_commissions;
    v_expenses := v_coc_expenses;
    v_revenue := v_coc_revenue;
    v_net := v_revenue - v_expenses;
  ELSE
    v_shipping := v_shipping + v_coc_shipping;
    v_returns := v_returns + v_coc_returns;
    v_exchange := v_exchange + v_coc_exchange;
    v_overweight := v_overweight + v_coc_overweight;
    v_extra := v_extra + v_coc_extra;
    v_other := v_other + v_coc_other;
    v_commissions := v_commissions + v_coc_commissions;
    v_expenses := v_expenses + v_coc_expenses;
    v_revenue := v_revenue + v_coc_revenue;
    v_net := v_revenue - v_expenses;
  END IF;

  RETURN jsonb_build_object(
    'shipping', v_shipping,
    'returns', v_returns,
    'exchange', v_exchange,
    'overweight', v_overweight,
    'extra', v_extra,
    'other', v_other,
    'revenue', v_revenue,
    'commissions', v_commissions,
    'expenses', v_expenses,
    'net_profit', v_net,
    'history_source', CASE WHEN v_history THEN 'zodex_cash_report' ELSE 'coc_only' END,
    'coc_ops', v_coc_ops,
    'coc_revenue', v_coc_revenue,
    'coc_expenses', v_coc_expenses
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_cash_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_cash_report() TO authenticated, service_role;
