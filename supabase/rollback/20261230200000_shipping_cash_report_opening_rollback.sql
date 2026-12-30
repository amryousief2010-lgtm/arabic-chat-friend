CREATE OR REPLACE FUNCTION public.shipping_cash_report()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shipping numeric;
  v_returns numeric;
  v_exchange numeric;
  v_overweight numeric;
  v_extra numeric;
  v_other numeric;
  v_commissions numeric;
  v_expenses numeric;
  v_revenue numeric;
BEGIN
  IF NOT public.shipping_staff_access() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT
    coalesce(sum(shipping_cost) FILTER (WHERE op_type = 'تكلفة التوصيل'), 0),
    coalesce(sum(shipping_cost) FILTER (WHERE op_type = 'تكلفة الارتجاع'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'تسليم جزئي أو استبدال'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'تكلفة وزن زائد'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'فاتورة خدمات اضافية'), 0),
    coalesce(sum(amount) FILTER (WHERE op_type IN ('ايرادات اخرى', 'نسبة تحصيل', 'رسوم المتجر الإلكتروني')), 0),
    coalesce(sum(amount) FILTER (WHERE op_type = 'عمولات مناديب'), 0),
    coalesce(sum(amount) FILTER (WHERE public.shipping_is_expense_op(op_type, source_dataset)), 0)
  INTO v_shipping, v_returns, v_exchange, v_overweight, v_extra, v_other, v_commissions, v_expenses
  FROM public.shipping_fin_ops
  WHERE reverse_of IS NULL;

  v_revenue := v_shipping + v_returns + v_exchange + v_overweight + v_extra + v_other;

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
    'net_profit', v_revenue - v_expenses
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_cash_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_cash_report() TO authenticated, service_role;
