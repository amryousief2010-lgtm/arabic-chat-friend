-- تقارير المودريتور للمساعد الصوتي (طلبات / أصناف / تشغيل / تقرير قسم) + تقرير الفترة لكل النشطات.
-- قراءة فقط، SECURITY DEFINER، نفس بوابة المدير العام / المدير التنفيذي / مديرة المبيعات.
-- مفيش تليفونات أو عناوين أو أسماء عملاء في الناتج.
-- مطبّقة على قاعدة التجربة فقط في المرحلة دي.
-- الرجوع: supabase/rollbacks/20261201010000_ai_voice_moderator_reports_ROLLBACK.sql

CREATE OR REPLACE FUNCTION public.cm_report_kg_bucket(_name text, _is_gift boolean, _unit text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.normalize_ar_name(_name) ~ 'رقب' THEN NULL
    WHEN public.normalize_ar_name(_name) LIKE ANY (ARRAY[
      '%دبوس بالعظم%', '%دبوس 6%', '%فخده%', '%فخذه%', '%نعامه صندوق%'
    ]) THEN 'bone'
    WHEN public.normalize_ar_name(_name) LIKE ANY (ARRAY[
      '%شاورما%', '%شيش%', '%كفته%', '%سجق%', '%برجر%', '%طرب%', '%حواشي%', '%حواوشي%', '%مفروم%'
    ]) THEN 'processed'
    WHEN public.normalize_ar_name(_name) LIKE ANY (ARRAY[
      '%قطع%', '%استيك%', '%موزه%', '%فراشه%', '%قطعيه%', '%تربيانكو%', '%اسكالوب%', '%رول%', '%كباب%'
    ]) THEN 'meat'
    WHEN coalesce(_is_gift, false)
      AND (nullif(btrim(coalesce(_unit, '')), '') IS NULL OR _unit LIKE '%كيلو%' OR _unit LIKE '%كجم%')
      THEN 'gifts'
    ELSE NULL
  END
$$;

CREATE OR REPLACE FUNCTION public.cm_moderator_period_report(p_from date, p_to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_page boolean;
  v_chat boolean;
  v_lo timestamptz;
  v_hi timestamptz;
  v_mods jsonb;
  v_daily jsonb := '[]'::jsonb;
  v_hours jsonb := '[]'::jsonb;
  v_ads jsonb := '[]'::jsonb;
BEGIN
  v_page := public.has_any_role(auth.uid(), ARRAY[
    'general_manager', 'executive_manager', 'sales_manager',
    'marketing_sales_manager', 'marketing_sales_viewer'
  ]::public.app_role[]);
  v_chat := public.has_any_role(auth.uid(), ARRAY[
    'general_manager', 'executive_manager', 'sales_manager'
  ]::public.app_role[]) AND public.cm_gate_allows();
  IF NOT v_page AND NOT v_chat THEN
    RAISE EXCEPTION 'CM_NOT_ALLOWED' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR (p_to - p_from) > 366 THEN
    RAISE EXCEPTION 'CM_BAD_RANGE' USING ERRCODE = '22023';
  END IF;

  SELECT b.lo, b.hi INTO v_lo, v_hi FROM public.cm_kpi_ts_bounds(p_from, p_to) b;

  WITH girls AS (
    SELECT m.id, m.slug, m.display_name,
           row_number() OVER (ORDER BY m.sort_order NULLS LAST, m.display_name, m.slug) AS ord
    FROM public.cm_moderators m
    WHERE coalesce(m.is_active, true)
  ),
  attributed AS (
    SELECT o.id, o.status, o.total, o.collection_status, o.created_at,
           coalesce(o.moderator_id, al.moderator_id) AS mid
    FROM public.orders o
    LEFT JOIN LATERAL (
      SELECT a.moderator_id
      FROM public.cm_moderator_aliases a
      JOIN girls g ON g.id = a.moderator_id
      WHERE o.moderator_id IS NULL
        AND a.alias_norm = public.normalize_ar_name(coalesce(o.moderator, ''))
      LIMIT 1
    ) al ON true
    WHERE o.created_at >= v_lo AND o.created_at < v_hi
      AND public.cm_local_date(o.created_at) BETWEEN p_from AND p_to
      AND coalesce(o.moderator_id, al.moderator_id) IN (SELECT id FROM girls)
  ),
  ord AS (
    SELECT * FROM attributed WHERE NOT public.cm_order_is_cancelled(status)
  ),
  cancelled AS (
    SELECT mid, count(*)::bigint AS n
    FROM attributed
    WHERE public.cm_order_is_cancelled(status)
    GROUP BY mid
  ),
  sales AS (
    SELECT g.id AS mid,
           count(*)::bigint AS orders_registered,
           count(*) FILTER (WHERE public.cm_order_is_delivered(o.status))::bigint AS orders_delivered,
           coalesce(sum(o.total) FILTER (WHERE public.cm_order_is_delivered(o.status)), 0)::numeric AS delivered_value,
           coalesce(sum(o.total), 0)::numeric AS registered_value,
           count(*) FILTER (WHERE lower(btrim(coalesce(o.collection_status, ''))) = 'collected')::bigint AS collected,
           count(*) FILTER (WHERE lower(btrim(coalesce(o.collection_status, ''))) IN ('not_collected', ''))::bigint AS not_collected,
           count(*) FILTER (WHERE lower(btrim(coalesce(o.collection_status, ''))) NOT IN ('collected', 'not_collected', ''))::bigint AS collection_other
    FROM girls g
    LEFT JOIN ord o ON o.mid = g.id
    GROUP BY g.id
  ),
  kg AS (
    SELECT o.mid,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'meat'), 0)::numeric AS meat_req,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'bone'), 0)::numeric AS bone_req,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'processed'), 0)::numeric AS processed_req,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'gifts'), 0)::numeric AS gifts_req,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'meat' AND public.cm_order_is_delivered(o.status)), 0)::numeric AS meat_del,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'bone' AND public.cm_order_is_delivered(o.status)), 0)::numeric AS bone_del,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'processed' AND public.cm_order_is_delivered(o.status)), 0)::numeric AS processed_del,
           coalesce(sum(i.quantity) FILTER (WHERE b.bucket = 'gifts' AND public.cm_order_is_delivered(o.status)), 0)::numeric AS gifts_del
    FROM ord o
    JOIN public.order_items i ON i.order_id = o.id
    LEFT JOIN public.products pr ON pr.id = i.product_id
    CROSS JOIN LATERAL (
      SELECT public.cm_report_kg_bucket(i.product_name, i.is_gift, pr.unit) AS bucket
    ) b
    GROUP BY o.mid
  ),
  days AS (
    SELECT gs::date AS day FROM generate_series(p_from, p_to, interval '1 day') gs
  ),
  daily_orders AS (
    SELECT public.cm_local_date(o.created_at) AS day, o.mid, count(*)::bigint AS n
    FROM ord o
    GROUP BY 1, 2
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'slug', g.slug,
           'name', g.display_name,
           'orders_registered', coalesce(s.orders_registered, 0),
           'orders_cancelled', coalesce(cx.n, 0),
           'orders_delivered', coalesce(s.orders_delivered, 0),
           'delivered_value', round(coalesce(s.delivered_value, 0), 2),
           'average_order_value', CASE WHEN coalesce(s.orders_registered, 0) > 0
             THEN round(s.registered_value / s.orders_registered, 2) END,
           'collection_collected', coalesce(s.collected, 0),
           'collection_not_collected', coalesce(s.not_collected, 0),
           'collection_other', coalesce(s.collection_other, 0),
           'kg_requested', jsonb_build_object(
             'meat', round(coalesce(k.meat_req, 0), 3),
             'bone', round(coalesce(k.bone_req, 0), 3),
             'processed', round(coalesce(k.processed_req, 0), 3),
             'gifts', round(coalesce(k.gifts_req, 0), 3)),
           'kg_delivered', jsonb_build_object(
             'meat', round(coalesce(k.meat_del, 0), 3),
             'bone', round(coalesce(k.bone_del, 0), 3),
             'processed', round(coalesce(k.processed_del, 0), 3),
             'gifts', round(coalesce(k.gifts_del, 0), 3))
         ) ORDER BY g.ord), '[]'::jsonb),
         coalesce((
           SELECT jsonb_agg(jsonb_build_object(
                    'day', d.day,
                    'slug', g.slug,
                    'orders', coalesce(od.n, 0)) ORDER BY d.day, g.ord)
           FROM days d CROSS JOIN girls g
           LEFT JOIN daily_orders od ON od.day = d.day AND od.mid = g.id
         ), '[]'::jsonb)
  INTO v_mods, v_daily
  FROM girls g
  LEFT JOIN sales s ON s.mid = g.id
  LEFT JOIN kg k ON k.mid = g.id
  LEFT JOIN cancelled cx ON cx.mid = g.id;

  IF v_chat THEN
    WITH girls AS (
      SELECT m.id, m.slug,
             row_number() OVER (ORDER BY m.sort_order NULLS LAST, m.display_name, m.slug) AS ord
      FROM public.cm_moderators m
      WHERE coalesce(m.is_active, true)
    ),
    cv AS (
      SELECT c.id, coalesce(c.assigned_moderator_id, c.owner_moderator_id) AS mid,
             public.cm_first_reply_kpi_status(
               c.clock_started_at, c.first_reply_at, c.first_reply_was_cover,
               coalesce(c.assigned_moderator_id, c.owner_moderator_id)) AS st,
             (c.status IN ('open', 'pending') AND c.last_outbound_at IS NOT NULL
               AND (c.last_inbound_at IS NULL OR c.last_outbound_at >= c.last_inbound_at)) AS waiting,
             CASE WHEN c.first_reply_at IS NOT NULL AND c.clock_started_at IS NOT NULL
                  THEN greatest(0, extract(epoch FROM (c.first_reply_at - c.clock_started_at)) / 60.0) END AS reply_min,
             public.cm_local_date(c.first_inbound_at) AS day,
             extract(hour FROM (c.first_inbound_at AT TIME ZONE
               coalesce((SELECT timezone FROM public.cm_kpi_settings WHERE id = 1), 'Africa/Cairo')))::int AS hr
      FROM public.cm_conversations c
      WHERE c.first_inbound_at IS NOT NULL
        AND c.first_inbound_at >= v_lo AND c.first_inbound_at < v_hi
        AND public.cm_local_date(c.first_inbound_at) BETWEEN p_from AND p_to
        AND coalesce(c.assigned_moderator_id, c.owner_moderator_id) IN (SELECT id FROM girls)
    ),
    chat AS (
      SELECT mid,
             count(*)::bigint AS conversations,
             count(*) FILTER (WHERE st = 'on_time')::bigint AS on_time,
             count(*) FILTER (WHERE st = 'cover')::bigint AS cover,
             count(*) FILTER (WHERE st = 'late')::bigint AS late,
             count(*) FILTER (WHERE st = 'pending')::bigint AS unreplied,
             count(*) FILTER (WHERE waiting)::bigint AS waiting_customer,
             round(avg(reply_min)::numeric, 1) AS avg_first_reply_min,
             round((percentile_cont(0.5) WITHIN GROUP (ORDER BY reply_min))::numeric, 1) AS median_first_reply_min
      FROM cv
      GROUP BY mid
    ),
    msgs AS (
      SELECT coalesce(c.assigned_moderator_id, c.owner_moderator_id) AS mid,
             count(*) FILTER (WHERE m.direction = 'in')::bigint AS inbound_messages,
             count(*) FILTER (WHERE m.direction = 'out')::bigint AS outbound_messages
      FROM public.cm_messages m
      JOIN public.cm_conversations c ON c.id = m.conversation_id
      WHERE m.sent_at >= v_lo AND m.sent_at < v_hi
        AND public.cm_local_date(m.sent_at) BETWEEN p_from AND p_to
        AND coalesce(c.assigned_moderator_id, c.owner_moderator_id) IN (SELECT id FROM girls)
      GROUP BY 1
    ),
    calls AS (
      SELECT c.moderator_id AS mid,
             count(*) FILTER (WHERE c.status = 'answered')::bigint AS answered,
             count(*) FILTER (WHERE c.status = 'missed')::bigint AS missed,
             count(*) FILTER (WHERE c.status = 'answered' AND c.duration_sec < 60)::bigint AS under_1_min,
             count(*) FILTER (WHERE c.status = 'answered' AND c.duration_sec >= 60 AND c.duration_sec < 300)::bigint AS from_1_to_5_min,
             count(*) FILTER (WHERE c.status = 'answered' AND c.duration_sec >= 300)::bigint AS over_5_min,
             count(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM public.orders o
               WHERE NOT public.cm_order_is_cancelled(o.status)
                 AND o.created_at >= c.started_at - interval '1 day'
                 AND o.created_at < c.started_at + interval '7 days'
                 AND (
                   (c.customer_id IS NOT NULL AND o.customer_id = c.customer_id)
                   OR (c.phone_norm IS NOT NULL AND EXISTS (
                     SELECT 1 FROM public.customers cu
                     WHERE cu.id = o.customer_id
                       AND (public.cm_normalize_phone(cu.phone) = c.phone_norm
                         OR public.cm_normalize_phone(cu.phone2) = c.phone_norm)
                   ))
                 )
             ))::bigint AS matched_order
      FROM public.cm_calls c
      WHERE c.moderator_id IN (SELECT id FROM girls)
        AND c.started_at >= v_lo AND c.started_at < v_hi
        AND public.cm_local_date(c.started_at) BETWEEN p_from AND p_to
      GROUP BY c.moderator_id
    ),
    enriched AS (
      SELECT g.slug, g.ord,
             coalesce(ch.conversations, 0) AS conversations,
             coalesce(ch.on_time, 0) AS on_time,
             coalesce(ch.cover, 0) AS cover,
             coalesce(ch.late, 0) AS late,
             coalesce(ch.unreplied, 0) AS unreplied,
             coalesce(ch.waiting_customer, 0) AS waiting_customer,
             coalesce(ms.inbound_messages, 0) AS inbound_messages,
             coalesce(ms.outbound_messages, 0) AS outbound_messages,
             ch.avg_first_reply_min,
             ch.median_first_reply_min,
             CASE WHEN coalesce(ch.conversations, 0) > 0 THEN round(100.0 * (
               SELECT (x->>'orders_registered')::numeric FROM jsonb_array_elements(v_mods) x
               WHERE x->>'slug' = g.slug LIMIT 1
             ) / ch.conversations, 1) END AS conversion_pct,
             jsonb_build_object(
               'answered', coalesce(ca.answered, 0),
               'missed', coalesce(ca.missed, 0),
               'under_1_min', coalesce(ca.under_1_min, 0),
               'from_1_to_5_min', coalesce(ca.from_1_to_5_min, 0),
               'over_5_min', coalesce(ca.over_5_min, 0),
               'matched_order', coalesce(ca.matched_order, 0),
               'answer_rate', CASE WHEN coalesce(ca.answered, 0) + coalesce(ca.missed, 0) > 0
                 THEN round(100.0 * ca.answered / (ca.answered + ca.missed), 1) END
             ) AS calls
      FROM girls g
      LEFT JOIN chat ch ON ch.mid = g.id
      LEFT JOIN msgs ms ON ms.mid = g.id
      LEFT JOIN calls ca ON ca.mid = g.id
    )
    SELECT (
      SELECT coalesce(jsonb_agg(
        m.elem || jsonb_build_object(
          'conversations', e.conversations,
          'on_time', e.on_time,
          'cover', e.cover,
          'late', e.late,
          'unreplied', e.unreplied,
          'waiting_customer', e.waiting_customer,
          'inbound_messages', e.inbound_messages,
          'outbound_messages', e.outbound_messages,
          'avg_first_reply_min', e.avg_first_reply_min,
          'median_first_reply_min', e.median_first_reply_min,
          'conversion_pct', e.conversion_pct,
          'calls', e.calls
        ) ORDER BY e.ord), '[]'::jsonb)
      FROM enriched e
      JOIN LATERAL (SELECT elem FROM jsonb_array_elements(v_mods) elem WHERE elem->>'slug' = e.slug) m ON true
    ) INTO v_mods;

    WITH girls AS (
      SELECT m.id, m.slug,
             row_number() OVER (ORDER BY m.sort_order NULLS LAST, m.display_name, m.slug) AS ord
      FROM public.cm_moderators m
      WHERE coalesce(m.is_active, true)
    ),
    cv AS (
      SELECT coalesce(c.assigned_moderator_id, c.owner_moderator_id) AS mid, c.id,
             public.cm_local_date(c.first_inbound_at) AS day,
             public.cm_first_reply_kpi_status(
               c.clock_started_at, c.first_reply_at, c.first_reply_was_cover,
               coalesce(c.assigned_moderator_id, c.owner_moderator_id)) AS st,
             extract(hour FROM (c.first_inbound_at AT TIME ZONE
               coalesce((SELECT timezone FROM public.cm_kpi_settings WHERE id = 1), 'Africa/Cairo')))::int AS hr
      FROM public.cm_conversations c
      WHERE c.first_inbound_at IS NOT NULL
        AND c.first_inbound_at >= v_lo AND c.first_inbound_at < v_hi
        AND public.cm_local_date(c.first_inbound_at) BETWEEN p_from AND p_to
        AND coalesce(c.assigned_moderator_id, c.owner_moderator_id) IN (SELECT id FROM girls)
    )
    SELECT
      coalesce((
        SELECT jsonb_agg(jsonb_build_object(
                 'day', d.day::date, 'slug', g.slug,
                 'conversations', coalesce(n.n, 0),
                 'orders', coalesce((
                   SELECT (x->>'orders')::int FROM jsonb_array_elements(v_daily) x
                   WHERE x->>'slug' = g.slug AND (x->>'day')::date = d.day::date LIMIT 1
                 ), 0)) ORDER BY d.day, g.ord)
        FROM generate_series(p_from, p_to, interval '1 day') d(day)
        CROSS JOIN girls g
        LEFT JOIN (
          SELECT day, mid, count(*)::int AS n FROM cv GROUP BY 1, 2
        ) n ON n.day = d.day::date AND n.mid = g.id
      ), '[]'::jsonb),
      coalesce((
        SELECT jsonb_agg(jsonb_build_object('hour', hr, 'slug', g.slug, 'late', n) ORDER BY hr, g.ord)
        FROM (
          SELECT cv.hr, cv.mid, count(*)::int AS n
          FROM cv WHERE cv.st = 'late'
          GROUP BY 1, 2
        ) h
        JOIN girls g ON g.id = h.mid
      ), '[]'::jsonb),
      coalesce((
        SELECT jsonb_agg(jsonb_build_object('ad_name', ad_name, 'slug', slug, 'conversations', n) ORDER BY n DESC, ad_name)
        FROM (
          SELECT left(coalesce(nullif(btrim(ad.name), ''), nullif(btrim(cp.name), ''),
                      nullif(btrim(a.referral_headline), ''), 'بدون إعلان'), 120) AS ad_name,
                 g.slug, count(*)::int AS n
          FROM cv
          JOIN public.cm_ad_attributions a ON a.conversation_id = cv.id
          JOIN girls g ON g.id = cv.mid
          LEFT JOIN public.cm_campaign_ads ad ON ad.meta_ad_id = a.ad_id
          LEFT JOIN public.cm_campaigns cp ON cp.id = coalesce(a.campaign_id, ad.campaign_id)
          GROUP BY 1, 2
          ORDER BY 3 DESC
          LIMIT 80
        ) z
      ), '[]'::jsonb)
    INTO v_daily, v_hours, v_ads;
  END IF;

  RETURN jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'conversations_visible', v_chat,
    'moderators', v_mods,
    'daily', v_daily,
    'late_by_hour', v_hours,
    'ads', v_ads
  );
