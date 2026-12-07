-- perf: search_orders candidate lookup via SECURITY DEFINER ids-only helper (trigram indexes usable);
-- final SELECT stays SECURITY INVOKER under caller RLS, so visibility is unchanged.
CREATE OR REPLACE FUNCTION public.search_orders_candidate_ids(v_term text, v_plain text, v_fuzzy text, v_digits text)
 RETURNS TABLE(kind smallint, id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_column
BEGIN
  -- Ids only. Candidate sets identical to the old inline CTEs; search_orders
  -- re-checks every candidate under the caller's RLS, so visibility is unchanged.
  RETURN QUERY
  SELECT 1::smallint, cc.id FROM (
    SELECT c1.id
      FROM public.customers c1
     WHERE v_plain <> '' AND c1.name ILIKE v_plain
    UNION
    SELECT c2.id
      FROM public.customers c2
     WHERE v_fuzzy <> '' AND c2.name ILIKE v_fuzzy
    UNION
    SELECT c3.id
      FROM public.customers c3
     WHERE v_digits <> '' AND c3.phone ILIKE '%' || v_digits || '%'
    UNION
    SELECT c4.id
      FROM public.customers c4
     WHERE v_digits <> '' AND c4.phone2 ILIKE '%' || v_digits || '%'
    UNION
    SELECT c5.id
      FROM public.customers c5
     WHERE v_plain <> '' AND c5.governorate ILIKE v_plain
    UNION
    SELECT c6.id
      FROM public.customers c6
     WHERE v_digits <> ''
       AND length(v_digits) >= 8
       AND public.normalize_phone_eg(c6.phone) = public.normalize_phone_eg(v_digits)
    UNION
    SELECT c7.id
      FROM public.customers c7
     WHERE v_digits <> ''
       AND length(v_digits) >= 8
       AND c7.phone2 IS NOT NULL AND btrim(c7.phone2) <> ''
       AND public.normalize_phone_eg(c7.phone2) = public.normalize_phone_eg(v_digits)
  ) cc
  UNION ALL
  SELECT 2::smallint, oc.id FROM (
    SELECT o1.id
      FROM public.orders o1
     WHERE o1.order_number ILIKE '%' || v_term || '%'
    UNION
    SELECT o2.id
      FROM public.orders o2
     WHERE o2.shipping_bill_no ILIKE '%' || v_term || '%'
    UNION
    SELECT o3.id
      FROM public.orders o3
     WHERE v_digits <> '' AND o3.order_number ILIKE '%' || v_digits || '%'
    UNION
    SELECT o4.id
      FROM public.orders o4
     WHERE v_digits <> '' AND o4.shipping_bill_no ILIKE '%' || v_digits || '%'
    UNION
    SELECT o5.id
      FROM public.orders o5
     WHERE v_plain <> '' AND o5.delivery_address ILIKE v_plain
    UNION
    SELECT o6.id
      FROM public.orders o6
     WHERE v_fuzzy <> '' AND o6.delivery_address ILIKE v_fuzzy
  ) oc;
END;
$function$;
REVOKE ALL ON FUNCTION public.search_orders_candidate_ids(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_orders_candidate_ids(text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.search_orders(p_query text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_status text DEFAULT NULL::text, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_route_id uuid DEFAULT NULL::uuid, p_collection_method text DEFAULT NULL::text, p_product_name text DEFAULT NULL::text, p_fulfillment text DEFAULT NULL::text, p_moderator text DEFAULT NULL::text, p_governorate text DEFAULT NULL::text, p_warehouse_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, order_number text, customer_id uuid, status text, payment_method text, payment_status text, collection_status text, subtotal numeric, discount numeric, delivery_fee numeric, total numeric, notes text, delivery_address text, created_at timestamp with time zone, delivered_at timestamp with time zone, created_by uuid, moderator text, shipping_company text, source text, fulfillment_type text, source_warehouse_id uuid, route_id uuid, update_status_marker text, update_status_updated_at timestamp with time zone, collection_method text, courier_cash_due numeric, collection_updated_at timestamp with time zone, vodafone_cash_amount numeric, instapay_amount numeric, free_amount numeric, shipping_bill_no text, customer_name text, customer_phone text, customer_phone2 text, governorate text, creator_name text, warehouse_name text, route_name text, items jsonb, offer_instances jsonb)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
DECLARE
  v_term text;
  v_norm text;
  v_digits text;
  v_plain text;
  v_fuzzy text;
  v_limit integer;
  v_offset integer;
BEGIN
  v_term := btrim(coalesce(p_query, ''));
  v_term := translate(v_term, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  v_norm := translate(v_term, 'إأآٱىةؤئ', 'اااايهوي');
  v_norm := regexp_replace(v_norm, '[ًٌٍَُِّْٰـ]', '', 'g');
  v_norm := replace(v_norm, '،', ' ');
  v_norm := btrim(regexp_replace(v_norm, '\s+', ' ', 'g'));
  v_digits := regexp_replace(v_term, '[^0-9]', '', 'g');

  SELECT
    CASE WHEN count(*) > 0 THEN '%' || string_agg(tok, '%' ORDER BY ord) || '%' ELSE '' END,
    CASE WHEN count(*) > 0 THEN '%' || string_agg(regexp_replace(tok, '[اأإآيىةه]', '_', 'g'), '%' ORDER BY ord) || '%' ELSE '' END
    INTO v_plain, v_fuzzy
  FROM (
    SELECT btrim(x) AS tok, ordinality AS ord
      FROM regexp_split_to_table(v_norm, ' ') WITH ORDINALITY AS s(x, ordinality)
     WHERE btrim(x) <> ''
  ) tokens;

  IF v_fuzzy = v_plain THEN
    v_fuzzy := '';
  END IF;

  v_limit := LEAST(GREATEST(coalesce(p_limit, 50), 0), 10000);
  v_offset := GREATEST(coalesce(p_offset, 0), 0);

  RETURN QUERY
  WITH cands AS MATERIALIZED (
    SELECT sc.kind, sc.id
      FROM public.search_orders_candidate_ids(v_term, v_plain, v_fuzzy, v_digits) sc
  ),
  cust_candidates AS (
    SELECT cands.id FROM cands WHERE cands.kind = 1
  ),
  cust AS (
    SELECT c.id
      FROM public.customers c
      JOIN cust_candidates cc ON cc.id = c.id
     WHERE (
            (v_plain <> '' AND c.name ILIKE v_plain)
         OR (v_fuzzy <> '' AND c.name ILIKE v_fuzzy)
         OR (v_digits <> '' AND c.phone ILIKE '%' || v_digits || '%')
         OR (v_digits <> '' AND c.phone2 ILIKE '%' || v_digits || '%')
         OR (v_plain <> '' AND c.governorate ILIKE v_plain)
     )
     ORDER BY c.id
     LIMIT 1000
  ),
  cust_numbered AS (
    SELECT cust.id, row_number() OVER (ORDER BY cust.id) - 1 AS rn
      FROM cust
  ),
  text_order_candidates AS (
    SELECT cands.id FROM cands WHERE cands.kind = 2
  ),
  text_orders AS (
    SELECT o.id
      FROM public.orders o
      JOIN text_order_candidates toc ON toc.id = o.id
     WHERE o.order_number ILIKE '%' || v_term || '%'
        OR o.shipping_bill_no ILIKE '%' || v_term || '%'
        OR (v_digits <> '' AND o.order_number ILIKE '%' || v_digits || '%')
        OR (v_digits <> '' AND o.shipping_bill_no ILIKE '%' || v_digits || '%')
        OR (v_plain <> '' AND o.delivery_address ILIKE v_plain)
        OR (v_fuzzy <> '' AND o.delivery_address ILIKE v_fuzzy)
     ORDER BY o.created_at DESC
     LIMIT 300
  ),
  cust_orders AS (
    SELECT s.id
      FROM (
        SELECT o.id,
               row_number() OVER (PARTITION BY (cn.rn / 100) ORDER BY o.created_at DESC) AS rnk
          FROM public.orders o
          JOIN cust_numbered cn ON cn.id = o.customer_id
      ) s
     WHERE s.rnk <= 300
  ),
  ids AS (
    SELECT text_orders.id FROM text_orders
    UNION
    SELECT cust_orders.id FROM cust_orders
  )
  SELECT
    o.id,
    o.order_number,
    o.customer_id,
    o.status,
    o.payment_method,
    o.payment_status,
    o.collection_status,
    o.subtotal,
    o.discount,
    o.delivery_fee,
    o.total,
    o.notes,
    o.delivery_address,
    o.created_at,
    o.delivered_at,
    o.created_by,
    o.moderator,
    o.shipping_company,
    o.source,
    o.fulfillment_type,
    o.source_warehouse_id,
    o.route_id,
    o.update_status_marker,
    o.update_status_updated_at,
    o.collection_method,
    o.courier_cash_due,
    o.collection_updated_at,
    o.vodafone_cash_amount,
    o.instapay_amount,
    o.free_amount,
    o.shipping_bill_no,
    c.name,
    c.phone,
    c.phone2,
    c.governorate,
    pd.full_name,
    w.name,
    dr.name,
    (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', i.id,
        'order_id', i.order_id,
        'product_id', i.product_id,
        'product_name', i.product_name,
        'quantity', i.quantity,
        'unit_price', i.unit_price,
        'total_price', i.total_price,
        'offer_name', i.offer_name,
        'is_half_kg', i.is_half_kg,
        'unit', pr.unit
      )), '[]'::jsonb)
        FROM public.order_items i
        LEFT JOIN public.products pr ON pr.id = i.product_id
       WHERE i.order_id = o.id
    ),
    (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'offer_name', oi.offer_name,
        'quantity', oi.quantity
      )), '[]'::jsonb)
        FROM public.order_offer_instances oi
       WHERE oi.order_id = o.id
    )
  FROM ids
  JOIN public.orders o ON o.id = ids.id
  LEFT JOIN public.customers c ON c.id = o.customer_id
  LEFT JOIN public.profile_directory pd ON pd.id = o.created_by
  LEFT JOIN public.warehouses w ON w.id = o.source_warehouse_id
  LEFT JOIN public.delivery_routes dr ON dr.id = o.route_id
  WHERE (p_status IS NULL OR p_status = '' OR p_status = 'all'
         OR (p_status = 'pending' AND o.status IN ('pending', 'processing'))
         OR (p_status <> 'pending' AND o.status = p_status))
    AND (p_from IS NULL OR o.created_at >= p_from)
    AND (p_to IS NULL OR o.created_at < p_to)
    AND (p_route_id IS NULL OR o.route_id = p_route_id)
    AND (p_collection_method IS NULL OR p_collection_method = '' OR p_collection_method = 'all'
         OR (p_collection_method = 'unset' AND o.collection_method IS NULL)
         OR (p_collection_method <> 'unset' AND o.collection_method = p_collection_method))
    AND (p_product_name IS NULL OR p_product_name = '' OR p_product_name = 'all'
         OR EXISTS (
              SELECT 1 FROM public.order_items i
               WHERE i.order_id = o.id AND i.product_name = p_product_name
            ))
    AND (p_moderator IS NULL OR p_moderator = '' OR p_moderator = 'all'
         OR o.moderator ILIKE '%' || p_moderator || '%')
    AND (p_governorate IS NULL OR p_governorate = '' OR p_governorate = 'all'
         OR c.governorate ILIKE '%' || p_governorate || '%')
    AND (p_warehouse_id IS NULL OR o.source_warehouse_id = p_warehouse_id)
    AND (
      p_fulfillment IS NULL OR p_fulfillment = '' OR p_fulfillment = 'all'
      OR CASE
           WHEN o.fulfillment_type = 'pickup' AND coalesce(w.name, '') LIKE '%الرئيسي%' THEN 'pickup_main'
           WHEN o.fulfillment_type = 'delivery' AND coalesce(w.name, '') LIKE '%الرئيسي%' THEN 'delivery_main'
           WHEN o.fulfillment_type = 'pickup' AND coalesce(w.name, '') LIKE '%العجوزة%' THEN 'pickup_agouza'
           WHEN o.fulfillment_type = 'delivery' AND coalesce(w.name, '') LIKE '%العجوزة%' THEN 'delivery_agouza'
           WHEN o.shipping_company IS NOT NULL AND o.shipping_company <> 'مندوب خاص' THEN 'shipping_company'
           ELSE ''
         END = p_fulfillment
    )
  ORDER BY o.created_at DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$function$
;
