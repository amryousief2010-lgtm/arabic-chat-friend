-- Rollback for 20261130210000_orders_page_perf.
-- Apply only to the same environment the forward migration was applied to
-- (rehearsal today). Do not run on prod unless the forward migration was
-- applied there.
-- Restores search_orders and get_notification_badge_counts to the previous
-- bodies. Phone-review: see the two sibling files in this folder.
--   * rehearsal-pre: the shorter function rehearsal had before this change
--   * prod-pre: the 7768-byte prod function (un-narrowed), which is what to
--     restore if this migration is later applied to prod and then rolled back.

-- One round trip for the Orders page search. SECURITY INVOKER so the caller's
-- RLS policies stay in force. Match rules follow the page's current search
-- branch: order number, waybill, address, and customer name / phones /
-- governorate, including the same plain and fuzzy ILIKE patterns. Optional
-- filters are applied only when the caller passes them. A null filter means
-- "no extra predicate", which is how the search branch works today for
-- year and month (those stay on the client, and search ignores them).

CREATE OR REPLACE FUNCTION public.search_orders(
  p_query text,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0,
  p_status text DEFAULT NULL,
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_route_id uuid DEFAULT NULL,
  p_collection_method text DEFAULT NULL,
  p_product_name text DEFAULT NULL,
  p_fulfillment text DEFAULT NULL,
  p_moderator text DEFAULT NULL,
  p_governorate text DEFAULT NULL,
  p_warehouse_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  order_number text,
  customer_id uuid,
  status text,
  payment_method text,
  payment_status text,
  collection_status text,
  subtotal numeric,
  discount numeric,
  delivery_fee numeric,
  total numeric,
  notes text,
  delivery_address text,
  created_at timestamptz,
  delivered_at timestamptz,
  created_by uuid,
  moderator text,
  shipping_company text,
  source text,
  fulfillment_type text,
  source_warehouse_id uuid,
  route_id uuid,
  update_status_marker text,
  update_status_updated_at timestamptz,
  collection_method text,
  courier_cash_due numeric,
  collection_updated_at timestamptz,
  vodafone_cash_amount numeric,
  instapay_amount numeric,
  free_amount numeric,
  shipping_bill_no text,
  customer_name text,
  customer_phone text,
  customer_phone2 text,
  governorate text,
  creator_name text,
  warehouse_name text,
  route_name text,
  items jsonb,
  offer_instances jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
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
  WITH cust AS (
    SELECT c.id
      FROM public.customers c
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
  text_orders AS (
    SELECT o.id
      FROM public.orders o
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


-- Badge counts in one statement.
--
-- Replaces the four head-count queries in src/hooks/useUnreadNotifications.tsx.
-- SECURITY INVOKER so RLS still decides which rows each role can see.
-- The four numbers are the same predicates as the client:
--   1. is_read = false
--   2. is_read = false AND type IN ('farm_shipment','farm_shipment_receipt')
--   3. is_read = false AND order_id IS NOT NULL AND type IS NOT NULL
--      AND type NOT IN (low_stock, production_needed, farm_shipment, farm_shipment_receipt)
--   4. is_read = false AND order_id IS NOT NULL AND type IS NULL
-- `is_read = false` (not `NOT is_read`) so NULL is_read is excluded, matching PostgREST eq.false.
--
-- Partial index: notifications(target_user_id) WHERE is_read = false.
-- The live table was about 76,049 rows / 66,021 unread when this was written.
-- A disposable local copy is empty (about 144 kB). CREATE INDEX CONCURRENTLY
-- cannot run inside the transaction that applies this file
-- (scripts/apply_migrations.py and hosted Supabase migrations), so the index
-- is created in the migration transaction.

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
  FROM public.notifications n;
$$;

REVOKE ALL ON FUNCTION public.get_notification_badge_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_notification_badge_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_notification_badge_counts() TO authenticated;



-- Rehearsal-only restore of cm_scan_phone_review and the trigger to the
-- bodies this environment had before 20261130210000 (no reconcile block).
-- If this forward migration is later applied to prod and then rolled back,
-- do NOT use this section: restore the longer prod function (7768 bytes,
-- includes the multi_customer reconcile / close path). See REPORT.md.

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
AS $$
DECLARE
  n_mal int := 0;
  n_two int := 0;
  n_multi int := 0;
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

  WITH exploded AS (
    SELECT cu.id AS customer_id,
           public.cm_normalize_phone(p.part) AS phone_norm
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
    SELECT DISTINCT phone_norm
    FROM exploded
    WHERE _customer_ids IS NULL OR customer_id = ANY (_customer_ids)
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
    ON CONFLICT (issue, customer_id, phone_raw, phone_norm) DO UPDATE
      SET related_customer_ids = EXCLUDED.related_customer_ids,
          status = 'open',
          resolution = NULL,
          resolved_by = NULL,
          resolved_at = NULL,
          updated_at = now()
      WHERE (
        SELECT coalesce(array_agg(DISTINCT x ORDER BY x), '{}'::uuid[])
        FROM unnest(cm_phone_review_queue.related_customer_ids) AS u(x)
      ) IS DISTINCT FROM (
        SELECT coalesce(array_agg(DISTINCT x ORDER BY x), '{}'::uuid[])
        FROM unnest(EXCLUDED.related_customer_ids) AS u(x)
      )
    RETURNING 1
  )
  SELECT count(*) INTO n_multi FROM ins_multi;

  RETURN jsonb_build_object(
    'malformed', n_mal,
    'two_numbers', n_two,
    'multi_customer', n_multi
  );
END;
$$;