END $$;

REVOKE ALL ON FUNCTION public.cm_moderator_period_report(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cm_moderator_period_report(date, date) TO authenticated, service_role;

-- ── مساعد التطابق: اسم / slug / alias (من غير ما نرجّع تليفونات) ──
CREATE OR REPLACE FUNCTION public.ai_asst_moderator_matches(_query text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  q text := public.ai_asst_norm_ar(coalesce(_query, ''));
BEGIN
  IF q = '' THEN
    RETURN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id, 'user_id', m.user_id, 'slug', m.slug,
        'display_name', m.display_name, 'canonical_name', m.canonical_name
      ) ORDER BY m.sort_order NULLS LAST, m.display_name, m.slug)
      FROM public.cm_moderators m
      WHERE coalesce(m.is_active, true)
    ), '[]'::jsonb);
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', x.id, 'user_id', x.user_id, 'slug', x.slug,
      'display_name', x.display_name, 'canonical_name', x.canonical_name
    ) ORDER BY x.is_active DESC, x.sort_order NULLS LAST, x.display_name, x.slug)
    FROM (
      SELECT DISTINCT m.id, m.user_id, m.slug, m.display_name, m.canonical_name, m.is_active, m.sort_order
      FROM public.cm_moderators m
      LEFT JOIN public.cm_moderator_aliases a ON a.moderator_id = m.id
      WHERE public.ai_asst_norm_ar(m.display_name) = q
         OR public.ai_asst_norm_ar(m.canonical_name) = q
         OR public.ai_asst_norm_ar(m.slug) = q
         OR public.ai_asst_norm_ar(coalesce(a.alias, '')) = q
         OR public.ai_asst_norm_ar(m.display_name) LIKE '%' || q || '%'
         OR public.ai_asst_norm_ar(m.canonical_name) LIKE '%' || q || '%'
         OR public.ai_asst_norm_ar(coalesce(a.alias, '')) LIKE '%' || q || '%'
    ) x
  ), '[]'::jsonb);
