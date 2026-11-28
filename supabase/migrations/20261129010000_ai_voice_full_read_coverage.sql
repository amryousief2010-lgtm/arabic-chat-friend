-- ============================================================
-- المساعد الصوتي — تغطية قراءة كل أقسام التطبيق (طلب م. عمرو 28-11-2026: «يقرا كل حاجة جوه التطبيق»).
-- 14 أداة قراءة فقط جديدة: مزرعة الأمهات (2)، المعمل والتفريخ (2)، التحضين، المجزر، النعام الحي، خزن الأقسام،
-- مخزون مصنع اللحوم، المتجر الإلكتروني (الموقع)، الموارد البشرية، نشاط الموظفين، الاعتمادات المعلّقة، السوشيال ميديا.
-- نفس قواعد المرحلة 1:
--   كل أداة SECURITY DEFINER، STABLE، للقراءة بس، وأول سطر فيها الحارس ai_asst_guard (المدير العام / التنفيذي / مدير المبيعات).
--   نشاط الموظفين بيقرا سجل إدارة المحادثات كمان، فبيحتاج cm_can_read_all() زي أدوات المحادثات.
--   من غير أي تغيير في سياسات RLS ومن غير أي كتابة.
-- الخصوصية: مفيش أسماء عملاء ولا تليفونات ولا عناوين ولا رقم قومي ولا مرتب موظف بعينه ولا أي بيانات دخول.
--   أسماء الموظفين بتظهر بس في نشاط الموظفين (مين عمل إيه)، ومن profile_directory (الاسم بس).
-- مش بنقرا: cm_messages، cm_ad_attributions، أي جدول catering_*، ولا auth.*.
-- جداول المتجر (website_inbox، woo_*) مش موجودة في كل البيئات، فبتتقري بـ EXECUTE بعد to_regclass.
-- ============================================================

-- ───── مساعد داخلي: ترجمة نوع العملية في سجلات التدقيق (من غير SECURITY DEFINER) ─────
CREATE OR REPLACE FUNCTION public.ai_asst_action_ar(_a text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _a IS NULL OR btrim(_a) = '' THEN 'عملية'
    WHEN lower(_a) ~ '(^|_|:)(insert|create|created|add|added)' THEN 'إضافة'
    WHEN lower(_a) ~ '(^|_|:)(approve|approved|approve_batch|approve_cost)' THEN 'اعتماد'
    WHEN lower(_a) ~ '(^|_|:)(reject|rejected)' THEN 'رفض'
    WHEN lower(_a) ~ '(^|_|:)(delete|deleted|remove|cancel)' THEN 'حذف أو إلغاء'
    WHEN lower(_a) ~ '(^|_|:)(update|edit|change|status_change|set)' THEN 'تعديل'
    WHEN lower(_a) ~ 'finalize' THEN 'إقفال'
    WHEN lower(_a) ~ 'receipt|receive' THEN 'استلام'
    WHEN lower(_a) ~ 'assign' THEN 'توزيع'
    WHEN lower(_a) ~ 'map' THEN 'ربط'
    ELSE _a END
$$;

-- م1) مزرعة الأمهات: إنتاج البيض والهالك والتحويل للمعمل في فترة
CREATE OR REPLACE FUNCTION public.ai_tool_farm_eggs(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; n int; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  n := t - f + 1;
  WITH p AS (SELECT production_date AS d, family_id, coalesce(egg_count, 0) AS eggs FROM public.farm_egg_production WHERE production_date BETWEEN f AND t),
  pd AS (SELECT d, sum(eggs) AS eggs FROM p GROUP BY 1),
  fam AS (SELECT coalesce(ff.family_number, 'غير محدد') AS fam, sum(p.eggs) AS eggs FROM p LEFT JOIN public.farm_families ff ON ff.id = p.family_id GROUP BY 1),
  sh AS (SELECT status, coalesce(egg_count, 0) AS sent, coalesce(received_egg_count, 0) AS rec, coalesce(damaged_count, 0) AS dmg
         FROM public.farm_to_hatchery_shipments WHERE production_date BETWEEN f AND t AND NOT coalesce(is_test, false))
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'eggs_total', (SELECT coalesce(sum(eggs), 0) FROM p),
    'production_days', (SELECT count(*) FROM pd),
    'avg_eggs_per_production_day', (SELECT round(avg(eggs), 1) FROM pd),
    'best_day', (SELECT jsonb_build_object('date', d, 'eggs', eggs) FROM pd ORDER BY eggs DESC, d DESC LIMIT 1),
    'families_producing', (SELECT count(*) FROM fam),
    'top_families', coalesce((SELECT jsonb_agg(jsonb_build_object('family', fam, 'eggs', eggs) ORDER BY eggs DESC) FROM (SELECT * FROM fam ORDER BY eggs DESC LIMIT 5) x), '[]'::jsonb),
    'lowest_families', coalesce((SELECT jsonb_agg(jsonb_build_object('family', fam, 'eggs', eggs) ORDER BY eggs) FROM (SELECT * FROM fam ORDER BY eggs LIMIT 3) x), '[]'::jsonb),
    'previous_period_eggs', (SELECT coalesce(sum(egg_count), 0) FROM public.farm_egg_production WHERE production_date BETWEEN f - n AND f - 1),
    'waste_broken_eggs', (SELECT coalesce(sum(egg_count), 0) FROM public.farm_egg_waste WHERE waste_date BETWEEN f AND t),
    'transfers_to_hatchery', (SELECT jsonb_build_object('eggs', coalesce(sum(quantity), 0), 'damaged', coalesce(sum(damaged), 0)) FROM public.farm_transfers WHERE transfer_date BETWEEN f AND t),
    'hatchery_receipt', (SELECT jsonb_build_object('shipments', count(*), 'eggs_sent', coalesce(sum(sent), 0), 'eggs_received', coalesce(sum(rec), 0), 'damaged', coalesce(sum(dmg), 0),
                          'pending_shipments', count(*) FILTER (WHERE status = 'pending'), 'rejected_shipments', count(*) FILTER (WHERE status = 'rejected')) FROM sh),
    'data_until', (SELECT max(production_date) FROM public.farm_egg_production))
  INTO r;
  RETURN r;
END $$;

