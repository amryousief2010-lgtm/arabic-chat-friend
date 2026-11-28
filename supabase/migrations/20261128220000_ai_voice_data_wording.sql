-- ============================================================
-- المساعد الصوتي — حزمة صياغة البيانات المتقادمة أو غير المقاسة (موافقة م. عمرو «انشر» 28-11-2026، البند 1 من خطة مصادر البيانات).
-- CREATE OR REPLACE FUNCTION بس: من غير أي تغيير في الجداول أو السياسات (RLS) أو البيانات. قراءة فقط.
--   • متابعة المكالمات الفايتة: لو مفيش أي تسجيل متابعة ولا مكالمة صادرة → «غير مقاسة» (مش 0%) + مؤشر بديل «العميل اتصل تاني واتردّ عليه خلال 24 ساعة».
--   • التحصيل: زودكس (رقم قابل للمتابعة) منفصل عن المندوب الخاص والاستلام (التحصيل فيهم «غير مسجّل لكل طلب»)، مع آخر تاريخ تسجيل ونسبة التسجيل في آخر 30 يوم.
--   • تحليل الذكاء الاصطناعي: حجم العيّنة (المحلَّل من إجمالي الفترة) + تاريخ آخر تحليل في must_say.
--   • صحة مزامنة زودكس: آخر تشغيل بدل «آخر نجاح» الفاضي (ده مش توقف).
--   • must_say: جملة قصيرة السيرفر بيضيفها للإجابة لو النموذج نسيها (مفيش أرقام تليفونات ولا أسماء).
-- مفيش قراءة من cm_messages ولا cm_ad_attributions ولا catering_*. زودكس قراءة بس. الأدوات كلها SECURITY DEFINER بنفس الحارس.
-- ============================================================

-- تاريخ بالعربي «7 نوفمبر» (دالة نقية، من غير بيانات)
CREATE OR REPLACE FUNCTION public.ai_asst_ar_date(_d date)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _d IS NULL THEN NULL
    ELSE extract(day FROM _d)::int::text || ' ' || (ARRAY['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'])[extract(month FROM _d)::int] END
$$;