END
$$;

-- لو الاسم فاضي: كل النشطات. لو مفيش تطابق أو فيه أكتر من واحدة: ok=false.
CREATE OR REPLACE FUNCTION public.ai_asst_resolve_moderators(_query text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  matches jsonb;
  n int;
  q text := btrim(coalesce(_query, ''));
BEGIN
  matches := public.ai_asst_moderator_matches(NULLIF(q, ''));
  n := coalesce(jsonb_array_length(matches), 0);
  IF q <> '' AND n = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'query', q,
      'hint', 'لا يوجد مودريتور بهذا الاسم');
  END IF;
  IF q <> '' AND n > 1 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ambiguous', 'query', q,
      'candidates', matches,
      'hint', 'في أكثر من مودريتور بنفس الاسم. حدّدي الاسم بدقة');
  END IF;
  RETURN jsonb_build_object('ok', true, 'matches', matches, 'all_active', q = '');
END
$$;

-- تصدير التقرير يسمح بحد 366 يوم؛ إجابات الشات تفضل على حد المساعد (92 يوم).
CREATE OR REPLACE FUNCTION public.ai_asst_moderator_report_range(_from date, _to date, _for_export boolean DEFAULT false)
RETURNS TABLE(d_from date, d_to date)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f date;
  t date;
  today date := public.ai_asst_local_date(now());
