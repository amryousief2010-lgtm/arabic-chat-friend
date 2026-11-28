-- ============================================================
-- المساعد الصوتي — تصحيح 3 زلات صياغة ظهرت على الإنتاج (موافقة م. عمرو «نعم» 29-11-2026).
-- CREATE OR REPLACE FUNCTION بس للدالتين المتأثرتين: قراءة فقط، نفس SECURITY DEFINER والحارس، من غير جداول أو سياسات أو فهارس.
--   • المزرعة: النموذج عدّ قائمة أسماء مقصوصة عند 8 بدل العدد الحقيقي 12. بقى فيه حقل عربي صريح للعدد، والقائمة كاملة، وجملة must_say.
--   • السوشيال: الرد كان بيتلخبط بين «مفيش تقارير في الفترة» وتاريخ آخر تقرير وأرقام الإعلانات. بقى فيه speech_note مصرية وmust_say.
-- مفيش قراءة من cm_messages ولا cm_ad_attributions ولا catering_* ولا AI_ASSISTANT_TODAY.
-- ============================================================

-- عائلات مزرعة الأمهات: العدد الصريح للعائلات اللي مباضتش، والقائمة كاملة (مش عيّنة من 8)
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
    FROM public.farm_families ff),
  agg AS (
    SELECT
      (SELECT count(*) FROM fam) AS total,
      (SELECT count(*) FROM fam WHERE status = 'active') AS active,
      (SELECT count(*) FROM fam WHERE status IS DISTINCT FROM 'active') AS inactive,
      (SELECT coalesce(sum(fem), 0) FROM fam WHERE status = 'active') AS fem,
      (SELECT coalesce(sum(mal), 0) FROM fam WHERE status = 'active') AS mal,
      (SELECT count(*) FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - 6)) AS no7,
      coalesce((SELECT jsonb_agg(family_number ORDER BY family_number)
                FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - 6)), '[]'::jsonb) AS no7_fams,
      (SELECT count(*) FROM fam WHERE status = 'active' AND (last_egg IS NULL OR last_egg < d - idle)) AS idle_n,
      (SELECT coalesce(sum(egg_count), 0) FROM public.farm_egg_production WHERE production_date BETWEEN d - 6 AND d) AS eggs7
  )
  SELECT jsonb_build_object(
    'as_of', d,
    'families', jsonb_build_object('total', total, 'active', active, 'inactive', inactive),
    'active_birds', jsonb_build_object('females', fem, 'males', mal),
    'العائلات_النشطة_اللي_مباضتش_آخر_7_أيام', no7,
    'active_no_eggs_last_7_days', no7,
    'active_no_eggs_last_7_days_ar', no7::text || ' عيلة نشطة مباضتش آخر 7 أيام',
    'active_no_eggs_last_7_days_families', no7_fams,
    'families_list_is_complete', true,
    'idle_threshold_days', idle,
    'active_idle_over_threshold', idle_n,
    'eggs_last_7_days', eggs7,
    'feed_last_30_days', coalesce((SELECT jsonb_agg(jsonb_build_object('feed', feed_type, 'qty', q, 'unit', u) ORDER BY q DESC)
                                   FROM (SELECT coalesce(feed_type, 'غير محدد') feed_type, round(sum(quantity), 1) q, max(unit) u FROM public.farm_feed_log WHERE log_date BETWEEN d - 29 AND d GROUP BY 1) x), '[]'::jsonb),
    'feed_log_data_until', (SELECT max(log_date) FROM public.farm_feed_log),
    'mortality_note', 'مفيش في التطبيق سجل نافق لمزرعة الأمهات؛ المسجّل عدد الإناث والذكور لكل عائلة بس',
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', jsonb_build_array(no7::text),
      'count', no7,
      'count_cues', jsonb_build_array('مباضتش', 'ما باضتش', 'ماباضتش'),
      'text', 'فيه ' || no7::text || ' عيلة نشطة مباضتش آخر 7 أيام.')),
    'data_until', (SELECT max(production_date) FROM public.farm_egg_production))
  INTO r
  FROM agg;
  RETURN r;
END $$;