-- م2) مزرعة الأمهات: العائلات (القطيع) والعائلات المتوقفة والعلف
CREATE OR REPLACE FUNCTION public.ai_tool_farm_flocks(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE d date; idle int; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  d := public.ai_asst_local_date(coalesce(_as_of, now()));
  idle := coalesce((SELECT idle_days_threshold FROM public.farm_settings LIMIT 1), 45);
  WITH fam AS (
    SELECT ff.id, ff.family_number, ff.status, coalesce(ff.female_count, 0) AS fem, coalesce(ff.male_count, 0) AS mal,
           (SELECT max(production_date) FROM public.farm_egg_production e WHERE e.family_id = ff.id AND e.production_date <= d) AS last_egg
    FROM public.farm_families ff)
  SELECT jsonb_build_object(
    'as_of', d,
    'families', jsonb_build_object('total', (SELECT count(*) FROM fam), 'active', (SELECT count(*) FROM fam WHERE status = 'active'),
                                   'inactive', (SELECT count(*) FROM fam WHERE status IS DISTINCT FROM 'active')),
    'active_birds', (SELECT jsonb_build_object('females', coalesce(sum(fem), 0), 'males', coalesce(sum(mal), 0)) FROM fam WHERE status = 'active'),
    'active_no_eggs_last_7_days', (SELECT count(*) FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - 6)),
    'active_no_eggs_last_7_days_families', coalesce((SELECT jsonb_agg(family_number ORDER BY family_number) FROM (SELECT family_number FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - 6) ORDER BY family_number LIMIT 8) x), '[]'::jsonb),
    'idle_threshold_days', idle,
    'active_idle_over_threshold', (SELECT count(*) FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - idle)),
    'eggs_last_7_days', (SELECT coalesce(sum(egg_count), 0) FROM public.farm_egg_production WHERE production_date BETWEEN d - 6 AND d),
    'feed_last_30_days', coalesce((SELECT jsonb_agg(jsonb_build_object('feed', feed_type, 'qty', q, 'unit', u) ORDER BY q DESC)
                                   FROM (SELECT coalesce(feed_type, 'غير محدد') feed_type, round(sum(quantity), 1) q, max(unit) u FROM public.farm_feed_log WHERE log_date BETWEEN d - 29 AND d GROUP BY 1) x), '[]'::jsonb),
    'feed_log_data_until', (SELECT max(log_date) FROM public.farm_feed_log),
    'mortality_note', 'مفيش في التطبيق سجل نافق لمزرعة الأمهات؛ المسجّل عدد الإناث والذكور لكل عائلة بس',
    'data_until', (SELECT max(production_date) FROM public.farm_egg_production))
  INTO r;
  RETURN r;
END $$;

-- م3) المعمل والتفريخ: دفعات عملاء المعمل (hatch_batches) ودفعات التفريخ الداخلية (hatchery_batches)
CREATE OR REPLACE FUNCTION public.ai_tool_hatchery_batches(_from date, _to date, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; d date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  d := public.ai_asst_local_date(coalesce(_as_of, now()));
  WITH hb AS (SELECT * FROM public.hatch_batches WHERE NOT coalesce(is_test, false)),
  hin AS (SELECT * FROM hb WHERE coalesce(entry_date, receive_date) BETWEEN f AND t),
  hout AS (SELECT * FROM hb WHERE exit_date BETWEEN f AND t AND status = 'completed'),
  lots AS (SELECT l.* FROM public.hatchery_batch_lots l WHERE NOT coalesce(l.cancelled, false)),
  lout AS (SELECT * FROM lots WHERE hatcher_out_at >= lo AND hatcher_out_at < hi),
  vin AS (SELECT * FROM public.v_hatchery_batches_full WHERE entry_date BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'lab_client_batches', jsonb_build_object(
      'entered', (SELECT count(*) FROM hin), 'eggs_entered', (SELECT coalesce(sum(coalesce(net_eggs, received_eggs)), 0) FROM hin),
      'hatched_out_batches', (SELECT count(*) FROM hout),
      'hatched_out_net_eggs', (SELECT coalesce(sum(net_eggs), 0) FROM hout),
      'hatched_out_fertile', (SELECT coalesce(sum(candle1_fertile), 0) FROM hout),
      'chicks_hatched', (SELECT coalesce(sum(hatched_chicks), 0) FROM hout),
      'fertility_pct', (SELECT round(100.0 * sum(candle1_fertile) / nullif(sum(net_eggs), 0), 1) FROM hout),
      'hatch_of_fertile_pct', (SELECT round(100.0 * sum(hatched_chicks) / nullif(sum(candle1_fertile), 0), 1) FROM hout),
      'hatch_of_set_pct', (SELECT round(100.0 * sum(hatched_chicks) / nullif(sum(net_eggs), 0), 1) FROM hout),
      'open_now_by_status', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM hb WHERE status <> 'completed' GROUP BY 1) x), '{}'::jsonb)),
    'internal_hatchery', jsonb_build_object(
      'batches_entered', (SELECT count(*) FROM vin), 'eggs_entered', (SELECT coalesce(sum(total_eggs_in), 0) FROM vin),
      'lots_hatched_out', (SELECT count(*) FROM lout),
      'eggs_in', (SELECT coalesce(sum(eggs_in), 0) FROM lout), 'fertile', (SELECT coalesce(sum(fertile_eggs), 0) FROM lout),
      'chicks_hatched', (SELECT coalesce(sum(chicks_hatched), 0) FROM lout),
      'fertility_pct', (SELECT round(100.0 * sum(fertile_eggs) / nullif(sum(eggs_in), 0), 1) FROM lout),
      'hatch_of_fertile_pct', (SELECT round(100.0 * sum(chicks_hatched) / nullif(sum(fertile_eggs), 0), 1) FROM lout),
      'hatch_of_set_pct', (SELECT round(100.0 * sum(chicks_hatched) / nullif(sum(eggs_in), 0), 1) FROM lout),
      'batches_now_by_status', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT coalesce(status, 'غير محدد') status, count(*) n FROM public.hatchery_batches GROUP BY 1) x), '{}'::jsonb),
      'candling_due_next_7_days', (SELECT count(*) FROM public.v_hatchery_batches_full WHERE status = 'incubating' AND candle_due_date BETWEEN d AND d + 7),
      'hatcher_due_next_7_days', (SELECT count(*) FROM public.v_hatchery_batches_full WHERE status = 'incubating' AND hatcher_due_date BETWEEN d AND d + 7)),
    'metric_note', 'الخصوبة = المخصب ÷ البيض الصافي؛ الفقس من المخصب = الكتاكيت ÷ المخصب. المحسوب على الدفعات اللي خرجت من المفقس في الفترة',
    'data_until', public.ai_asst_local_date(greatest((SELECT max(coalesce(updated_at, created_at)) FROM public.hatch_batches), (SELECT max(coalesce(updated_at, created_at)) FROM public.hatchery_batch_lots))))
  INTO r;
  RETURN r;
END $$;