BEGIN
  IF coalesce(_for_export, false) THEN
    f := coalesce(_from, today - 30);
    t := coalesce(_to, today);
    IF t < f THEN
      RETURN QUERY SELECT t, f;
      RETURN;
    END IF;
    IF (t - f) > 365 THEN
      f := t - 365;
    END IF;
    RETURN QUERY SELECT f, t;
    RETURN;
  END IF;
  RETURN QUERY SELECT r.d_from, r.d_to FROM public.ai_asst_range(_from, _to) r;
END
$$;

CREATE OR REPLACE FUNCTION public.ai_asst_order_status_ar(_status text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE lower(btrim(coalesce(_status, '')))
    WHEN 'pending' THEN 'قيد الانتظار'
    WHEN 'processing' THEN 'جاري التجهيز'
    WHEN 'shipped' THEN 'تم الشحن'
    WHEN 'delivered' THEN 'تم التوصيل'
    WHEN 'cancelled' THEN 'ملغي'
    WHEN 'returned' THEN 'مرتجع'
    ELSE coalesce(nullif(btrim(_status), ''), 'غير محدد')
  END
$$;

-- 1) طلبات مودريتور: الحالات، الصافي، الملغي، متوسط الطلب، التحصيل (اتحصل / لأ)، أعمار المعلّق. من غير تليفونات أو عناوين.
CREATE OR REPLACE FUNCTION public.ai_tool_moderator_orders(_from date, _to date, _moderator text DEFAULT NULL, _for_export boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f date; t date; tz text; lo timestamptz; hi timestamptz;
  sel jsonb; ids uuid[]; r jsonb; du date;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_moderator_report_range(_from, _to, _for_export);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  sel := public.ai_asst_resolve_moderators(_moderator);
  IF NOT coalesce((sel->>'ok')::boolean, false) THEN
    RETURN sel || jsonb_build_object('period', jsonb_build_object('from', f, 'to', t));
  END IF;
  SELECT coalesce(array_agg((m->>'id')::uuid), ARRAY[]::uuid[])
    INTO ids
    FROM jsonb_array_elements(sel->'matches') m;

  WITH o AS (
    SELECT v.order_id, v.created_at, v.status, v.is_cancelled, v.total, v.moderator_id,
           o.collection_status, o.order_number
    FROM public.ai_asst_orders_v v
    JOIN public.orders o ON o.id = v.order_id
    WHERE v.created_at >= lo AND v.created_at < hi
  ),
  scoped AS (
    SELECT o.*,
           CASE WHEN o.moderator_id = ANY (ids) THEN o.moderator_id ELSE NULL END AS mid_keep
    FROM o
    WHERE coalesce((sel->>'all_active')::boolean, false)
       OR o.moderator_id = ANY (ids)
  ),
  by_mod AS (
    SELECT coalesce(m.id, s.moderator_id) AS mid,
           coalesce(m.display_name, 'غير منسوب') AS name,
           coalesce(m.slug, 'unattributed') AS slug,
           count(*) FILTER (WHERE NOT s.is_cancelled) AS registered,
           round(coalesce(sum(s.total) FILTER (WHERE NOT s.is_cancelled), 0)) AS net_sales,
           count(*) FILTER (WHERE public.cm_order_is_delivered(s.status)) AS delivered,
           round(coalesce(sum(s.total) FILTER (WHERE public.cm_order_is_delivered(s.status)), 0)) AS delivered_value,
           count(*) FILTER (WHERE s.is_cancelled) AS cancelled,
           round(coalesce(sum(s.total) FILTER (WHERE s.is_cancelled), 0)) AS cancelled_value,
           count(*) FILTER (WHERE lower(btrim(coalesce(s.collection_status, ''))) = 'collected') AS collected,
           count(*) FILTER (WHERE lower(btrim(coalesce(s.collection_status, ''))) IN ('not_collected', '')) AS not_collected,
           count(*) FILTER (WHERE s.status IN ('pending', 'processing')) AS pending_open,
           round((avg(extract(epoch FROM now() - s.created_at) / 86400.0)
                  FILTER (WHERE s.status IN ('pending', 'processing')))::numeric, 1) AS pending_avg_days
    FROM scoped s
    LEFT JOIN public.cm_moderators m ON m.id = s.moderator_id
    GROUP BY 1, 2, 3
  ),
  st AS (
    SELECT coalesce(m.display_name, 'غير منسوب') AS name,
           public.ai_asst_order_status_ar(s.status) AS status_ar,
           s.status,
           count(*) AS orders,
           round(coalesce(sum(s.total), 0)) AS value
    FROM scoped s
    LEFT JOIN public.cm_moderators m ON m.id = s.moderator_id
    GROUP BY 1, 2, 3
  )
  SELECT jsonb_build_object(
    'ok', true,
    'period', jsonb_build_object('from', f, 'to', t),
    'currency', 'EGP',
    'moderator_filter', CASE WHEN coalesce((sel->>'all_active')::boolean, false) THEN 'all_active' ELSE 'one' END,
    'moderators', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'moderator', b.name, 'slug', b.slug,
        'registered', b.registered, 'net_sales', b.net_sales,
        'aov', CASE WHEN b.registered > 0 THEN round(b.net_sales / b.registered) ELSE 0 END,
        'delivered', b.delivered, 'delivered_value', b.delivered_value,
        'cancelled', b.cancelled, 'cancelled_value', b.cancelled_value,
        'cancel_pct', CASE WHEN (b.registered + b.cancelled) > 0
          THEN round(b.cancelled * 100.0 / (b.registered + b.cancelled), 1) ELSE 0 END,
        'collection_collected', b.collected, 'collection_not_collected', b.not_collected,
        'pending_open', b.pending_open, 'pending_avg_days', b.pending_avg_days
      ) ORDER BY b.net_sales DESC, b.name)
      FROM by_mod b
    ), '[]'::jsonb),
    'by_status', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'moderator', st.name, 'status', st.status, 'status_ar', st.status_ar,
        'orders', st.orders, 'value', st.value
      ) ORDER BY st.name, st.orders DESC)
      FROM st
    ), '[]'::jsonb),
    'totals', (
      SELECT jsonb_build_object(
        'registered', coalesce(sum(b.registered), 0),
        'net_sales', coalesce(sum(b.net_sales), 0),
        'delivered', coalesce(sum(b.delivered), 0),
        'delivered_value', coalesce(sum(b.delivered_value), 0),
        'cancelled', coalesce(sum(b.cancelled), 0),
        'cancelled_value', coalesce(sum(b.cancelled_value), 0),
        'collection_collected', coalesce(sum(b.collected), 0),
        'collection_not_collected', coalesce(sum(b.not_collected), 0)
      ) FROM by_mod b
    ),
    'metric_note', 'الصافي = الطلبات غير الملغاة. التحصيل: اتحصل / لأ (من غير تفاصيل خزنة أو مدفوعات). غير منسوب = طلب مالوش مودريتور معروف.',
    'data_until', (SELECT public.ai_asst_local_date(max(s.created_at)) FROM scoped s)
  ) INTO r;

  RETURN r;
