
-- T-22 (29-12-2026): المساعد الصوتي يقرأ قسم التارجت «جدول قبض الموديريتور» والقبض المتوقع لكل موديريتور،
-- وكمان التارجت الشهري وأقسام تانية مكانتش متاحة (المنتجات، صناديق العروض، الرسائل الداخلية، الإشعارات، طلبات التصحيح).
-- قراءة فقط: كل الدوال STABLE/IMMUTABLE ومفيهاش أي INSERT/UPDATE/DELETE. لا تقرأ hr_employees ولا catering_*.

-- نفس تطبيع src/constants/moderators.ts (normalizeAr).
CREATE OR REPLACE FUNCTION public.ai_asst_payroll_norm(_s text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT btrim(regexp_replace(translate(coalesce(_s, ''), 'أإآةى', 'اااهي'), '\s+', ' ', 'g'))
$$;

-- المسوقات وإعداداتها زي MODERATORS في src/constants/moderators.ts (إعداد الكود، مش hr_employees).
-- aliases متطبّعة: كل aliases آية بتبقى «ايه».
CREATE OR REPLACE FUNCTION public.ai_asst_payroll_girls(_year int, _month int)
RETURNS TABLE(ord int, payroll_key text, display_name text, base_salary numeric, aliases text[])
LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT v.ord, v.payroll_key, v.display_name, v.base_salary, v.aliases
  FROM (VALUES
    (1, 'اية',   'آية',   3000::numeric, ARRAY['ايه'],         NULL::date, NULL::date),
    (2, 'نورا',  'نورا',  2500::numeric, ARRAY['نورا','نوره'], NULL::date, NULL::date),
    (3, 'منال',  'هاجر',  2500::numeric, ARRAY['منال','هاجر'], NULL::date, NULL::date),
    (4, 'مريم',  'مريم',  2500::numeric, ARRAY['مريم','مريام'], DATE '2026-09-01', NULL::date),
    (5, 'سها',   'سها',   3000::numeric, ARRAY['سها'],         DATE '2026-10-01', NULL::date),
    (6, 'إيمان', 'إيمان', 2500::numeric, ARRAY['ايمان'],       DATE '2026-12-01', NULL::date)
  ) v(ord, payroll_key, display_name, base_salary, aliases, start_date, end_date)
  WHERE (v.start_date IS NULL OR make_date(_year, _month, 1) >= date_trunc('month', v.start_date)::date)
    AND (v.end_date IS NULL OR make_date(_year, _month, 1) <= date_trunc('month', v.end_date)::date)
  ORDER BY v.ord
$$;

-- matchesModeratorGroup(name, key)
CREATE OR REPLACE FUNCTION public.ai_asst_payroll_match(_name text, _key text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  WITH n AS (SELECT public.ai_asst_payroll_norm(_name) AS nm, public.ai_asst_payroll_norm(_key) AS kk),
  cfg AS (
    SELECT v.aliases FROM (VALUES
      (1, ARRAY['ايه']), (2, ARRAY['نورا','نوره']), (3, ARRAY['منال','هاجر']),
      (4, ARRAY['مريم','مريام']), (5, ARRAY['سها']), (6, ARRAY['ايمان'])
    ) v(ord, aliases), n
    WHERE EXISTS (SELECT 1 FROM unnest(v.aliases) a WHERE position(a IN n.kk) > 0)
    ORDER BY v.ord LIMIT 1
  )
  SELECT CASE WHEN coalesce(_name, '') = '' OR coalesce(_key, '') = '' THEN false
    ELSE EXISTS (
      SELECT 1 FROM n, unnest(coalesce((SELECT aliases FROM cfg), ARRAY[(SELECT kk FROM n)])) a
      WHERE a <> '' AND position(a IN n.nm) > 0)
  END
$$;

-- تصنيف أصناف القبض زي src/lib/payrollProductCategories.ts
CREATE OR REPLACE FUNCTION public.ai_asst_payroll_category(_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  WITH p AS (SELECT public.ai_asst_payroll_norm(_name) AS nm)
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM p, unnest(ARRAY['دبوس بالعظم','دبوس 6','فخده','فخذه','نعامه صندوق']) k
                 WHERE position(public.ai_asst_payroll_norm(k) IN p.nm) > 0) THEN 'bone'
    WHEN EXISTS (SELECT 1 FROM p, unnest(ARRAY['شاورما','شيش','كفته','سجق','برجر','طرب','حواشي','حواوشي','مفروم']) k
                 WHERE position(public.ai_asst_payroll_norm(k) IN p.nm) > 0) THEN 'processed'
    WHEN EXISTS (SELECT 1 FROM p, unnest(ARRAY['قطع','استيك','موزه','فراشه','قطعيه','تربيانكو','اسكالوب','رول','كباب']) k
                 WHERE position(public.ai_asst_payroll_norm(k) IN p.nm) > 0) THEN 'meat'
    ELSE NULL END
$$;

-- إخفاء أرقام التليفون في أي نص بيتعرض للمساعد.
CREATE OR REPLACE FUNCTION public.ai_asst_mask_phones(_s text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT regexp_replace(
    translate(coalesce(_s, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'),
    '(\+?\d[\d\s\-]{7,}\d)',
    '***',
    'g')
$$;

-- حساب «جدول قبض الموديريتور» لشهر معيّن بنفس منطق الصفحة:
-- ModeratorPayrollTable + useModeratorCategoryQty + fetchPayrollCarried + buildPayrollBaseRows + allocateProcessedCarry.
-- شهر معتمد وله لقطة: الأرقام من اللقطة المحفوظة زي الصفحة. غير كده حساب مباشر.
CREATE OR REPLACE FUNCTION public.ai_asst_payroll_rows(_year int, _month int)
RETURNS TABLE(
  ord int, payroll_key text, display_name text, source text,
  base numeric, proc_kg numeric, carried_proc_kg numeric, proc_bonus numeric,
  meat_kg numeric, meat_sales numeric, meat_tier text, meat_rate numeric, meat_bonus numeric,
  bone_kg numeric, bone_rate numeric, bone_bonus numeric,
  chick_count numeric, chick_bonus numeric, prev_bonus numeric, deductions numeric, total numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_closed boolean;
  v_has_snap boolean;
  v_base_setting numeric;
  v_bone_setting numeric;
  v_chick_rate numeric;
  v_base_default numeric;
  v_bone_default numeric;
  v_meat_price numeric;
  v_bone_price numeric;
  v_start timestamptz;
  v_end timestamptz;
  v_cutoff timestamptz;
  v_sel_idx int := _year * 12 + (_month - 1);
BEGIN
  SELECT c.approved_at INTO v_cutoff FROM public.payroll_month_closures c WHERE c.year = _year AND c.month = _month;
  v_closed := v_cutoff IS NOT NULL;
  SELECT EXISTS (SELECT 1 FROM public.payroll_month_snapshots s WHERE s.year = _year AND s.month = _month) INTO v_has_snap;

  IF v_closed AND v_has_snap THEN
    RETURN QUERY
    SELECT g.ord, g.payroll_key, g.display_name, 'snapshot'::text,
      coalesce(s.base_salary, 0)::numeric,
      coalesce(s.processed_qty, 0)::numeric,
      coalesce((s.processed_band_breakdown->>'carried_kg')::numeric, 0),
      coalesce(s.processed_bonus, 0)::numeric,
      coalesce(s.meat_qty, 0)::numeric,
      coalesce(s.meat_sales, 0)::numeric,
      s.meat_tier_label,
      coalesce(s.meat_rate, 0)::numeric,
      coalesce(s.meat_bonus, 0)::numeric,
      coalesce(s.bone_qty, 0)::numeric,
      coalesce(s.bone_rate, 0)::numeric,
      coalesce(s.bone_bonus, 0)::numeric,
      coalesce(s.chick_count, 0)::numeric,
      coalesce(s.chick_bonus, 0)::numeric,
      coalesce(s.prev_month_bonus, 0)::numeric,
      coalesce(s.deductions, 0)::numeric,
      coalesce(s.grand_total, 0)::numeric
    FROM public.ai_asst_payroll_girls(_year, _month) g
    LEFT JOIN public.payroll_month_snapshots s ON s.year = _year AND s.month = _month AND s.moderator_name = g.payroll_key
    ORDER BY g.ord;
    RETURN;
  END IF;

  SELECT coalesce((SELECT t.bonus_amount FROM public.target_bonus_settings t WHERE t.category = 'أساسي' AND t.tier = 1), 2500) INTO v_base_setting;
  SELECT coalesce((SELECT t.bonus_amount FROM public.target_bonus_settings t WHERE t.category = 'لحوم بالعظم/كجم' AND t.tier = 1), 3.5) INTO v_bone_setting;
  SELECT coalesce((SELECT t.bonus_amount FROM public.target_bonus_settings t WHERE t.category = 'كتاكيت' AND t.tier = 1), 50) INTO v_chick_rate;
  -- payrollDefaultForMonth: الشهر المعتمد (من غير لقطة) يفضل على 2500 / 3.5
  v_base_default := CASE WHEN v_closed THEN 2500 ELSE v_base_setting END;
  v_bone_default := CASE WHEN v_closed THEN 3.5 ELSE v_bone_setting END;

  SELECT p.meat_price, p.bone_meat_price INTO v_meat_price, v_bone_price
  FROM public.get_sales_kg_prices_for_month(_year, _month) p LIMIT 1;
  v_meat_price := coalesce(v_meat_price, 390);
  v_bone_price := coalesce(v_bone_price, 350);

  v_start := (make_timestamp(_year, _month, 1, 0, 0, 0) AT TIME ZONE 'Africa/Cairo');
  v_end := ((make_timestamp(_year, _month, 1, 0, 0, 0) + interval '1 month') AT TIME ZONE 'Africa/Cairo');

  RETURN QUERY
  WITH girls AS (SELECT * FROM public.ai_asst_payroll_girls(_year, _month)),
  mo AS (
    SELECT o.id, o.moderator, o.created_by
    FROM public.orders o
    WHERE o.status = 'delivered' AND o.created_at >= v_start AND o.created_at < v_end
      AND (v_cutoff IS NULL OR o.delivered_at IS NULL OR o.delivered_at <= v_cutoff)
  ),
  mo_girl AS (
    SELECT mo.id, (
      SELECT g.payroll_key FROM girls g
      WHERE public.ai_asst_payroll_match(coalesce(mo.moderator, ''), g.payroll_key)
         OR public.ai_asst_payroll_match(coalesce(pd.full_name, ''), g.payroll_key)
      ORDER BY g.ord LIMIT 1) AS girl
    FROM mo LEFT JOIN public.profile_directory pd ON pd.id = mo.created_by
  ),
  qty AS (
    SELECT mg.girl,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'meat'), 0)::numeric AS meat_kg,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'bone'), 0)::numeric AS bone_kg,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'processed'), 0)::numeric AS proc_kg
    FROM mo_girl mg JOIN public.order_items i ON i.order_id = mg.id
    WHERE mg.girl IS NOT NULL
    GROUP BY mg.girl
  ),
  chicks AS (
    SELECT g.payroll_key AS girl, coalesce(sum(c.chick_count), 0)::numeric AS chick_count
    FROM public.chick_orders c
    JOIN public.profile_directory pd ON pd.id = c.created_by
    JOIN girls g ON public.ai_asst_payroll_match(pd.full_name, g.payroll_key)
    WHERE c.status = 'delivered' AND c.updated_at >= v_start AND c.updated_at < v_end
      AND g.ord = (
        SELECT min(g2.ord) FROM girls g2 WHERE public.ai_asst_payroll_match(pd.full_name, g2.payroll_key))
    GROUP BY g.payroll_key
  ),
  cand AS (
    SELECT o.id, o.moderator, o.created_by, o.delivered_at, c.year AS oy, c.month AS om
    FROM public.payroll_month_closures c
    JOIN public.orders o ON o.status = 'delivered'
      AND o.created_at >= (make_timestamp(c.year, c.month, 1, 0, 0, 0) AT TIME ZONE 'Africa/Cairo')
      AND o.created_at < ((make_timestamp(c.year, c.month, 1, 0, 0, 0) + interval '1 month') AT TIME ZONE 'Africa/Cairo')
      AND o.delivered_at > c.approved_at
    WHERE c.year * 12 + c.month - 1 < v_sel_idx
  ),
  paid AS (
    SELECT c.*,
      (SELECT min(i) FROM generate_series(c.oy * 12 + c.om, v_sel_idx) i
        WHERE NOT EXISTS (SELECT 1 FROM public.payroll_month_closures x WHERE x.year * 12 + x.month - 1 = i)
           OR (SELECT x.approved_at FROM public.payroll_month_closures x WHERE x.year * 12 + x.month - 1 = i) > c.delivered_at) AS pay_idx
    FROM cand c
  ),
  car AS (
    SELECT p.id, (
      SELECT g.payroll_key FROM girls g
      WHERE public.ai_asst_payroll_match(coalesce(p.moderator, ''), g.payroll_key)
         OR public.ai_asst_payroll_match(coalesce(pd.full_name, ''), g.payroll_key)
      ORDER BY g.ord LIMIT 1) AS girl
    FROM paid p LEFT JOIN public.profile_directory pd ON pd.id = p.created_by
    WHERE p.pay_idx = v_sel_idx
  ),
  car_qty AS (
    SELECT car.girl,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'meat'), 0)::numeric AS meat_kg,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'bone'), 0)::numeric AS bone_kg,
      coalesce(sum(i.quantity) FILTER (WHERE public.ai_asst_payroll_category(i.product_name) = 'processed'), 0)::numeric AS proc_kg
    FROM car LEFT JOIN public.order_items i ON i.order_id = car.id
    WHERE car.girl IS NOT NULL
    GROUP BY car.id, car.girl
  ),
  car_girl AS (
    SELECT cq.girl, sum(cq.proc_kg) AS proc_kg, sum(cq.meat_kg) AS meat_kg, sum(cq.bone_kg) AS bone_kg
    FROM car_qty cq GROUP BY cq.girl
  ),
  base AS (
    SELECT g.ord, g.payroll_key, g.display_name,
      CASE WHEN g.base_salary IS NULL OR g.base_salary = 2500 THEN v_base_default ELSE g.base_salary END AS base,
      coalesce(q.meat_kg, 0) AS meat_kg, coalesce(q.bone_kg, 0) AS bone_kg, coalesce(q.proc_kg, 0) AS proc_kg,
      coalesce(cg.proc_kg, 0) AS carried_proc_kg,
      coalesce(ch.chick_count, 0) AS chick_count
    FROM girls g
    LEFT JOIN qty q ON q.girl = g.payroll_key
    LEFT JOIN car_girl cg ON cg.girl = g.payroll_key
    LEFT JOIN chicks ch ON ch.girl = g.payroll_key
  ),
  tiered AS (
    SELECT b.*,
      b.meat_kg * v_meat_price + b.bone_kg * v_bone_price AS meat_sales,
      (SELECT t.bonus_amount FROM public.target_bonus_settings t
        WHERE t.category = 'لحوم' AND b.meat_kg * v_meat_price + b.bone_kg * v_bone_price >= t.sales_amount
        ORDER BY t.tier DESC LIMIT 1) AS tier_rate,
      (SELECT t.tier FROM public.target_bonus_settings t
        WHERE t.category = 'لحوم' AND b.meat_kg * v_meat_price + b.bone_kg * v_bone_price >= t.sales_amount
        ORDER BY t.tier DESC LIMIT 1) AS tier_no
    FROM base b
  ),
  rated AS (
    SELECT t.*,
      ov.processed_bonus AS ov_proc, ov.meat_bonus AS ov_meat, ov.bone_bonus AS ov_bone,
      ov.meat_rate AS ov_meat_rate, ov.bone_rate AS ov_bone_rate, ov.deduction AS ov_ded,
      CASE WHEN t.tier_rate IS NULL THEN 0 ELSE coalesce(ov.meat_rate, t.tier_rate) END AS meat_rate_v,
      CASE WHEN t.tier_rate IS NULL THEN 0 ELSE coalesce(ov.bone_rate, v_bone_default) END AS bone_rate_v
    FROM tiered t
    LEFT JOIN public.payroll_bonus_overrides ov
      ON ov.moderator_name = t.payroll_key AND ov.year = _year AND ov.month = _month
  ),
  bonused AS (
    SELECT r.*,
      coalesce(r.ov_proc, public.moderator_kg_bonus(r.proc_kg)) AS proc_bonus_v,
      coalesce(r.ov_meat, CASE WHEN r.tier_rate IS NULL THEN 0 ELSE r.meat_rate_v * r.meat_kg END) AS meat_bonus_v,
      coalesce(r.ov_bone, CASE WHEN r.tier_rate IS NULL THEN 0 ELSE r.bone_rate_v * r.bone_kg END) AS bone_bonus_v,
      r.chick_count * v_chick_rate AS chick_bonus_v,
      coalesce(r.ov_ded, 0) AS deductions_v
    FROM rated r
  ),
  carry AS (
    SELECT b.payroll_key,
      coalesce(sum(
        CASE WHEN b.proc_kg > 0 AND public.moderator_kg_bonus(b.proc_kg) > 0
             THEN cq.proc_kg * public.moderator_kg_bonus(b.proc_kg) / b.proc_kg ELSE 0 END
        + CASE WHEN b.tier_rate IS NULL THEN 0 ELSE cq.meat_kg * b.meat_rate_v + cq.bone_kg * b.bone_rate_v END
      ), 0) AS prev_bonus
    FROM bonused b
    LEFT JOIN car_qty cq ON cq.girl = b.payroll_key
    GROUP BY b.payroll_key
  )
  SELECT b.ord, b.payroll_key, b.display_name, 'live'::text,
    b.base, b.proc_kg, b.carried_proc_kg, b.proc_bonus_v,
    b.meat_kg, b.meat_sales,
    CASE b.tier_no WHEN 1 THEN 'الأول' WHEN 2 THEN 'الثاني' WHEN 3 THEN 'الثالث' WHEN 4 THEN 'الرابع' WHEN 5 THEN 'الخامس' WHEN 6 THEN 'السادس' WHEN 7 THEN 'السابع' ELSE b.tier_no::text END,
    b.meat_rate_v, b.meat_bonus_v,
    b.bone_kg, b.bone_rate_v, b.bone_bonus_v,
    b.chick_count, b.chick_bonus_v, cy.prev_bonus, b.deductions_v,
    b.base + b.proc_bonus_v + b.meat_bonus_v + b.bone_bonus_v + b.chick_bonus_v - b.deductions_v + cy.prev_bonus
  FROM bonused b JOIN carry cy ON cy.payroll_key = b.payroll_key
  ORDER BY b.ord;