-- م4) مستحقات عملاء المعمل (فواتير التفريخ) وتحصيل خزنة المعمل — مبالغ بس من غير أسماء
CREATE OR REPLACE FUNCTION public.ai_tool_hatchery_client_balances(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE d date; tz text; lo timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  d := public.ai_asst_local_date(coalesce(_as_of, now())); tz := public.ai_asst_tz(); lo := (d - 29)::timestamp AT TIME ZONE tz;
  WITH b AS (SELECT coalesce(total_amount, 0) tot, coalesce(paid_amount, 0) paid, coalesce(discount_amount, 0) disc, coalesce(remaining_amount, 0) rem FROM public.v_hatchery_client_balances)
  SELECT jsonb_build_object(
    'as_of', d, 'currency', 'EGP',
    'clients_with_invoices', (SELECT count(*) FROM b WHERE tot > 0),
    'clients_with_balance', (SELECT count(*) FROM b WHERE rem > 0),
    'invoiced_total', (SELECT round(sum(tot)) FROM b), 'paid_total', (SELECT round(sum(paid)) FROM b),
    'discount_total', (SELECT round(sum(disc)) FROM b), 'remaining_total', (SELECT round(sum(rem)) FROM b),
    'largest_balances_amounts', coalesce((SELECT jsonb_agg(round(rem) ORDER BY rem DESC) FROM (SELECT rem FROM b WHERE rem > 0 ORDER BY rem DESC LIMIT 3) x), '[]'::jsonb),
    'invoices_last_30_days', (SELECT jsonb_build_object('count', count(*), 'amount', round(coalesce(sum(total_amount), 0))) FROM public.hatchery_client_invoices WHERE issued_at >= lo),
    'payments_last_30_days', (SELECT jsonb_build_object('count', count(*), 'amount', round(coalesce(sum(amount), 0))) FROM public.hatchery_invoice_payments WHERE coalesce(paid_at, created_at) >= lo),
    'lab_treasury_hatching_income_last_30_days', (SELECT round(coalesce(sum(amount), 0)) FROM public.lab_treasury_movements
        WHERE status::text = 'approved' AND movement_type::text = 'income' AND income_category::text = 'hatching' AND movement_date BETWEEN d - 29 AND d),
    'invoices_data_until', public.ai_asst_local_date(greatest((SELECT max(issued_at) FROM public.hatchery_client_invoices), (SELECT max(coalesce(paid_at, created_at)) FROM public.hatchery_invoice_payments))),
    'metric_note', 'المستحقات من فواتير المعمل في النظام؛ لو تاريخ آخر فاتورة قديم يبقى التحصيل الحالي بيتسجل في خزنة المعمل مش في الفواتير',
    'data_until', public.ai_asst_local_date(greatest((SELECT max(issued_at) FROM public.hatchery_client_invoices), (SELECT max(created_at) FROM public.lab_treasury_movements))))
  INTO r;
  RETURN r;
END $$;

-- م5) التحضين والتسمين: الدفعات النشطة والنافق والمبيعات والعلف
CREATE OR REPLACE FUNCTION public.ai_tool_brooding_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH act AS (SELECT * FROM public.brooding_batches WHERE status::text = 'active'),
  s AS (SELECT * FROM public.brooding_chick_sales WHERE sale_date BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'active_batches', (SELECT count(*) FROM act), 'birds_now', (SELECT coalesce(sum(current_count), 0) FROM act),
    'active_cost_total', (SELECT round(coalesce(sum(total_cost), 0)) FROM act),
    'by_location', coalesce((SELECT jsonb_object_agg(loc, n) FROM (SELECT CASE rearing_location WHEN 'chick_nursery' THEN 'حضانة الكتاكيت' WHEN 'fattening_farm' THEN 'مزرعة التسمين' ELSE coalesce(rearing_location, 'غير محدد') END loc, sum(current_count) n FROM act GROUP BY 1) x), '{}'::jsonb),
    'batches_received', (SELECT jsonb_build_object('count', count(*), 'birds', coalesce(sum(original_count), 0)) FROM public.brooding_batches WHERE received_date BETWEEN f AND t),
    'mortality', (SELECT coalesce(sum(count), 0) FROM public.brooding_mortality WHERE mortality_date BETWEEN f AND t),
    'mortality_from_movements', (SELECT coalesce(-sum(count_delta), 0) FROM public.brooding_batch_movements WHERE movement_type::text = 'mortality' AND movement_date BETWEEN f AND t),
    'sales', (SELECT jsonb_build_object('count', count(*), 'birds', coalesce(sum(count), 0), 'amount', round(coalesce(sum(total_amount), 0)), 'profit', round(coalesce(sum(profit), 0))) FROM s),
    'feed_issued', (SELECT jsonb_build_object('kg', round(coalesce(sum(quantity_kg), 0), 1), 'cost', round(coalesce(sum(total_cost), 0))) FROM public.brooding_feed_issuance WHERE issue_date BETWEEN f AND t),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(created_at) FROM public.brooding_batch_movements), (SELECT max(created_at) FROM public.brooding_batches),
                                                     (SELECT max(created_at) FROM public.brooding_chick_sales), (SELECT max(created_at) FROM public.brooding_feed_issuance))))
  INTO r;
  RETURN r;
END $$;

-- م6) المجزر: الدبح والتصافي والتكلفة ومخرجات مستنية استلام ومواد التغليف
CREATE OR REPLACE FUNCTION public.ai_tool_slaughter_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH b AS (SELECT * FROM public.slaughter_batches WHERE slaughter_date BETWEEN f AND t AND coalesce(approval_status, '') <> 'rejected'),
  o AS (SELECT o.* FROM public.slaughter_batch_outputs o JOIN b ON b.id = o.batch_id WHERE o.reversed_at IS NULL)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'batches', (SELECT count(*) FROM b), 'birds_slaughtered', (SELECT coalesce(sum(birds_slaughtered), 0) FROM b),
    'live_weight_kg', (SELECT round(coalesce(sum(total_live_weight_kg), 0)) FROM b),
    'meat_kg', (SELECT round(coalesce(sum(total_meat_kg), 0)) FROM b), 'waste_kg', (SELECT round(coalesce(sum(total_waste_kg), 0)) FROM b),
    'yield_pct', (SELECT round(100.0 * sum(total_meat_kg) / nullif(sum(total_live_weight_kg), 0), 1) FROM b),
    'avg_cost_per_kg_meat', (SELECT round(sum(cost_per_kg_meat * total_meat_kg) / nullif(sum(total_meat_kg) FILTER (WHERE cost_per_kg_meat IS NOT NULL), 0), 1) FROM b),
    'by_approval', coalesce((SELECT jsonb_object_agg(s, n) FROM (SELECT coalesce(approval_status, 'غير محدد') s, count(*) n FROM b GROUP BY 1) x), '{}'::jsonb),
    'rejected_batches', (SELECT count(*) FROM public.slaughter_batches WHERE slaughter_date BETWEEN f AND t AND approval_status = 'rejected'),
    'top_cuts', coalesce((SELECT jsonb_agg(jsonb_build_object('cut', c, 'kg', kg) ORDER BY kg DESC) FROM (SELECT coalesce(cut_name_ar, 'غير محدد') c, round(sum(actual_weight_kg)) kg FROM o GROUP BY 1 ORDER BY 2 DESC LIMIT 5) x), '[]'::jsonb),
    'live_received', (SELECT jsonb_build_object('receipts', count(*), 'birds', coalesce(sum(bird_count), 0), 'kg', round(coalesce(sum(total_weight_kg), 0)), 'cost', round(coalesce(sum(total_cost), 0)))
                      FROM public.slaughter_live_receipts WHERE receipt_date BETWEEN f AND t AND coalesce(status, '') <> 'rejected'),
    'outputs_pending_warehouse_receipt_now', (SELECT jsonb_build_object('lines', count(*), 'kg', round(coalesce(sum(actual_weight_kg), 0))) FROM public.slaughter_batch_outputs WHERE received_status = 'pending' AND reversed_at IS NULL),
    'packaging_low_stock', coalesce((SELECT jsonb_agg(jsonb_build_object('item', name_ar, 'stock', stock, 'unit', unit) ORDER BY stock)
                       FROM (SELECT name_ar, round(stock, 1) stock, unit FROM public.packaging_materials WHERE is_active AND stock <= greatest(coalesce(low_stock_threshold, 0), 0) ORDER BY stock LIMIT 5) x), '[]'::jsonb),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(created_at) FROM public.slaughter_batches), (SELECT max(created_at) FROM public.slaughter_live_receipts))))
  INTO r;
  RETURN r;
END $$;