END
$$;

-- 2) أصناف المودريتور (من غير الهدايا والملغي)، مع رصيد حالي مجمّع.
CREATE OR REPLACE FUNCTION public.ai_tool_moderator_products(_from date, _to date, _moderator text DEFAULT NULL, _limit int DEFAULT 15, _for_export boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f date; t date; tz text; lo timestamptz; hi timestamptz;
  sel jsonb; ids uuid[]; lim int; r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_moderator_report_range(_from, _to, _for_export);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  sel := public.ai_asst_resolve_moderators(_moderator);
  IF NOT coalesce((sel->>'ok')::boolean, false) THEN
    RETURN sel || jsonb_build_object('period', jsonb_build_object('from', f, 'to', t));
  END IF;
  SELECT coalesce(array_agg((m->>'id')::uuid), ARRAY[]::uuid[])
    INTO ids FROM jsonb_array_elements(sel->'matches') m;
  lim := least(greatest(coalesce(_limit, 15), 1), 20);

  WITH o AS (
    SELECT v.order_id, v.moderator_id
    FROM public.ai_asst_orders_v v
    WHERE v.created_at >= lo AND v.created_at < hi AND NOT v.is_cancelled
      AND (coalesce((sel->>'all_active')::boolean, false) OR v.moderator_id = ANY (ids))
  ),
  sold AS (
    SELECT coalesce(m.display_name, 'غير منسوب') AS moderator,
           coalesce(p.name, oi.product_name) AS product,
           round(sum(oi.quantity)::numeric, 1) AS qty,
           round(sum(oi.total_price)) AS sales,
           count(DISTINCT o.order_id) AS orders,
           (array_agg(oi.product_id) FILTER (WHERE oi.product_id IS NOT NULL))[1] AS product_id
    FROM o
    JOIN public.order_items oi ON oi.order_id = o.order_id
    LEFT JOIN public.products p ON p.id = oi.product_id
    LEFT JOIN public.cm_moderators m ON m.id = o.moderator_id
    WHERE NOT coalesce(oi.is_gift, false)
    GROUP BY 1, 2
  ),
  stock AS (
    SELECT s.product_id,
           round(sum(s.current_stock)::numeric, 1) AS current_stock,
           round(sum(s.reserved_qty)::numeric, 1) AS reserved,
           round(sum(s.available_stock)::numeric, 1) AS available
    FROM public.v_product_stock_availability s
    GROUP BY s.product_id
  ),
  ranked AS (
    SELECT s.*, st.current_stock, st.reserved, st.available,
           (coalesce(st.available, 0) <= 0) AS is_low,
           row_number() OVER (PARTITION BY s.moderator ORDER BY s.sales DESC, s.qty DESC) AS rn
    FROM sold s
    LEFT JOIN stock st ON st.product_id = s.product_id
  )
  SELECT jsonb_build_object(
    'ok', true,
    'period', jsonb_build_object('from', f, 'to', t),
    'currency', 'EGP',
    'moderator_filter', CASE WHEN coalesce((sel->>'all_active')::boolean, false) THEN 'all_active' ELSE 'one' END,
    'products', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'moderator', r.moderator, 'product', r.product,
        'quantity', r.qty, 'sales', r.sales, 'orders', r.orders,
        'stock', r.current_stock, 'reserved', r.reserved, 'available', r.available,
        'is_low', r.is_low
      ) ORDER BY r.moderator, r.sales DESC)
      FROM ranked r WHERE r.rn <= lim
    ), '[]'::jsonb),
    'metric_note', 'الأصناف من الطلبات غير الملغاة من غير الهدايا. الرصيد الحالي مجمّع على كل المخازن.',
    'data_until', (SELECT public.ai_asst_local_date(max(v.created_at))
                   FROM public.ai_asst_orders_v v
                   WHERE v.created_at >= lo AND v.created_at < hi)
  ) INTO r;
  RETURN r;
