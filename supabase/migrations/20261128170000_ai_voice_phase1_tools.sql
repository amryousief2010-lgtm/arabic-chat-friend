-- ============================================================
-- المساعد الصوتي — المرحلة 1 (موافقة م. عمرو «موافق» 28-11-2026): 39 أداة قراءة فقط.
-- المحادثات 6، المكالمات 6، الطلبات 6، الشحن 3، زودكس 2، التحصيل 3، المرتجعات 1، المخزون 4، المشتريات والمصانع 5، العملاء المجهّلون 3.
-- القرارات المطبّقة:
--   D1: الجودة والاعتراضات من عيّنة cm_chat_analysis / cm_call_analysis الموجودة فقط، وكل نتيجة فيها حجم العيّنة. مفيش تحليل جديد ولا صرف.
--   D4: العملاء أعداد وشرائح بس، وأي مجموعة أقل من 5 بتتدمج في «أخرى» أو بتستخبى، ومفيش ترتيب لأكبر العملاء.
--   D6: كل الأدوات SECURITY DEFINER للقراءة فقط (عشان بوابة cm_gate لكل صف بطيئة)، والحماية جوه كل أداة:
--       ai_asst_guard() = الدور (مدير عام / مدير تنفيذي / مدير مبيعات)، ولأدوات المحادثات والمكالمات كمان cm_can_read_all().
--       من غير أي تغيير في سياسات RLS.
-- القواعد: مفيش أسماء عملاء ولا تليفونات ولا عناوين ولا أرقام طلبات/بوالص في أي ناتج. مفيش كتابة.
-- مش بنقرا: cm_messages، cm_ad_attributions (ولا العروض اللي بتقراه)، أي جدول catering_*. زودكس والمحاسب قراءة بس.
-- كل ناتج فيه period (لو ليه فترة) و data_until (تاريخ آخر بيانات في المصدر) عشان المساعد يقوله.
-- ============================================================

-- ───── مساعدات داخلية ─────
CREATE OR REPLACE FUNCTION public.ai_asst_guard(_cm boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
  PERFORM public.ai_asst_require(ARRAY['general_manager','executive_manager','sales_manager']::public.app_role[]);
  IF _cm AND NOT public.cm_can_read_all() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.ai_asst_tz()
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce((SELECT k.timezone FROM public.cm_kpi_settings k WHERE k.id = 1), 'Africa/Cairo')
$$;

CREATE OR REPLACE FUNCTION public.ai_asst_local_date(_ts timestamptz)
RETURNS date LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (_ts AT TIME ZONE public.ai_asst_tz())::date
$$;

-- تحويل محادثات فترة لطلبات (نفس منطق cm_conversation_order_matches_v: نفس الرقم وطلب غير ملغي من يوم قبل المحادثة لحد نافذة التحويل)
-- داخلية بس: مش متاحة للمستخدمين، والأدوات بتستعملها وتطلّع أعداد بس.
CREATE OR REPLACE FUNCTION public.ai_asst_chat_conversions(_lo timestamptz, _hi timestamptz)
RETURNS TABLE (conv_id uuid, mid uuid, campaign text, from_ads boolean, converted boolean, orders int, order_value numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH k AS (SELECT coalesce((SELECT conversion_window_days FROM public.cm_kpi_settings WHERE id = 1), 7) AS win),
  conv AS (
    SELECT c.id, c.phone_norm, c.first_inbound_at,
           coalesce(c.owner_moderator_id, l.owner_moderator_id, c.assigned_moderator_id) AS mid,
           (c.ad_id IS NOT NULL OR c.campaign_id IS NOT NULL) AS from_ads,
           CASE WHEN c.campaign_id IS NOT NULL THEN coalesce(cp.name, 'حملة بدون اسم')
                WHEN c.ad_id IS NOT NULL THEN 'إعلان من غير حملة'
                ELSE 'من غير إعلان' END AS campaign
    FROM public.cm_conversations c
    LEFT JOIN public.cm_lines l ON l.id = c.line_id
    LEFT JOIN public.cm_campaigns cp ON cp.id = c.campaign_id
    WHERE NOT coalesce(c.is_demo, false) AND c.first_inbound_at >= _lo AND c.first_inbound_at < _hi),
  pc AS (
    SELECT public.normalize_phone_eg(cu.phone) AS pn, cu.id FROM public.customers cu WHERE cu.phone IS NOT NULL
    UNION SELECT public.normalize_phone_eg(cu.phone2), cu.id FROM public.customers cu WHERE coalesce(btrim(cu.phone2), '') <> ''
    UNION SELECT cp.phone_norm, cp.customer_id FROM public.cm_contact_phones cp WHERE cp.is_valid AND cp.customer_id IS NOT NULL),
  m AS (
    SELECT cv.id AS conv_id, o.id AS order_id, coalesce(o.total, 0) AS total
    FROM conv cv CROSS JOIN k JOIN pc ON pc.pn = cv.phone_norm
    JOIN public.orders o ON o.customer_id = pc.id AND o.status <> 'cancelled'
      AND o.created_at >= cv.first_inbound_at - interval '1 day' AND o.created_at < cv.first_inbound_at + make_interval(days => k.win)
    WHERE cv.phone_norm IS NOT NULL
    UNION
    SELECT l.conversation_id, o.id, coalesce(o.total, 0)
    FROM public.cm_conversation_orders l JOIN conv cv ON cv.id = l.conversation_id CROSS JOIN k
    JOIN public.orders o ON o.id = l.order_id AND o.status <> 'cancelled'
      AND o.created_at >= cv.first_inbound_at AND o.created_at < cv.first_inbound_at + make_interval(days => k.win)),
  agg AS (SELECT m.conv_id, count(DISTINCT m.order_id)::int AS n, sum(m.total) AS v FROM m GROUP BY 1)
  SELECT cv.id, cv.mid, cv.campaign, cv.from_ads, (a.n IS NOT NULL), coalesce(a.n, 0), coalesce(a.v, 0)
  FROM conv cv LEFT JOIN agg a ON a.conv_id = cv.id
$$;

-- تحويل مكالمات فترة لطلبات (نفس منطق cm_call_order_matches_v)
CREATE OR REPLACE FUNCTION public.ai_asst_call_conversions(_lo timestamptz, _hi timestamptz)
RETURNS TABLE (call_id uuid, mid uuid, answered boolean, converted boolean, orders int, order_value numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH k AS (SELECT coalesce((SELECT conversion_window_days FROM public.cm_kpi_settings WHERE id = 1), 7) AS win),
  cl AS (SELECT x.id, x.phone_norm, x.started_at, x.moderator_id, (x.status = 'answered') AS answered
         FROM public.cm_calls x WHERE x.direction = 'inbound' AND x.started_at >= _lo AND x.started_at < _hi),
  pc AS (
    SELECT public.normalize_phone_eg(cu.phone) AS pn, cu.id FROM public.customers cu WHERE cu.phone IS NOT NULL
    UNION SELECT public.normalize_phone_eg(cu.phone2), cu.id FROM public.customers cu WHERE coalesce(btrim(cu.phone2), '') <> ''
    UNION SELECT cp.phone_norm, cp.customer_id FROM public.cm_contact_phones cp WHERE cp.is_valid AND cp.customer_id IS NOT NULL),
  m AS (
    SELECT cl.id AS call_id, count(DISTINCT o.id)::int AS n, sum(coalesce(o.total, 0)) AS v
    FROM cl CROSS JOIN k JOIN pc ON pc.pn = cl.phone_norm
    JOIN public.orders o ON o.customer_id = pc.id AND o.status <> 'cancelled'
      AND o.created_at >= cl.started_at AND o.created_at < cl.started_at + make_interval(days => k.win)
    WHERE cl.phone_norm IS NOT NULL GROUP BY 1)
  SELECT cl.id, cl.moderator_id, cl.answered, (m.n IS NOT NULL), coalesce(m.n, 0), coalesce(m.v, 0)
  FROM cl LEFT JOIN m ON m.call_id = cl.id
$$;

-- تصنيف طريقة الشحن (من غير بيانات عميل)
CREATE OR REPLACE FUNCTION public.ai_asst_carrier(_shipping_company text, _bill text, _zodex timestamptz, _fulfillment text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _shipping_company = 'مندوب خاص' THEN 'مندوب خاص'
              WHEN _bill IS NOT NULL OR _zodex IS NOT NULL THEN 'زودكس'
              WHEN _fulfillment = 'pickup' THEN 'استلام من المقر'
              ELSE 'غير محدد' END
$$;

-- ═════════════ أ. المحادثات ═════════════

-- أ1) إمتى بتتأخر الردود (بالساعة واليوم) + اللي ماترديش عليها والمهجورة
CREATE OR REPLACE FUNCTION public.ai_tool_chat_delay_patterns(_from date, _to date, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; s public.cm_kpi_settings; lo timestamptz; hi timestamptz; ref timestamptz := coalesce(_as_of, now()); r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  SELECT * INTO s FROM public.cm_kpi_settings WHERE id = 1;
  lo := f::timestamp AT TIME ZONE s.timezone; hi := (t + 1)::timestamp AT TIME ZONE s.timezone;
  WITH b AS (
    SELECT extract(hour FROM c.first_inbound_at AT TIME ZONE s.timezone)::int AS hr,
           extract(dow FROM c.first_inbound_at AT TIME ZONE s.timezone)::int AS dw,
           c.first_reply_at,
           public.ai_asst_service_minutes(coalesce(c.clock_started_at, c.first_inbound_at), c.first_reply_at, s.timezone, s.service_window_start, s.service_window_end) AS mins,
           (c.status IN ('open', 'pending') AND c.last_inbound_at IS NOT NULL AND (c.last_outbound_at IS NULL OR c.last_outbound_at < c.last_inbound_at)
            AND c.last_inbound_at <= ref
            AND public.ai_asst_service_minutes(c.last_inbound_at, ref, s.timezone, s.service_window_start, s.service_window_end) >= coalesce(s.abandoned_minutes, 30)) AS abandoned
    FROM public.cm_conversations c
    WHERE NOT coalesce(c.is_demo, false) AND c.first_inbound_at >= lo AND c.first_inbound_at < hi),
  h AS (SELECT hr, count(*) AS chats, round(avg(mins), 1) AS avg_first_reply_min FROM b GROUP BY hr),
  w AS (SELECT dw, count(*) AS chats, round(avg(mins), 1) AS avg_first_reply_min FROM b GROUP BY dw)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'metric_note', 'أول رد بدقايق ساعات الخدمة، والساعة بتوقيت القاهرة لأول رسالة من العميل. أبطأ الساعات = أعلى متوسط أول رد للساعات اللي فيها 5 محادثات أو أكتر. المهجورة = مفتوحة وآخر رسالة من العميل من غير رد بقالها ' || coalesce(s.abandoned_minutes, 30) || ' دقيقة خدمة أو أكتر',
    'chats', (SELECT count(*) FROM b),
    'unanswered', (SELECT count(*) FROM b WHERE first_reply_at IS NULL),
    'abandoned_now', (SELECT count(*) FROM b WHERE abandoned),
    'slowest_hours', coalesce((SELECT jsonb_agg(jsonb_build_object('hour', hr, 'chats', chats, 'avg_first_reply_min', avg_first_reply_min) ORDER BY avg_first_reply_min DESC)
                               FROM (SELECT * FROM h WHERE chats >= 5 AND avg_first_reply_min IS NOT NULL ORDER BY avg_first_reply_min DESC LIMIT 3) x), '[]'::jsonb),
    'busiest_hours', coalesce((SELECT jsonb_agg(jsonb_build_object('hour', hr, 'chats', chats, 'avg_first_reply_min', avg_first_reply_min) ORDER BY chats DESC)
                               FROM (SELECT * FROM h ORDER BY chats DESC LIMIT 3) x), '[]'::jsonb),
    'by_weekday', coalesce((SELECT jsonb_agg(jsonb_build_object('day', (ARRAY['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'])[dw + 1],
                               'chats', chats, 'avg_first_reply_min', avg_first_reply_min) ORDER BY dw) FROM w), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(first_inbound_at)) FROM public.cm_conversations WHERE NOT coalesce(is_demo, false)))
  INTO r;
  RETURN r;
END $$;

-- أ2) تحويل المحادثات لطلبات (إجمالي ولكل مودريتور)
CREATE OR REPLACE FUNCTION public.ai_tool_chat_conversion(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH x AS (SELECT * FROM public.ai_asst_chat_conversions(lo, hi)),
  per AS (SELECT coalesce(m.display_name, 'غير موزّعة') AS moderator, count(*) AS chats, count(*) FILTER (WHERE x.converted) AS converted_chats,
                 round(100.0 * count(*) FILTER (WHERE x.converted) / nullif(count(*), 0), 1) AS conversion_pct, sum(x.orders) AS orders
          FROM x LEFT JOIN public.cm_moderators m ON m.id = x.mid GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'المحادثة «اتحولت» لو نفس رقم العميل عمل طلب غير ملغي خلال نافذة التحويل (7 أيام افتراضيًا)، أو اتربطت بطلب يدويًا',
    'chats', (SELECT count(*) FROM x),
    'converted_chats', (SELECT count(*) FROM x WHERE converted),
    'conversion_pct', (SELECT round(100.0 * count(*) FILTER (WHERE converted) / nullif(count(*), 0), 1) FROM x),
    'orders_from_chats', (SELECT coalesce(sum(orders), 0) FROM x),
    'orders_value', (SELECT round(coalesce(sum(order_value), 0)) FROM x),
    'best_moderator_by_conversion', (SELECT jsonb_build_object('moderator', moderator, 'conversion_pct', conversion_pct, 'chats', chats)
                                     FROM per WHERE chats >= 20 AND moderator <> 'غير موزّعة' ORDER BY conversion_pct DESC NULLS LAST LIMIT 1),
    'worst_moderator_by_conversion', (SELECT jsonb_build_object('moderator', moderator, 'conversion_pct', conversion_pct, 'chats', chats)
                                      FROM per WHERE chats >= 20 AND moderator <> 'غير موزّعة' ORDER BY conversion_pct ASC NULLS LAST LIMIT 1),
    'moderators', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.chats DESC) FROM (SELECT * FROM per ORDER BY chats DESC LIMIT 10) p), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(first_inbound_at)) FROM public.cm_conversations WHERE NOT coalesce(is_demo, false)))
  INTO r;
  RETURN r;