-- م7) رصيد النعام الحي: في حظيرة المجزر + في التحضين + أمهات المزرعة
CREATE OR REPLACE FUNCTION public.ai_tool_live_ostrich_stock()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH v AS (SELECT * FROM public.v_available_live_ostrich WHERE coalesce(current_alive_count, 0) > 0)
  SELECT jsonb_build_object(
    'as_of', now(), 'currency', 'EGP',
    'slaughterhouse_holding', jsonb_build_object('receipts_with_birds', (SELECT count(*) FROM v), 'birds', (SELECT coalesce(sum(current_alive_count), 0) FROM v),
        'est_weight_kg', (SELECT round(coalesce(sum(current_alive_count * avg_weight_kg), 0)) FROM v),
        'cost_total', (SELECT round(coalesce(sum(current_alive_count * cost_per_bird_current), 0)) FROM v),
        'oldest_receipt_date', (SELECT min(receipt_date) FROM v)),
    'brooding_active_birds', (SELECT coalesce(sum(current_count), 0) FROM public.brooding_batches WHERE status::text = 'active'),
    'farm_breeders_active', (SELECT jsonb_build_object('females', coalesce(sum(female_count), 0), 'males', coalesce(sum(male_count), 0), 'total', coalesce(sum(coalesce(female_count, 0) + coalesce(male_count, 0)), 0)) FROM public.farm_families WHERE status = 'active'),
    'all_live_birds_total', (SELECT coalesce(sum(current_alive_count), 0) FROM v) + (SELECT coalesce(sum(current_count), 0) FROM public.brooding_batches WHERE status::text = 'active')
                            + (SELECT coalesce(sum(coalesce(female_count, 0) + coalesce(male_count, 0)), 0) FROM public.farm_families WHERE status = 'active'),
    'data_until', (SELECT max(receipt_date) FROM public.v_available_live_ostrich))
  INTO r;
  RETURN r;
END $$;

-- م8) خزن الأقسام: خزنة المعمل، عهدة المجزر، خزنة مصنع اللحوم، خزنة مصنع العلف (الخزنة الرئيسية في treasury_balance)
CREATE OR REPLACE FUNCTION public.ai_tool_dept_treasuries(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH lab AS (SELECT movement_type::text mt, status::text st, movement_date, amount, CASE coalesce(income_category::text, expense_category::text)
           WHEN 'electricity' THEN 'كهربا' WHEN 'maintenance' THEN 'صيانة' WHEN 'water' THEN 'مياه' WHEN 'salaries_mother_farm' THEN 'مرتبات مزرعة الأمهات'
           WHEN 'salaries_hatchery' THEN 'مرتبات المعمل' WHEN 'salaries_brooding' THEN 'مرتبات التحضين' WHEN 'medicine' THEN 'أدوية' WHEN 'feed_supplies' THEN 'علف ومستلزمات'
           WHEN 'tools' THEN 'أدوات' WHEN 'transport' THEN 'نقل' WHEN 'advance_issue' THEN 'سلف' WHEN 'advance_difference_payout' THEN 'فروق سلف'
           WHEN 'chick_trading_purchase' THEN 'شراء كتاكيت للتجارة' WHEN 'chick_trading_expense' THEN 'مصاريف تجارة كتاكيت' WHEN 'hatching' THEN 'تفريخ'
           WHEN 'chick_sales' THEN 'بيع كتاكيت' WHEN 'advance_return' THEN 'رد سلف' WHEN 'chick_trading_sale' THEN 'بيع كتاكيت تجارة' ELSE 'أخرى' END AS cat
         FROM public.lab_treasury_movements),
  cu AS (SELECT x.status::text st, x.expense_date, x.amount, x.over_limit,
                coalesce(c.label, CASE x.category WHEN 'maintenance' THEN 'صيانة' WHEN 'utilities' THEN 'كهربا ومياه ومرافق' WHEN 'supplies' THEN 'أدوات ومستلزمات تشغيل'
                  WHEN 'cleaning' THEN 'نظافة ومطهرات' WHEN 'transport' THEN 'نقل ومشاوير' WHEN 'daily_labor' THEN 'عمالة يومية' WHEN 'hospitality' THEN 'ضيافة'
                  WHEN 'urgent_purchase' THEN 'مشتريات طارئة' WHEN 'government' THEN 'مصروفات حكومية وتصاريح' WHEN 'veterinary' THEN 'مصروفات بيطرية'
                  WHEN 'equipment_repair' THEN 'إصلاح معدات' WHEN 'fridge_repair' THEN 'إصلاح ثلاجات' WHEN 'sanitation' THEN 'صرف صحي' WHEN 'loading' THEN 'تحميل وتفريغ'
                  WHEN 'fuel' THEN 'وقود وسولار' ELSE 'مصروفات أخرى' END) AS category
         FROM public.slaughter_custody_expenses x LEFT JOIN public.slaughter_custody_expense_categories c ON c.code = x.category),
  mf AS (SELECT upper(direction) dir, txn_date, amount FROM public.meat_factory_treasury_txns),
  ff AS (SELECT lower(direction) dir, txn_date, amount FROM public.feed_factory_treasury_txns WHERE coalesce(status, 'active') = 'active')
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'lab', jsonb_build_object(
      'balance_now', (SELECT round(coalesce(sum(CASE WHEN mt = 'income' THEN amount ELSE -amount END), 0)) FROM lab WHERE st = 'approved'),
      'income', (SELECT round(coalesce(sum(amount), 0)) FROM lab WHERE st = 'approved' AND mt = 'income' AND movement_date BETWEEN f AND t),
      'expense', (SELECT round(coalesce(sum(amount), 0)) FROM lab WHERE st = 'approved' AND mt = 'expense' AND movement_date BETWEEN f AND t),
      'pending_count', (SELECT count(*) FROM lab WHERE st = 'pending'),
      'top_expense_categories', coalesce((SELECT jsonb_agg(jsonb_build_object('category', cat, 'amount', a) ORDER BY a DESC) FROM (SELECT cat, round(sum(amount)) a FROM lab WHERE st = 'approved' AND mt = 'expense' AND movement_date BETWEEN f AND t GROUP BY 1 ORDER BY 2 DESC LIMIT 3) x), '[]'::jsonb),
      'data_until', (SELECT max(movement_date) FROM lab)),
    'slaughter_custody', jsonb_build_object(
      'balance_now', (SELECT round(current_balance) FROM public.v_slaughter_custody_balance LIMIT 1),
      'approved_expenses', (SELECT round(coalesce(sum(amount), 0)) FROM cu WHERE st = 'approved' AND expense_date BETWEEN f AND t),
      'pending_count', (SELECT count(*) FROM cu WHERE st IN ('pending_review', 'clarification_needed', 'over_limit_pending')),
      'over_limit_in_period', (SELECT count(*) FROM cu WHERE over_limit AND expense_date BETWEEN f AND t),
      'funded_from_main', (SELECT round(coalesce(sum(amount), 0)) FROM public.main_treasury_transactions WHERE txn_type = 'transfer_to_custody' AND status = 'posted' AND txn_date BETWEEN f AND t),
      'top_categories', coalesce((SELECT jsonb_agg(jsonb_build_object('category', c, 'amount', a) ORDER BY a DESC) FROM (SELECT category c, round(sum(amount)) a FROM cu WHERE st = 'approved' AND expense_date BETWEEN f AND t GROUP BY 1 ORDER BY 2 DESC LIMIT 3) x), '[]'::jsonb),
      'data_until', (SELECT max(expense_date) FROM cu)),
    'meat_factory', jsonb_build_object(
      'in', (SELECT round(coalesce(sum(amount), 0)) FROM mf WHERE dir = 'IN' AND txn_date BETWEEN f AND t),
      'out', (SELECT round(coalesce(sum(amount), 0)) FROM mf WHERE dir = 'OUT' AND txn_date BETWEEN f AND t),
      'data_until', (SELECT max(txn_date) FROM mf)),
    'feed_factory', jsonb_build_object(
      'balance_now', (SELECT round(coalesce(sum(CASE WHEN dir = 'in' THEN amount ELSE -amount END), 0)) FROM ff),
      'in', (SELECT round(coalesce(sum(amount), 0)) FROM ff WHERE dir = 'in' AND txn_date BETWEEN f AND t),
      'out', (SELECT round(coalesce(sum(amount), 0)) FROM ff WHERE dir = 'out' AND txn_date BETWEEN f AND t),
      'data_until', (SELECT max(txn_date) FROM ff)),
    'metric_note', 'الخزنة الرئيسية ليها أداة رصيد الخزنة. خزنة مصنع اللحوم بتسجل المصروف والوارد بس من غير رصيد افتتاحي',
    'data_until', greatest((SELECT max(movement_date) FROM lab), (SELECT max(expense_date) FROM cu), (SELECT max(txn_date) FROM mf), (SELECT max(txn_date) FROM ff)))
  INTO r;
  RETURN r;