END
$$;

-- 3) تشغيل: طلبات موقع منسوبة، تكرار، متابعة فايتة إن كانت مقاسة، مرتجع المخزون.
CREATE OR REPLACE FUNCTION public.ai_tool_moderator_ops(_from date, _to date, _moderator text DEFAULT NULL, _for_export boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f date; t date; tz text; lo timestamptz; hi timestamptz;
  sel jsonb; ids uuid[]; user_ids uuid[];
  web jsonb; web_available boolean := false;
  measured boolean; last_call timestamptz; lim int;
  r jsonb;
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_moderator_report_range(_from, _to, _for_export);
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  sel := public.ai_asst_resolve_moderators(_moderator);
  IF NOT coalesce((sel->>'ok')::boolean, false) THEN
    RETURN sel || jsonb_build_object('period', jsonb_build_object('from', f, 'to', t));
  END IF;
  SELECT coalesce(array_agg((m->>'id')::uuid), ARRAY[]::uuid[]),
         coalesce(array_agg((m->>'user_id')::uuid) FILTER (WHERE m->>'user_id' IS NOT NULL), ARRAY[]::uuid[])
    INTO ids, user_ids
    FROM jsonb_array_elements(sel->'matches') m;

  IF to_regclass('public.website_inbox') IS NOT NULL THEN
    web_available := true;
    EXECUTE $q$
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'moderator', q.name,
               'received', q.received, 'assigned', q.assigned,
               'new_unassigned', q.new_unassigned,
               'turned_into_orders', q.turned_into_orders,
               'dismissed', q.dismissed, 'value', q.value
             ) ORDER BY q.received DESC), '[]'::jsonb)
      FROM (
        SELECT coalesce(m.display_name, 'غير منسوب') AS name,
               count(*) AS received,
               count(*) FILTER (WHERE w.status = 'assigned') AS assigned,
               count(*) FILTER (WHERE w.status = 'new') AS new_unassigned,
               count(*) FILTER (WHERE w.created_order_id IS NOT NULL) AS turned_into_orders,
               count(*) FILTER (WHERE w.dismissed_at IS NOT NULL) AS dismissed,
               round(coalesce(sum(w.order_total), 0)) AS value
        FROM public.website_inbox w
        LEFT JOIN public.cm_moderators m ON m.user_id = w.assigned_moderator_user_id
        WHERE coalesce(w.site_created_at, w.first_received_at, w.created_at) >= $1
          AND coalesce(w.site_created_at, w.first_received_at, w.created_at) < $2
          AND (
            $3
            OR w.assigned_moderator_user_id = ANY ($4)
          )
        GROUP BY 1
      ) q
    $q$ INTO web USING lo, hi, coalesce((sel->>'all_active')::boolean, false), user_ids;
  END IF;

  lim := coalesce((SELECT missed_call_followup_min FROM public.cm_kpi_settings WHERE id = 1), 30);
  SELECT max(started_at) INTO last_call FROM public.cm_calls;
  SELECT coalesce(count(*) FILTER (WHERE x.followed_up_at IS NOT NULL OR x.direction = 'outbound')
                  >= 0.05 * greatest(1, count(*) FILTER (WHERE x.direction = 'inbound' AND x.status = 'missed')), false)
    INTO measured
  FROM public.cm_calls x WHERE x.started_at >= coalesce(last_call, now()) - interval '30 days';

  WITH o AS (
    SELECT v.order_id, v.moderator_id, v.created_at, v.status, v.total,
           o.customer_id, coalesce(o.is_duplicate_approved, false) AS approved,
           o.stock_status
    FROM public.ai_asst_orders_v v
    JOIN public.orders o ON o.id = v.order_id
    WHERE v.created_at >= lo - interval '1 day' AND v.created_at < hi
  ),
  in_range AS (
    SELECT * FROM o
    WHERE created_at >= lo
      AND (coalesce((sel->>'all_active')::boolean, false) OR moderator_id = ANY (ids))
  ),
  d AS (
    SELECT a.order_id, a.customer_id, a.approved, a.status, a.total, a.moderator_id
    FROM in_range a
    WHERE a.status <> 'cancelled' AND a.customer_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM o b
        WHERE b.customer_id = a.customer_id AND b.order_id <> a.order_id
          AND b.status <> 'cancelled'
          AND b.created_at < a.created_at
          AND b.created_at >= a.created_at - interval '24 hours')
  ),
  ret AS (
    SELECT coalesce(m.display_name, 'غير منسوب') AS name,
           count(*) FILTER (WHERE lower(btrim(coalesce(i.stock_status, ''))) = 'returned') AS returned_stock,
           count(*) FILTER (WHERE i.status = 'cancelled') AS cancelled
    FROM in_range i
    LEFT JOIN public.cm_moderators m ON m.id = i.moderator_id
    GROUP BY 1
  ),
  follow AS (
    SELECT coalesce(m.display_name, 'غير منسوب') AS name, count(*) AS pending_followups,
           round((max(extract(epoch FROM now() - x.started_at) / 3600.0))::numeric, 1) AS oldest_waiting_hours
    FROM public.cm_calls x
    LEFT JOIN public.cm_moderators m ON m.id = x.moderator_id
    WHERE x.direction = 'inbound' AND x.status = 'missed' AND x.followed_up_at IS NULL
      AND x.started_at >= lo AND x.started_at < hi
      AND x.started_at <= now() - make_interval(mins => lim)
      AND NOT EXISTS (SELECT 1 FROM public.cm_calls o2
                      WHERE o2.phone_norm = x.phone_norm AND x.phone_norm IS NOT NULL
                        AND o2.started_at > x.started_at AND o2.started_at <= now()
                        AND (o2.direction = 'outbound' OR o2.status = 'answered'))
      AND (coalesce((sel->>'all_active')::boolean, false) OR x.moderator_id = ANY (ids))
    GROUP BY 1
  )
  SELECT jsonb_build_object(
    'ok', true,
    'period', jsonb_build_object('from', f, 'to', t),
    'currency', 'EGP',
    'moderator_filter', CASE WHEN coalesce((sel->>'all_active')::boolean, false) THEN 'all_active' ELSE 'one' END,
    'website_inbox', CASE WHEN web_available THEN coalesce(web, '[]'::jsonb)
                          ELSE jsonb_build_object('available', false) END,
    'duplicates', jsonb_build_object(
      'metric_note', 'المكرر = طلب غير ملغي لنفس العميل بعد طلب تاني خلال 24 ساعة. «معتمد» = حد وافق إنه مش تكرار. من غير أسماء أو تليفونات عملاء.',
      'possible_duplicates', (SELECT count(*) FROM d),
      'customers_affected', (SELECT count(DISTINCT customer_id) FROM d),
      'approved_as_not_duplicate', (SELECT count(*) FROM d WHERE approved),
      'unreviewed', (SELECT count(*) FROM d WHERE NOT approved),
      'unreviewed_still_pending', (SELECT count(*) FROM d WHERE NOT approved AND status = 'pending'),
      'unreviewed_value', (SELECT round(coalesce(sum(total) FILTER (WHERE NOT approved), 0)) FROM d)
    ),
    'returns', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'moderator', r.name, 'returned_stock', r.returned_stock, 'cancelled', r.cancelled
      ) ORDER BY r.returned_stock DESC, r.name)
      FROM ret r
    ), '[]'::jsonb),
    'missed_followup', jsonb_build_object(
      'followup_status', CASE WHEN measured THEN 'مقاسة' ELSE 'غير مقاسة' END,
      'metric_note', CASE WHEN measured
        THEN 'فايتة من غير متابعة مسجّلة ولا مكالمة صادرة/مردودة بعدها، وعدّى عليها أكتر من ' || lim || ' دقيقة'
        ELSE 'المتابعة مش بتتسجّل في النظام، فالعدد معناه فايتة محدش رجع عليها بمكالمة صادرة ولا اتردّ عليها لما اتصلت تاني؛ ممكن حد يكون كلّمها بره النظام' END,
      'pending_followups', (SELECT coalesce(sum(pending_followups), 0) FROM follow),
      'by_moderator', CASE WHEN measured THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'moderator', f.name, 'pending_followups', f.pending_followups,
          'oldest_waiting_hours', f.oldest_waiting_hours
        ) ORDER BY f.pending_followups DESC)
        FROM follow f
      ), '[]'::jsonb) ELSE '[]'::jsonb END,
      'must_say', CASE WHEN measured THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object(
        'all', '[]'::jsonb, 'any', jsonb_build_array('غير مقاس','مش مقاس','مش متسجل','غير مسجل','مش مسجل','مش بتتسجل','مش بيتسجل'),
        'text', 'المتابعة مش بتتسجّل في النظام، فممكن حد يكون كلّمهم بره النظام.')) END
    ),
    'data_until', (SELECT public.ai_asst_local_date(max(v.created_at)) FROM public.ai_asst_orders_v v
                   WHERE v.created_at >= lo AND v.created_at < hi)
  ) INTO r;

  -- must_say على المستوى الأعلى كمان عشان السيرفر يلمّه
  IF NOT measured THEN
    r := r || jsonb_build_object('must_say', r->'missed_followup'->'must_say');
  END IF;
  RETURN r;
