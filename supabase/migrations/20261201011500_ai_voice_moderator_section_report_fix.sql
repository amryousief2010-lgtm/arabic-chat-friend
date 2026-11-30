-- إصلاح ورقة «كيلو ومحادثات»: حقل calls في تقرير الفترة JSON مش رقم.
-- الرجوع: supabase/rollbacks/20261201011500_ai_voice_moderator_section_report_fix_ROLLBACK.sql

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

REVOKE ALL ON FUNCTION public.ai_tool_moderator_section_report(date, date, text, boolean, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_tool_moderator_section_report(date, date, text, boolean, int) TO authenticated, service_role;