END $$;

-- م9) مخزون مصنع اللحوم: الخامات تحت حد الأمان والعجينة المرحّلة
CREATE OR REPLACE FUNCTION public.ai_tool_meat_factory_stock()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH i AS (SELECT name, unit, coalesce(current_stock, 0) st, coalesce(avg_cost, 0) ac, coalesce(low_stock_threshold, 0) th, kind FROM public.meat_factory_raw_items WHERE coalesce(is_active, true)),
  dgh AS (SELECT * FROM public.meat_factory_carryover_dough WHERE coalesce(remaining_qty_kg, 0) > 0 AND coalesce(status, 'available') IN ('available', 'partial'))
  SELECT jsonb_build_object(
    'as_of', now(), 'currency', 'EGP',
    'raw_items', (SELECT count(*) FROM i), 'zero_or_negative', (SELECT count(*) FROM i WHERE st <= 0),
    'below_threshold', (SELECT count(*) FROM i WHERE th > 0 AND st <= th),
    'below_threshold_items', coalesce((SELECT jsonb_agg(jsonb_build_object('item', name, 'stock', round(st, 1), 'threshold', th, 'unit', unit) ORDER BY st / nullif(th, 0))
                              FROM (SELECT * FROM i WHERE th > 0 AND st <= th ORDER BY st / nullif(th, 0) LIMIT 8) x), '[]'::jsonb),
    'stock_value', (SELECT round(coalesce(sum(greatest(st, 0) * ac), 0)) FROM i),
    'carryover_dough', (SELECT jsonb_build_object('open_lots', count(*), 'kg', round(coalesce(sum(remaining_qty_kg), 0), 1), 'value', round(coalesce(sum(remaining_qty_kg * unit_cost), 0))) FROM dgh),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(updated_at) FROM public.meat_factory_raw_items), (SELECT max(created_at) FROM public.meat_factory_inventory_moves))))
  INTO r;
  RETURN r;
END $$;

-- م10) المتجر الإلكتروني (الموقع / ووكومرس): المنتجات المعروضة والمزامنة وطلبات الموقع
CREATE OR REPLACE FUNCTION public.ai_tool_website_store(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; prod jsonb; sync jsonb; inbox jsonb; du timestamptz; d2 timestamptz;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  IF to_regclass('public.woo_site_products') IS NOT NULL AND to_regclass('public.woo_product_map') IS NOT NULL THEN
    EXECUTE $q$
      WITH p AS (SELECT s.*, EXISTS (SELECT 1 FROM public.woo_product_map m WHERE m.woo_product_id = s.woo_product_id AND m.woo_variation_id IS NOT DISTINCT FROM s.woo_variation_id) AS mapped
                 FROM public.woo_site_products s WHERE s.removed_at IS NULL)
      SELECT jsonb_build_object('listed', count(*), 'in_stock', count(*) FILTER (WHERE is_in_stock), 'out_of_stock', count(*) FILTER (WHERE NOT coalesce(is_in_stock, false)),
               'on_sale', count(*) FILTER (WHERE on_sale), 'linked_to_system', count(*) FILTER (WHERE mapped), 'not_linked', count(*) FILTER (WHERE NOT mapped),
               'out_of_stock_items', coalesce((SELECT jsonb_agg(name) FROM (SELECT name FROM p WHERE NOT coalesce(is_in_stock, false) ORDER BY name LIMIT 5) x), '[]'::jsonb)),
             (SELECT max(fetched_at) FROM public.woo_site_products)
      FROM p $q$ INTO prod, du;
  END IF;
  IF to_regclass('public.woo_sync_log') IS NOT NULL THEN
    EXECUTE $q$
      SELECT jsonb_build_object('changes', count(*), 'errors', count(*) FILTER (WHERE coalesce(status, '') <> 'applied'),
               'by_action', coalesce((SELECT jsonb_object_agg(a, n) FROM (SELECT action a, count(*) n FROM public.woo_sync_log WHERE created_at >= $1 AND created_at < $2 GROUP BY 1) x), '{}'::jsonb)),
             (SELECT max(created_at) FROM public.woo_sync_log)
      FROM public.woo_sync_log WHERE created_at >= $1 AND created_at < $2 $q$ INTO sync, d2 USING lo, hi;
    du := greatest(du, d2);
  END IF;
  IF to_regclass('public.website_inbox') IS NOT NULL THEN
    EXECUTE $q$
      SELECT jsonb_build_object('received', count(*), 'waiting_assignment_now', (SELECT count(*) FROM public.website_inbox WHERE status = 'new'),
               'turned_into_orders', count(*) FILTER (WHERE created_order_id IS NOT NULL), 'dismissed', count(*) FILTER (WHERE dismissed_at IS NOT NULL),
               'value', round(coalesce(sum(order_total), 0))),
             (SELECT max(coalesce(site_created_at, first_received_at, created_at)) FROM public.website_inbox)
      FROM public.website_inbox WHERE coalesce(site_created_at, first_received_at, created_at) >= $1 AND coalesce(site_created_at, first_received_at, created_at) < $2 $q$ INTO inbox, d2 USING lo, hi;
    du := greatest(du, d2);
  END IF;
  RETURN jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'store_meaning', 'المتجر = الموقع الإلكتروني (ووكومرس) المربوط بالنظام',
    'products', coalesce(prod, jsonb_build_object('available', false, 'note', 'المتجر مش مربوط في البيئة دي')),
    'sync', coalesce(sync, jsonb_build_object('available', false, 'note', 'المتجر مش مربوط في البيئة دي')),
    'site_orders', coalesce(inbox, jsonb_build_object('available', false, 'note', 'المتجر مش مربوط في البيئة دي')),
    'data_until', public.ai_asst_local_date(du));
END $$;