-- ═════ تحليل بالذكاء الاصطناعي: حجم العيّنة وتاريخ آخر تحليل ═════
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
    'sample_note', 'التقييم محسوب من المحادثات المحلَّلة بالذكاء الاصطناعي بس، مش من كل المحادثات. التحليل بيتشغّل بزر يدوي مش أوتوماتيك، فممكن يكون قديم',
    'last_analysis_date', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done'),
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', CASE WHEN (SELECT count(*) FROM a) = 0 THEN jsonb_build_array(coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'x')) ELSE jsonb_build_array('عين', coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'x')) END, 'any', '[]'::jsonb,
      'text', CASE WHEN (SELECT count(*) FROM a) = 0
        THEN 'مفيش محادثة محلَّلة بالذكاء الاصطناعي في الفترة دي (من ' || (SELECT count(*) FROM c) || ' محادثة)، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.'
        ELSE 'ده من عيّنة ' || (SELECT count(*) FROM a) || ' محادثة محلَّلة بالذكاء الاصطناعي من ' || (SELECT count(*) FROM c) || ' محادثة في الفترة، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.' END)),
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
    'sample_note', 'من المحادثات المحلَّلة بالذكاء الاصطناعي بس، والتحليل بيتشغّل بزر يدوي فممكن يكون قديم',
    'last_analysis_date', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done'),
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', CASE WHEN (SELECT count(*) FROM a) = 0 THEN jsonb_build_array(coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'x')) ELSE jsonb_build_array('عين', coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'x')) END, 'any', '[]'::jsonb,
      'text', CASE WHEN (SELECT count(*) FROM a) = 0
        THEN 'مفيش محادثة محلَّلة بالذكاء الاصطناعي في الفترة دي (من ' || (SELECT count(*) FROM public.cm_conversations cc WHERE NOT coalesce(cc.is_demo, false) AND cc.first_inbound_at >= lo AND cc.first_inbound_at < hi) || ' محادثة)، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.'
        ELSE 'ده من عيّنة ' || (SELECT count(*) FROM a) || ' محادثة محلَّلة بالذكاء الاصطناعي من ' || (SELECT count(*) FROM public.cm_conversations cc WHERE NOT coalesce(cc.is_demo, false) AND cc.first_inbound_at >= lo AND cc.first_inbound_at < hi) || ' محادثة في الفترة، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_chat_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.' END)),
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
    'sample_note', 'التقييم من المكالمات المحلَّلة بالذكاء الاصطناعي بس، مش كل المكالمات، والتحليل بيتشغّل بزر يدوي',
    'last_analysis_date', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'),
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', CASE WHEN (SELECT count(*) FROM a) = 0 THEN jsonb_build_array(coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'x')) ELSE jsonb_build_array('عين', coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'x')) END, 'any', '[]'::jsonb,
      'text', CASE WHEN (SELECT count(*) FROM a) = 0
        THEN 'مفيش مكالمة محلَّلة بالذكاء الاصطناعي في الفترة دي (من ' || (SELECT count(*) FROM public.cm_calls cx WHERE cx.direction = 'inbound' AND cx.status = 'answered' AND cx.started_at >= lo AND cx.started_at < hi) || ' مكالمة مردود عليها)، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.'
        ELSE 'ده من عيّنة ' || (SELECT count(*) FROM a) || ' مكالمة محلَّلة بالذكاء الاصطناعي من ' || (SELECT count(*) FROM public.cm_calls cx WHERE cx.direction = 'inbound' AND cx.status = 'answered' AND cx.started_at >= lo AND cx.started_at < hi) || ' مكالمة مردود عليها في الفترة، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.' END)),
    'avg_score', (SELECT round(avg(handling_score), 1) FROM a),
    'moderators', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.avg_score DESC NULLS LAST) FROM per p), '[]'::jsonb),
    'all_time_sample', (SELECT jsonb_build_object('analysed_calls', count(*), 'avg_score', round(avg(handling_score), 1)) FROM public.cm_call_analysis WHERE status = 'done'),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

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
    'sample_note', 'من المكالمات المحلَّلة بالذكاء الاصطناعي بس، والتحليل بيتشغّل بزر يدوي فممكن يكون قديم',
    'last_analysis_date', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'),
    'must_say', jsonb_build_array(jsonb_build_object(
      'all', CASE WHEN (SELECT count(*) FROM a WHERE cur) = 0 THEN jsonb_build_array(coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'x')) ELSE jsonb_build_array('عين', coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'x')) END, 'any', '[]'::jsonb,
      'text', CASE WHEN (SELECT count(*) FROM a WHERE cur) = 0
        THEN 'مفيش مكالمة محلَّلة بالذكاء الاصطناعي في الفترة دي (من ' || (SELECT count(*) FROM public.cm_calls cx WHERE cx.direction = 'inbound' AND cx.status = 'answered' AND cx.started_at >= lo AND cx.started_at < hi) || ' مكالمة مردود عليها)، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.'
        ELSE 'ده من عيّنة ' || (SELECT count(*) FROM a WHERE cur) || ' مكالمة محلَّلة بالذكاء الاصطناعي من ' || (SELECT count(*) FROM public.cm_calls cx WHERE cx.direction = 'inbound' AND cx.status = 'answered' AND cx.started_at >= lo AND cx.started_at < hi) || ' مكالمة مردود عليها في الفترة، وآخر تحليل كان في ' || coalesce(public.ai_asst_ar_date((SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done')), 'تاريخ غير معروف') || '.' END)),
    'top_objections', coalesce((SELECT jsonb_agg(jsonb_build_object('objection', ob, 'count', cur_n, 'previous_count', prev_n) ORDER BY cur_n DESC)
                       FROM (SELECT * FROM o WHERE cur_n > 0 ORDER BY cur_n DESC LIMIT 6) q), '[]'::jsonb),
    'data_until', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'))
  INTO r;
  RETURN r;
END $$;

-- ═════ calls_quality: تاريخ آخر بيانات + ملاحظة العيّنة (نفس الحارس ونفس الأرقام) ═════
CREATE OR REPLACE FUNCTION public.ai_tool_calls_quality(_from date, _to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE f date; t date; r jsonb; obj jsonb; tz text;
BEGIN
  PERFORM public.ai_asst_require(ARRAY['general_manager','executive_manager','sales_manager']::public.app_role[]);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := coalesce((SELECT k.timezone FROM public.cm_kpi_settings k WHERE k.id = 1), 'Africa/Cairo');
  SELECT jsonb_build_object(
    'inbound_answered', count(*) FILTER (WHERE c.direction = 'inbound' AND c.status = 'answered'),
    'inbound_missed', count(*) FILTER (WHERE c.direction = 'inbound' AND c.status = 'missed'),
    'analysed_calls', count(a.call_id) FILTER (WHERE a.status = 'done'),
    'avg_handling_score', round(avg(a.handling_score) FILTER (WHERE a.status = 'done'), 1),
    'orders_placed_or_promised', count(*) FILTER (WHERE a.status = 'done' AND a.order_placed_or_promised),
    'followups_needed', count(*) FILTER (WHERE a.status = 'done' AND a.followup_needed))
  INTO r FROM public.cm_calls c LEFT JOIN public.cm_call_analysis a ON a.call_id = c.id
  WHERE c.started_at >= (f - 1)::timestamp AND c.started_at < (t + 2)::timestamp AND (c.started_at AT TIME ZONE tz)::date BETWEEN f AND t;
  SELECT coalesce(jsonb_agg(jsonb_build_object('objection', q.txt, 'count', q.n) ORDER BY q.n DESC), '[]'::jsonb) INTO obj FROM (
    SELECT ob.txt, count(*) n FROM public.cm_call_analysis a JOIN public.cm_calls c ON c.id = a.call_id, unnest(a.objections) ob(txt)
    WHERE a.status = 'done' AND c.started_at >= (f - 1)::timestamp AND c.started_at < (t + 2)::timestamp
      AND (c.started_at AT TIME ZONE tz)::date BETWEEN f AND t
    GROUP BY 1 ORDER BY 2 DESC LIMIT 5) q;
  RETURN r || jsonb_build_object('period', jsonb_build_object('from', f, 'to', t), 'top_objections', obj,
    'sample_note', 'متوسط التقييم والاعتراضات من المكالمات المحلَّلة بالذكاء الاصطناعي بس (analysed_calls)، والتحليل بيتشغّل بزر يدوي',
    'last_analysis_date', (SELECT public.ai_asst_local_date(max(analyzed_at)) FROM public.cm_call_analysis WHERE status = 'done'),
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls));
END $function$;

-- ═════ المكالمات الفايتة: المتابعة «غير مقاسة» لو التسجيل مش شغال ═════
CREATE OR REPLACE FUNCTION public.ai_tool_calls_missed(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; last_call timestamptz; measured boolean; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  SELECT max(started_at) INTO last_call FROM public.cm_calls;
  -- المتابعة «مقاسة» بس لو تسجيل المتابعة شغال فعلًا: تسجيلات المتابعة + المكالمات الصادرة في آخر 30 يوم من آخر بيانات = 5% على الأقل من الفايتة
  SELECT coalesce(count(*) FILTER (WHERE x.followed_up_at IS NOT NULL OR x.direction = 'outbound')
                  >= 0.05 * greatest(1, count(*) FILTER (WHERE x.direction = 'inbound' AND x.status = 'missed')), false) INTO measured
  FROM public.cm_calls x WHERE x.started_at >= coalesce(last_call, now()) - interval '30 days';
  WITH ans AS (SELECT a.phone_norm, a.started_at FROM public.cm_calls a
               WHERE a.direction = 'inbound' AND a.status = 'answered' AND a.phone_norm IS NOT NULL
                 AND a.started_at >= lo AND a.started_at < hi + interval '1 day'),
  m AS (
    SELECT x.id, x.started_at, x.followed_up_at,
           (SELECT min(o.started_at) FROM public.cm_calls o WHERE o.direction = 'outbound' AND o.phone_norm = x.phone_norm
              AND x.phone_norm IS NOT NULL AND o.started_at > x.started_at AND o.started_at < x.started_at + interval '3 days') AS callback_at,
           EXISTS (SELECT 1 FROM ans WHERE ans.phone_norm = x.phone_norm AND x.phone_norm IS NOT NULL
                     AND ans.started_at > x.started_at AND ans.started_at <= x.started_at + interval '24 hours') AS back_answered
    FROM public.cm_calls x WHERE x.direction = 'inbound' AND x.status = 'missed' AND x.started_at >= lo AND x.started_at < hi),
  z AS (SELECT *, CASE WHEN followed_up_at IS NULL THEN callback_at WHEN callback_at IS NULL THEN followed_up_at
                       ELSE least(followed_up_at, callback_at) END AS fu FROM m)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t),
    'followup_status', CASE WHEN measured THEN 'مقاسة' ELSE 'غير مقاسة' END,
    'metric_note', CASE WHEN measured
      THEN 'المتابعة = اتسجّل إنها اتتابعت أو اتعمل للرقم مكالمة صادرة خلال 3 أيام. متابعة الواتساب مش محسوبة هنا'
      ELSE 'متابعة الفايتة مش بتتسجّل في النظام (مفيش تسجيل متابعة ولا مكالمات صادرة مستوردة)، فنسبة المتابعة غير مقاسة ومينفعش تتقال 0% ولا «مفيش ولا واحدة»' END,
    'missed', (SELECT count(*) FROM z),
    'followed_up', CASE WHEN measured THEN (SELECT count(*) FROM z WHERE fu IS NOT NULL) END,
    'not_followed_up', CASE WHEN measured THEN (SELECT count(*) FROM z WHERE fu IS NULL) END,
    'followup_pct', CASE WHEN measured THEN (SELECT round(100.0 * count(*) FILTER (WHERE fu IS NOT NULL) / nullif(count(*), 0), 1) FROM z) END,
    'median_followup_min', CASE WHEN measured THEN (SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM fu - started_at) / 60.0))::numeric, 0) FROM z WHERE fu IS NOT NULL) END,
    'called_back_and_answered_24h', (SELECT count(*) FILTER (WHERE back_answered) FROM z),
    'called_back_and_answered_pct', (SELECT round(100.0 * count(*) FILTER (WHERE back_answered) / nullif(count(*), 0), 1) FROM z),
    'called_back_note', 'ده معناه إن العميل نفسه اتصل تاني واتردّ عليه خلال 24 ساعة؛ مش متابعة من الموظف',
    'must_say', CASE WHEN measured THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object(
        'all', '[]'::jsonb, 'any', jsonb_build_array('غير مقاس','مش مقاس','مش متسجل','غير مسجل','مش مسجل','مش بتتسجل','مش بيتسجل'),
        'text', 'متابعة الفايتة غير مقاسة لأنها مش بتتسجّل في النظام.')) END,
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ═════ المكالمات اللي محتاجة رد: نفس التحفظ ═════
CREATE OR REPLACE FUNCTION public.ai_tool_calls_followup_backlog(_hours int DEFAULT 48, _as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); h int := greatest(1, least(coalesce(_hours, 48), 168)); lim int; last_call timestamptz; measured boolean; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(true);
  lim := coalesce((SELECT missed_call_followup_min FROM public.cm_kpi_settings WHERE id = 1), 30);
  SELECT max(started_at) INTO last_call FROM public.cm_calls;
  SELECT coalesce(count(*) FILTER (WHERE x.followed_up_at IS NOT NULL OR x.direction = 'outbound')
                  >= 0.05 * greatest(1, count(*) FILTER (WHERE x.direction = 'inbound' AND x.status = 'missed')), false) INTO measured
  FROM public.cm_calls x WHERE x.started_at >= coalesce(last_call, now()) - interval '30 days';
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
    'followup_status', CASE WHEN measured THEN 'مقاسة' ELSE 'غير مقاسة' END,
    'metric_note', CASE WHEN measured
      THEN 'فايتة من غير متابعة مسجّلة ولا مكالمة صادرة/مردودة بعدها، وعدّى عليها أكتر من ' || lim || ' دقيقة'
      ELSE 'المتابعة مش بتتسجّل في النظام، فالعدد ده معناه فايتة محدش رجع عليها بمكالمة صادرة ولا اتردّ عليها لما اتصلت تاني؛ ممكن حد يكون كلّمها بره النظام' END,
    'pending_followups', (SELECT count(*) FROM b),
    'oldest_waiting_hours', (SELECT round(extract(epoch FROM ref - min(started_at)) / 3600.0, 1) FROM b),
    'by_line', coalesce((SELECT jsonb_agg(jsonb_build_object('line', public.ai_asst_line_label(l.label), 'pending', q.n) ORDER BY q.n DESC)
                 FROM (SELECT line_id, count(*) n FROM b GROUP BY 1) q LEFT JOIN public.cm_lines l ON l.id = q.line_id), '[]'::jsonb),
    'must_say', CASE WHEN measured THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object(
        'all', '[]'::jsonb, 'any', jsonb_build_array('غير مقاس','مش مقاس','مش متسجل','غير مسجل','مش مسجل','مش بتتسجل','مش بيتسجل'),
        'text', 'المتابعة مش بتتسجّل في النظام، فممكن حد يكون كلّمهم بره النظام.')) END,
    'data_until', (SELECT public.ai_asst_local_date(max(started_at)) FROM public.cm_calls))
  INTO r;
  RETURN r;