END
$$;

-- أداة المساعد: القبض المتوقع لكل موديريتور.
-- للدوال الخاصة بالمساعد فقط: المدير العام والتنفيذي ومدير المبيعات. لا يغيّر صلاحيات صفحات التطبيق.
CREATE OR REPLACE FUNCTION public.ai_tool_moderator_expected_pay(_year int DEFAULT NULL, _month int DEFAULT NULL, _moderator text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_year int;
  v_month int;
  v_manager boolean;
  v_filter text;
  v_rows jsonb;
  v_closed boolean;
  v_approved timestamptz;
  v_until date;
  v_total numeric;
  v_speech text;
  v_month_name text;
  v_names text[] := ARRAY['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  v_manager := coalesce(public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager','sales_manager']::public.app_role[]), false);
  IF NOT v_manager THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  v_year := coalesce(_year, extract(year FROM (now() AT TIME ZONE 'Africa/Cairo'))::int);
  v_month := coalesce(_month, extract(month FROM (now() AT TIME ZONE 'Africa/Cairo'))::int);
  IF v_month < 1 OR v_month > 12 OR v_year < 2020 OR v_year > 2100 THEN
    RETURN jsonb_build_object('error', 'bad_period');
  END IF;
  v_month_name := v_names[v_month];

  IF _moderator IS NOT NULL AND btrim(_moderator) <> '' THEN
    SELECT g.payroll_key INTO v_filter
    FROM public.ai_asst_payroll_girls(v_year, v_month) g
    WHERE public.ai_asst_payroll_match(_moderator, g.payroll_key)
       OR public.ai_asst_payroll_norm(_moderator) = public.ai_asst_payroll_norm(g.display_name)
    ORDER BY g.ord LIMIT 1;
    IF v_filter IS NULL THEN
      RETURN jsonb_build_object('error', 'not_found', 'message', 'الاسم مش موجود في جدول القبض للشهر ده');
    END IF;
  END IF;

  SELECT c.approved_at INTO v_approved FROM public.payroll_month_closures c WHERE c.year = v_year AND c.month = v_month;
  v_closed := v_approved IS NOT NULL;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'moderator', r.display_name,
      'payroll_key', r.payroll_key,
      'base_salary', round(r.base, 2),
      'processed_kg', round(r.proc_kg, 2),
      'carried_processed_kg', round(r.carried_proc_kg, 2),
      'processed_bonus', round(r.proc_bonus, 2),
      'meat_kg', round(r.meat_kg, 2),
      'meat_sales', round(r.meat_sales, 2),
      'meat_tier', r.meat_tier,
      'meat_bonus', round(r.meat_bonus, 2),
      'bone_kg', round(r.bone_kg, 2),
      'bone_bonus', round(r.bone_bonus, 2),
      'chick_count', round(r.chick_count, 2),
      'chick_bonus', round(r.chick_bonus, 2),
      'carried_bonus', round(r.prev_bonus, 2),
      'deductions', round(r.deductions, 2),
      'expected_pay', round(r.total, 2),
      'expected_pay_exact', r.total,
      'source', r.source
    ) ORDER BY r.ord), '[]'::jsonb),
    coalesce(sum(r.total), 0)
  INTO v_rows, v_total
  FROM public.ai_asst_payroll_rows(v_year, v_month) r
  WHERE v_filter IS NULL OR r.payroll_key = v_filter;

  SELECT max((o.created_at AT TIME ZONE 'Africa/Cairo')::date) INTO v_until
  FROM public.orders o
  WHERE o.status = 'delivered'
    AND o.created_at >= (make_timestamp(v_year, v_month, 1, 0, 0, 0) AT TIME ZONE 'Africa/Cairo')
    AND o.created_at < ((make_timestamp(v_year, v_month, 1, 0, 0, 0) + interval '1 month') AT TIME ZONE 'Africa/Cairo');

  SELECT string_agg(format('%s %s جنيه', x->>'moderator', trim(to_char((x->>'expected_pay')::numeric, 'FM999,999,990.00'))), '، ')
  INTO v_speech
  FROM jsonb_array_elements(v_rows) x;

  RETURN jsonb_build_object(
    'period', jsonb_build_object('year', v_year, 'month', v_month, 'label', v_month_name || ' ' || v_year,
      'from', to_char(make_date(v_year, v_month, 1), 'YYYY-MM-DD'),
      'to', to_char((make_date(v_year, v_month, 1) + interval '1 month - 1 day')::date, 'YYYY-MM-DD')),
    'currency', 'EGP',
    'page', 'جدول قبض الموديريتور في صفحة التارجت',
    'month_closed', v_closed,
    'approved_at', v_approved,
    'scope', CASE WHEN v_manager THEN 'all' ELSE 'self' END,
    'formula', 'إجمالي القبض = الأساسي + بونص المصنعات + بونص اللحوم + بونص العظم + بونص الكتاكيت + بونص المرحّل − الخصومات',
    'rows', v_rows,
    'total_expected_pay', round(v_total, 2),
    'data_until', v_until,
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', (SELECT coalesce(jsonb_agg(x->>'moderator'), '[]'::jsonb) FROM jsonb_array_elements(v_rows) x),
      'text', 'القبض المتوقع لشهر ' || v_month_name || ': ' || coalesce(v_speech, 'مفيش صفوف') || '.'
    ))
  );