-- م11) الموارد البشرية: عدد الموظفين والأقسام والتنقلات والخصومات (إجماليات بس، من غير مرتب أو تليفون أو رقم قومي لحد)
CREATE OR REPLACE FUNCTION public.ai_tool_hr_overview(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH e AS (SELECT e.status::text st, e.employment_type::text et, coalesce(nullif(btrim(e.department), ''), 'غير محدد') dep, coalesce(w.name, 'غير محدد') loc,
                    coalesce(e.is_suspended, false) susp, e.start_date, coalesce(e.base_salary, 0) sal
             FROM public.hr_employees e LEFT JOIN public.hr_work_locations w ON w.id = e.current_location_id),
  a AS (SELECT * FROM e WHERE st = 'active')
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'employees_active', (SELECT count(*) FROM a), 'employees_inactive', (SELECT count(*) FROM e WHERE st <> 'active'),
    'suspended', (SELECT count(*) FROM a WHERE susp),
    'by_employment_type', coalesce((SELECT jsonb_object_agg(et, n) FROM (SELECT et, count(*) n FROM a GROUP BY 1) x), '{}'::jsonb),
    'by_department', coalesce((SELECT jsonb_agg(jsonb_build_object('department', dep, 'employees', n) ORDER BY n DESC) FROM (SELECT dep, count(*) n FROM a GROUP BY 1 ORDER BY 2 DESC LIMIT 8) x), '[]'::jsonb),
    'by_location', coalesce((SELECT jsonb_agg(jsonb_build_object('location', loc, 'employees', n) ORDER BY n DESC) FROM (SELECT loc, count(*) n FROM a GROUP BY 1 ORDER BY 2 DESC LIMIT 8) x), '[]'::jsonb),
    'monthly_base_salaries_total', (SELECT round(sum(sal)) FROM a WHERE et = 'monthly'),
    'new_hires_in_period', (SELECT count(*) FROM e WHERE start_date BETWEEN f AND t),
    'transfers_in_period', (SELECT count(*) FROM public.hr_employee_transfers WHERE transfer_date BETWEEN f AND t),
    'deductions_in_period', (SELECT jsonb_build_object('count', count(*), 'amount', round(coalesce(sum(amount), 0)),
                               'by_type', coalesce((SELECT jsonb_object_agg(ty, n) FROM (SELECT deduction_type ty, count(*) n FROM public.hr_deductions WHERE deduction_date BETWEEN f AND t AND coalesce(status, '') <> 'rejected' GROUP BY 1) x), '{}'::jsonb))
                             FROM public.hr_deductions WHERE deduction_date BETWEEN f AND t AND coalesce(status, '') <> 'rejected'),
    'attendance_note', 'مفيش في التطبيق نظام حضور وانصراف؛ المتاح الشيفتات والتواجد على السيستم',
    'data_until', public.ai_asst_local_date(greatest((SELECT max(coalesce(updated_at, created_at)) FROM public.hr_employees), (SELECT max(created_at) FROM public.hr_audit_log),
                                                     (SELECT max(created_at) FROM public.hr_deductions), (SELECT max(created_at) FROM public.hr_employee_transfers))))
  INTO r;
  RETURN r;
END $$;