END
$$;

-- 4) تقرير القسم: الثلاثة مع بعض + كيلو/محادثات/مكالمات من تقرير الفترة، وورقة إكسل للتنزيل.
CREATE OR REPLACE FUNCTION public.ai_tool_moderator_section_report(_from date, _to date, _moderator text DEFAULT NULL, _for_export boolean DEFAULT true, _limit int DEFAULT 15)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f date; t date;
  sel jsonb;
  orders_j jsonb; products_j jsonb; ops_j jsonb; period_j jsonb;
  period_ok boolean := false;
  sheets jsonb := '[]'::jsonb;
  fname text;
  names text;
  order_rows jsonb := '[]'::jsonb;
  tz text; lo timestamptz; hi timestamptz;
  ids uuid[];
BEGIN
  PERFORM public.ai_asst_guard(false);
  SELECT d_from, d_to INTO f, t FROM public.ai_asst_moderator_report_range(_from, _to, coalesce(_for_export, true));
  sel := public.ai_asst_resolve_moderators(_moderator);
  IF NOT coalesce((sel->>'ok')::boolean, false) THEN
    RETURN sel || jsonb_build_object('period', jsonb_build_object('from', f, 'to', t));
  END IF;

  orders_j := public.ai_tool_moderator_orders(f, t, _moderator, coalesce(_for_export, true));
  products_j := public.ai_tool_moderator_products(f, t, _moderator, _limit, coalesce(_for_export, true));
  ops_j := public.ai_tool_moderator_ops(f, t, _moderator, coalesce(_for_export, true));

  BEGIN
    period_j := public.cm_moderator_period_report(f, t);
    period_ok := period_j IS NOT NULL;
  EXCEPTION WHEN OTHERS THEN
    period_j := jsonb_build_object('available', false, 'error', 'period_report_unavailable');
    period_ok := false;
  END;

  IF period_ok AND NOT coalesce((sel->>'all_active')::boolean, false) THEN
    period_j := period_j || jsonb_build_object(
      'moderators', coalesce((
        SELECT jsonb_agg(elem)
        FROM jsonb_array_elements(period_j->'moderators') elem
        WHERE elem->>'slug' IN (SELECT m->>'slug' FROM jsonb_array_elements(sel->'matches') m)
           OR elem->>'name' IN (SELECT m->>'display_name' FROM jsonb_array_elements(sel->'matches') m)
      ), '[]'::jsonb)
    );
  END IF;

  SELECT string_agg(m->>'display_name', '-')
    INTO names
    FROM jsonb_array_elements(sel->'matches') m;
  IF coalesce((sel->>'all_active')::boolean, false) OR names IS NULL THEN
    names := 'الكل';
  END IF;
  fname := 'تقرير-مودريتور-' || names || '-' || f::text || '-' || t::text || '.xlsx';

  sheets := sheets || jsonb_build_array(jsonb_build_object(
    'name', 'ملخص',
    'headers', jsonb_build_array('المودريتور','الطلبات المسجلة','صافي المبيعات','متوسط الطلب','تم التوصيل','قيمة التوصيل','ملغي','قيمة الملغي','نسبة الإلغاء %','اتحصل','لأ'),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_array(
        x->>'moderator', (x->>'registered')::numeric, (x->>'net_sales')::numeric, (x->>'aov')::numeric,
        (x->>'delivered')::numeric, (x->>'delivered_value')::numeric,
        (x->>'cancelled')::numeric, (x->>'cancelled_value')::numeric, (x->>'cancel_pct')::numeric,
        (x->>'collection_collected')::numeric, (x->>'collection_not_collected')::numeric
      ) ORDER BY (x->>'net_sales')::numeric DESC)
      FROM jsonb_array_elements(orders_j->'moderators') x
    ), '[]'::jsonb)
  ));

  sheets := sheets || jsonb_build_array(jsonb_build_object(
    'name', 'الحالات',
    'headers', jsonb_build_array('المودريتور','الحالة','الطلبات','القيمة'),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_array(x->>'moderator', x->>'status_ar', (x->>'orders')::numeric, (x->>'value')::numeric))
      FROM jsonb_array_elements(orders_j->'by_status') x
    ), '[]'::jsonb)
  ));

  sheets := sheets || jsonb_build_array(jsonb_build_object(
    'name', 'الأصناف',
    'headers', jsonb_build_array('المودريتور','الصنف','الكمية','المبيعات','الطلبات','الرصيد','محجوز','متاح','ناقص'),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_array(
        x->>'moderator', x->>'product', (x->>'quantity')::numeric, (x->>'sales')::numeric, (x->>'orders')::numeric,
        (x->>'stock')::numeric, (x->>'reserved')::numeric, (x->>'available')::numeric,
        CASE WHEN coalesce((x->>'is_low')::boolean, false) THEN 'نعم' ELSE 'لا' END
      ))
      FROM jsonb_array_elements(products_j->'products') x
    ), '[]'::jsonb)
  ));

  sheets := sheets || jsonb_build_array(jsonb_build_object(
    'name', 'التشغيل',
    'headers', jsonb_build_array('البند','القيمة'),
    'rows', jsonb_build_array(
      jsonb_build_array('طلبات موقع متاحة', CASE WHEN (ops_j->'website_inbox'->>'available') = 'false' THEN 'لا' ELSE 'نعم' END),
      jsonb_build_array('مكرر محتمل', (ops_j->'duplicates'->>'possible_duplicates')::numeric),
      jsonb_build_array('عملاء متأثرين بالمكرر', (ops_j->'duplicates'->>'customers_affected')::numeric),
      jsonb_build_array('مكرر معتمد إنه مش تكرار', (ops_j->'duplicates'->>'approved_as_not_duplicate')::numeric),
      jsonb_build_array('مكرر من غير مراجعة', (ops_j->'duplicates'->>'unreviewed')::numeric),
      jsonb_build_array('حالة متابعة الفايتة', ops_j->'missed_followup'->>'followup_status'),
      jsonb_build_array('فايتة مستنية متابعة', (ops_j->'missed_followup'->>'pending_followups')::numeric)
    )
  ));

  IF period_ok THEN
    sheets := sheets || jsonb_build_array(jsonb_build_object(
      'name', 'كيلو ومحادثات',
      'headers', jsonb_build_array(
        'المودريتور','مسجل','ملغي',
        'كجم لحم مطلوب','كجم عظم مطلوب','كجم مصنع مطلوب','هدايا كجم',
        'محادثات','مكالمات مردودة','مكالمات فايتة','نسبة الرد %'),
      'rows', coalesce((
        SELECT jsonb_agg(jsonb_build_array(
          coalesce(x->>'name', x->>'display_name'),
          COALESCE((x->>'orders_registered')::numeric, 0),
          COALESCE((x->>'orders_cancelled')::numeric, 0),
          COALESCE((x->'kg_requested'->>'meat')::numeric, 0),
          COALESCE((x->'kg_requested'->>'bone')::numeric, 0),
          COALESCE((x->'kg_requested'->>'processed')::numeric, 0),
          COALESCE((x->'kg_requested'->>'gifts')::numeric, 0),
          COALESCE((x->>'conversations')::numeric, 0),
          COALESCE((x->'calls'->>'answered')::numeric, 0),
          COALESCE((x->'calls'->>'missed')::numeric, 0),
          (x->'calls'->>'answer_rate')::numeric
        ))
        FROM jsonb_array_elements(coalesce(period_j->'moderators', '[]'::jsonb)) x
      ), '[]'::jsonb)
    ));
  END IF;

  -- أرقام طلبات بس (حد 200)، من غير تليفون أو عنوان أو اسم عميل. نتخطى أي رقم شكله تليفون مصري.
  tz := public.ai_asst_tz(); lo := f::timestamp AT TIME ZONE tz; hi := (t + 1)::timestamp AT TIME ZONE tz;
  SELECT coalesce(array_agg((m->>'id')::uuid), ARRAY[]::uuid[])
    INTO ids FROM jsonb_array_elements(sel->'matches') m;
  SELECT coalesce(jsonb_agg(jsonb_build_array(z.order_number, z.status_ar, z.total) ORDER BY z.created_at), '[]'::jsonb)
    INTO order_rows
    FROM (
      SELECT o.order_number, public.ai_asst_order_status_ar(v.status) AS status_ar,
             round(v.total) AS total, v.created_at
      FROM public.ai_asst_orders_v v
      JOIN public.orders o ON o.id = v.order_id
      WHERE v.created_at >= lo AND v.created_at < hi
        AND (coalesce((sel->>'all_active')::boolean, false) OR v.moderator_id = ANY (ids))
        AND o.order_number IS NOT NULL
        AND o.order_number !~ '^01[0125][0-9]{8}$'
        AND o.order_number !~ '[0-9]{10,}'
      ORDER BY v.created_at
      LIMIT 200
    ) z;

  sheets := sheets || jsonb_build_array(jsonb_build_object(
    'name', 'أرقام الطلبات',
    'headers', jsonb_build_array('رقم الطلب','الحالة','القيمة'),
    'rows', order_rows,
    'note', 'عيّنة بحد أقصى 200 رقم طلب، من غير أسماء أو تليفونات أو عناوين عملاء.'
  ));

  RETURN jsonb_build_object(
    'ok', true,
    'period', jsonb_build_object('from', f, 'to', t),
    'currency', 'EGP',
    'moderator_filter', CASE WHEN coalesce((sel->>'all_active')::boolean, false) THEN 'all_active' ELSE 'one' END,
    'orders', orders_j,
    'products', products_j,
    'ops', ops_j,
    'period_report', CASE WHEN period_ok THEN jsonb_build_object(
        'conversations_visible', period_j->'conversations_visible',
        'moderators', period_j->'moderators'
      ) ELSE period_j END,
    'workbook', jsonb_build_object('filename', fname, 'sheets', sheets),
    'must_say', coalesce(ops_j->'must_say', '[]'::jsonb),
    'metric_note', 'الملخص الصوتي قصير. التفصيل في ملف الإكسل المرفق في الشات. مفيش تليفونات أو عناوين أو أسماء عملاء.',
    'data_until', coalesce(orders_j->>'data_until', products_j->>'data_until')
  );
END
$$;


REVOKE ALL ON FUNCTION public.cm_report_kg_bucket(text, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cm_moderator_period_report(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cm_report_kg_bucket(text, boolean, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cm_moderator_period_report(date, date) TO authenticated, service_role;

DO $$
DECLARE fn text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'ai_asst_moderator_matches','ai_asst_resolve_moderators','ai_asst_moderator_report_range',
      'ai_asst_order_status_ar',
      'ai_tool_moderator_orders','ai_tool_moderator_products','ai_tool_moderator_ops',
      'ai_tool_moderator_section_report'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;