END $$;

-- أ3) التحويل حسب الحملة (من cm_conversations.campaign_id/ad_id، مش من cm_ad_attributions)
CREATE OR REPLACE FUNCTION public.ai_tool_chat_conversion_by_campaign(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH x AS (SELECT * FROM public.ai_asst_chat_conversions(lo, hi)),
  per AS (SELECT campaign, bool_or(from_ads) AS is_ad, count(*) AS chats, count(*) FILTER (WHERE converted) AS converted_chats,
                 round(100.0 * count(*) FILTER (WHERE converted) / nullif(count(*), 0), 1) AS conversion_pct,
                 sum(orders) AS orders, round(sum(order_value)) AS orders_value
          FROM x GROUP BY campaign)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'الحملة من بيانات المحادثة نفسها. التحويل = طلب غير ملغي لنفس الرقم خلال نافذة التحويل',
    'ads_chats', (SELECT count(*) FROM x WHERE from_ads),
    'ads_conversion_pct', (SELECT round(100.0 * count(*) FILTER (WHERE converted) / nullif(count(*), 0), 1) FROM x WHERE from_ads),
    'organic_chats', (SELECT count(*) FROM x WHERE NOT from_ads),
    'organic_conversion_pct', (SELECT round(100.0 * count(*) FILTER (WHERE converted) / nullif(count(*), 0), 1) FROM x WHERE NOT from_ads),
    'best_campaign_by_conversion', (SELECT jsonb_build_object('campaign', campaign, 'conversion_pct', conversion_pct, 'chats', chats)
                                    FROM per WHERE is_ad AND chats >= 20 ORDER BY conversion_pct DESC NULLS LAST LIMIT 1),
    'campaigns', coalesce((SELECT jsonb_agg(to_jsonb(p) - 'is_ad' ORDER BY p.chats DESC) FROM (SELECT * FROM per WHERE is_ad ORDER BY chats DESC LIMIT 8) p), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(first_inbound_at)) FROM public.cm_conversations WHERE NOT coalesce(is_demo, false)))
  INTO r;
  RETURN r;
END $$;

-- أ4) جودة الردود — من عيّنة التحليل الموجودة بس (D1)
CREATE OR REPLACE FUNCTION public.ai_tool_chat_quality(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH c AS (SELECT c.id, coalesce(c.owner_moderator_id, l.owner_moderator_id, c.assigned_moderator_id) AS mid
             FROM public.cm_conversations c LEFT JOIN public.cm_lines l ON l.id = c.line_id
             WHERE NOT coalesce(c.is_demo, false) AND c.first_inbound_at >= lo AND c.first_inbound_at < hi),
  a AS (SELECT c.mid, x.quality_score, x.outcome, x.followup_needed
        FROM c JOIN public.cm_chat_analysis x ON x.conversation_id = c.id WHERE x.status = 'done'),
  per AS (SELECT coalesce(m.display_name, 'غير موزّعة') AS moderator, count(*) AS analysed, round(avg(a.quality_score), 1) AS avg_quality
          FROM a LEFT JOIN public.cm_moderators m ON m.id = a.mid GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'scale', 'من 1 لـ 5',
    'chats_in_period', (SELECT count(*) FROM c),
    'analysed_in_period', (SELECT count(*) FROM a),
    'sample_note', 'التقييم محسوب من المحادثات المحلَّلة بالذكاء الاصطناعي بس، مش من كل المحادثات',
    'avg_quality_score', (SELECT round(avg(quality_score), 1) FROM a),
    'followup_needed', (SELECT count(*) FROM a WHERE followup_needed),
    'outcomes', coalesce((SELECT jsonb_object_agg(coalesce(outcome, 'غير محدد'), n) FROM (SELECT outcome, count(*) n FROM a GROUP BY 1) q), '{}'::jsonb),
    'moderators', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.analysed DESC) FROM per p), '[]'::jsonb),
    'all_time_sample', (SELECT jsonb_build_object('analysed', count(*), 'avg_quality_score', round(avg(quality_score), 1),
                               'from', public.ai_asst_local_date(min(analyzed_at)), 'to', public.ai_asst_local_date(max(analyzed_at)))
                        FROM public.cm_chat_analysis WHERE status = 'done'),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