END
$$;

-- التارجت الشهري مقابل المحقق (الأوردرات المسلّمة) زي أعلى صفحة التارجت.
CREATE OR REPLACE FUNCTION public.ai_tool_sales_targets(_year int DEFAULT NULL, _month int DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_year int;
  v_month int;
  v_manager boolean;
  v_cutoff timestamptz;
  v_start timestamptz;
  v_end timestamptz;
  v_rows jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  v_manager := coalesce(public.has_any_role(auth.uid(), ARRAY['general_manager','executive_manager','sales_manager']::public.app_role[]), false);
  IF NOT v_manager THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;

  v_year := coalesce(_year, extract(year FROM (now() AT TIME ZONE 'Africa/Cairo'))::int);
  v_month := coalesce(_month, extract(month FROM (now() AT TIME ZONE 'Africa/Cairo'))::int);
  SELECT c.approved_at INTO v_cutoff FROM public.payroll_month_closures c WHERE c.year = v_year AND c.month = v_month;
  v_start := (make_timestamp(v_year, v_month, 1, 0, 0, 0) AT TIME ZONE 'Africa/Cairo');
  v_end := ((make_timestamp(v_year, v_month, 1, 0, 0, 0) + interval '1 month') AT TIME ZONE 'Africa/Cairo');

  WITH mods AS (
    SELECT ur.user_id, pd.full_name
    FROM public.user_roles ur JOIN public.profile_directory pd ON pd.id = ur.user_id
    WHERE ur.role = 'sales_moderator'
  ),
  achieved AS (
    SELECT o.created_by, o.moderator, o.total
    FROM public.orders o
    WHERE o.status = 'delivered' AND o.created_at >= v_start AND o.created_at < v_end
      AND (v_cutoff IS NULL OR o.delivered_at IS NULL OR o.delivered_at <= v_cutoff)
  ),
  resolved AS (
    SELECT coalesce(
      CASE WHEN btrim(coalesce(a.moderator, '')) <> '' THEN (
        SELECT m.user_id FROM mods m
        WHERE position(public.ai_asst_payroll_norm(m.full_name) IN public.ai_asst_payroll_norm(a.moderator)) > 0
           OR position(public.ai_asst_payroll_norm(a.moderator) IN public.ai_asst_payroll_norm(m.full_name)) > 0
        LIMIT 1)
      ELSE a.created_by END,
      NULL) AS user_id,
      a.total
    FROM achieved a
  ),
  agg AS (
    SELECT user_id, sum(total) AS achieved FROM resolved WHERE user_id IS NOT NULL GROUP BY user_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'moderator', coalesce(pd.full_name, 'غير معروف'),
      'target_amount', t.target_amount,
      'achieved_amount', round(coalesce(ag.achieved, 0), 2),
      'achievement_pct', CASE WHEN t.target_amount > 0 THEN round(coalesce(ag.achieved, 0) / t.target_amount * 100, 1) ELSE NULL END
    ) ORDER BY pd.full_name), '[]'::jsonb)
  INTO v_rows
  FROM public.sales_targets t
  LEFT JOIN public.profile_directory pd ON pd.id = t.user_id
  LEFT JOIN agg ag ON ag.user_id = t.user_id
  WHERE t.year = v_year AND t.month = v_month;

  RETURN jsonb_build_object(
    'period', jsonb_build_object('year', v_year, 'month', v_month,
      'from', to_char(make_date(v_year, v_month, 1), 'YYYY-MM-DD'),
      'to', to_char((make_date(v_year, v_month, 1) + interval '1 month - 1 day')::date, 'YYYY-MM-DD')),
    'currency', 'EGP',
    'targets', v_rows,
    'scope', CASE WHEN v_manager THEN 'all' ELSE 'self' END
  );