-- م12) نشاط الموظفين: مين عمل إيه وإمتى، لكل موظف ولكل قسم (من سجلات التدقيق والتسجيل في كل الأقسام)
-- العمليات الآلية مستبعدة (فشل الحجز الآلي، الصرف الآلي مع تغيير حالة الطلب، وسجلات المحادثات اللي من غير موظف).
CREATE OR REPLACE FUNCTION public.ai_tool_employee_activity(_from date, _to date, _employee text DEFAULT NULL, _section text DEFAULT NULL, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; emp text; sec text; src text; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  emp := nullif(btrim(coalesce(_employee, '')), ''); sec := nullif(btrim(coalesce(_section, '')), '');
  src := $s$
    SELECT created_by AS actor, 'المبيعات والطلبات'::text AS section, 'تسجيل طلب'::text AS act, created_at AS at FROM public.orders WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT changed_by, 'المبيعات والطلبات', CASE field_name WHEN 'status' THEN 'تغيير حالة طلب' WHEN 'delivered_at' THEN 'تسجيل تسليم طلب' WHEN 'collection_status' THEN 'تغيير حالة تحصيل' ELSE 'تعديل طلب' END, changed_at FROM public.order_status_audit WHERE changed_at >= $1 AND changed_at < $2
    UNION ALL SELECT changed_by, 'المبيعات والطلبات', 'نقل ملكية طلب', changed_at FROM public.order_owner_reassignment_audit WHERE changed_at >= $1 AND changed_at < $2
    UNION ALL SELECT acted_by, 'المبيعات والطلبات', 'تعديل محتوى بوكس', acted_at FROM public.order_box_copy_audit WHERE acted_at >= $1 AND acted_at < $2
    UNION ALL SELECT attempted_by, 'المبيعات والطلبات', 'محاولة طلب مكرر', created_at FROM public.duplicate_order_attempt_audit WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT linked_by, 'الشحن وزودكس', 'ربط بوليصة زودكس', created_at FROM public.zodex_bill_link_audit WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT acted_by, 'المخازن', CASE action WHEN 'reserve' THEN 'حجز مخزون' WHEN 'release' THEN 'فك حجز مخزون' WHEN 'commit' THEN 'صرف محجوز' ELSE 'حجز مخزون' END, acted_at FROM public.agouza_reservation_audit_log WHERE acted_at >= $1 AND acted_at < $2 AND action IN ('reserve', 'release', 'commit')
    UNION ALL SELECT changed_by, 'المخازن', CASE WHEN source LIKE 'تعديل مباشر%' THEN 'تعديل رصيد مباشر' WHEN source LIKE 'in %' THEN 'استلام مخزون' WHEN source LIKE 'transfer%' THEN 'تحويل مخزون' WHEN source LIKE 'packaging%' THEN 'استهلاك تغليف' ELSE 'حركة مخزون' END, created_at FROM public.inventory_stock_audit WHERE created_at >= $1 AND created_at < $2 AND coalesce(source, '') NOT LIKE 'sales_dispatch%'
    UNION ALL SELECT actor_id, 'المحادثات والمكالمات', CASE WHEN entity = 'cm_calls' THEN 'رفع تسجيل مكالمة' WHEN entity = 'cm_phone_review_queue' THEN 'مراجعة أرقام' WHEN entity IN ('cm_shift_assignments', 'cm_day_shifts', 'cm_roster_days', 'cm_weekly_days_off', 'cm_shift_templates', 'cm_shift_patterns') THEN 'تعديل شيفتات' WHEN entity IN ('cm_conversations', 'cm_conversation_assignments') THEN 'تعامل مع محادثة' ELSE 'إعدادات المحادثات' END, at FROM public.cm_audit_log WHERE at >= $1 AND at < $2 AND actor_id IS NOT NULL AND action <> 'recording_upload_started'
          AND entity IN ('cm_calls', 'cm_phone_review_queue', 'cm_shift_assignments', 'cm_day_shifts', 'cm_roster_days', 'cm_weekly_days_off', 'cm_shift_templates', 'cm_shift_patterns', 'cm_distribution_settings', 'cm_kpi_settings', 'cm_lines', 'cm_moderators', 'cm_hotline_usernames', 'cm_conversations', 'cm_conversation_assignments')
    UNION ALL SELECT created_by, 'مزرعة الأمهات', 'تسجيل إنتاج بيض', created_at FROM public.farm_egg_production WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT created_by, 'مزرعة الأمهات', 'تسجيل هالك بيض', created_at FROM public.farm_egg_waste WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT created_by, 'مزرعة الأمهات', 'تحويل بيض للمعمل', created_at FROM public.farm_transfers WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT received_by, 'المعمل والتفريخ', 'استلام بيض من المزرعة', received_at FROM public.farm_to_hatchery_shipments WHERE received_at >= $1 AND received_at < $2
    UNION ALL SELECT created_by, 'المعمل والتفريخ', 'تسجيل دفعة عميل', created_at FROM public.hatch_batches WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT actor_id, 'المعمل والتفريخ', 'تعديل دفعة عميل', created_at FROM public.hatch_batch_edit_audit WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT created_by, 'المعمل والتفريخ', 'حركة دفعة تفريخ', created_at FROM public.hatchery_batch_movements WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT actor_id, 'خزنة المعمل', public.ai_asst_action_ar(action), created_at FROM public.lab_treasury_audit_log WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT created_by, 'التحضين والتسمين', 'حركة دفعة تحضين', created_at FROM public.brooding_batch_movements WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT created_by, 'التحضين والتسمين', 'بيع كتاكيت', created_at FROM public.brooding_chick_sales WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT performed_by, 'المجزر', CASE action WHEN 'warehouse_receipt' THEN 'استلام مخزن من المجزر' WHEN 'finalize_batch' THEN 'إقفال دفعة دبح' WHEN 'approve_batch' THEN 'اعتماد دفعة دبح' ELSE public.ai_asst_action_ar(action) END, performed_at FROM public.slaughter_audit_log WHERE performed_at >= $1 AND performed_at < $2
    UNION ALL SELECT actor_id, 'عهدة المجزر', CASE WHEN action ILIKE '%approve%' THEN 'اعتماد مصروف عهدة' WHEN lower(action) = 'insert' THEN 'تسجيل مصروف عهدة' ELSE public.ai_asst_action_ar(action) END, created_at FROM public.slaughter_custody_audit_log WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT performed_by, 'علف المجزر', public.ai_asst_action_ar(action), created_at FROM public.slaughterhouse_feed_audit_log WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT performed_by, 'مصنع اللحوم', CASE WHEN table_name = 'meat_factory_purchases' THEN 'فواتير مشتريات: ' WHEN table_name = 'meat_manufacturing_invoices' THEN 'فواتير تصنيع: ' ELSE 'خامات: ' END || public.ai_asst_action_ar(action), performed_at FROM public.meat_factory_audit_log WHERE performed_at >= $1 AND performed_at < $2
    UNION ALL SELECT performed_by, 'مصنع العلف', public.ai_asst_action_ar(action), created_at FROM public.feed_audit_log WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT performed_by, 'الخزنة الرئيسية', CASE action WHEN 'created' THEN 'تسجيل حركة خزنة' WHEN 'status_change' THEN 'اعتماد أو تغيير حالة حركة' ELSE public.ai_asst_action_ar(action) END, performed_at FROM public.main_treasury_audit_log WHERE performed_at >= $1 AND performed_at < $2
    UNION ALL SELECT performed_by, 'الموارد البشرية', public.ai_asst_action_ar(action), created_at FROM public.hr_audit_log WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT performed_by, 'مراجعة المدير', public.ai_asst_action_ar(action), created_at FROM public.manager_review_audit WHERE created_at >= $1 AND created_at < $2
    UNION ALL SELECT requested_by, 'طلبات التصحيح', 'طلب تصحيح', created_at FROM public.correction_requests WHERE created_at >= $1 AND created_at < $2
  $s$;
  IF to_regclass('public.website_inbox_audit') IS NOT NULL THEN
    src := src || $s$ UNION ALL SELECT actor, 'المتجر الإلكتروني', public.ai_asst_action_ar(action), created_at FROM public.website_inbox_audit WHERE created_at >= $1 AND created_at < $2 $s$;
  END IF;
  IF to_regclass('public.woo_sync_log') IS NOT NULL THEN
    src := src || $s$ UNION ALL SELECT actor, 'المتجر الإلكتروني', 'تعديل منتجات الموقع', created_at FROM public.woo_sync_log WHERE created_at >= $1 AND created_at < $2 $s$;
  END IF;
  EXECUTE format($q$
    WITH ev AS (
      SELECT e.actor, e.section, e.act, e.at, coalesce(nullif(btrim(pd.full_name), ''), 'مستخدم من غير اسم') AS who
      FROM (%s) e LEFT JOIN public.profile_directory pd ON pd.id = e.actor
      WHERE e.actor IS NOT NULL),
    fe AS (
      SELECT * FROM ev
      WHERE ($3::text IS NULL OR translate(who, 'أإآة', 'اااه') ILIKE '%%' || translate($3, 'أإآة', 'اااه') || '%%')
        AND ($4::text IS NULL OR translate(section, 'أإآة', 'اااه') ILIKE '%%' || translate($4, 'أإآة', 'اااه') || '%%')),
    emp AS (SELECT actor, who, count(*) n, max(at) last_at FROM fe GROUP BY 1, 2)
    SELECT jsonb_build_object(
      'period', jsonb_build_object('from', $5, 'to', $6),
      'filters', jsonb_build_object('employee', $3, 'section', $4),
      'total_actions', (SELECT count(*) FROM fe),
      'employees_active', (SELECT count(DISTINCT actor) FROM fe),
      'by_section', coalesce((SELECT jsonb_agg(jsonb_build_object('section', section, 'actions', n, 'employees', m) ORDER BY n DESC)
                     FROM (SELECT section, count(*) n, count(DISTINCT actor) m FROM fe GROUP BY 1) x), '[]'::jsonb),
      'by_employee', coalesce((SELECT jsonb_agg(jsonb_build_object('employee', who, 'actions', n, 'last_action_at', to_char(last_at AT TIME ZONE $7, 'YYYY-MM-DD HH24:MI'),
                        'top_sections', (SELECT jsonb_agg(s ORDER BY c DESC) FROM (SELECT section s, count(*) c FROM fe WHERE fe.actor = emp.actor GROUP BY 1 ORDER BY 2 DESC LIMIT 3) y),
                        'top_actions', (SELECT jsonb_agg(jsonb_build_object('action', a, 'count', c) ORDER BY c DESC) FROM (SELECT act a, count(*) c FROM fe WHERE fe.actor = emp.actor GROUP BY 1 ORDER BY 2 DESC LIMIT 3) y)) ORDER BY n DESC)
                     FROM (SELECT * FROM emp ORDER BY n DESC LIMIT 12) emp), '[]'::jsonb),
      'latest_actions', coalesce((SELECT jsonb_agg(jsonb_build_object('employee', who, 'section', section, 'action', act, 'at', to_char(at AT TIME ZONE $7, 'YYYY-MM-DD HH24:MI')) ORDER BY at DESC)
                     FROM (SELECT * FROM fe ORDER BY at DESC LIMIT 10) x), '[]'::jsonb),
      'online_now', coalesce((SELECT jsonb_agg(jsonb_build_object('employee', coalesce(nullif(btrim(pd.full_name), ''), 'مستخدم من غير اسم'), 'page', p.current_page) ORDER BY p.last_seen_at DESC)
                     FROM public.user_presence p LEFT JOIN public.profile_directory pd ON pd.id = p.user_id
                     WHERE p.status = 'online' AND p.last_seen_at >= coalesce($8, now()) - interval '10 minutes' AND p.last_seen_at <= coalesce($8, now()) + interval '1 minute'), '[]'::jsonb),
      'metric_note', 'النشاط من سجلات التسجيل والتدقيق في أقسام التطبيق؛ فتح الصفحات من غير تسجيل مش متسجل، والعمليات الآلية مستبعدة',
      'data_until', (SELECT public.ai_asst_local_date(max(at)) FROM ev))
  $q$, src) INTO r USING lo, hi, emp, sec, f, t, tz, _as_of;
  RETURN r;
END $$;

-- م13) الاعتمادات والحاجات المعلّقة في كل الأقسام (أعداد وأقدم عمر بالأيام)
CREATE OR REPLACE FUNCTION public.ai_tool_pending_approvals(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE n timestamptz; web jsonb; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  n := coalesce(_as_of, now());
  IF to_regclass('public.website_inbox') IS NOT NULL THEN
    EXECUTE $q$ SELECT jsonb_build_object('count', count(*), 'oldest_days', floor(extract(epoch FROM $1 - min(coalesce(site_created_at, first_received_at, created_at))) / 86400)::int)
                FROM public.website_inbox WHERE status = 'new' $q$ INTO web USING n;
  END IF;
  WITH x(item, cnt, oldest) AS (
    SELECT 'موافقات الطلبات المكررة', count(*), min(created_at) FROM public.duplicate_order_approvals WHERE status = 'pending'
    UNION ALL SELECT 'حركات خزنة المعمل', count(*), min(created_at) FROM public.lab_treasury_movements WHERE status::text = 'pending'
    UNION ALL SELECT 'مصروفات عهدة المجزر', count(*), min(created_at) FROM public.slaughter_custody_expenses WHERE status::text IN ('pending_review', 'clarification_needed', 'over_limit_pending')
    UNION ALL SELECT 'حركات الخزنة الرئيسية', count(*), min(created_at) FROM public.main_treasury_transactions WHERE status NOT IN ('posted', 'rejected', 'reversed')
    UNION ALL SELECT 'دفعات دبح مستنية اعتماد', count(*), min(created_at) FROM public.slaughter_batches WHERE coalesce(approval_status, 'pending') NOT IN ('approved', 'rejected')
    UNION ALL SELECT 'مخرجات مجزر مستنية استلام المخزن', count(*), min(created_at) FROM public.slaughter_batch_outputs WHERE received_status = 'pending' AND reversed_at IS NULL
    UNION ALL SELECT 'شحنات بيض مستنية استلام المعمل', count(*), min(created_at) FROM public.farm_to_hatchery_shipments WHERE status = 'pending' AND NOT coalesce(is_test, false)
    UNION ALL SELECT 'فواتير مشتريات مصنع اللحوم', count(*), min(created_at) FROM public.meat_factory_purchases WHERE coalesce(status, '') NOT IN ('approved', 'rejected', 'cancelled')
    UNION ALL SELECT 'فواتير تصنيع مصنع اللحوم', count(*), min(created_at) FROM public.meat_manufacturing_invoices WHERE coalesce(status, '') NOT IN ('approved', 'transferred', 'rejected', 'cancelled')
    UNION ALL SELECT 'خصومات الموظفين', count(*), min(created_at) FROM public.hr_deductions WHERE coalesce(status, '') = 'pending'
    UNION ALL SELECT 'طلبات التصحيح', count(*), min(created_at) FROM public.correction_requests WHERE coalesce(status, '') IN ('pending', 'open', 'in_review')
    UNION ALL SELECT 'مهام مراجعة المدير', count(*), min(created_at) FROM public.data_quality_tasks WHERE coalesce(status, '') = 'open')
  SELECT jsonb_build_object(
    'as_of', n,
    'items', coalesce((SELECT jsonb_agg(jsonb_build_object('item', item, 'count', cnt, 'oldest_days', floor(extract(epoch FROM n - oldest) / 86400)::int) ORDER BY cnt DESC) FROM x WHERE cnt > 0), '[]'::jsonb),
    'website_orders_waiting', web,
    'total_pending', (SELECT sum(cnt) FROM x) + coalesce((web ->> 'count')::int, 0),
    'data_until', public.ai_asst_local_date(n))
  INTO r;
  RETURN r;
END $$;

-- م14) السوشيال ميديا: التقارير اليومية للفريق وأرقام الإعلانات المصدّرة والمصروفات
CREATE OR REPLACE FUNCTION public.ai_tool_social_media_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH d AS (SELECT * FROM public.social_media_daily_reports WHERE report_date BETWEEN f AND t),
  a AS (SELECT * FROM public.social_ads_daily_snapshots WHERE day BETWEEN f AND t),
  x AS (SELECT * FROM public.social_media_expenses WHERE expense_date BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'daily_reports', jsonb_build_object('reports', (SELECT count(*) FROM d), 'reviewed', (SELECT count(*) FROM d WHERE status = 'reviewed'),
       'posts', (SELECT coalesce(sum(posts_count), 0) FROM d), 'reels_videos', (SELECT coalesce(sum(reels_videos_count), 0) FROM d),
       'reach', (SELECT coalesce(sum(reach_count), 0) FROM d), 'impressions', (SELECT coalesce(sum(impressions_count), 0) FROM d),
       'interested_customers', (SELECT coalesce(sum(interested_customers_count), 0) FROM d), 'new_followers', (SELECT coalesce(sum(new_followers_count), 0) FROM d),
       'data_until', (SELECT max(report_date) FROM public.social_media_daily_reports)),
    'ads_snapshots', jsonb_build_object('days', (SELECT count(DISTINCT day) FROM a), 'spend', (SELECT round(coalesce(sum(spend), 0)) FROM a),
       'impressions', (SELECT coalesce(sum(impressions), 0) FROM a), 'link_clicks', (SELECT coalesce(sum(link_clicks), 0) FROM a),
       'messaging_results', (SELECT round(coalesce(sum(messaging_results), 0)) FROM a), 'meta_purchases', (SELECT coalesce(sum(meta_purchases), 0) FROM a),
       'data_until', (SELECT max(day) FROM public.social_ads_daily_snapshots)),
    'expenses', jsonb_build_object('amount', (SELECT round(coalesce(sum(amount), 0)) FROM x), 'approved', (SELECT round(coalesce(sum(amount) FILTER (WHERE is_approved), 0)) FROM x),
       'by_type', coalesce((SELECT jsonb_object_agg(ty, a) FROM (SELECT coalesce(expense_type, 'غير محدد') ty, round(sum(amount)) a FROM x GROUP BY 1) y), '{}'::jsonb),
       'data_until', (SELECT max(expense_date) FROM public.social_media_expenses)),
    'metric_note', 'صرف الإعلانات الرسمي مقابل السقف في أداة الإعلانات (من ميتا مباشرة)؛ هنا أرقام تقارير فريق السوشيال',
    'data_until', greatest((SELECT max(report_date) FROM public.social_media_daily_reports), (SELECT max(day) FROM public.social_ads_daily_snapshots), (SELECT max(expense_date) FROM public.social_media_expenses)))
  INTO r;
  RETURN r;