-- أ5) اعتراضات العملاء وأنواع المحادثات — من نفس العيّنة (D1)
CREATE OR REPLACE FUNCTION public.ai_tool_chat_objections(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH a AS (SELECT x.objections, x.category
             FROM public.cm_conversations c JOIN public.cm_chat_analysis x ON x.conversation_id = c.id
             WHERE x.status = 'done' AND NOT coalesce(c.is_demo, false) AND c.first_inbound_at >= lo AND c.first_inbound_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'analysed_in_period', (SELECT count(*) FROM a),
    'sample_note', 'من المحادثات المحلَّلة بالذكاء الاصطناعي بس',
    'top_objections', coalesce((SELECT jsonb_agg(jsonb_build_object('objection', o, 'count', n) ORDER BY n DESC)
                                FROM (SELECT o, count(*) n FROM a, unnest(a.objections) o GROUP BY o ORDER BY n DESC LIMIT 6) q), '[]'::jsonb),
    'categories', coalesce((SELECT jsonb_object_agg(coalesce(category, 'غير محدد'), n) FROM (SELECT category, count(*) n FROM a GROUP BY 1) q), '{}'::jsonb),
    'all_time_analysed', (SELECT count(*) FROM public.cm_chat_analysis WHERE status = 'done'),
    'all_time_top_objections', coalesce((SELECT jsonb_agg(jsonb_build_object('objection', o, 'count', n) ORDER BY n DESC)
                                FROM (SELECT o, count(*) n FROM public.cm_chat_analysis x, unnest(x.objections) o WHERE x.status = 'done' GROUP BY o ORDER BY n DESC LIMIT 5) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

-- أ6) الشيفتات والإجازات ليوم معيّن (أسماء موظفين بس)
CREATE OR REPLACE FUNCTION public.ai_tool_chat_shift_coverage(_date date DEFAULT NULL, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE tz text; ref timestamptz := coalesce(_as_of, now()); d date; nowt time; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  tz := public.ai_asst_tz();
  d := coalesce(_date, (ref AT TIME ZONE tz)::date);
  nowt := (ref AT TIME ZONE tz)::time;
  WITH sh AS (
    SELECT s.slot_no, s.label, s.starts_at, s.ends_at, m.display_name AS moderator
    FROM public.cm_shift_assignments s LEFT JOIN public.cm_moderators m ON m.id = s.moderator_id
    WHERE s.work_date = d),
  off AS (
    SELECT DISTINCT m.display_name FROM public.cm_weekly_days_off o JOIN public.cm_moderators m ON m.id = o.moderator_id
    WHERE o.dow = extract(dow FROM d) AND o.valid_from <= d AND (o.valid_to IS NULL OR o.valid_to >= d) AND m.is_active)
  SELECT jsonb_build_object(
    'date', d,
    'shifts', coalesce((SELECT jsonb_agg(jsonb_build_object('shift', coalesce(label, 'شيفت ' || slot_no), 'from', to_char(starts_at, 'HH24:MI'),
                               'to', to_char(ends_at, 'HH24:MI'), 'moderator', coalesce(moderator, 'مش متحدد')) ORDER BY slot_no) FROM sh), '[]'::jsonb),
    'on_shift_now', CASE WHEN d = (ref AT TIME ZONE tz)::date THEN coalesce((SELECT jsonb_agg(DISTINCT moderator) FROM sh
                       WHERE moderator IS NOT NULL AND ((starts_at <= ends_at AND nowt >= starts_at AND nowt < ends_at)
                          OR (starts_at > ends_at AND (nowt >= starts_at OR nowt < ends_at)))), '[]'::jsonb) END,
    'weekly_day_off', coalesce((SELECT jsonb_agg(display_name) FROM off), '[]'::jsonb),
    'shifts_recorded_for_date', (SELECT count(*) FROM sh) > 0,
    'data_until', (SELECT max(work_date) FROM public.cm_shift_assignments))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ب. المكالمات ═════════════
-- اسم الخط: لو فيه رقم (5 أرقام أو أكتر) بيتخبّى ويتقال «خط» + آخر جزء من غير أرقام.
CREATE OR REPLACE FUNCTION public.ai_asst_line_label(_label text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _label IS NULL OR btrim(_label) = '' THEN 'خط غير مسمّى'
              WHEN _label ~ '[0-9٠-٩]{5,}' THEN coalesce(nullif(btrim(regexp_replace(_label, '[+0-9٠-٩ ()-]{5,}', '', 'g')), ''), 'خط برقم مخفي')
              ELSE _label END
$$;

-- ب1) ملخص المكالمات: الواردة/الفايتة بالساعة والخط والمودريتور
CREATE OR REPLACE FUNCTION public.ai_tool_calls_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH c AS (SELECT x.status, x.direction, x.duration_sec, x.moderator_id, x.line_id,
                    extract(hour FROM x.started_at AT TIME ZONE tz)::int AS hr
             FROM public.cm_calls x WHERE x.started_at >= lo AND x.started_at < hi),
  i AS (SELECT * FROM c WHERE direction = 'inbound')
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'inbound', (SELECT count(*) FROM i),
    'inbound_answered', (SELECT count(*) FROM i WHERE status = 'answered'),
    'inbound_missed', (SELECT count(*) FROM i WHERE status = 'missed'),
    'answer_rate_pct', (SELECT round(100.0 * count(*) FILTER (WHERE status = 'answered') / nullif(count(*), 0), 1) FROM i),
    'outbound', (SELECT count(*) FROM c WHERE direction = 'outbound'),
    'avg_answered_duration_min', (SELECT round(avg(duration_sec) / 60.0, 1) FROM i WHERE status = 'answered' AND duration_sec > 0),
    'busiest_hours', coalesce((SELECT jsonb_agg(jsonb_build_object('hour', hr, 'inbound', n, 'missed', m) ORDER BY n DESC)
                     FROM (SELECT hr, count(*) n, count(*) FILTER (WHERE status = 'missed') m FROM i GROUP BY hr ORDER BY 2 DESC LIMIT 3) q), '[]'::jsonb),
    'most_missed_hours', coalesce((SELECT jsonb_agg(jsonb_build_object('hour', hr, 'missed', m, 'inbound', n) ORDER BY m DESC)
                     FROM (SELECT hr, count(*) n, count(*) FILTER (WHERE status = 'missed') m FROM i GROUP BY hr HAVING count(*) FILTER (WHERE status = 'missed') > 0 ORDER BY 3 DESC LIMIT 3) q), '[]'::jsonb),
    'by_line', coalesce((SELECT jsonb_agg(jsonb_build_object('line', public.ai_asst_line_label(l.label), 'inbound', q.n, 'missed', q.m) ORDER BY q.n DESC)
                     FROM (SELECT line_id, count(*) n, count(*) FILTER (WHERE status = 'missed') m FROM i GROUP BY line_id) q
                     LEFT JOIN public.cm_lines l ON l.id = q.line_id), '[]'::jsonb),
    'by_moderator', coalesce((SELECT jsonb_agg(jsonb_build_object('moderator', coalesce(m.display_name, 'غير محدد'), 'answered', q.n) ORDER BY q.n DESC)
                     FROM (SELECT moderator_id, count(*) n FROM i WHERE status = 'answered' GROUP BY 1 ORDER BY 2 DESC LIMIT 10) q
                     LEFT JOIN public.cm_moderators m ON m.id = q.moderator_id), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ب2) المكالمات الفايتة واتعمل لها متابعة ولا لأ
CREATE OR REPLACE FUNCTION public.ai_tool_calls_missed(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH m AS (
    SELECT x.id, x.started_at, x.followed_up_at,
           (SELECT min(o.started_at) FROM public.cm_calls o WHERE o.direction = 'outbound' AND o.phone_norm = x.phone_norm
              AND x.phone_norm IS NOT NULL AND o.started_at > x.started_at AND o.started_at < x.started_at + interval '3 days') AS callback_at
    FROM public.cm_calls x WHERE x.direction = 'inbound' AND x.status = 'missed' AND x.started_at >= lo AND x.started_at < hi),
  z AS (SELECT *, CASE WHEN followed_up_at IS NULL THEN callback_at WHEN callback_at IS NULL THEN followed_up_at
                       ELSE least(followed_up_at, callback_at) END AS fu FROM m)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'metric_note', 'المتابعة = اتسجّل إنها اتتابعت أو اتعمل للرقم مكالمة صادرة خلال 3 أيام. متابعة الواتساب مش محسوبة هنا',
    'missed', (SELECT count(*) FROM z),
    'followed_up', (SELECT count(*) FROM z WHERE fu IS NOT NULL),
    'not_followed_up', (SELECT count(*) FROM z WHERE fu IS NULL),
    'followup_pct', (SELECT round(100.0 * count(*) FILTER (WHERE fu IS NOT NULL) / nullif(count(*), 0), 1) FROM z),
    'median_followup_min', (SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM fu - started_at) / 60.0))::numeric, 0) FROM z WHERE fu IS NOT NULL),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ب3) المكالمات الفايتة اللي لسه محتاجة رد دلوقتي
CREATE OR REPLACE FUNCTION public.ai_tool_calls_followup_backlog(_hours int DEFAULT 48, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); h int := greatest(1, least(coalesce(_hours, 48), 168)); lim int; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  lim := coalesce((SELECT missed_call_followup_min FROM public.cm_kpi_settings WHERE id = 1), 30);
  WITH b AS (
    SELECT x.id, x.started_at, x.line_id
    FROM public.cm_calls x
    WHERE x.direction = 'inbound' AND x.status = 'missed' AND x.followed_up_at IS NULL
      AND x.started_at >= ref - make_interval(hours => h) AND x.started_at <= ref - make_interval(mins => lim)
      AND NOT EXISTS (SELECT 1 FROM public.cm_calls o WHERE o.phone_norm = x.phone_norm AND x.phone_norm IS NOT NULL
                        AND o.started_at > x.started_at AND o.started_at <= ref
                        AND (o.direction = 'outbound' OR o.status = 'answered')))
  SELECT jsonb_build_object(
    'as_of', ref, 'window_hours', h, 'followup_target_min', lim,
    'metric_note', 'فايتة من غير متابعة مسجّلة ولا مكالمة صادرة/مردودة بعدها، وعدّى عليها أكتر من ' || lim || ' دقيقة',
    'pending_followups', (SELECT count(*) FROM b),
    'oldest_waiting_hours', (SELECT round(extract(epoch FROM ref - min(started_at)) / 3600.0, 1) FROM b),
    'by_line', coalesce((SELECT jsonb_agg(jsonb_build_object('line', public.ai_asst_line_label(l.label), 'pending', q.n) ORDER BY q.n DESC)
                 FROM (SELECT line_id, count(*) n FROM b GROUP BY 1) q LEFT JOIN public.cm_lines l ON l.id = q.line_id), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ب4) تقييم المودريتورز في المكالمات — من عيّنة التحليل (D1)
CREATE OR REPLACE FUNCTION public.ai_tool_calls_ratings(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH a AS (SELECT c.moderator_id, x.handling_score, x.order_placed_or_promised, x.followup_needed
             FROM public.cm_calls c JOIN public.cm_call_analysis x ON x.call_id = c.id
             WHERE x.status = 'done' AND c.started_at >= lo AND c.started_at < hi),
  per AS (SELECT coalesce(m.display_name, 'غير محدد') AS moderator, count(*) AS analysed_calls, round(avg(a.handling_score), 1) AS avg_score,
                 count(*) FILTER (WHERE a.order_placed_or_promised) AS orders_placed_or_promised
          FROM a LEFT JOIN public.cm_moderators m ON m.id = a.moderator_id GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'scale', 'من 1 لـ 5',
    'analysed_calls', (SELECT count(*) FROM a),
    'sample_note', 'التقييم من المكالمات المحلَّلة بالذكاء الاصطناعي بس، مش كل المكالمات',
    'avg_score', (SELECT round(avg(handling_score), 1) FROM a),
    'moderators', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.avg_score DESC NULLS LAST) FROM per p), '[]'::jsonb),
    'all_time_sample', (SELECT jsonb_build_object('analysed_calls', count(*), 'avg_score', round(avg(handling_score), 1)) FROM public.cm_call_analysis WHERE status = 'done'),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