END
$$;

-- المنتجات (/products): أعداد وأسعار، من غير بيانات عملاء.
CREATE OR REPLACE FUNCTION public.ai_tool_products_catalog()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT jsonb_build_object(
    'products_total', count(*),
    'active', count(*) FILTER (WHERE is_active),
    'inactive', count(*) FILTER (WHERE NOT is_active),
    'zero_stock', count(*) FILTER (WHERE coalesce(stock, 0) <= 0),
    'missing_barcode', count(*) FILTER (WHERE coalesce(barcode, '') = ''),
    'by_category', (SELECT coalesce(jsonb_agg(jsonb_build_object('category', coalesce(category, 'بدون تصنيف'), 'count', n) ORDER BY n DESC), '[]'::jsonb)
                    FROM (SELECT category, count(*) n FROM public.products GROUP BY category) c),
    'sample', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', name, 'price', price, 'stock', stock, 'unit', unit, 'active', is_active) ORDER BY name), '[]'::jsonb)
               FROM (SELECT name, price, stock, unit, is_active FROM public.products ORDER BY name LIMIT 25) s),
    'data_until', max((updated_at AT TIME ZONE 'Africa/Cairo')::date)
  ) INTO r FROM public.products;
  RETURN r;
END $$;

-- صناديق العروض (/offer-boxes)
CREATE OR REPLACE FUNCTION public.ai_tool_offer_boxes()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT jsonb_build_object(
    'offers_total', count(*),
    'active', count(*) FILTER (WHERE is_active),
    'inactive', count(*) FILTER (WHERE NOT is_active),
    'offers', coalesce(jsonb_agg(jsonb_build_object(
      'name', name, 'active', is_active, 'offer_price', offer_price, 'shipping_cost', shipping_cost,
      'starts_at', starts_at, 'expires_at', expires_at) ORDER BY is_active DESC, name), '[]'::jsonb),
    'data_until', max((updated_at AT TIME ZONE 'Africa/Cairo')::date)
  ) INTO r FROM public.offer_boxes;
  RETURN r;
