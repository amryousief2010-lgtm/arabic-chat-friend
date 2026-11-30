-- Orders page performance (rehearsal first; do not apply to prod until the PR is merged).
--
-- (b) search_orders: force a custom plan and UNION each ILIKE/normalize arm so
--     trigram and normalize_phone_eg btree indexes can be used. Final predicates
--     are unchanged, so result sets stay identical.
-- (c) cm_scan_phone_review: when called for specific customer ids (the
--     INSERT/UPDATE trigger), explode only those customers plus index-looked-up
--     peers that share the touched phone. The nightly 01:00 call with NULL
--     still does a full scan. Also brings the prod reconcile block to
--     rehearsal (it was missing) and skips the trigger when phone/phone2
--     did not change.
-- (d) get_notification_badge_counts: add WHERE is_read = false so unread
--     partial indexes are used. FILTER clauses already required is_read =
--     false, so counts stay identical.


CREATE OR REPLACE FUNCTION public.search_orders(
  p_query text,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0,
  p_status text DEFAULT NULL::text,
  p_from timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_to timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_route_id uuid DEFAULT NULL::uuid,
  p_collection_method text DEFAULT NULL::text,
  p_product_name text DEFAULT NULL::text,
  p_fulfillment text DEFAULT NULL::text,
  p_moderator text DEFAULT NULL::text,
  p_governorate text DEFAULT NULL::text,
  p_warehouse_id uuid DEFAULT NULL::uuid
)
RETURNS TABLE(
  id uuid, order_number text, customer_id uuid, status text, payment_method text,
  payment_status text, collection_status text, subtotal numeric, discount numeric,
  delivery_fee numeric, total numeric, notes text, delivery_address text,
  created_at timestamp with time zone, delivered_at timestamp with time zone,
  created_by uuid, moderator text, shipping_company text, source text,
  fulfillment_type text, source_warehouse_id uuid, route_id uuid,
  update_status_marker text, update_status_updated_at timestamp with time zone,
  collection_method text, courier_cash_due numeric,
  collection_updated_at timestamp with time zone, vodafone_cash_amount numeric,
  instapay_amount numeric, free_amount numeric, shipping_bill_no text,
  customer_name text, customer_phone text, customer_phone2 text, governorate text,
  creator_name text, warehouse_name text, route_name text,
  items jsonb, offer_instances jsonb
)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
SET plan_cache_mode TO 'force_custom_plan'
AS $$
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
  WITH cust_candidates AS (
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
$$;

REVOKE ALL ON FUNCTION public.search_orders(text, integer, integer, text, timestamptz, timestamptz, uuid, text, text, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_orders(text, integer, integer, text, timestamptz, timestamptz, uuid, text, text, text, text, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_notification_badge_counts()
RETURNS TABLE (
  unread_count bigint,
  always_urgent_count bigint,
  order_urgent_typed_count bigint,
  order_urgent_null_type_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    count(*) FILTER (WHERE n.is_read = false)::bigint,
    count(*) FILTER (
      WHERE n.is_read = false
        AND n.type IN ('farm_shipment', 'farm_shipment_receipt')
    )::bigint,
    count(*) FILTER (
      WHERE n.is_read = false
        AND n.order_id IS NOT NULL
        AND n.type IS NOT NULL
        AND n.type NOT IN (
          'low_stock',
          'production_needed',
          'farm_shipment',
          'farm_shipment_receipt'
        )
    )::bigint,
    count(*) FILTER (
      WHERE n.is_read = false
        AND n.order_id IS NOT NULL
        AND n.type IS NULL
    )::bigint
  FROM public.notifications n
  WHERE n.is_read = false;
$$;

REVOKE ALL ON FUNCTION public.get_notification_badge_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_notification_badge_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_notification_badge_counts() TO authenticated;

CREATE OR REPLACE FUNCTION public.cm_phone_id_set_eq(_a uuid[], _b uuid[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT coalesce((SELECT array_agg(DISTINCT x ORDER BY x) FROM unnest(coalesce(_a, '{}'::uuid[])) AS u(x)), '{}'::uuid[])
      IS NOT DISTINCT FROM
         coalesce((SELECT array_agg(DISTINCT x ORDER BY x) FROM unnest(coalesce(_b, '{}'::uuid[])) AS u(x)), '{}'::uuid[])
$$;

CREATE OR REPLACE FUNCTION public.cm_customers_phone_review_trg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.phone IS NOT DISTINCT FROM OLD.phone
     AND NEW.phone2 IS NOT DISTINCT FROM OLD.phone2 THEN
    RETURN NULL;
  END IF;
  BEGIN
    PERFORM public.cm_scan_phone_review(ARRAY[NEW.id]);
  EXCEPTION WHEN OTHERS THEN
    -- State code only. The error text can embed the saved phone number.
    RAISE WARNING 'cm_scan_phone_review skipped for customer % (SQLSTATE %)', NEW.id, SQLSTATE;
  END;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.cm_scan_phone_review(_customer_ids uuid[] DEFAULT NULL::uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
SET plan_cache_mode TO 'force_custom_plan'
AS $$
DECLARE
  n_mal int := 0;
  n_two int := 0;
  n_multi int := 0;
  n_closed int := 0;
BEGIN
  WITH src AS (
    SELECT cu.id AS customer_id, f.field_no, f.raw
    FROM public.customers cu
    CROSS JOIN LATERAL (VALUES (1, cu.phone), (2, cu.phone2)) AS f(field_no, raw)
    WHERE nullif(btrim(f.raw), '') IS NOT NULL
      AND (_customer_ids IS NULL OR cu.id = ANY (_customer_ids))
      AND NOT EXISTS (
        SELECT 1 FROM public.cm_customer_merges mg
        WHERE mg.merged_customer_id = cu.id AND mg.undone_at IS NULL
      )
  ),
  parts AS (
    SELECT s.customer_id, s.field_no, s.raw, p.part,
           count(*) OVER (PARTITION BY s.customer_id, s.field_no) AS nparts
    FROM src s
    CROSS JOIN LATERAL public.cm_split_phone_field(s.raw) AS p(part)
  ),
  ins_two AS (
    INSERT INTO public.cm_phone_review_queue (issue, customer_id, phone_raw)
    SELECT DISTINCT 'two_numbers', customer_id, raw
    FROM parts
    WHERE nparts > 1
    ON CONFLICT (issue, customer_id, phone_raw, phone_norm) DO NOTHING
    RETURNING 1
  ),
  ins_mal AS (
    INSERT INTO public.cm_phone_review_queue (issue, customer_id, phone_raw, phone_norm)
    SELECT DISTINCT 'malformed', customer_id, part, public.cm_normalize_phone(part)
    FROM parts
    WHERE NOT public.cm_phone_is_valid(public.cm_normalize_phone(part))
    ON CONFLICT (issue, customer_id, phone_raw, phone_norm) DO NOTHING
    RETURNING 1
  )
  SELECT
    (SELECT count(*) FROM ins_mal),
    (SELECT count(*) FROM ins_two)
  INTO n_mal, n_two;

  IF _customer_ids IS NULL THEN
    -- Nightly full scan: unchanged from the previous prod body.
    WITH exploded AS (
      SELECT cu.id AS customer_id, public.cm_normalize_phone(p.part) AS phone_norm
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
        AND NOT EXISTS (
          SELECT 1 FROM public.cm_customer_merges mg
          WHERE mg.merged_customer_id = cu.id AND mg.undone_at IS NULL
        )
    ),
    wanted AS (
      SELECT DISTINCT phone_norm FROM exploded
    ),
    grouped AS (
      SELECT e.phone_norm,
             array_agg(DISTINCT e.customer_id ORDER BY e.customer_id) AS related_customer_ids
      FROM exploded e
      JOIN wanted w ON w.phone_norm = e.phone_norm
      GROUP BY e.phone_norm
      HAVING count(DISTINCT e.customer_id) > 1
    ),
    ins_multi AS (
      INSERT INTO public.cm_phone_review_queue (issue, phone_norm, related_customer_ids)
      SELECT 'multi_customer', phone_norm, related_customer_ids
      FROM grouped
      ON CONFLICT (issue, customer_id, phone_raw, phone_norm) DO NOTHING
      RETURNING 1
    )
    SELECT count(*) INTO n_multi FROM ins_multi;

    WITH exploded AS (
      SELECT cu.id AS customer_id, public.cm_normalize_phone(p.part) AS phone_norm
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
        AND NOT EXISTS (
          SELECT 1 FROM public.cm_customer_merges mg
          WHERE mg.merged_customer_id = cu.id AND mg.undone_at IS NULL
        )
    ),
    touched AS (
      SELECT q.id, q.phone_norm, q.status, q.related_customer_ids
      FROM public.cm_phone_review_queue q
      WHERE q.issue = 'multi_customer'
    ),
    fresh AS (
      SELECT t.id, t.status, t.related_customer_ids AS old_ids,
             coalesce(array_agg(DISTINCT e.customer_id ORDER BY e.customer_id)
                      FILTER (WHERE e.customer_id IS NOT NULL), '{}'::uuid[]) AS new_ids
      FROM touched t
      LEFT JOIN exploded e ON e.phone_norm = t.phone_norm
      GROUP BY t.id, t.status, t.related_customer_ids
    ),
    upd AS (
      UPDATE public.cm_phone_review_queue q
      SET related_customer_ids = CASE WHEN coalesce(cardinality(f.new_ids), 0) > 1 THEN f.new_ids ELSE q.related_customer_ids END,
          status = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN 'open'
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN 'resolved'
            ELSE q.status
          END,
          resolution = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN 'corrected'
            ELSE q.resolution
          END,
          resolved_by = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN auth.uid()
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            ELSE q.resolved_by
          END,
          resolved_at = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN now()
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            ELSE q.resolved_at
          END,
          updated_at = now()
      FROM fresh f
      WHERE q.id = f.id
        AND (
          NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
          OR (q.status = 'open' AND coalesce(cardinality(f.new_ids), 0) <= 1)
        )
      RETURNING 1
    )
    SELECT count(*) INTO n_closed FROM upd;
  ELSE
    -- Trigger path: only the new/changed phone and index-located peers.
    WITH touched_parts AS (
      SELECT
        p.part AS part_raw,
        public.cm_normalize_phone(p.part) AS phone_norm,
        public.normalize_phone_eg(p.part) AS phone_eg,
        regexp_replace(p.part, '[^0-9]', '', 'g') AS digits
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE cu.id = ANY (_customer_ids)
        AND nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
    ),
    queue_norms AS (
      SELECT DISTINCT q.phone_norm
      FROM public.cm_phone_review_queue q
      WHERE q.issue = 'multi_customer'
        AND q.phone_norm IS NOT NULL
        AND q.related_customer_ids && _customer_ids
    ),
    probe AS (
      SELECT phone_eg AS val FROM touched_parts WHERE nullif(phone_eg, '') IS NOT NULL
      UNION
      SELECT phone_norm FROM touched_parts WHERE nullif(phone_norm, '') IS NOT NULL
      UNION
      SELECT phone_norm FROM queue_norms
      UNION
      SELECT public.normalize_phone_eg(phone_norm) FROM queue_norms
    ),
    probe_like AS (
      SELECT DISTINCT '%' || part_raw || '%' AS pat FROM touched_parts WHERE nullif(part_raw, '') IS NOT NULL
      UNION
      SELECT '%' || phone_norm || '%' FROM touched_parts WHERE nullif(phone_norm, '') IS NOT NULL
      UNION
      SELECT '%' || phone_norm || '%' FROM queue_norms
      UNION
      SELECT '%' || digits || '%' FROM touched_parts WHERE length(digits) >= 8
    ),
    scope AS (
      SELECT unnest(_customer_ids) AS id
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE public.normalize_phone_eg(cu.phone) IN (SELECT val FROM probe)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL AND btrim(cu.phone2) <> ''
        AND public.normalize_phone_eg(cu.phone2) IN (SELECT val FROM probe)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE EXISTS (SELECT 1 FROM probe_like pl WHERE cu.phone ILIKE pl.pat)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL
        AND EXISTS (SELECT 1 FROM probe_like pl WHERE cu.phone2 ILIKE pl.pat)
    ),
    exploded AS (
      SELECT cu.id AS customer_id, public.cm_normalize_phone(p.part) AS phone_norm
      FROM scope s
      JOIN public.customers cu ON cu.id = s.id
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
        AND NOT EXISTS (
          SELECT 1 FROM public.cm_customer_merges mg
          WHERE mg.merged_customer_id = cu.id AND mg.undone_at IS NULL
        )
    ),
    wanted AS (
      SELECT DISTINCT phone_norm FROM exploded
      WHERE customer_id = ANY (_customer_ids)
    ),
    grouped AS (
      SELECT e.phone_norm,
             array_agg(DISTINCT e.customer_id ORDER BY e.customer_id) AS related_customer_ids
      FROM exploded e
      JOIN wanted w ON w.phone_norm = e.phone_norm
      GROUP BY e.phone_norm
      HAVING count(DISTINCT e.customer_id) > 1
    ),
    ins_multi AS (
      INSERT INTO public.cm_phone_review_queue (issue, phone_norm, related_customer_ids)
      SELECT 'multi_customer', phone_norm, related_customer_ids
      FROM grouped
      ON CONFLICT (issue, customer_id, phone_raw, phone_norm) DO NOTHING
      RETURNING 1
    )
    SELECT count(*) INTO n_multi FROM ins_multi;

    WITH touched_parts AS (
      SELECT
        p.part AS part_raw,
        public.cm_normalize_phone(p.part) AS phone_norm,
        public.normalize_phone_eg(p.part) AS phone_eg,
        regexp_replace(p.part, '[^0-9]', '', 'g') AS digits
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE cu.id = ANY (_customer_ids)
        AND nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
    ),
    queue_norms AS (
      SELECT DISTINCT q.phone_norm
      FROM public.cm_phone_review_queue q
      WHERE q.issue = 'multi_customer'
        AND q.phone_norm IS NOT NULL
        AND q.related_customer_ids && _customer_ids
    ),
    probe AS (
      SELECT phone_eg AS val FROM touched_parts WHERE nullif(phone_eg, '') IS NOT NULL
      UNION
      SELECT phone_norm FROM touched_parts WHERE nullif(phone_norm, '') IS NOT NULL
      UNION
      SELECT phone_norm FROM queue_norms
      UNION
      SELECT public.normalize_phone_eg(phone_norm) FROM queue_norms
    ),
    probe_like AS (
      SELECT DISTINCT '%' || part_raw || '%' AS pat FROM touched_parts WHERE nullif(part_raw, '') IS NOT NULL
      UNION
      SELECT '%' || phone_norm || '%' FROM touched_parts WHERE nullif(phone_norm, '') IS NOT NULL
      UNION
      SELECT '%' || phone_norm || '%' FROM queue_norms
      UNION
      SELECT '%' || digits || '%' FROM touched_parts WHERE length(digits) >= 8
    ),
    scope AS (
      SELECT unnest(_customer_ids) AS id
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE public.normalize_phone_eg(cu.phone) IN (SELECT val FROM probe)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL AND btrim(cu.phone2) <> ''
        AND public.normalize_phone_eg(cu.phone2) IN (SELECT val FROM probe)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE EXISTS (SELECT 1 FROM probe_like pl WHERE cu.phone ILIKE pl.pat)
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL
        AND EXISTS (SELECT 1 FROM probe_like pl WHERE cu.phone2 ILIKE pl.pat)
    ),
    exploded AS (
      SELECT cu.id AS customer_id, public.cm_normalize_phone(p.part) AS phone_norm
      FROM scope s
      JOIN public.customers cu ON cu.id = s.id
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE nullif(btrim(f.raw), '') IS NOT NULL
        AND public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
        AND NOT EXISTS (
          SELECT 1 FROM public.cm_customer_merges mg
          WHERE mg.merged_customer_id = cu.id AND mg.undone_at IS NULL
        )
    ),
    touched AS (
      SELECT q.id, q.phone_norm, q.status, q.related_customer_ids
      FROM public.cm_phone_review_queue q
      WHERE q.issue = 'multi_customer'
        AND (
          q.related_customer_ids && _customer_ids
          OR EXISTS (
            SELECT 1 FROM exploded e
            WHERE e.phone_norm = q.phone_norm
              AND e.customer_id = ANY (_customer_ids)
          )
        )
    ),
    fresh AS (
      SELECT t.id, t.status, t.related_customer_ids AS old_ids,
             coalesce(array_agg(DISTINCT e.customer_id ORDER BY e.customer_id)
                      FILTER (WHERE e.customer_id IS NOT NULL), '{}'::uuid[]) AS new_ids
      FROM touched t
      LEFT JOIN exploded e ON e.phone_norm = t.phone_norm
      GROUP BY t.id, t.status, t.related_customer_ids
    ),
    upd AS (
      UPDATE public.cm_phone_review_queue q
      SET related_customer_ids = CASE WHEN coalesce(cardinality(f.new_ids), 0) > 1 THEN f.new_ids ELSE q.related_customer_ids END,
          status = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN 'open'
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN 'resolved'
            ELSE q.status
          END,
          resolution = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN 'corrected'
            ELSE q.resolution
          END,
          resolved_by = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN auth.uid()
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            ELSE q.resolved_by
          END,
          resolved_at = CASE
            WHEN coalesce(cardinality(f.new_ids), 0) <= 1 AND q.status = 'open' THEN now()
            WHEN coalesce(cardinality(f.new_ids), 0) > 1
                 AND NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
                 AND q.status <> 'open' THEN NULL
            ELSE q.resolved_at
          END,
          updated_at = now()
      FROM fresh f
      WHERE q.id = f.id
        AND (
          NOT public.cm_phone_id_set_eq(q.related_customer_ids, f.new_ids)
          OR (q.status = 'open' AND coalesce(cardinality(f.new_ids), 0) <= 1)
        )
      RETURNING 1
    )
    SELECT count(*) INTO n_closed FROM upd;
  END IF;

  UPDATE public.cm_phone_review_queue q
  SET status = 'resolved', resolution = 'corrected', resolved_by = auth.uid(), resolved_at = now(), updated_at = now()
  WHERE q.issue = 'malformed' AND q.status = 'open'
    AND (_customer_ids IS NULL OR q.customer_id = ANY (_customer_ids))
    AND NOT EXISTS (
      SELECT 1
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (cu.phone), (cu.phone2)) AS f(raw)
      CROSS JOIN LATERAL public.cm_split_phone_field(f.raw) AS p(part)
      WHERE cu.id = q.customer_id
        AND p.part IS NOT DISTINCT FROM q.phone_raw
        AND NOT public.cm_phone_is_valid(public.cm_normalize_phone(p.part))
    );

  UPDATE public.cm_phone_review_queue q
  SET status = 'resolved', resolution = 'corrected', resolved_by = auth.uid(), resolved_at = now(), updated_at = now()
  WHERE q.issue = 'two_numbers' AND q.status = 'open'
    AND (_customer_ids IS NULL OR q.customer_id = ANY (_customer_ids))
    AND NOT EXISTS (
      SELECT 1
      FROM public.customers cu
      CROSS JOIN LATERAL (VALUES (1, cu.phone), (2, cu.phone2)) AS f(field_no, raw)
      WHERE cu.id = q.customer_id
        AND f.raw IS NOT DISTINCT FROM q.phone_raw
        AND (SELECT count(*) FROM public.cm_split_phone_field(f.raw)) > 1
    );

  RETURN jsonb_build_object(
    'malformed', n_mal,
    'two_numbers', n_two,
    'multi_customer', n_multi,
    'reconciled', n_closed
  );
END;
$$;