-- ب5) اعتراضات المكالمات ومقارنتها بالفترة اللي قبلها (D1)
CREATE OR REPLACE FUNCTION public.ai_tool_calls_objections(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; plo timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  plo := (f - (t - f + 1))::timestamp AT TIME ZONE tz;
  WITH a AS (SELECT (c.started_at >= lo) AS cur, x.objections
             FROM public.cm_calls c JOIN public.cm_call_analysis x ON x.call_id = c.id
             WHERE x.status = 'done' AND c.started_at >= plo AND c.started_at < hi),
  o AS (SELECT ob, count(*) FILTER (WHERE cur) AS cur_n, count(*) FILTER (WHERE NOT cur) AS prev_n FROM a, unnest(a.objections) ob GROUP BY ob)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'previous_period', jsonb_build_object('from', f - (t - f + 1), 'to', f - 1),
    'analysed_calls', (SELECT count(*) FROM a WHERE cur),
    'analysed_calls_previous', (SELECT count(*) FROM a WHERE NOT cur),
    'sample_note', 'من المكالمات المحلَّلة بالذكاء الاصطناعي بس',
    'top_objections', coalesce((SELECT jsonb_agg(jsonb_build_object('objection', ob, 'count', cur_n, 'previous_count', prev_n) ORDER BY cur_n DESC)
                       FROM (SELECT * FROM o WHERE cur_n > 0 ORDER BY cur_n DESC LIMIT 6) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

-- ب6) المكالمات اللي جابت طلبات
CREATE OR REPLACE FUNCTION public.ai_tool_calls_to_orders(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH x AS (SELECT * FROM public.ai_asst_call_conversions(lo, hi)),
  per AS (SELECT coalesce(m.display_name, 'غير محدد') AS moderator, count(*) AS answered_calls, count(*) FILTER (WHERE x.converted) AS converted_calls,
                 round(100.0 * count(*) FILTER (WHERE x.converted) / nullif(count(*), 0), 1) AS conversion_pct
          FROM x LEFT JOIN public.cm_moderators m ON m.id = x.mid WHERE x.answered GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'المكالمة «جابت طلب» لو نفس الرقم عمل طلب غير ملغي خلال نافذة التحويل بعد المكالمة',
    'inbound_calls', (SELECT count(*) FROM x),
    'answered_calls', (SELECT count(*) FROM x WHERE answered),
    'converted_calls', (SELECT count(*) FROM x WHERE converted),
    'conversion_pct_of_answered', (SELECT round(100.0 * count(*) FILTER (WHERE converted) / nullif(count(*), 0), 1) FROM x WHERE answered),
    'converted_missed_calls', (SELECT count(*) FROM x WHERE converted AND NOT answered),
    'orders_from_calls', (SELECT coalesce(sum(orders), 0) FROM x),
    'orders_value', (SELECT round(coalesce(sum(order_value), 0)) FROM x),
    'moderators', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.answered_calls DESC) FROM per p), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ج. الطلبات ═════════════
-- مصدر الطلب بعد توحيد الكتابة (إعلان/اعلان، واتس/واتساب…)
CREATE OR REPLACE FUNCTION public.ai_asst_order_source(_src text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _src IS NULL OR btrim(_src) = '' THEN 'غير محدد'
              WHEN _src IN ('إعلان', 'اعلان') THEN 'إعلان'
              WHEN _src IN ('حملات واتس', 'حملات واتساب') THEN 'حملات واتساب'
              ELSE btrim(_src) END
$$;

-- ج1) حالة الطلبات: الحالة والتحصيل والدفع والمخزون وطريقة الاستلام
CREATE OR REPLACE FUNCTION public.ai_tool_orders_status_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT status, collection_status, payment_status, stock_status, fulfillment_type, coalesce(total, 0) AS total
             FROM public.orders WHERE created_at >= lo AND created_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'orders', (SELECT count(*) FROM o),
    'value', (SELECT round(sum(total)) FROM o),
    'by_status', coalesce((SELECT jsonb_object_agg(k, jsonb_build_object('orders', n, 'value', v)) FROM (
        SELECT CASE status WHEN 'pending' THEN 'معلق' WHEN 'delivered' THEN 'اتسلّم' WHEN 'cancelled' THEN 'ملغي' ELSE coalesce(status, 'غير محدد') END k,
               count(*) n, round(sum(total)) v FROM o GROUP BY 1) q), '{}'::jsonb),
    'delivered_not_collected', (SELECT count(*) FROM o WHERE status = 'delivered' AND coalesce(collection_status, 'not_collected') <> 'collected'),
    'collected', (SELECT count(*) FROM o WHERE collection_status = 'collected'),
    'payment_pending', (SELECT count(*) FROM o WHERE status <> 'cancelled' AND payment_status = 'pending'),
    'stock_not_dispatched', (SELECT count(*) FROM o WHERE status <> 'cancelled' AND stock_status = 'not_dispatched'),
    'stock_returned', (SELECT count(*) FROM o WHERE stock_status = 'returned'),
    'pickup_orders', (SELECT count(*) FROM o WHERE fulfillment_type = 'pickup'),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ج2) الطلبات حسب المصدر
CREATE OR REPLACE FUNCTION public.ai_tool_orders_by_source(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT public.ai_asst_order_source(source) AS src, status, coalesce(total, 0) AS total
             FROM public.orders WHERE created_at >= lo AND created_at < hi),
  s AS (SELECT src AS source, count(*) FILTER (WHERE status <> 'cancelled') AS orders, round(sum(total) FILTER (WHERE status <> 'cancelled')) AS value,
               count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
               round(100.0 * count(*) FILTER (WHERE status = 'cancelled') / nullif(count(*), 0), 1) AS cancel_pct
        FROM o GROUP BY src)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'الطلبات والقيمة من غير الملغي، والإلغاء نسبة من كل طلبات المصدر',
    'orders', (SELECT count(*) FILTER (WHERE status <> 'cancelled') FROM o),
    'sources', coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.orders DESC) FROM (SELECT * FROM s ORDER BY orders DESC LIMIT 10) s), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ج3) الإلغاءات: العدد والنسبة والقيمة، وحسب المصدر والمودريتور، ومقارنة بالفترة اللي قبلها
CREATE OR REPLACE FUNCTION public.ai_tool_orders_cancellations(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; pf date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  pf := f - (t - f + 1);
  WITH v AS (SELECT v.kpi_date, v.is_cancelled, v.total, v.moderator_id, public.ai_asst_order_source(o.source) AS src
             FROM public.ai_asst_orders_v v JOIN public.orders o ON o.id = v.order_id
             WHERE v.created_at >= (pf - 1)::timestamp AND v.created_at < (t + 2)::timestamp AND v.kpi_date BETWEEN pf AND t),
  c AS (SELECT * FROM v WHERE kpi_date >= f)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'orders', (SELECT count(*) FROM c),
    'cancelled', (SELECT count(*) FROM c WHERE is_cancelled),
    'cancel_pct', (SELECT round(100.0 * count(*) FILTER (WHERE is_cancelled) / nullif(count(*), 0), 1) FROM c),
    'cancelled_value', (SELECT round(coalesce(sum(total) FILTER (WHERE is_cancelled), 0)) FROM c),
    'previous_period', (SELECT jsonb_build_object('from', pf, 'to', f - 1, 'orders', count(*), 'cancelled', count(*) FILTER (WHERE is_cancelled),
                               'cancel_pct', round(100.0 * count(*) FILTER (WHERE is_cancelled) / nullif(count(*), 0), 1)) FROM v WHERE kpi_date < f),
    'by_source', coalesce((SELECT jsonb_agg(jsonb_build_object('source', src, 'cancelled', n, 'cancel_pct', p) ORDER BY n DESC) FROM (
        SELECT src, count(*) FILTER (WHERE is_cancelled) n, round(100.0 * count(*) FILTER (WHERE is_cancelled) / nullif(count(*), 0), 1) p
        FROM c GROUP BY src HAVING count(*) FILTER (WHERE is_cancelled) > 0 ORDER BY 2 DESC LIMIT 5) q), '[]'::jsonb),
    'by_moderator', coalesce((SELECT jsonb_agg(jsonb_build_object('moderator', coalesce(m.display_name, 'غير محدد'), 'cancelled', q.n, 'cancel_pct', q.p) ORDER BY q.n DESC) FROM (
        SELECT moderator_id, count(*) FILTER (WHERE is_cancelled) n, round(100.0 * count(*) FILTER (WHERE is_cancelled) / nullif(count(*), 0), 1) p
        FROM c GROUP BY 1 HAVING count(*) FILTER (WHERE is_cancelled) > 0 ORDER BY 2 DESC LIMIT 6) q
        LEFT JOIN public.cm_moderators m ON m.id = q.moderator_id), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ج4) الطلبات المكررة: نفس العميل عمل أكتر من طلب غير ملغي خلال 24 ساعة (من غير أسماء ولا أرقام)
CREATE OR REPLACE FUNCTION public.ai_tool_orders_duplicates(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT id, customer_id, created_at, status, coalesce(is_duplicate_approved, false) AS approved, coalesce(total, 0) AS total
             FROM public.orders WHERE created_at >= lo - interval '1 day' AND created_at < hi AND status <> 'cancelled' AND customer_id IS NOT NULL),
  d AS (SELECT a.id, a.customer_id, a.approved, a.status, a.total
        FROM o a WHERE a.created_at >= lo AND EXISTS (
          SELECT 1 FROM o b WHERE b.customer_id = a.customer_id AND b.id <> a.id AND b.created_at < a.created_at AND b.created_at >= a.created_at - interval '24 hours'))
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'المكرر = طلب غير ملغي لنفس العميل بعد طلب تاني خلال 24 ساعة. «معتمد» = حد وافق إنه مش تكرار',
    'possible_duplicates', (SELECT count(*) FROM d),
    'customers_affected', (SELECT count(DISTINCT customer_id) FROM d),
    'approved_as_not_duplicate', (SELECT count(*) FROM d WHERE approved),
    'unreviewed', (SELECT count(*) FROM d WHERE NOT approved),
    'unreviewed_still_pending', (SELECT count(*) FROM d WHERE NOT approved AND status = 'pending'),
    'unreviewed_value', (SELECT round(coalesce(sum(total) FILTER (WHERE NOT approved), 0)) FROM d),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ج5) طلبات الموقع وطلبات الشركات (B2B). الجداول ممكن ماتكونش موجودة في كل بيئة.
CREATE OR REPLACE FUNCTION public.ai_tool_website_b2b_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; web jsonb; b2b jsonb; src jsonb; du date; d2 date;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  IF to_regclass('public.website_inbox') IS NOT NULL THEN
    EXECUTE $q$
      SELECT jsonb_build_object('received', count(*), 'new_unassigned', count(*) FILTER (WHERE status = 'new'),
               'assigned', count(*) FILTER (WHERE status = 'assigned'), 'dismissed', count(*) FILTER (WHERE dismissed_at IS NOT NULL),
               'turned_into_orders', count(*) FILTER (WHERE created_order_id IS NOT NULL),
               'value', round(coalesce(sum(order_total), 0))),
             (SELECT public.ai_asst_local_date(max(coalesce(site_created_at, first_received_at, created_at))) FROM public.website_inbox)
      FROM public.website_inbox WHERE coalesce(site_created_at, first_received_at, created_at) >= $1 AND coalesce(site_created_at, first_received_at, created_at) < $2
    $q$ INTO web, du USING lo, hi;
  END IF;
  IF to_regclass('public.b2b_quote_requests') IS NOT NULL THEN
    EXECUTE $q$
      SELECT jsonb_build_object('requests', count(*),
               'by_status', coalesce((SELECT jsonb_object_agg(coalesce(s, 'غير محدد'), n) FROM (
                  SELECT status s, count(*) n FROM public.b2b_quote_requests WHERE coalesce(site_submitted_at, created_at) >= $1 AND coalesce(site_submitted_at, created_at) < $2 GROUP BY 1) q), '{}'::jsonb),
               'quoted_value', round(coalesce(sum(quote_amount), 0))),
             (SELECT public.ai_asst_local_date(max(coalesce(site_submitted_at, created_at))) FROM public.b2b_quote_requests)
      FROM public.b2b_quote_requests WHERE coalesce(site_submitted_at, created_at) >= $1 AND coalesce(site_submitted_at, created_at) < $2
    $q$ INTO b2b, d2 USING lo, hi;
  END IF;
  SELECT jsonb_build_object('orders', count(*) FILTER (WHERE status <> 'cancelled'), 'value', round(coalesce(sum(total) FILTER (WHERE status <> 'cancelled'), 0)))
    INTO src FROM public.orders WHERE created_at >= lo AND created_at < hi AND source = 'ويب سايت';
  RETURN jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'website_inbox', coalesce(web, jsonb_build_object('available', false)),
    'b2b_quote_requests', coalesce(b2b, jsonb_build_object('available', false)),
    'orders_with_source_website', src,
    'data_until', greatest(du, d2, (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders WHERE source = 'ويب سايت')));
END $$;

-- ج6) طلبات الكتاكيت
CREATE OR REPLACE FUNCTION public.ai_tool_chick_orders_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT status::text AS status, coalesce(chick_count, 0) AS chicks, coalesce(total_amount, 0) AS total
             FROM public.chick_orders WHERE created_at >= lo AND created_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'orders', (SELECT count(*) FROM o),
    'chicks', (SELECT coalesce(sum(chicks), 0) FROM o WHERE status <> 'cancelled'),
    'value', (SELECT round(coalesce(sum(total), 0)) FROM o WHERE status NOT IN ('cancelled', 'returned')),
    'by_status', coalesce((SELECT jsonb_object_agg(CASE status WHEN 'pending' THEN 'معلق' WHEN 'delivered' THEN 'اتسلّم' WHEN 'returned' THEN 'مرتجع' WHEN 'cancelled' THEN 'ملغي' ELSE status END, n)
                           FROM (SELECT status, count(*) n FROM o GROUP BY 1) q), '{}'::jsonb),
    'all_time_orders', (SELECT count(*) FROM public.chick_orders),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.chick_orders))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ د. الشحن ═════════════
