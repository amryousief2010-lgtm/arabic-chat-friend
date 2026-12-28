-- T-22 (29-12-2026): تسريع حساب «جدول قبض الموديريتور» اللي بيقراه المساعد (ai_asst_payroll_rows).
-- قبل التعديل: ~21 ثانية على الإنتاج لشهر ديسمبر 2026، وauthenticated statement_timeout = 20 ثانية فكان الطلب بيقع.
-- السبب: (1) اختيار البنت كان SubPlan مترابط بيتعاد تنفيذه لكل سطر صنف (~1.8ms للمرة × ~6500 سطر)،
--        (2) ai_asst_payroll_category كانت بتتحسب 3 مرات لكل سطر صنف.
-- التعديل: نفس المنطق بالحرف، بس اختيار البنت بـ LEFT JOIN LATERAL مرة واحدة لكل أوردر،
--        وتصنيف كل اسم صنف مرة واحدة في CTE، وMATERIALIZED للـ CTEs اللي بتتقري أكتر من مرة.
-- قراءة فقط: CREATE OR REPLACE لنفس الدالة بنفس التوقيع وSECURITY DEFINER وsearch_path. الصلاحيات والمنح وسياسات الصفحات ودوال الصفحة نفسها من غير تغيير.

CREATE OR REPLACE FUNCTION public.ai_asst_payroll_rows(_year integer, _month integer)
 RETURNS TABLE(ord integer, payroll_key text, display_name text, source text, base numeric, proc_kg numeric, carried_proc_kg numeric, proc_bonus numeric, meat_kg numeric, meat_sales numeric, meat_tier text, meat_rate numeric, meat_bonus numeric, bone_kg numeric, bone_rate numeric, bone_bonus numeric, chick_count numeric, chick_bonus numeric, prev_bonus numeric, deductions numeric, total numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  WITH girls AS MATERIALIZED (SELECT * FROM public.ai_asst_payroll_girls(_year, _month)),
  mo AS (
    SELECT o.id, o.moderator, o.created_by
    FROM public.orders o
    WHERE o.status = 'delivered' AND o.created_at >= v_start AND o.created_at < v_end
      AND (v_cutoff IS NULL OR o.delivered_at IS NULL OR o.delivered_at <= v_cutoff)
  ),
  -- نفس اختيار البنت (أول مجموعة مطابقة حسب ord) لكن بـ LATERAL مرة واحدة لكل أوردر بدل SubPlan بيتكرر لكل سطر صنف.
  mo_girl AS MATERIALIZED (
    SELECT mo.id, gl.payroll_key AS girl
    FROM mo LEFT JOIN public.profile_directory pd ON pd.id = mo.created_by
    LEFT JOIN LATERAL (
      SELECT g.payroll_key FROM girls g
      WHERE public.ai_asst_payroll_match(coalesce(mo.moderator, ''), g.payroll_key)
         OR public.ai_asst_payroll_match(coalesce(pd.full_name, ''), g.payroll_key)
      ORDER BY g.ord LIMIT 1) gl ON true
  ),
  -- تصنيف كل اسم صنف مرة واحدة بدل ما يتحسب لكل سطر ولكل فئة.
  mo_items AS MATERIALIZED (
    SELECT mg.girl, i.product_name, i.quantity
    FROM mo_girl mg JOIN public.order_items i ON i.order_id = mg.id
    WHERE mg.girl IS NOT NULL
  ),
  mo_names AS MATERIALIZED (
    SELECT dn.product_name, public.ai_asst_payroll_category(dn.product_name) AS cat
    FROM (SELECT DISTINCT product_name FROM mo_items) dn
  ),
  qty AS (
    SELECT mi.girl,
      coalesce(sum(mi.quantity) FILTER (WHERE nc.cat = 'meat'), 0)::numeric AS meat_kg,
      coalesce(sum(mi.quantity) FILTER (WHERE nc.cat = 'bone'), 0)::numeric AS bone_kg,
      coalesce(sum(mi.quantity) FILTER (WHERE nc.cat = 'processed'), 0)::numeric AS proc_kg
    FROM mo_items mi LEFT JOIN mo_names nc ON nc.product_name IS NOT DISTINCT FROM mi.product_name
    GROUP BY mi.girl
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
  car AS MATERIALIZED (
    SELECT p.id, gl.payroll_key AS girl
    FROM paid p LEFT JOIN public.profile_directory pd ON pd.id = p.created_by
    LEFT JOIN LATERAL (
      SELECT g.payroll_key FROM girls g
      WHERE public.ai_asst_payroll_match(coalesce(p.moderator, ''), g.payroll_key)
         OR public.ai_asst_payroll_match(coalesce(pd.full_name, ''), g.payroll_key)
      ORDER BY g.ord LIMIT 1) gl ON true
    WHERE p.pay_idx = v_sel_idx
  ),
  car_items AS MATERIALIZED (
    SELECT car.id, car.girl, i.product_name, i.quantity
    FROM car LEFT JOIN public.order_items i ON i.order_id = car.id
    WHERE car.girl IS NOT NULL
  ),
  car_names AS MATERIALIZED (
    SELECT dn.product_name, public.ai_asst_payroll_category(dn.product_name) AS cat
    FROM (SELECT DISTINCT product_name FROM car_items) dn
  ),
  car_qty AS (
    SELECT ci.girl,
      coalesce(sum(ci.quantity) FILTER (WHERE nc.cat = 'meat'), 0)::numeric AS meat_kg,
      coalesce(sum(ci.quantity) FILTER (WHERE nc.cat = 'bone'), 0)::numeric AS bone_kg,
      coalesce(sum(ci.quantity) FILTER (WHERE nc.cat = 'processed'), 0)::numeric AS proc_kg
    FROM car_items ci LEFT JOIN car_names nc ON nc.product_name IS NOT DISTINCT FROM ci.product_name
    GROUP BY ci.id, ci.girl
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
  bonused AS MATERIALIZED (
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
$function$;