END $$;

-- الرسائل الداخلية (/internal-messages): أعداد وعناوين بس، وأرقام التليفون متخفية. من غير نص الرسالة.
CREATE OR REPLACE FUNCTION public.ai_tool_internal_messages(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'messages', count(*),
    'requires_reply', count(*) FILTER (WHERE m.requires_reply),
    'unread_recipients', (SELECT count(*) FROM public.internal_message_recipients rr
                          JOIN public.internal_messages mm ON mm.id = rr.message_id
                          WHERE rr.read_at IS NULL AND NOT coalesce(mm.is_deleted, false)
                            AND (mm.created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t),
    'recent', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'subject', public.ai_asst_mask_phones(s.subject),
        'sender', pd.full_name,
        'priority', s.priority,
        'created', (s.created_at AT TIME ZONE 'Africa/Cairo')::date) ORDER BY s.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM public.internal_messages mm
            WHERE NOT coalesce(mm.is_deleted, false)
              AND (mm.created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t
            ORDER BY mm.created_at DESC LIMIT 8) s
      LEFT JOIN public.profile_directory pd ON pd.id = s.sender_id),
    'data_until', max((m.created_at AT TIME ZONE 'Africa/Cairo')::date)
  ) INTO r
  FROM public.internal_messages m
  WHERE NOT coalesce(m.is_deleted, false)
    AND (m.created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t;
  RETURN r;
END $$;

-- الإشعارات (/notifications): أعداد حسب النوع، من غير أرقام عملاء.
CREATE OR REPLACE FUNCTION public.ai_tool_notifications_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'notifications', count(*),
    'unread', count(*) FILTER (WHERE NOT coalesce(is_read, false)),
    'by_type', (SELECT coalesce(jsonb_agg(jsonb_build_object('type', coalesce(type, 'غير محدد'), 'count', n, 'unread', u) ORDER BY n DESC), '[]'::jsonb)
                FROM (SELECT type, count(*) n, count(*) FILTER (WHERE NOT coalesce(is_read, false)) u
                      FROM public.notifications
                      WHERE (created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t
                      GROUP BY type) z),
    'data_until', max((created_at AT TIME ZONE 'Africa/Cairo')::date)
  ) INTO r
  FROM public.notifications
  WHERE (created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t;
  RETURN r;
END $$;

-- طلبات التصحيح (/correction-requests)
CREATE OR REPLACE FUNCTION public.ai_tool_correction_requests(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'requests', count(*),
    'by_status', (SELECT coalesce(jsonb_object_agg(coalesce(status, 'غير محدد'), n), '{}'::jsonb)
                  FROM (SELECT status, count(*) n FROM public.correction_requests
                        WHERE (created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t GROUP BY status) s),
    'pending_now', (SELECT count(*) FROM public.correction_requests WHERE status IN ('pending', 'open', 'submitted')),
    'by_module', (SELECT coalesce(jsonb_agg(jsonb_build_object('module', coalesce(target_module, 'غير محدد'), 'count', n) ORDER BY n DESC), '[]'::jsonb)
                  FROM (SELECT target_module, count(*) n FROM public.correction_requests
                        WHERE (created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t GROUP BY target_module) m),
    'data_until', max((created_at AT TIME ZONE 'Africa/Cairo')::date)
  ) INTO r
  FROM public.correction_requests
  WHERE (created_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN f AND t;
  RETURN r;
END $$;

REVOKE ALL ON FUNCTION public.ai_asst_payroll_norm(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_asst_payroll_girls(int, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_asst_payroll_match(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_asst_payroll_category(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_asst_mask_phones(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_asst_payroll_rows(int, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_tool_moderator_expected_pay(int, int, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_sales_targets(int, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_products_catalog() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_offer_boxes() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_internal_messages(date, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_notifications_summary(date, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ai_tool_correction_requests(date, date) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.ai_tool_moderator_expected_pay(int, int, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_sales_targets(int, int) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_products_catalog() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_offer_boxes() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_internal_messages(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_notifications_summary(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_tool_correction_requests(date, date) TO authenticated, service_role;