-- د1) الطلبات حسب طريقة الشحن (مندوب خاص / زودكس / استلام من المقر)
CREATE OR REPLACE FUNCTION public.ai_tool_shipping_by_company(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT public.ai_asst_carrier(shipping_company, shipping_bill_no, zodex_synced_at, fulfillment_type) AS carrier,
                    status, coalesce(total, 0) AS total, created_at, delivered_at
             FROM public.orders WHERE created_at >= lo AND created_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'زودكس = الطلب عليه بوليصة زودكس أو اتزامن معاها. «غير محدد» = لسه مالوش شركة ولا بوليصة',
    'carriers', coalesce((SELECT jsonb_agg(jsonb_build_object('carrier', carrier, 'orders', n, 'delivered', d, 'pending', p, 'cancelled', c,
                            'value', v, 'avg_delivery_days', ad) ORDER BY n DESC) FROM (
        SELECT carrier, count(*) n, count(*) FILTER (WHERE status = 'delivered') d, count(*) FILTER (WHERE status = 'pending') p,
               count(*) FILTER (WHERE status = 'cancelled') c, round(sum(total) FILTER (WHERE status <> 'cancelled')) v,
               round((avg(extract(epoch FROM delivered_at - created_at) / 86400.0) FILTER (WHERE status = 'delivered' AND delivered_at > created_at))::numeric, 1) ad
        FROM o GROUP BY carrier) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- د2) الطلبات المتأخرة في الشحن: معلقة بقالها أكتر من X ساعة، حسب طريقة الشحن، ومحاولات التسليم الفاشلة
CREATE OR REPLACE FUNCTION public.ai_tool_shipping_delays(_older_than_hours int DEFAULT 72, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); h int := greatest(1, least(coalesce(_older_than_hours, 72), 2160)); r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH o AS (SELECT o.id, public.ai_asst_carrier(o.shipping_company, o.shipping_bill_no, o.zodex_synced_at, o.fulfillment_type) AS carrier,
                    o.created_at, coalesce(o.total, 0) AS total, o.stock_status
             FROM public.orders o
             WHERE o.status = 'pending' AND o.created_at <= ref - make_interval(hours => h) AND o.created_at >= ref - interval '120 days'),
  fa AS (SELECT t.order_id FROM public.pc_order_tracking t JOIN o ON o.id = t.order_id WHERE t.courier_status = 'failed_delivery')
  SELECT jsonb_build_object(
    'as_of', ref, 'older_than_hours', h, 'currency', 'EGP',
    'metric_note', 'طلبات حالتها معلقة واتعملت من أكتر من ' || h || ' ساعة (آخر 120 يوم)',
    'delayed_orders', (SELECT count(*) FROM o),
    'delayed_value', (SELECT round(coalesce(sum(total), 0)) FROM o),
    'oldest_days', (SELECT round(extract(epoch FROM ref - min(created_at)) / 86400.0, 1) FROM o),
    'not_dispatched_from_stock', (SELECT count(*) FROM o WHERE stock_status = 'not_dispatched'),
    'failed_delivery_attempts', (SELECT count(*) FROM fa),
    'by_carrier', coalesce((SELECT jsonb_agg(jsonb_build_object('carrier', carrier, 'orders', n, 'value', v) ORDER BY n DESC)
                   FROM (SELECT carrier, count(*) n, round(sum(total)) v FROM o GROUP BY 1) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- د3) حالة المندوب الخاص: الطلبات مع المندوبين، والحالات، والتحصيل اللي فيه فرق
CREATE OR REPLACE FUNCTION public.ai_tool_private_courier_status(_days int DEFAULT 30, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); d int := greatest(1, least(coalesce(_days, 30), 92)); lo timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  lo := ref - make_interval(days => d);
  WITH t AS (SELECT courier_status::text AS s FROM public.pc_order_tracking WHERE coalesce(updated_at, created_at) >= lo AND coalesce(updated_at, created_at) <= ref),
  a AS (SELECT courier_name, status FROM public.courier_order_assignments WHERE assigned_at >= lo AND assigned_at <= ref),
  w AS (SELECT courier_name, count(*) n FROM public.courier_order_assignments WHERE status = 'with_courier' AND returned_at IS NULL GROUP BY 1),
  c AS (SELECT status::text AS s, coalesce(difference, 0) AS diff FROM public.pc_collections WHERE coalesce(collected_at, created_at) >= lo AND coalesce(collected_at, created_at) <= ref)
  SELECT jsonb_build_object(
    'window', jsonb_build_object('days', d, 'until', ref),
    'tracking_by_status', coalesce((SELECT jsonb_object_agg(s, n) FROM (SELECT s, count(*) n FROM t GROUP BY 1) q), '{}'::jsonb),
    'assignments', (SELECT count(*) FROM a),
    'assignments_by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'غير محدد'), n) FROM (SELECT status, count(*) n FROM a GROUP BY 1) q), '{}'::jsonb),
    'with_courier_now', (SELECT coalesce(sum(n), 0) FROM w),
    'with_courier_by_courier', coalesce((SELECT jsonb_agg(jsonb_build_object('courier', coalesce(courier_name, 'غير محدد'), 'orders', n) ORDER BY n DESC) FROM (SELECT * FROM w ORDER BY n DESC LIMIT 8) q), '[]'::jsonb),
    'collections_mismatch', (SELECT count(*) FROM c WHERE s = 'mismatch'),
    'collections_difference_total', (SELECT round(coalesce(sum(diff) FILTER (WHERE s IN ('mismatch', 'partial_collected')), 0)) FROM c),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(assigned_at) FROM public.courier_order_assignments), (SELECT max(updated_at) FROM public.pc_order_tracking))))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ هـ. زودكس (قراءة بس) ═════════════
-- هـ1) مطابقة زودكس: بوالص الفترة، الفواتير المقفولة، والطلبات الناقصة
CREATE OR REPLACE FUNCTION public.ai_tool_zodex_reconciliation(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT status, zodex_synced_at, coalesce(zodex_return_amount, 0) AS ret, coalesce(total, 0) AS total
             FROM public.orders WHERE created_at >= lo AND created_at < hi AND shipping_bill_no IS NOT NULL),
  inv AS (SELECT * FROM public.zodex_closed_invoices WHERE first_seen_at >= lo AND first_seen_at < hi),
  mi AS (SELECT status, coalesce(cod_amount, 0) AS cod FROM public.zodex_missing_orders WHERE first_seen_at >= lo AND first_seen_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'orders_with_bill', (SELECT count(*) FROM o),
    'orders_synced', (SELECT count(*) FROM o WHERE zodex_synced_at IS NOT NULL),
    'orders_delivered', (SELECT count(*) FROM o WHERE status = 'delivered'),
    'orders_with_return_amount', (SELECT count(*) FROM o WHERE ret > 0),
    'return_amount', (SELECT round(sum(ret)) FROM o),
    'closed_invoices', (SELECT count(*) FROM inv),
    'closed_invoices_amount', (SELECT round(coalesce(sum(total_amount), 0)) FROM inv),
    'closed_invoices_orders_matched', (SELECT coalesce(sum(orders_matched), 0) FROM inv),
    'closed_invoices_orders_missing', (SELECT coalesce(sum(orders_missing), 0) FROM inv),
    'missing_orders_found', (SELECT count(*) FROM mi),
    'missing_orders_by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'جديد'), n) FROM (SELECT status, count(*) n FROM mi GROUP BY 1) q), '{}'::jsonb),
    'missing_orders_open_all_time', (SELECT count(*) FROM public.zodex_missing_orders WHERE status IS NULL OR status NOT IN ('ignored', 'linked', 'resolved')),
    'missing_orders_open_cod', (SELECT round(coalesce(sum(cod_amount), 0)) FROM public.zodex_missing_orders WHERE status IS NULL OR status NOT IN ('ignored', 'linked', 'resolved')),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(zodex_synced_at) FROM public.orders), (SELECT max(last_seen_at) FROM public.zodex_missing_orders))))
  INTO r;
  RETURN r;
END $$;

-- هـ2) صحة المزامنة مع زودكس
CREATE OR REPLACE FUNCTION public.ai_tool_zodex_sync_health(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH runs AS (SELECT status, started_at, finished_at, unresolved_count FROM public.zodex_sync_runs
                WHERE started_at >= ref - interval '24 hours' AND started_at <= ref)
  SELECT jsonb_build_object(
    'as_of', ref,
    'last_successful_sync_at', (SELECT last_successful_zodex_sync_at FROM public.zodex_sync_state LIMIT 1),
    'hours_since_last_success', (SELECT round(extract(epoch FROM ref - last_successful_zodex_sync_at) / 3600.0, 1) FROM public.zodex_sync_state LIMIT 1),
    'last_full_review_at', (SELECT last_full_review_at FROM public.zodex_sync_state LIMIT 1),
    'runs_last_24h', (SELECT count(*) FROM runs),
    'runs_last_24h_by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'غير محدد'), n) FROM (SELECT status, count(*) n FROM runs GROUP BY 1) q), '{}'::jsonb),
    'stuck_running_over_1h', (SELECT count(*) FROM runs WHERE status = 'running' AND finished_at IS NULL AND started_at < ref - interval '1 hour'),
    'latest_unresolved_count', (SELECT unresolved_count FROM public.zodex_sync_runs WHERE started_at <= ref AND unresolved_count IS NOT NULL ORDER BY started_at DESC LIMIT 1),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.zodex_sync_runs WHERE started_at <= ref))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ و. التحصيل ═════════════
