-- Phase 3 accounts fixes after the rehearsal import. Additive.
-- No production apply from this change set.
-- Rollback: supabase/rollback/20261230170000_shipping_accounts_phase3_fixes_rollback.sql

ALTER TABLE public.shipping_safes ADD COLUMN IF NOT EXISTS source_key text;
ALTER TABLE public.shipping_fin_ops ADD COLUMN IF NOT EXISTS blank_source boolean NOT NULL DEFAULT false;
ALTER TABLE public.shipping_collection_reports ADD COLUMN IF NOT EXISTS report_name text;

CREATE UNIQUE INDEX IF NOT EXISTS shipping_safes_source_key_uidx
  ON public.shipping_safes (source_key);

CREATE INDEX IF NOT EXISTS shipping_fin_ops_collection_idx
  ON public.shipping_fin_ops (collection_report_no);
CREATE INDEX IF NOT EXISTS shipping_fin_ops_supply_idx
  ON public.shipping_fin_ops (supply_report_no);
CREATE INDEX IF NOT EXISTS shipping_fin_ops_blank_source_idx
  ON public.shipping_fin_ops (blank_source)
  WHERE blank_source;
CREATE INDEX IF NOT EXISTS shipping_fin_ops_expense_source_idx
  ON public.shipping_fin_ops (source_dataset, created_at DESC);
CREATE INDEX IF NOT EXISTS shipping_collection_reports_name_idx
  ON public.shipping_collection_reports (report_name);

CREATE OR REPLACE FUNCTION public.shipping_parse_zodex_datetime(p_text text)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v text := btrim(coalesce(p_text, ''));
  v_wall timestamp;
