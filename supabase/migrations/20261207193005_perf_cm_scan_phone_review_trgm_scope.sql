-- perf: cm_scan_phone_review trigger path uses trigram index (ILIKE ANY array) instead of full customers scan.
-- Semantics unchanged; only the trigger (_customer_ids NOT NULL) branch is touched.
CREATE OR REPLACE FUNCTION public.cm_scan_phone_review(_customer_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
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
      WHERE cu.phone ILIKE ANY (ARRAY(SELECT pl.pat FROM probe_like pl))
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL
        AND cu.phone2 ILIKE ANY (ARRAY(SELECT pl.pat FROM probe_like pl))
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
      WHERE cu.phone ILIKE ANY (ARRAY(SELECT pl.pat FROM probe_like pl))
      UNION
      SELECT cu.id FROM public.customers cu
      WHERE cu.phone2 IS NOT NULL
        AND cu.phone2 ILIKE ANY (ARRAY(SELECT pl.pat FROM probe_like pl))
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
$function$
;