-- و1) ملخص التحصيل للطلبات المسلّمة في الفترة
CREATE OR REPLACE FUNCTION public.ai_tool_collection_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT collection_status, collection_method, coalesce(total_at_delivery, total, 0) AS amt, coalesce(courier_cash_due, 0) AS due,
                    public.ai_asst_carrier(shipping_company, shipping_bill_no, zodex_synced_at, fulfillment_type) AS carrier
             FROM public.orders WHERE status = 'delivered' AND coalesce(delivered_at, created_at) >= lo AND coalesce(delivered_at, created_at) < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'الطلبات المسلّمة في الفترة (بتاريخ التسليم)',
    'delivered_orders', (SELECT count(*) FROM o),
    'delivered_value', (SELECT round(coalesce(sum(amt), 0)) FROM o),
    'collected_orders', (SELECT count(*) FROM o WHERE collection_status = 'collected'),
    'collected_value', (SELECT round(coalesce(sum(amt) FILTER (WHERE collection_status = 'collected'), 0)) FROM o),
    'not_collected_orders', (SELECT count(*) FROM o WHERE coalesce(collection_status, 'not_collected') <> 'collected'),
    'not_collected_value', (SELECT round(coalesce(sum(amt) FILTER (WHERE coalesce(collection_status, 'not_collected') <> 'collected'), 0)) FROM o),
    'collection_pct', (SELECT round(100.0 * count(*) FILTER (WHERE collection_status = 'collected') / nullif(count(*), 0), 1) FROM o),
    'by_method', coalesce((SELECT jsonb_object_agg(CASE m WHEN 'cash_courier' THEN 'كاش مع المندوب' WHEN 'mixed_payment' THEN 'دفع مختلط'
                           WHEN 'prepaid' THEN 'مدفوع مقدمًا' WHEN 'none' THEN 'من غير تحصيل' ELSE 'غير محدد' END, n)
                           FROM (SELECT collection_method m, count(*) n FROM o GROUP BY 1) q), '{}'::jsonb),
    'not_collected_by_carrier', coalesce((SELECT jsonb_object_agg(carrier, n) FROM (SELECT carrier, count(*) n FROM o WHERE coalesce(collection_status, 'not_collected') <> 'collected' GROUP BY 1) q), '{}'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(delivered_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- و2) فلوس لسه ماتحصّلتش: طلبات مسلّمة من غير تحصيل (آخر 120 يوم) حسب عمرها وطريقة الشحن
CREATE OR REPLACE FUNCTION public.ai_tool_collection_outstanding(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH o AS (SELECT coalesce(total_at_delivery, total, 0) AS amt, extract(epoch FROM ref - coalesce(delivered_at, created_at)) / 86400.0 AS age,
                    public.ai_asst_carrier(shipping_company, shipping_bill_no, zodex_synced_at, fulfillment_type) AS carrier
             FROM public.orders
             WHERE status = 'delivered' AND coalesce(collection_status, 'not_collected') <> 'collected'
               AND coalesce(collection_method, '') NOT IN ('prepaid', 'none')
               AND coalesce(delivered_at, created_at) >= ref - interval '120 days' AND coalesce(delivered_at, created_at) <= ref)
  SELECT jsonb_build_object(
    'as_of', ref, 'currency', 'EGP', 'window_days', 120,
    'metric_note', 'طلبات حالتها «اتسلّم» والتحصيل مش متسجّل، ومش مدفوعة مقدمًا',
    'orders', (SELECT count(*) FROM o),
    'value', (SELECT round(coalesce(sum(amt), 0)) FROM o),
    'by_age', jsonb_build_object(
       'up_to_3_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM o WHERE age <= 3),
       '4_to_7_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM o WHERE age > 3 AND age <= 7),
       '8_to_30_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM o WHERE age > 7 AND age <= 30),
       'over_30_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM o WHERE age > 30)),
    'by_carrier', coalesce((SELECT jsonb_agg(jsonb_build_object('carrier', carrier, 'orders', n, 'value', v) ORDER BY v DESC)
                   FROM (SELECT carrier, count(*) n, round(sum(amt)) v FROM o GROUP BY 1) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(coalesce(collection_updated_at, delivered_at))) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- و3) توريدات المندوبين النقدية
CREATE OR REPLACE FUNCTION public.ai_tool_collection_deposits(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH d AS (SELECT courier_name, deposit_date, coalesce(amount, 0) AS amount, coalesce(orders_count, 0) AS n, treasury_txn_id
             FROM public.courier_daily_cash_deposits WHERE deposit_date BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'deposits', (SELECT count(*) FROM d),
    'amount', (SELECT round(coalesce(sum(amount), 0)) FROM d),
    'orders_covered', (SELECT coalesce(sum(n), 0) FROM d),
    'not_linked_to_treasury', (SELECT count(*) FROM d WHERE treasury_txn_id IS NULL),
    'by_courier', coalesce((SELECT jsonb_agg(jsonb_build_object('courier', coalesce(courier_name, 'غير محدد'), 'deposits', k, 'amount', v) ORDER BY v DESC)
                   FROM (SELECT courier_name, count(*) k, round(sum(amount)) v FROM d GROUP BY 1 ORDER BY 3 DESC LIMIT 8) q), '[]'::jsonb),
    'last_deposit_date', (SELECT max(deposit_date) FROM public.courier_daily_cash_deposits),
    'data_until', (SELECT max(deposit_date) FROM public.courier_daily_cash_deposits))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ز. المرتجعات ═════════════
CREATE OR REPLACE FUNCTION public.ai_tool_returns_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH mv AS (SELECT m.item_id, abs(coalesce(m.quantity, 0)) AS qty, abs(coalesce(m.total_cost, 0)) AS cost
              FROM public.inventory_movements_visible m WHERE m.movement_type = 'sales_return' AND m.performed_at >= lo AND m.performed_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'كل مصدر محسوب لوحده (ممكن نفس الطلب يظهر في أكتر من مصدر)، فماتجمعهمش',
    'stock_return_movements', (SELECT count(*) FROM mv),
    'stock_returned_qty', (SELECT round(coalesce(sum(qty), 0), 1) FROM mv),
    'top_returned_items', coalesce((SELECT jsonb_agg(jsonb_build_object('item', i.name, 'qty', q.qty) ORDER BY q.qty DESC)
                           FROM (SELECT item_id, round(sum(qty), 1) qty FROM mv GROUP BY 1 ORDER BY 2 DESC LIMIT 5) q
                           LEFT JOIN public.inventory_items_visible i ON i.id = q.item_id), '[]'::jsonb),
    'orders_stock_returned', (SELECT count(*) FROM public.orders WHERE stock_status = 'returned' AND created_at >= lo AND created_at < hi),
    'private_courier_returns', (SELECT count(*) FROM public.pc_order_tracking WHERE courier_status IN ('returned_to_warehouse', 'partially_returned', 'fully_returned')
                                AND coalesce(updated_at, created_at) >= lo AND coalesce(updated_at, created_at) < hi),
    'courier_assignments_returned', (SELECT count(*) FROM public.courier_order_assignments WHERE returned_at >= lo AND returned_at < hi),
    'zodex_orders_with_return_amount', (SELECT count(*) FROM public.orders WHERE coalesce(zodex_return_amount, 0) > 0 AND created_at >= lo AND created_at < hi),
    'zodex_return_amount', (SELECT round(coalesce(sum(zodex_return_amount), 0)) FROM public.orders WHERE coalesce(zodex_return_amount, 0) > 0 AND created_at >= lo AND created_at < hi),
    'feed_sales_returns', (SELECT jsonb_build_object('returns', count(*), 'kg', round(coalesce(sum(quantity_kg), 0), 1), 'value', round(coalesce(sum(total_amount), 0)))
                           FROM public.feed_sales_returns WHERE return_date BETWEEN f AND t AND coalesce(status, '') <> 'cancelled' AND cancelled_at IS NULL),
    'data_until', (SELECT public.ai_asst_local_date(max(performed_at)) FROM public.inventory_movements_visible WHERE movement_type = 'sales_return'))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ح. المخزون ═════════════
CREATE OR REPLACE FUNCTION public.ai_asst_norm_ar(_s text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(regexp_replace(translate(coalesce(_s, ''), 'أإآةىـًٌٍَُِّْ', 'اااهي'), '\s+', ' ', 'g'))
$$;

-- ح1) رصيد صنف معيّن (بحث بالاسم) في كل مخزن
CREATE OR REPLACE FUNCTION public.ai_tool_stock_level(_query text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE q text; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  q := btrim(public.ai_asst_norm_ar(_query));
  IF length(q) < 2 THEN RETURN jsonb_build_object('error', 'اكتب اسم الصنف (حرفين على الأقل)'); END IF;
  WITH p AS (SELECT id, name, coalesce(low_stock_threshold, 0) AS thr FROM public.products
             WHERE is_active AND public.ai_asst_norm_ar(name) LIKE '%' || q || '%'
             ORDER BY (public.ai_asst_norm_ar(name) = q) DESC, length(name) LIMIT 8),
  a AS (SELECT v.product_id, v.warehouse_name, sum(coalesce(v.current_stock, 0)) AS stock, sum(coalesce(v.available_stock, 0)) AS available,
               sum(coalesce(v.reserved_qty, 0)) AS reserved
        FROM public.v_product_stock_availability v JOIN p ON p.id = v.product_id GROUP BY 1, 2)
  SELECT jsonb_build_object(
    'query', _query,
    'matches', (SELECT count(*) FROM p),
    'products', coalesce((SELECT jsonb_agg(jsonb_build_object('product', p.name, 'low_stock_threshold', p.thr,
                  'total_stock', coalesce((SELECT round(sum(stock), 1) FROM a WHERE a.product_id = p.id), 0),
                  'total_available', coalesce((SELECT round(sum(available), 1) FROM a WHERE a.product_id = p.id), 0),
                  'reserved', coalesce((SELECT round(sum(reserved), 1) FROM a WHERE a.product_id = p.id), 0),
                  'warehouses', coalesce((SELECT jsonb_agg(jsonb_build_object('warehouse', warehouse_name, 'stock', round(stock, 1), 'available', round(available, 1)) ORDER BY stock DESC)
                                FROM a WHERE a.product_id = p.id AND stock <> 0), '[]'::jsonb))) FROM p), '[]'::jsonb),
    'as_of', now(),
    'data_until', (SELECT public.ai_asst_local_date(max(performed_at)) FROM public.inventory_movements_visible))
  INTO r;
  RETURN r;
END $$;

-- ح2) الأصناف اللي قربت تخلص (نفس منطق صفحة «نواقص المخزون»)
CREATE OR REPLACE FUNCTION public.ai_tool_low_stock()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH s AS (SELECT i.product_id, sum(coalesce(i.stock, 0)) AS stock
             FROM public.inventory_items_visible i JOIN public.warehouses w ON w.id = i.warehouse_id
             WHERE w.is_active AND coalesce(w.type, '') NOT IN ('raw_materials', 'packaging') AND i.product_id IS NOT NULL AND coalesce(i.is_active, true)
             GROUP BY 1),
  pend AS (SELECT oi.product_id, count(DISTINCT oi.order_id) AS orders
           FROM public.orders o JOIN public.order_items oi ON oi.order_id = o.id
           WHERE o.status = 'pending' AND oi.product_id IS NOT NULL AND o.created_at >= now() - interval '120 days' GROUP BY 1),
  l AS (SELECT p.name, round(coalesce(s.stock, 0), 1) AS stock, p.low_stock_threshold AS threshold, coalesce(pd.orders, 0) AS pending_orders
        FROM public.products p LEFT JOIN s ON s.product_id = p.id LEFT JOIN pend pd ON pd.product_id = p.id
        WHERE p.is_active AND p.low_stock_threshold IS NOT NULL AND coalesce(s.stock, 0) <= p.low_stock_threshold)
  SELECT jsonb_build_object(
    'as_of', now(),
    'metric_note', 'الرصيد = مجموع مخازن المنتجات النشطة (من غير الخامات والتغليف) ومقارن بحد النواقص للصنف',
    'low_stock_count', (SELECT count(*) FROM l),
    'out_of_stock_count', (SELECT count(*) FROM l WHERE stock <= 0),
    'products', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.pending_orders DESC, x.stock) FROM (SELECT * FROM l ORDER BY pending_orders DESC, stock LIMIT 15) x), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(performed_at)) FROM public.inventory_movements_visible))
  INTO r;
  RETURN r;
END $$;

-- ح3) حركة المخزون في فترة حسب النوع والمخزن
CREATE OR REPLACE FUNCTION public.ai_tool_stock_movements(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH m AS (SELECT CASE m.movement_type WHEN 'sales_dispatch' THEN 'صرف مبيعات' WHEN 'in' THEN 'وارد' WHEN 'out' THEN 'منصرف'
                       WHEN 'sales_return' THEN 'مرتجع مبيعات' WHEN 'opening_balance' THEN 'رصيد افتتاحي' WHEN 'adjustment' THEN 'تسوية'
                       WHEN 'adjust' THEN 'تسوية' WHEN 'transfer' THEN 'تحويل' WHEN 'packaging_consumption' THEN 'استهلاك تغليف'
                       WHEN 'reconciliation' THEN 'مطابقة' ELSE coalesce(m.movement_type, 'غير محدد') END AS kind,
                    m.warehouse_id, m.item_id, abs(coalesce(m.quantity, 0)) AS qty, abs(coalesce(m.total_cost, 0)) AS cost, m.approval_status
             FROM public.inventory_movements_visible m WHERE m.performed_at >= lo AND m.performed_at < hi)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'movements', (SELECT count(*) FROM m),
    'by_type', coalesce((SELECT jsonb_agg(jsonb_build_object('type', kind, 'movements', n, 'qty', q, 'cost', c) ORDER BY n DESC)
                  FROM (SELECT kind, count(*) n, round(sum(qty), 1) q, round(sum(cost)) c FROM m GROUP BY 1) x), '[]'::jsonb),
    'by_warehouse', coalesce((SELECT jsonb_agg(jsonb_build_object('warehouse', coalesce(w.name, 'غير محدد'), 'movements', x.n) ORDER BY x.n DESC)
                  FROM (SELECT warehouse_id, count(*) n FROM m GROUP BY 1) x LEFT JOIN public.warehouses w ON w.id = x.warehouse_id), '[]'::jsonb),
    'pending_approval', (SELECT count(*) FROM m WHERE approval_status = 'pending'),
    'top_dispatched_items', coalesce((SELECT jsonb_agg(jsonb_build_object('item', i.name, 'qty', x.q) ORDER BY x.q DESC)
                  FROM (SELECT item_id, round(sum(qty), 1) q FROM m WHERE kind = 'صرف مبيعات' GROUP BY 1 ORDER BY 2 DESC LIMIT 5) x
                  LEFT JOIN public.inventory_items_visible i ON i.id = x.item_id), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(performed_at)) FROM public.inventory_movements_visible))
  INTO r;
  RETURN r;