END $$;

-- ═════ صحة مزامنة زودكس: آخر تشغيل بدل «آخر نجاح» الفاضي ═════
CREATE OR REPLACE FUNCTION public.ai_tool_zodex_sync_health(_as_of timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE ref timestamptz := coalesce(_as_of, now()); last_run timestamptz; last_clean timestamptz; regular boolean; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT max(started_at) INTO last_run FROM public.zodex_sync_runs WHERE started_at <= ref;
  SELECT last_successful_zodex_sync_at INTO last_clean FROM public.zodex_sync_state LIMIT 1;
  regular := last_run IS NOT NULL AND last_run >= ref - interval '30 minutes';
  WITH runs AS (SELECT status, started_at, finished_at, unresolved_count FROM public.zodex_sync_runs
                WHERE started_at >= ref - interval '24 hours' AND started_at <= ref),
  dm AS (SELECT max(a.changed_at) AS last_at
         FROM public.order_status_audit a JOIN public.orders o ON o.id = a.order_id
         WHERE a.field_name = 'collection_status' AND a.new_value = 'collected' AND a.changed_at <= ref AND a.changed_at >= ref - interval '90 days'
           AND public.ai_asst_carrier(o.shipping_company, o.shipping_bill_no, o.zodex_synced_at, o.fulfillment_type) = 'زودكس')
  SELECT jsonb_build_object(
    'as_of', ref,
    'last_run_at', last_run,
    'minutes_since_last_run', (SELECT round(extract(epoch FROM ref - last_run) / 60.0) WHERE last_run IS NOT NULL),
    'syncing_regularly', regular,
    'last_clean_full_sync_at', last_clean,
    'runs_last_24h', (SELECT count(*) FROM runs),
    'runs_last_24h_by_status', coalesce((SELECT jsonb_object_agg(coalesce(status, 'غير محدد'), n) FROM (SELECT status, count(*) n FROM runs GROUP BY 1) q), '{}'::jsonb),
    'stuck_running_over_1h', (SELECT count(*) FROM runs WHERE status = 'running' AND finished_at IS NULL AND started_at < ref - interval '1 hour'),
    'latest_unresolved_count', (SELECT unresolved_count FROM public.zodex_sync_runs WHERE started_at <= ref AND unresolved_count IS NOT NULL ORDER BY started_at DESC LIMIT 1),
    'unresolved_note', 'latest_unresolved_count = شحنات لسه مالقتش طلب مطابق في آخر تشغيل (مش طلبات معلقة)',
    'status_note', CASE WHEN regular AND last_clean IS NULL
      THEN 'مزامنة الشحنات شغالة كل 5 دقايق. مفيش «مزامنة كاملة ناجحة» مسجّلة لأن كل تشغيل بيقرا أحدث 400 شحنة بس، وده مش معناه إنها واقفة'
      ELSE NULL END,
    'last_delivery_collection_mark_date', (SELECT public.ai_asst_local_date(last_at) FROM dm),
    'delivery_collection_note', 'تسجيل «تم التحصيل» لشحنات زودكس بيحصل لما حد بيضغط مزامنة التسليم من صفحة المخزن، مش أوتوماتيك',
    'must_say', CASE WHEN regular AND last_clean IS NULL THEN jsonb_build_array(jsonb_build_object(
        'all', '[]'::jsonb, 'any', jsonb_build_array('شغاله','بتشتغل','مش واقفه','مش معناه انها واقفه'),
        'text', 'مزامنة الشحنات شغالة كل 5 دقايق، ومفيش مزامنة كاملة ناجحة مسجّلة، وده مش معناه إنها واقفة.')) ELSE '[]'::jsonb END,
    'data_until', public.ai_asst_local_date(last_run))
  INTO r;
  RETURN r;
END $$;

-- ═════ و2) اللي لسه ماتحصّلش: زودكس (قابل للمتابعة) منفصل عن «غير مسجّل لكل طلب» ═════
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
               AND coalesce(delivered_at, created_at) >= ref - interval '120 days' AND coalesce(delivered_at, created_at) <= ref),
  z AS (SELECT * FROM o WHERE carrier = 'زودكس'),
  u AS (SELECT * FROM o WHERE carrier <> 'زودكس'),
  lm AS (SELECT public.ai_asst_carrier(x.shipping_company, x.shipping_bill_no, x.zodex_synced_at, x.fulfillment_type) AS carrier, max(a.changed_at) AS last_at
         FROM public.order_status_audit a JOIN public.orders x ON x.id = a.order_id
         WHERE a.field_name = 'collection_status' AND a.new_value = 'collected' AND a.changed_at <= ref AND a.changed_at >= ref - interval '400 days' GROUP BY 1),
  rt AS (SELECT carrier, count(*) AS dl, count(*) FILTER (WHERE collection_status = 'collected') AS mk
         FROM (SELECT public.ai_asst_carrier(shipping_company, shipping_bill_no, zodex_synced_at, fulfillment_type) AS carrier, collection_status FROM public.orders
               WHERE status = 'delivered' AND coalesce(collection_method, '') NOT IN ('prepaid', 'none')
                 AND coalesce(delivered_at, created_at) >= ref - interval '30 days' AND coalesce(delivered_at, created_at) <= ref) q GROUP BY 1)
  SELECT jsonb_build_object(
    'as_of', ref, 'currency', 'EGP', 'window_days', 120,
    'metric_note', 'طلبات حالتها «اتسلّم» والتحصيل مش متسجّل، ومش مدفوعة مقدمًا. الرقم القابل للمتابعة هو زودكس بس؛ تحصيل المندوب الخاص والاستلام من المقر مش متسجّل لكل طلب، فمتجمعش الرقمين',
    'zodex_outstanding', jsonb_build_object(
       'orders', (SELECT count(*) FROM z),
       'value', (SELECT round(coalesce(sum(amt), 0)) FROM z),
       'over_90_days_orders', (SELECT count(*) FROM z WHERE age > 90),
       'over_90_days_value', (SELECT round(coalesce(sum(amt), 0)) FROM z WHERE age > 90),
       'by_age', jsonb_build_object(
         'up_to_3_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM z WHERE age <= 3),
         '4_to_7_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM z WHERE age > 3 AND age <= 7),
         '8_to_30_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM z WHERE age > 7 AND age <= 30),
         'over_30_days', (SELECT jsonb_build_object('orders', count(*), 'value', round(coalesce(sum(amt), 0))) FROM z WHERE age > 30)),
       'last_collection_mark_date', (SELECT public.ai_asst_local_date(last_at) FROM lm WHERE carrier = 'زودكس'),
       'note', 'تسجيل التحصيل لزودكس بيحصل لما حد بيضغط مزامنة التسليم، مش أوتوماتيك'),
    'collection_not_recorded', jsonb_build_object(
       'status', 'غير مسجّل لكل طلب',
       'orders', (SELECT count(*) FROM u),
       'value', (SELECT round(coalesce(sum(amt), 0)) FROM u),
       'note', 'طلبات اتسلّمت بالمندوب الخاص أو استلام من المقر ومحدش سجّل تحصيلها في النظام تقريبًا؛ مش معناه إن الفلوس ماتحصّلتش. التوريد للخزنة بيتسجّل كمبالغ إجمالية من غير ربط بالطلبات',
       'by_carrier', coalesce((SELECT jsonb_agg(jsonb_build_object('carrier', q.carrier, 'orders', q.n, 'value', q.v,
                         'delivered_last_30_days', coalesce(rt.dl, 0), 'marked_collected_last_30_days', coalesce(rt.mk, 0),
                         'last_collection_mark_date', public.ai_asst_local_date(lm.last_at)) ORDER BY q.v DESC)
                       FROM (SELECT carrier, count(*) n, round(sum(amt)) v FROM u GROUP BY 1) q
                       LEFT JOIN rt ON rt.carrier = q.carrier LEFT JOIN lm ON lm.carrier = q.carrier), '[]'::jsonb)),
    'must_say', CASE WHEN (SELECT count(*) FROM u) > 0 THEN jsonb_build_array(jsonb_build_object(
        'all', '[]'::jsonb, 'any', jsonb_build_array('غير مسجل','مش متسجل','مش مسجل','غير مسجله','مش بيتسجل','مش بتتسجل'),
        'text', 'تحصيل المندوب الخاص والاستلام من المقر غير مسجّل لكل طلب، فمش معناه إن الفلوس ماتحصّلتش.')) ELSE '[]'::jsonb END,
    'data_until', (SELECT public.ai_asst_local_date(max(delivered_at)) FROM public.orders WHERE delivered_at <= ref))
  INTO r;
  RETURN r;