BEGIN
  IF v = '' THEN
    RETURN NULL;
  END IF;
  BEGIN
    v_wall := to_timestamp(v, 'YYYY-MM-DD HH12:MI AM') AT TIME ZONE current_setting('TimeZone');
    RETURN v_wall AT TIME ZONE 'Africa/Cairo';
  EXCEPTION WHEN others THEN
    BEGIN
      RETURN v::timestamptz;
    EXCEPTION WHEN others THEN
      RETURN NULL;
    END;
  END;
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_parse_zodex_datetime(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_parse_zodex_datetime(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.shipping_is_expense_op(p_type text, p_dataset text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT coalesce(p_dataset, '') = 'expenses'
    OR EXISTS (
      SELECT 1 FROM public.shipping_fin_op_types t
      WHERE t.name = p_type AND t.nature = 'expense'
    )
    OR coalesce(p_type, '') LIKE 'مصروف%';
$$;
REVOKE ALL ON FUNCTION public.shipping_is_expense_op(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_is_expense_op(text, text) TO authenticated, service_role;

-- Keep one safe per blank membership code before the stable key is filled.
DELETE FROM public.shipping_safes s
WHERE s.member_code IS NULL
  AND s.id <> (
    SELECT s2.id
    FROM public.shipping_safes s2
    WHERE s2.kind = s.kind
      AND s2.display_name = s.display_name
      AND s2.member_code IS NULL
    ORDER BY s2.created_at, s2.id
    LIMIT 1
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.shipping_safe_transfers t
    WHERE t.from_safe_id = s.id OR t.to_safe_id = s.id
  );

UPDATE public.shipping_safes
SET source_key = kind || ':' || coalesce(nullif(btrim(member_code), ''), 'name:' || display_name)
WHERE source_key IS NULL;

CREATE OR REPLACE FUNCTION public.shipping_refresh_account_reports()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.shipping_supply_reports r
  SET row_cod = x.cod,
      row_shipping = x.shipping,
      row_net = x.cod - x.shipping - x.return_cost
  FROM (
    SELECT r2.id,
           coalesce(sum(o.amount), 0) AS cod,
           coalesce(sum(coalesce(o.shipping_cost, 0)), 0) AS shipping,
           coalesce(sum(
             CASE WHEN s.status_code = 8 THEN coalesce(s.return_fee, 0) ELSE 0 END
           ), 0) AS return_cost
    FROM public.shipping_supply_reports r2
    LEFT JOIN public.shipping_fin_ops o
      ON o.supply_report_no = r2.notes
     AND o.waybill IS NOT NULL
     AND o.op_type NOT IN ('كاش', 'فوري', 'تحويل بنكي', 'محفظة موبايل', 'شيك بنكي')
    LEFT JOIN public.shipping_shipments s ON s.waybill = o.waybill
    WHERE r2.notes IS NOT NULL
      AND (
        SELECT count(*) FROM public.shipping_supply_reports r3 WHERE r3.notes = r2.notes
      ) = 1
    GROUP BY r2.id
  ) x
  WHERE r.id = x.id;

  INSERT INTO public.shipping_supply_items (report_id, shipment_id, waybill, cod, shipping, return_cost, net)
  SELECT DISTINCT ON (r.id, o.waybill)
         r.id,
         s.id,
         o.waybill,
         o.amount,
         coalesce(o.shipping_cost, 0),
         CASE WHEN s.status_code = 8 THEN coalesce(s.return_fee, 0) ELSE 0 END,
         o.amount - coalesce(o.shipping_cost, 0)
           - CASE WHEN s.status_code = 8 THEN coalesce(s.return_fee, 0) ELSE 0 END
  FROM public.shipping_supply_reports r
  JOIN public.shipping_fin_ops o
    ON o.supply_report_no = r.notes
   AND o.waybill IS NOT NULL
   AND o.op_type NOT IN ('كاش', 'فوري', 'تحويل بنكي', 'محفظة موبايل', 'شيك بنكي')
  LEFT JOIN public.shipping_shipments s ON s.waybill = o.waybill
  WHERE r.notes IS NOT NULL
    AND (
      SELECT count(*) FROM public.shipping_supply_reports r2 WHERE r2.notes = r.notes
    ) = 1
  ORDER BY r.id, o.waybill, o.created_at, o.id
  ON CONFLICT (report_id, waybill) DO UPDATE SET
    shipment_id = EXCLUDED.shipment_id,
    cod = EXCLUDED.cod,
    shipping = EXCLUDED.shipping,
    return_cost = EXCLUDED.return_cost,
    net = EXCLUDED.net;

  INSERT INTO public.shipping_collection_items (report_id, shipment_id, waybill, cod, shipping, commission)
  SELECT DISTINCT ON (r.id, coalesce(o.waybill, o.zodex_op_id))
         r.id,
         s.id,
         coalesce(o.waybill, o.zodex_op_id),
         o.amount,
         coalesce(o.shipping_cost, 0),
         coalesce(o.commission, 0)
  FROM public.shipping_collection_reports r
  JOIN public.shipping_fin_ops o
    ON o.collection_report_no = r.report_name
  LEFT JOIN public.shipping_shipments s ON s.waybill = o.waybill
  WHERE r.report_name IS NOT NULL
    AND coalesce(o.waybill, o.zodex_op_id) IS NOT NULL
    AND (
      SELECT count(*) FROM public.shipping_collection_reports r2 WHERE r2.report_name = r.report_name
    ) = 1
  ORDER BY r.id, coalesce(o.waybill, o.zodex_op_id), o.created_at, o.id
  ON CONFLICT (report_id, waybill) DO UPDATE SET
    shipment_id = EXCLUDED.shipment_id,
    cod = EXCLUDED.cod,
    shipping = EXCLUDED.shipping,
    commission = EXCLUDED.commission;
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_refresh_account_reports() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_refresh_account_reports() TO service_role;

CREATE OR REPLACE FUNCTION public.shipping_import_accounts_from_staging()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ops integer := 0;
  v_supply integer := 0;
  v_collect integer := 0;
  v_safes integer := 0;
  v_cash integer := 0;
BEGIN
  INSERT INTO public.shipping_fin_ops (
    zodex_op_id, op_type, payment_method, amount, shipping_cost, commission,
    from_name, to_name, from_code, to_code, from_branch, to_branch, expense_branch, sender_branch,
    waybill, order_ref, area_name, confirmed, notes, supply_report_no, collection_report_no,
    blank_source, source_dataset, created_at
  )
  SELECT DISTINCT ON (COALESCE(payload->>'رقم', source_key))
    COALESCE(payload->>'رقم', source_key),
    COALESCE(payload->>'نوع العملية', 'مصروفات اخرى'),
    CASE WHEN payload->>'نوع العملية' IN ('كاش','فوري','تحويل بنكي','محفظة موبايل','شيك بنكي')
      THEN payload->>'نوع العملية' END,
    COALESCE(NULLIF(payload->>'قيمة','')::numeric, 0),
    NULLIF(payload->>'تكلفة الشحن','')::numeric,
    NULLIF(payload->>'العمولة','')::numeric,
    NULLIF(payload->>'من',''),
    NULLIF(payload->>'إلي',''),
    NULLIF(payload->>'كود التسويق من',''),
    NULLIF(payload->>'كود التسويق إلي',''),
    NULLIF(payload->>'فرع العضو من',''),
    NULLIF(payload->>'فرع العضو إلى',''),
    NULLIF(payload->>'فرع المصروف',''),
    NULLIF(payload->>'فرع الراسل',''),
    COALESCE(waybill, NULLIF(payload->>'رقم البوليصة','')),
    NULLIF(payload->>'رقم الطلب',''),
    NULLIF(payload->>'المنطقة',''),
    COALESCE(payload->>'التأكيد','') IN ('نعم','yes','true'),
    NULLIF(payload->>'الملاحظات',''),
    NULLIF(btrim(payload->>'تقارير التوريد النقدي'), ''),
    NULLIF(btrim(payload->>'تقرير التحصيل'), ''),
    ('blank_source_member' = ANY (flags)) OR NULLIF(btrim(payload->>'من'), '') IS NULL,
    dataset,
    COALESCE(public.shipping_parse_zodex_datetime(payload->>'تاريخ الأضافة'), now())
  FROM public.zodex_import_rows
  WHERE dataset IN ('fin_ops_from_215','fin_ops_to_215','expenses')
    AND COALESCE(payload->>'رقم', source_key) IS NOT NULL
  ORDER BY COALESCE(payload->>'رقم', source_key),
    CASE dataset WHEN 'fin_ops_from_215' THEN 1 WHEN 'fin_ops_to_215' THEN 2 ELSE 3 END,
    seq NULLS LAST, source_key
  ON CONFLICT (zodex_op_id) DO UPDATE SET
    op_type = EXCLUDED.op_type,
    payment_method = EXCLUDED.payment_method,
    amount = EXCLUDED.amount,
    shipping_cost = EXCLUDED.shipping_cost,
    commission = EXCLUDED.commission,
    from_name = EXCLUDED.from_name,
    to_name = EXCLUDED.to_name,
    from_code = EXCLUDED.from_code,
    to_code = EXCLUDED.to_code,
    from_branch = EXCLUDED.from_branch,
    to_branch = EXCLUDED.to_branch,
    expense_branch = EXCLUDED.expense_branch,
    sender_branch = EXCLUDED.sender_branch,
    waybill = EXCLUDED.waybill,
    order_ref = EXCLUDED.order_ref,
    area_name = EXCLUDED.area_name,
    confirmed = EXCLUDED.confirmed,
    notes = EXCLUDED.notes,
    supply_report_no = EXCLUDED.supply_report_no,
    collection_report_no = EXCLUDED.collection_report_no,
    blank_source = EXCLUDED.blank_source,
    source_dataset = EXCLUDED.source_dataset,
    created_at = EXCLUDED.created_at
  WHERE public.shipping_fin_ops.reverse_of IS NULL;
  GET DIAGNOSTICS v_ops = ROW_COUNT;

  INSERT INTO public.shipping_supply_reports (
    zodex_report_no, sender_name, admin_name, payment_method, bank_name, header_amount, confirmed, notes, created_at
  )
  SELECT DISTINCT ON (COALESCE(payload->>'رقم التقرير', source_key))
    COALESCE(payload->>'رقم التقرير', source_key),
    COALESCE(payload->>'الراسل', 'نعام العاصمة'),
    payload->>'الأدمن',
    payload->>'طرق الدفع',
    payload->>'اسم البنك',
    NULLIF(payload->>'مبلغ التقرير','')::numeric,
    COALESCE(payload->>'التأكيد','') <> '',
    payload->>'اسم التقرير',
    COALESCE(public.shipping_parse_zodex_datetime(payload->>'تاريخ الأضافة'), now())
  FROM public.zodex_import_rows
  WHERE dataset IN ('supply_reports_215','supply_reports_all')
    AND COALESCE(payload->>'الراسل','نعام العاصمة') = 'نعام العاصمة'
  ORDER BY COALESCE(payload->>'رقم التقرير', source_key),
    CASE dataset WHEN 'supply_reports_215' THEN 1 ELSE 2 END,
    seq NULLS LAST, source_key
  ON CONFLICT (zodex_report_no) DO UPDATE SET
    admin_name = EXCLUDED.admin_name,
    payment_method = EXCLUDED.payment_method,
    bank_name = EXCLUDED.bank_name,
    header_amount = EXCLUDED.header_amount,
    confirmed = EXCLUDED.confirmed,
    notes = EXCLUDED.notes,
    created_at = EXCLUDED.created_at;
  GET DIAGNOSTICS v_supply = ROW_COUNT;

  INSERT INTO public.shipping_collection_reports (
    zodex_report_no, report_name, courier_name, admin_name, total_cod, total_shipping, total_commission, notes, confirmed, created_at
  )
  SELECT DISTINCT ON (COALESCE(payload->>'مسلسل', source_key))
    COALESCE(payload->>'مسلسل', source_key),
    NULLIF(btrim(payload->>'اسم التقرير'), ''),
    payload->>'المندوب',
    payload->>'الأدمن',
    COALESCE(NULLIF(payload->>'الاجمالي','')::numeric, 0),
    COALESCE(NULLIF(payload->>'تكلفة الشحن','')::numeric, 0),
    COALESCE(NULLIF(payload->>'العمولة','')::numeric, 0),
    payload->>'الملاحظات',
    true,
    COALESCE(public.shipping_parse_zodex_datetime(payload->>'تاريخ الأضافة'), now())
  FROM public.zodex_import_rows
  WHERE dataset = 'collection_reports_all'
    AND COALESCE(payload->>'مسلسل', source_key) IS NOT NULL
  ORDER BY COALESCE(payload->>'مسلسل', source_key), seq NULLS LAST, source_key
  ON CONFLICT (zodex_report_no) DO UPDATE SET
    report_name = EXCLUDED.report_name,
    courier_name = EXCLUDED.courier_name,
    admin_name = EXCLUDED.admin_name,
    total_cod = EXCLUDED.total_cod,
    total_shipping = EXCLUDED.total_shipping,
    total_commission = EXCLUDED.total_commission,
    notes = EXCLUDED.notes,
    created_at = EXCLUDED.created_at;
  GET DIAGNOSTICS v_collect = ROW_COUNT;

  INSERT INTO public.shipping_safes (
    source_key, member_code, display_name, kind, branch_name, imported_balance, imported_advances, imported_commissions
  )
  SELECT DISTINCT ON ('courier:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)))
    'courier:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)),
    NULLIF(btrim(payload->>'كود العضوية'), ''),
    COALESCE(payload->>'الاسم', source_key),
    'courier',
    btrim(payload->>'فرع'),
    NULLIF(payload->>'الرصيد (شامل السلف)','')::numeric,
    NULLIF(payload->>'السلف','')::numeric,
    NULLIF(payload->>'العمولات','')::numeric
  FROM public.zodex_import_rows
  WHERE dataset = 'courier_balances'
  ORDER BY 'courier:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)),
    seq NULLS LAST, source_key
  ON CONFLICT (source_key) DO UPDATE SET
    member_code = EXCLUDED.member_code,
    imported_balance = EXCLUDED.imported_balance,
    imported_advances = EXCLUDED.imported_advances,
    imported_commissions = EXCLUDED.imported_commissions,
    display_name = EXCLUDED.display_name,
    branch_name = EXCLUDED.branch_name;

  INSERT INTO public.shipping_safes (
    source_key, member_code, display_name, kind, branch_name, imported_balance, imported_advances
  )
  SELECT DISTINCT ON ('manager:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)))
    'manager:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)),
    NULLIF(btrim(payload->>'كود العضوية'), ''),
    COALESCE(payload->>'الاسم', source_key),
    'manager',
    btrim(payload->>'فرع'),
    NULLIF(payload->>'الرصيد','')::numeric,
    NULLIF(payload->>'السلف','')::numeric
  FROM public.zodex_import_rows
  WHERE dataset = 'manager_balances'
  ORDER BY 'manager:' || coalesce(nullif(btrim(payload->>'كود العضوية'), ''), 'name:' || coalesce(payload->>'الاسم', source_key)),
    seq NULLS LAST, source_key
  ON CONFLICT (source_key) DO UPDATE SET
    member_code = EXCLUDED.member_code,
    imported_balance = EXCLUDED.imported_balance,
    imported_advances = EXCLUDED.imported_advances,
    display_name = EXCLUDED.display_name,
    branch_name = EXCLUDED.branch_name;
  GET DIAGNOSTICS v_safes = ROW_COUNT;

  INSERT INTO public.shipping_cash_totals (item, portal_total, exported_total, difference)
  SELECT DISTINCT ON (source_key)
         source_key,
         NULLIF(payload->>'portal_total_EGP','')::numeric,
         NULLIF(payload->>'exported_data_EGP','')::numeric,
         NULLIF(payload->>'difference','')::numeric
    FROM public.zodex_import_rows WHERE dataset = 'cash_totals'
  ORDER BY source_key, seq NULLS LAST
  ON CONFLICT (item) DO UPDATE SET
    portal_total = EXCLUDED.portal_total,
    exported_total = EXCLUDED.exported_total,
    difference = EXCLUDED.difference;
  GET DIAGNOSTICS v_cash = ROW_COUNT;

  INSERT INTO public.shipping_fin_review (flag, label, detail, amount)
  SELECT DISTINCT ON (flag)
         flag,
         COALESCE(detail, flag),
         detail,
         CASE flag
           WHEN 'fin_ops_blank_source_2074' THEN 2074
           WHEN 'cash_report_vs_supply_reports_12156' THEN 12156
           WHEN 'courier_commission_88472_vs_unpaid_0' THEN 88472
           WHEN 'expenses_blank_source_10' THEN 10
         END
    FROM public.zodex_import_flags
   WHERE flag IN (
     'fin_ops_blank_source_2074',
     'cash_report_vs_supply_reports_12156',
     'courier_commission_88472_vs_unpaid_0',
     'expenses_blank_source_10'
   )
  ORDER BY flag
  ON CONFLICT (flag) DO UPDATE SET
    detail = EXCLUDED.detail,
    label = EXCLUDED.label,
    amount = EXCLUDED.amount;

  INSERT INTO public.shipping_fin_review (flag, label, detail, amount) VALUES
    ('fin_ops_blank_source_2074', 'عمليات بلا مصدر', 'تظهر للمراجعة ولا تُصحح تلقائيًا', 2074),
    ('cash_report_vs_supply_reports_12156', 'فرق تقرير الخزنة عن تقارير التوريد', 'فرق ظاهر للمحاسب محمد شعلة', 12156),
    ('courier_commission_88472_vs_unpaid_0', 'عمولة المناديب 88472 مقابل غير مدفوع 0', 'عمود العمولة لا يطابق غير المدفوع', 88472),
    ('expenses_blank_source_10', '10 مصروفات بلا مصدر وقيمتها صفر', '3,160 مصروف مقابل 3,150 في تقرير الخزنة', 10)
  ON CONFLICT (flag) DO UPDATE SET
    amount = EXCLUDED.amount,
    label = COALESCE(public.shipping_fin_review.label, EXCLUDED.label);

  PERFORM public.shipping_refresh_account_reports();

  RETURN jsonb_build_object(
    'ops_upserted', v_ops,
    'supply_upserted', v_supply,
    'collection_upserted', v_collect,
    'safes_upserted', v_safes,
    'cash_rows', v_cash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.shipping_import_accounts_from_staging() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipping_import_accounts_from_staging() TO service_role;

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
REVOKE ALL ON FUNCTION public.shipping_list_expenses(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_list_expenses(integer, integer) TO authenticated, service_role;

-- Repair rows already imported on rehearsal. Staging may be absent in CI.
DO $$
BEGIN
  IF to_regclass('public.zodex_import_rows') IS NULL THEN
    RETURN;
  END IF;
  PERFORM public.shipping_import_accounts_from_staging();
END $$;