END $$;

-- ح4) فروق مطابقة المخزون + اقتراحات التسوية + الجرد
CREATE OR REPLACE FUNCTION public.ai_tool_stock_reconciliation_gaps()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH g AS (SELECT product_name, legacy_stock, total_sales_inventory_stock, difference FROM public.v_stock_reconciliation
             WHERE is_active AND coalesce(difference, 0) <> 0)
  SELECT jsonb_build_object(
    'as_of', now(),
    'metric_note', 'الفرق = الرصيد القديم في المنتجات ناقص رصيد مخازن البيع',
    'products_with_gap', (SELECT count(*) FROM g),
    'total_abs_gap_qty', (SELECT round(coalesce(sum(abs(difference)), 0), 1) FROM g),
    'largest_gaps', coalesce((SELECT jsonb_agg(jsonb_build_object('product', product_name, 'legacy_stock', round(legacy_stock, 1),
                     'warehouses_stock', round(total_sales_inventory_stock, 1), 'difference', round(difference, 1)) ORDER BY abs(difference) DESC)
                     FROM (SELECT * FROM g ORDER BY abs(difference) DESC LIMIT 8) x), '[]'::jsonb),
    'proposals_by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'غير محدد'), n) FROM (SELECT status, count(*) n FROM public.stock_reconciliation_proposals GROUP BY 1) x), '{}'::jsonb),
    'proposals_high_risk_open', (SELECT count(*) FROM public.stock_reconciliation_proposals WHERE risk_level = 'high' AND status IN ('draft', 'pending', 'reviewed')),
    'stocktaking', (SELECT jsonb_build_object('sessions_open', count(*) FILTER (WHERE status = 'draft'), 'last_approved_count_date', max(count_date) FILTER (WHERE status = 'approved'),
                     'last_approved_net_value', (SELECT round(net_value) FROM public.stocktaking_sessions WHERE status = 'approved' ORDER BY count_date DESC NULLS LAST, approved_at DESC NULLS LAST LIMIT 1))
                    FROM public.stocktaking_sessions),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(updated_at) FROM public.stock_reconciliation_proposals), (SELECT max(created_at) FROM public.stocktaking_sessions))))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ط. المشتريات والمصانع (قراءة بس) ═════════════
-- ط1) مشتريات مصنع اللحوم
CREATE OR REPLACE FUNCTION public.ai_tool_meat_factory_purchases(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; pf date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  pf := f - (t - f + 1);
  WITH p AS (SELECT purchase_date, supplier, coalesce(total_amount, 0) AS amt, status, payment_method
             FROM public.meat_factory_purchases WHERE purchase_date BETWEEN pf AND t AND coalesce(status, '') <> 'cancelled'),
  c AS (SELECT * FROM p WHERE purchase_date >= f)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'purchases', (SELECT count(*) FROM c),
    'amount', (SELECT round(coalesce(sum(amt), 0)) FROM c),
    'previous_period_amount', (SELECT round(coalesce(sum(amt), 0)) FROM p WHERE purchase_date < f),
    'unapproved', (SELECT count(*) FROM c WHERE coalesce(status, '') <> 'approved'),
    'top_suppliers', coalesce((SELECT jsonb_agg(jsonb_build_object('supplier', coalesce(supplier, 'غير محدد'), 'purchases', n, 'amount', v) ORDER BY v DESC)
                      FROM (SELECT supplier, count(*) n, round(sum(amt)) v FROM c GROUP BY 1 ORDER BY 3 DESC LIMIT 5) x), '[]'::jsonb),
    'by_payment_method', coalesce((SELECT jsonb_object_agg(coalesce(payment_method, 'غير محدد'), v) FROM (SELECT payment_method, round(sum(amt)) v FROM c GROUP BY 1) x), '{}'::jsonb),
    'data_until', (SELECT max(purchase_date) FROM public.meat_factory_purchases))
  INTO r;
  RETURN r;
END $$;

-- ط2) إنتاج مصنع اللحوم (فواتير التصنيع + الباتشات)
CREATE OR REPLACE FUNCTION public.ai_tool_meat_factory_production(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH i AS (SELECT product_name, coalesce(finished_qty, 0) AS qty, unit, coalesce(total_manufacturing_cost, materials_total_cost, 0) AS cost, status
             FROM public.meat_manufacturing_invoices WHERE created_at >= lo AND created_at < hi AND coalesce(status, '') <> 'cancelled'),
  b AS (SELECT status, coalesce(actual_qty, 0) AS qty, coalesce(total_cost, 0) AS cost
        FROM public.meat_factory_batches WHERE coalesce(production_date, created_at::date) BETWEEN f AND t)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'manufacturing_invoices', (SELECT count(*) FROM i),
    'manufacturing_cost', (SELECT round(coalesce(sum(cost), 0)) FROM i),
    'by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'غير محدد'), n) FROM (SELECT status, count(*) n FROM i GROUP BY 1) x), '{}'::jsonb),
    'top_products', coalesce((SELECT jsonb_agg(jsonb_build_object('product', product_name, 'qty', q, 'unit', u, 'cost', c, 'unit_cost', round(c / nullif(q, 0), 1)) ORDER BY q DESC)
                     FROM (SELECT product_name, round(sum(qty), 1) q, max(unit) u, round(sum(cost)) c FROM i GROUP BY 1 ORDER BY 2 DESC LIMIT 6) x), '[]'::jsonb),
    'batches', (SELECT jsonb_build_object('count', count(*), 'by_status', coalesce(jsonb_object_agg(status, n) FILTER (WHERE status IS NOT NULL), '{}'::jsonb))
                FROM (SELECT status, count(*) n FROM b GROUP BY 1) x),
    'data_until', public.ai_asst_local_date(greatest((SELECT max(created_at) FROM public.meat_manufacturing_invoices), (SELECT max(created_at) FROM public.meat_factory_batches))))
  INTO r;
  RETURN r;
END $$;

-- ط3) فرق تكلفة منتجات اللحوم (الفعلية مقابل سعر التكلفة المسجّل)
CREATE OR REPLACE FUNCTION public.ai_tool_meat_cost_variance()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH v AS (SELECT * FROM public.v_meat_cost_variance WHERE actual_unit_cost IS NOT NULL)
  SELECT jsonb_build_object(
    'as_of', now(), 'currency', 'EGP',
    'metric_note', 'الفرق = التكلفة الفعلية للوحدة من فواتير التصنيع المعتمدة ناقص سعر التكلفة المسجّل للمنتج',
    'products', (SELECT count(*) FROM v),
    'over_cost', (SELECT count(*) FROM v WHERE variance > 0 AND coalesce(product_cost_price, 0) > 0),
    'no_recorded_cost_price', (SELECT count(*) FROM v WHERE coalesce(product_cost_price, 0) = 0),
    'largest_variances', coalesce((SELECT jsonb_agg(jsonb_build_object('product', product_name, 'actual_unit_cost', round(actual_unit_cost, 1),
                          'recorded_cost_price', round(product_cost_price, 1), 'sale_price', round(product_sale_price, 1),
                          'variance', round(variance, 1), 'variance_pct', round(variance_pct, 1), 'invoices', invoices_count) ORDER BY abs(variance_pct) DESC NULLS LAST)
                          FROM (SELECT * FROM v WHERE variance_pct IS NOT NULL AND coalesce(product_cost_price, 0) > 0 ORDER BY abs(variance_pct) DESC LIMIT 8) x), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(last_approved_at)) FROM v))
  INTO r;
  RETURN r;
END $$;

-- ط4) مصنع العلف: الإنتاج والمبيعات والمرتجعات والرصيد
CREATE OR REPLACE FUNCTION public.ai_tool_feed_factory_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH pr AS (SELECT i.product_id, coalesce(i.qty_produced, 0) AS qty, coalesce(i.total_cost, 0) AS cost, i.status
              FROM public.feed_production_invoices i WHERE i.prod_date BETWEEN f AND t AND coalesce(i.status, '') <> 'rejected'),
  sa AS (SELECT coalesce(total_amount, 0) AS amt, coalesce(total_cost, 0) AS cost, coalesce(profit, 0) AS profit, destination_type
         FROM public.feed_sales WHERE sale_date BETWEEN f AND t),
  rt AS (SELECT coalesce(total_amount, 0) AS amt, coalesce(quantity_kg, 0) AS kg FROM public.feed_sales_returns
         WHERE return_date BETWEEN f AND t AND coalesce(status, '') <> 'cancelled' AND cancelled_at IS NULL)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'production', jsonb_build_object('invoices', (SELECT count(*) FROM pr), 'kg', (SELECT round(coalesce(sum(qty), 0)) FROM pr),
                     'cost', (SELECT round(coalesce(sum(cost), 0)) FROM pr), 'pending_approval', (SELECT count(*) FROM pr WHERE status = 'pending_approval')),
    'production_by_product', coalesce((SELECT jsonb_agg(jsonb_build_object('product', p.name, 'kg', x.q) ORDER BY x.q DESC)
                     FROM (SELECT product_id, round(sum(qty)) q FROM pr GROUP BY 1 ORDER BY 2 DESC LIMIT 5) x LEFT JOIN public.feed_products p ON p.id = x.product_id), '[]'::jsonb),
    'sales', jsonb_build_object('invoices', (SELECT count(*) FROM sa), 'amount', (SELECT round(coalesce(sum(amt), 0)) FROM sa),
                     'profit', (SELECT round(coalesce(sum(profit), 0)) FROM sa),
                     'by_destination', coalesce((SELECT jsonb_object_agg(coalesce(destination_type, 'غير محدد'), v) FROM (SELECT destination_type, round(sum(amt)) v FROM sa GROUP BY 1) x), '{}'::jsonb)),
    'returns', jsonb_build_object('count', (SELECT count(*) FROM rt), 'kg', (SELECT round(coalesce(sum(kg), 0), 1) FROM rt), 'amount', (SELECT round(coalesce(sum(amt), 0)) FROM rt)),
    'finished_stock_kg', (SELECT jsonb_agg(jsonb_build_object('product', name, 'kg', round(current_stock))) FROM (
                     SELECT name, current_stock FROM public.feed_products WHERE archived_at IS NULL AND coalesce(current_stock, 0) <> 0 ORDER BY current_stock DESC LIMIT 6) x),
    'data_until', greatest((SELECT max(prod_date) FROM public.feed_production_invoices), (SELECT max(sale_date) FROM public.feed_sales)))
  INTO r;
  RETURN r;