END $$;

-- فهرس صغير لسجل إدارة المحادثات (288 ألف صف أغلبها آلي): بيخلي نشاط الموظفين يقرا صفوف الموظفين بس من غير مسح كامل
CREATE INDEX IF NOT EXISTS cm_audit_log_actor_at_idx ON public.cm_audit_log (at) WHERE actor_id IS NOT NULL;

-- ───── الصلاحيات: الأدوات للمستخدمين المسجّلين بس (والحارس جوه كل أداة)، والمساعد الداخلي مش متاح لـ anon ─────
DO $$
DECLARE fn text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'ai_tool_farm_eggs','ai_tool_farm_flocks','ai_tool_hatchery_batches','ai_tool_hatchery_client_balances','ai_tool_brooding_summary',
      'ai_tool_slaughter_summary','ai_tool_live_ostrich_stock','ai_tool_dept_treasuries','ai_tool_meat_factory_stock','ai_tool_website_store',
      'ai_tool_hr_overview','ai_tool_employee_activity','ai_tool_pending_approvals','ai_tool_social_media_summary'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
  EXECUTE 'REVOKE ALL ON FUNCTION public.ai_asst_action_ar(text) FROM PUBLIC, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.ai_asst_action_ar(text) TO authenticated, service_role';
END $$;