-- السوشيال: صياغة مصرية واضحة لما مفيش تقارير في الفترة، من غير خلط مع تاريخ آخر تقرير أو أرقام الإعلانات
CREATE OR REPLACE FUNCTION public.ai_tool_social_media_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb; last_team date; reports int; posts int; reels int; note text;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH d AS (SELECT * FROM public.social_media_daily_reports WHERE report_date BETWEEN f AND t)
  SELECT count(*), coalesce(sum(posts_count), 0), coalesce(sum(reels_videos_count), 0)
  INTO reports, posts, reels FROM d;
  last_team := (SELECT max(report_date) FROM public.social_media_daily_reports);
  note := CASE WHEN reports = 0 THEN
    'مفيش تقرير يومي من فريق السوشيال من ' || public.ai_asst_ar_date(f) || ' لحد ' || public.ai_asst_ar_date(t)
    || '، يعني مفيش عدد بوستات مسجّل للفترة دي. آخر تقرير من الفريق كان يوم ' || coalesce(public.ai_asst_ar_date(last_team), 'تاريخ غير معروف') || '.'
  ELSE
    'فريق السوشيال نزّل ' || posts::text || ' بوست و' || reels::text || ' ريلز من ' || public.ai_asst_ar_date(f) || ' لحد ' || public.ai_asst_ar_date(t)
    || '، من ' || reports::text || ' تقرير يومي. آخر تقرير من الفريق يوم ' || coalesce(public.ai_asst_ar_date(last_team), 'تاريخ غير معروف') || '.'
  END;
  WITH d AS (SELECT * FROM public.social_media_daily_reports WHERE report_date BETWEEN f AND t),
  a AS (SELECT * FROM public.social_ads_daily_snapshots WHERE day BETWEEN f AND t),
  x AS (SELECT * FROM public.social_media_expenses WHERE expense_date BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'speech_note', note,
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', CASE WHEN reports = 0
        THEN jsonb_build_array('مفيش تقرير', coalesce(public.ai_asst_ar_date(last_team), 'x'))
        ELSE jsonb_build_array(posts::text) END,
      'text', note)),
    'تقارير_الفريق_اليومية', jsonb_build_object(
      'تقارير_في_الفترة', reports, 'بوستات_في_الفترة', posts, 'ريلز_في_الفترة', reels,
      'آخر_تقرير_من_الفريق', public.ai_asst_ar_date(last_team),
      'ملاحظة', CASE WHEN reports = 0 THEN 'مفيش تقرير يومي في الفترة المطلوبة؛ متقولش إن البوستات كانت صفر لحد تاريخ آخر تقرير' ELSE 'الأرقام دي من تقارير الفريق اليومية، مش من إعلانات ميتا' END),
    'daily_reports', jsonb_build_object('reports', reports, 'reviewed', (SELECT count(*) FROM d WHERE status = 'reviewed'),
       'posts', posts, 'reels_videos', reels,
       'reach', (SELECT coalesce(sum(reach_count), 0) FROM d), 'impressions', (SELECT coalesce(sum(impressions_count), 0) FROM d),
       'interested_customers', (SELECT coalesce(sum(interested_customers_count), 0) FROM d), 'new_followers', (SELECT coalesce(sum(new_followers_count), 0) FROM d),
       'data_until', last_team),
    'ads_snapshots', jsonb_build_object('days', (SELECT count(DISTINCT day) FROM a), 'spend', (SELECT round(coalesce(sum(spend), 0)) FROM a),
       'impressions', (SELECT coalesce(sum(impressions), 0) FROM a), 'link_clicks', (SELECT coalesce(sum(link_clicks), 0) FROM a),
       'messaging_results', (SELECT round(coalesce(sum(messaging_results), 0)) FROM a), 'meta_purchases', (SELECT coalesce(sum(meta_purchases), 0) FROM a),
       'note', 'أرقام إعلانات ميتا المصدّرة، مش بوستات فريق السوشيال',
       'data_until', (SELECT max(day) FROM public.social_ads_daily_snapshots)),
    'expenses', jsonb_build_object('amount', (SELECT round(coalesce(sum(amount), 0)) FROM x), 'approved', (SELECT round(coalesce(sum(amount) FILTER (WHERE is_approved), 0)) FROM x),
       'by_type', coalesce((SELECT jsonb_object_agg(ty, a) FROM (SELECT coalesce(expense_type, 'غير محدد') ty, round(sum(amount)) a FROM x GROUP BY 1) y), '{}'::jsonb),
       'data_until', (SELECT max(expense_date) FROM public.social_media_expenses)),
    'metric_note', 'صرف الإعلانات الرسمي مقابل السقف في أداة الإعلانات (من ميتا مباشرة)؛ هنا أرقام تقارير فريق السوشيال منفصلة عن أرقام الإعلانات',
    'data_until', greatest(last_team, (SELECT max(day) FROM public.social_ads_daily_snapshots), (SELECT max(expense_date) FROM public.social_media_expenses)))
  INTO r;
  RETURN r;
END $$;
