-- Revert the branch-only shipping finance scope.
-- shipping_clerk keeps read access to every shipping safe, transaction,
-- and collection report. Write and reverse-entry stay blocked.
-- Apply on rehearsal only.

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_safes;
CREATE POLICY shipping_accounts_read ON public.shipping_safes
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_fin_ops;
CREATE POLICY shipping_accounts_read ON public.shipping_fin_ops
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_collection_reports;
CREATE POLICY shipping_accounts_read ON public.shipping_collection_reports
  FOR SELECT TO authenticated
  USING ((SELECT public.shipping_staff_access()));

DROP POLICY IF EXISTS shipping_accounts_read ON public.shipping_cash_totals;
CREATE POLICY shipping_accounts_read ON public.shipping_cash_totals
  FOR SELECT TO authenticated
  USING (public.shipping_staff_access());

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

CREATE OR REPLACE FUNCTION public.shipping_list_expenses(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 200));
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_total integer;
  v_rows jsonb;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.shipping_fin_ops
  WHERE public.shipping_is_expense_op(op_type, source_dataset);

  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC, x.id DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT id, op_type, amount, expense_branch, notes, created_at, blank_source, waybill
    FROM public.shipping_fin_ops
    WHERE public.shipping_is_expense_op(op_type, source_dataset)
    ORDER BY created_at DESC, id DESC
    LIMIT v_limit OFFSET v_offset
  ) x;

  RETURN jsonb_build_object('total', v_total, 'rows', v_rows);
END;
$$;

DROP FUNCTION IF EXISTS public.shipping_fin_op_in_clerk_scope(text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.shipping_collection_in_clerk_scope(text);
DROP FUNCTION IF EXISTS public.shipping_safe_in_clerk_scope(text);
DROP FUNCTION IF EXISTS public.shipping_clerk_scoped_codes();
DROP FUNCTION IF EXISTS public.shipping_clerk_outside_codes();
DROP FUNCTION IF EXISTS public.shipping_clerk_scoped_courier_names();
DROP FUNCTION IF EXISTS public.shipping_clerk_accounts_limited();
DROP FUNCTION IF EXISTS public.shipping_clerk_branch_name();