END $$;

-- ط5) مشتريات خامات العلف + الخامات اللي تحت حد الأمان
CREATE OR REPLACE FUNCTION public.ai_tool_feed_raw_purchases(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  WITH p AS (SELECT supplier, coalesce(total_amount, 0) AS amt, coalesce(transport_cost, 0) + coalesce(other_expense, 0) AS extra
             FROM public.feed_raw_purchases WHERE purchase_date BETWEEN f AND t),
  low AS (SELECT name, unit, round(coalesce(stock, 0), 1) AS stock, round(low_stock_threshold, 1) AS threshold, criticality
          FROM public.feed_raw_materials WHERE is_active AND coalesce(low_stock_threshold, 0) > 0 AND coalesce(stock, 0) <= low_stock_threshold)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'purchases', (SELECT count(*) FROM p),
    'amount', (SELECT round(coalesce(sum(amt), 0)) FROM p),
    'transport_and_other', (SELECT round(coalesce(sum(extra), 0)) FROM p),
    'top_suppliers', coalesce((SELECT jsonb_agg(jsonb_build_object('supplier', coalesce(supplier, 'غير محدد'), 'purchases', n, 'amount', v) ORDER BY v DESC)
                      FROM (SELECT supplier, count(*) n, round(sum(amt)) v FROM p GROUP BY 1 ORDER BY 3 DESC LIMIT 5) x), '[]'::jsonb),
    'low_raw_materials_count', (SELECT count(*) FROM low),
    'low_raw_materials', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.stock) FROM (SELECT * FROM low ORDER BY stock LIMIT 10) x), '[]'::jsonb),
    'data_until', (SELECT max(purchase_date) FROM public.feed_raw_purchases))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ ي. العملاء (مجهّلين — D4: أعداد وشرائح بس، أي مجموعة أقل من 5 بتستخبى، مفيش ترتيب عملاء) ═════════════
-- ي1) نظرة عامة: عملاء جداد وراجعين في الفترة
CREATE OR REPLACE FUNCTION public.ai_tool_customers_overview(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH fo AS (SELECT customer_id, min(created_at) AS first_at FROM public.orders WHERE status <> 'cancelled' AND customer_id IS NOT NULL GROUP BY 1),
  po AS (SELECT o.customer_id, count(*) AS n, sum(coalesce(o.total, 0)) AS v FROM public.orders o
         WHERE o.status <> 'cancelled' AND o.customer_id IS NOT NULL AND o.created_at >= lo AND o.created_at < hi GROUP BY 1),
  x AS (SELECT po.*, (fo.first_at >= lo) AS is_new FROM po JOIN fo ON fo.customer_id = po.customer_id)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'العميل «جديد» لو أول طلب غير ملغي ليه كان جوه الفترة. أعداد بس من غير أسماء',
    'total_customers', (SELECT count(*) FROM public.customers),
    'customers_added_in_period', (SELECT count(*) FROM public.customers WHERE created_at >= lo AND created_at < hi),
    'ordering_customers', (SELECT count(*) FROM x),
    'new_customers', (SELECT count(*) FROM x WHERE is_new),
    'returning_customers', (SELECT count(*) FROM x WHERE NOT is_new),
    'returning_pct', (SELECT round(100.0 * count(*) FILTER (WHERE NOT is_new) / nullif(count(*), 0), 1) FROM x),
    'orders_from_new', (SELECT coalesce(sum(n), 0) FROM x WHERE is_new),
    'orders_from_returning', (SELECT coalesce(sum(n), 0) FROM x WHERE NOT is_new),
    'avg_order_value_new', (SELECT round(sum(v) / nullif(sum(n), 0)) FROM x WHERE is_new),
    'avg_order_value_returning', (SELECT round(sum(v) / nullif(sum(n), 0)) FROM x WHERE NOT is_new),
    'customers_with_multiple_orders_in_period', (SELECT count(*) FROM x WHERE n >= 2),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ي2) توزيع العملاء على المحافظات (المحافظة اللي فيها أقل من 5 بتتجمع في «أخرى»)
CREATE OR REPLACE FUNCTION public.ai_tool_customers_geography(_from date DEFAULT NULL, _to date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH c AS (SELECT coalesce(nullif(btrim(translate(cu.governorate, 'أإآة', 'اااه')), ''), 'غير محدد') AS gov, cu.id FROM public.customers cu),
  oc AS (SELECT DISTINCT o.customer_id FROM public.orders o WHERE o.status <> 'cancelled' AND o.created_at >= lo AND o.created_at < hi),
  g AS (SELECT gov, count(*) AS customers, count(oc.customer_id) AS ordering_in_period FROM c LEFT JOIN oc ON oc.customer_id = c.id GROUP BY gov),
  g2 AS (SELECT CASE WHEN customers < 5 THEN 'أخرى' ELSE gov END AS gov, sum(customers) AS customers, sum(ordering_in_period) AS ordering_in_period FROM g GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'metric_note', 'عدد العملاء المسجّلين في كل محافظة، واللي طلبوا في الفترة. المحافظة اللي فيها أقل من 5 عملاء اتجمعت في «أخرى»، وأي رقم أقل من 5 مخفي',
    'total_customers', (SELECT count(*) FROM c),
    'governorates', coalesce((SELECT jsonb_agg(jsonb_build_object('governorate', gov, 'customers', customers,
                       'ordering_in_period', CASE WHEN ordering_in_period < 5 THEN NULL ELSE ordering_in_period END) ORDER BY customers DESC)
                       FROM (SELECT * FROM g2 WHERE customers >= 5 ORDER BY customers DESC LIMIT 12) x), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(created_at)) FROM public.customers))
  INTO r;
  RETURN r;
END $$;

-- ي3) شرائح العملاء: عدد الطلبات، آخر طلب، القناة (الشريحة اللي أقل من 5 بتستخبى)
CREATE OR REPLACE FUNCTION public.ai_tool_customers_segments(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  WITH a AS (SELECT o.customer_id, count(*) AS n, sum(coalesce(o.total, 0)) AS v, max(o.created_at) AS last_at
             FROM public.orders o WHERE o.status <> 'cancelled' AND o.customer_id IS NOT NULL AND o.created_at <= ref GROUP BY 1),
  s AS (SELECT CASE WHEN n = 1 THEN '1 طلب' WHEN n <= 3 THEN '2-3 طلبات' WHEN n <= 9 THEN '4-9 طلبات' ELSE '10 طلبات أو أكتر' END AS freq,
               CASE WHEN last_at >= ref - interval '30 days' THEN 'نشط (آخر 30 يوم)' WHEN last_at >= ref - interval '90 days' THEN 'من 31 لـ 90 يوم'
                    WHEN last_at >= ref - interval '180 days' THEN 'من 91 لـ 180 يوم' ELSE 'أكتر من 180 يوم' END AS recency,
               n, v FROM a),
  ch AS (SELECT coalesce(nullif(btrim(cu.communication_channel), ''), 'غير محدد') AS channel, count(*) AS customers FROM public.customers cu GROUP BY 1)
  SELECT jsonb_build_object(
    'as_of', ref, 'currency', 'EGP',
    'metric_note', 'شرائح بس من غير أسماء ولا ترتيب عملاء. أي شريحة أقل من 5 عملاء مخفية',
    'customers_with_orders', (SELECT count(*) FROM s),
    'by_order_count', coalesce((SELECT jsonb_agg(jsonb_build_object('segment', freq, 'customers', c, 'orders', o, 'value', val) ORDER BY mn)
                       FROM (SELECT freq, count(*) c, sum(n) o, round(sum(v)) val, min(n) mn FROM s GROUP BY 1 HAVING count(*) >= 5) x), '[]'::jsonb),
    'by_recency', coalesce((SELECT jsonb_agg(jsonb_build_object('segment', recency, 'customers', c) ORDER BY c DESC)
                       FROM (SELECT recency, count(*) c FROM s GROUP BY 1 HAVING count(*) >= 5) x), '[]'::jsonb),
    'repeat_customers_pct', (SELECT round(100.0 * count(*) FILTER (WHERE n >= 2) / nullif(count(*), 0), 1) FROM s),
    'by_channel', coalesce((SELECT jsonb_agg(jsonb_build_object('channel', channel, 'customers', customers) ORDER BY customers DESC)
                       FROM (SELECT * FROM ch WHERE customers >= 5 ORDER BY customers DESC LIMIT 8) x), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(last_at)) FROM a))
  INTO r;
  RETURN r;
END $$;

-- ═════════════ الصلاحيات ═════════════
-- الأدوات والمساعدات العامة: للمستخدمين المسجّلين (والحماية جوه كل أداة). مساعدات التحويل الداخلية (بتقرا أرقام التليفون): مش متاحة للمستخدمين.
DO $$
DECLARE fn text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'ai_asst_guard','ai_asst_tz','ai_asst_local_date','ai_asst_carrier','ai_asst_line_label','ai_asst_order_source','ai_asst_norm_ar',
      'ai_tool_chat_delay_patterns','ai_tool_chat_conversion','ai_tool_chat_conversion_by_campaign','ai_tool_chat_quality','ai_tool_chat_objections','ai_tool_chat_shift_coverage',
      'ai_tool_calls_summary','ai_tool_calls_missed','ai_tool_calls_followup_backlog','ai_tool_calls_ratings','ai_tool_calls_objections','ai_tool_calls_to_orders',
      'ai_tool_orders_status_summary','ai_tool_orders_by_source','ai_tool_orders_cancellations','ai_tool_orders_duplicates','ai_tool_website_b2b_summary','ai_tool_chick_orders_summary',
      'ai_tool_shipping_by_company','ai_tool_shipping_delays','ai_tool_private_courier_status',
      'ai_tool_zodex_reconciliation','ai_tool_zodex_sync_health',
      'ai_tool_collection_summary','ai_tool_collection_outstanding','ai_tool_collection_deposits',
      'ai_tool_returns_summary',
      'ai_tool_stock_level','ai_tool_low_stock','ai_tool_stock_movements','ai_tool_stock_reconciliation_gaps',
      'ai_tool_meat_factory_purchases','ai_tool_meat_factory_production','ai_tool_meat_cost_variance','ai_tool_feed_factory_summary','ai_tool_feed_raw_purchases',
      'ai_tool_customers_overview','ai_tool_customers_geography','ai_tool_customers_segments'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
  FOR fn IN
    SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('ai_asst_chat_conversions', 'ai_asst_call_conversions')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END $$;