END $$;

-- ═════ و1) ملخص التحصيل للفترة: زودكس منفصل عن غير المسجّل ═════
CREATE OR REPLACE FUNCTION public.ai_tool_collection_summary(_from date, _to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE f date; t date; tz text; lo timestamptz; hi timestamptz; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_range(_from, _to);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  WITH o AS (SELECT collection_status, collection_method, coalesce(total_at_delivery, total, 0) AS amt,
                    public.ai_asst_carrier(shipping_company, shipping_bill_no, zodex_synced_at, fulfillment_type) AS carrier,
                    (coalesce(collection_method, '') NOT IN ('prepaid', 'none')) AS needs_collection
             FROM public.orders WHERE status = 'delivered' AND coalesce(delivered_at, created_at) >= lo AND coalesce(delivered_at, created_at) < hi),
  lm AS (SELECT public.ai_asst_carrier(x.shipping_company, x.shipping_bill_no, x.zodex_synced_at, x.fulfillment_type) AS carrier, max(a.changed_at) AS last_at
         FROM public.order_status_audit a JOIN public.orders x ON x.id = a.order_id
         WHERE a.field_name = 'collection_status' AND a.new_value = 'collected' AND a.changed_at >= lo - interval '400 days' GROUP BY 1)
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', f, 'to', t), 'currency', 'EGP',
    'metric_note', 'الطلبات المسلّمة في الفترة (بتاريخ التسليم). المتحصَّل المسجّل = اللي حد سجّل تحصيله. زودكس قابل للمتابعة، والمندوب الخاص والاستلام تسجيل التحصيل فيهم ناقص (غير مسجّل لكل طلب)',
    'delivered_orders', (SELECT count(*) FROM o),
    'delivered_value', (SELECT round(coalesce(sum(amt), 0)) FROM o),
    'zodex', jsonb_build_object(
       'delivered_orders', (SELECT count(*) FROM o WHERE carrier = 'زودكس'),
       'delivered_value', (SELECT round(coalesce(sum(amt), 0)) FROM o WHERE carrier = 'زودكس'),
       'collected_orders', (SELECT count(*) FROM o WHERE carrier = 'زودكس' AND collection_status = 'collected'),
       'collected_value', (SELECT round(coalesce(sum(amt) FILTER (WHERE collection_status = 'collected'), 0)) FROM o WHERE carrier = 'زودكس'),
       'not_collected_orders', (SELECT count(*) FROM o WHERE carrier = 'زودكس' AND needs_collection AND coalesce(collection_status, 'not_collected') <> 'collected'),
       'not_collected_value', (SELECT round(coalesce(sum(amt) FILTER (WHERE needs_collection AND coalesce(collection_status, 'not_collected') <> 'collected'), 0)) FROM o WHERE carrier = 'زودكس'),
       'collection_pct', (SELECT round(100.0 * count(*) FILTER (WHERE collection_status = 'collected') / nullif(count(*), 0), 1) FROM o WHERE carrier = 'زودكس'),
       'last_collection_mark_date', (SELECT public.ai_asst_local_date(last_at) FROM lm WHERE carrier = 'زودكس')),
    'collection_not_recorded', jsonb_build_object(
       'status', 'غير مسجّل لكل طلب',
       'delivered_orders', (SELECT count(*) FROM o WHERE carrier <> 'زودكس'),
       'delivered_value', (SELECT round(coalesce(sum(amt), 0)) FROM o WHERE carrier <> 'زودكس'),
       'marked_collected_orders', (SELECT count(*) FROM o WHERE carrier <> 'زودكس' AND collection_status = 'collected'),
       'unrecorded_orders', (SELECT count(*) FROM o WHERE carrier <> 'زودكس' AND needs_collection AND coalesce(collection_status, 'not_collected') <> 'collected'),
       'unrecorded_value', (SELECT round(coalesce(sum(amt) FILTER (WHERE needs_collection AND coalesce(collection_status, 'not_collected') <> 'collected'), 0)) FROM o WHERE carrier <> 'زودكس'),
       'recorded_collection_pct', (SELECT round(100.0 * count(*) FILTER (WHERE collection_status = 'collected') / nullif(count(*), 0), 1) FROM o WHERE carrier <> 'زودكس'),
       'note', 'تحصيل المندوب الخاص والاستلام من المقر بيتسجّل ناقص؛ الرقم ده «غير مسجّل» مش «لم يُحصَّل». recorded_collection_pct = نسبة الطلبات اللي حد سجّل تحصيلها (ودي قليلة)، مش نسبة التحصيل الفعلي',
       'by_carrier', coalesce((SELECT jsonb_agg(jsonb_build_object('carrier', q.carrier, 'delivered_orders', q.n, 'marked_collected_orders', q.mk,
                         'last_collection_mark_date', public.ai_asst_local_date(lm.last_at)) ORDER BY q.n DESC)
                       FROM (SELECT carrier, count(*) n, count(*) FILTER (WHERE collection_status = 'collected') mk FROM o WHERE carrier <> 'زودكس' GROUP BY 1) q
                       LEFT JOIN lm ON lm.carrier = q.carrier), '[]'::jsonb)),
    'by_method', coalesce((SELECT jsonb_object_agg(CASE m WHEN 'cash_courier' THEN 'كاش مع المندوب' WHEN 'mixed_payment' THEN 'دفع مختلط'
                           WHEN 'prepaid' THEN 'مدفوع مقدمًا' WHEN 'none' THEN 'من غير تحصيل' ELSE 'غير محدد' END, n)
                           FROM (SELECT collection_method m, count(*) n FROM o GROUP BY 1) q), '{}'::jsonb),
    'must_say', CASE WHEN (SELECT count(*) FROM o WHERE carrier <> 'زودكس' AND needs_collection AND coalesce(collection_status, 'not_collected') <> 'collected') > 0
      THEN jsonb_build_array(jsonb_build_object('all', '[]'::jsonb, 'any', jsonb_build_array('غير مسجل','مش متسجل','مش مسجل','غير مسجله','مش بيتسجل','مش بتتسجل'),
        'text', 'تحصيل المندوب الخاص والاستلام من المقر غير مسجّل لكل طلب، فمش معناه إن الفلوس ماتحصّلتش.')) ELSE '[]'::jsonb END,
    'data_until', (SELECT public.ai_asst_local_date(max(delivered_at)) FROM public.orders))
  INTO r;
  RETURN r;
