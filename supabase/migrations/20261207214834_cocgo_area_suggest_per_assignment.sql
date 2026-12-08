-- count each assignment once (its latest courier/sales fee) when learning the area price
CREATE OR REPLACE FUNCTION public.cocgo_area_suggested_fee(p_area text)
RETURNS TABLE(fee numeric, source text, observations int) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_fee numeric; v_n int;
BEGIN
  WITH per_assignment AS (
    SELECT DISTINCT ON (coalesce(o.assignment_id, o.id)) o.fee, o.created_at
      FROM public.cocgo_area_fee_observations o
     WHERE o.area = p_area AND o.kind IN ('confirmed','proposed','accepted','customer_agreed')
       AND (NOT o.is_box OR o.kind IN ('proposed','customer_agreed'))
     ORDER BY coalesce(o.assignment_id, o.id), o.created_at DESC),
  recent AS (SELECT * FROM per_assignment ORDER BY created_at DESC LIMIT 5)
  SELECT r.fee, (SELECT count(*) FROM per_assignment)::int INTO v_fee, v_n
    FROM recent r GROUP BY r.fee ORDER BY count(*) DESC, max(r.created_at) DESC LIMIT 1;
  IF v_fee IS NOT NULL THEN RETURN QUERY SELECT v_fee, 'cocgo'::text, v_n; RETURN; END IF;
  SELECT min(o.fee), count(*) INTO v_fee, v_n FROM public.cocgo_area_fee_observations o
   WHERE o.area = p_area AND o.kind = 'legacy_candidate' HAVING count(*) >= 3 AND count(DISTINCT o.fee) = 1;
  IF v_fee IS NOT NULL THEN RETURN QUERY SELECT v_fee, 'legacy'::text, v_n; RETURN; END IF;
  RETURN QUERY SELECT NULL::numeric, 'none'::text, 0;
END $f$;
REVOKE ALL ON FUNCTION public.cocgo_area_suggested_fee(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cocgo_area_fee_report()
RETURNS TABLE(area text, governorate text, legacy_candidates int, cocgo_observations int, last_cocgo_fee numeric,
              last_cocgo_at timestamptz, suggested_fee numeric, suggested_source text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
  IF NOT public.cocgo_is_staff(auth.uid()) AND auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  WITH g AS (SELECT o.area, max(o.governorate) gov,
                    count(*) FILTER (WHERE o.kind = 'legacy_candidate')::int lc
               FROM public.cocgo_area_fee_observations o GROUP BY o.area),
       last AS (SELECT DISTINCT ON (o.area) o.area, o.fee, o.created_at FROM public.cocgo_area_fee_observations o
                 WHERE o.kind IN ('confirmed','proposed','accepted','customer_agreed') ORDER BY o.area, o.created_at DESC)
  SELECT g.area, g.gov, g.lc, CASE WHEN s.source = 'cocgo' THEN s.observations ELSE 0 END, l.fee, l.created_at, s.fee, s.source
    FROM g LEFT JOIN last l ON l.area = g.area LEFT JOIN LATERAL public.cocgo_area_suggested_fee(g.area) s ON true
   ORDER BY (s.source = 'cocgo') DESC, g.lc DESC, g.area;
END $f$;
REVOKE ALL ON FUNCTION public.cocgo_area_fee_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cocgo_area_fee_report() TO authenticated;