END $$;

-- ═════ و3) توريدات المندوبين: توضيح لو التسجيل واقف ═════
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
    'note', CASE WHEN (SELECT max(deposit_date) FROM public.courier_daily_cash_deposits) < t - 14
      THEN 'تسجيل التوريدات اليومية للمندوبين في النظام واقف بعد تاريخ آخر توريد؛ مش معناه إن مفيش توريد، لأن التوريد بيتسجّل كمبالغ إجمالية للخزنة من غير ربط بالطلبات' ELSE NULL END,
    'must_say', CASE WHEN (SELECT max(deposit_date) FROM public.courier_daily_cash_deposits) < t - 14
      THEN jsonb_build_array(jsonb_build_object('all', '[]'::jsonb, 'any', jsonb_build_array('غير مسجل','مش متسجل','مش مسجل','واقف','متوقف','مش بيتسجل'),
        'text', 'تسجيل توريدات المندوبين في النظام واقف بعد آخر توريد مسجّل، ومش معناه إن مفيش توريد.')) ELSE '[]'::jsonb END,
    'data_until', (SELECT max(deposit_date) FROM public.courier_daily_cash_deposits))
  INTO r;
  RETURN r;
END $$;

-- ═════ الصلاحيات: المساعد الجديد بس (الدوال المعدَّلة بتحتفظ بصلاحياتها الحالية) ═════
DO $$
DECLARE fn text;
BEGIN
  FOR fn IN SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = 'ai_asst_ar_date'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;
