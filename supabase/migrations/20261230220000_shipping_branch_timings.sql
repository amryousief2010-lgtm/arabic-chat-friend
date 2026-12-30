-- Branch opening hours and sheet sender. Apply on rehearsal only for this job.
-- Idempotent: IF NOT EXISTS / ON CONFLICT DO NOTHING.

CREATE TABLE IF NOT EXISTS public.shipping_branch_timings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.shipping_branches(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  opens_at time,
  closes_at time,
  is_closed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, weekday)
);
CREATE INDEX IF NOT EXISTS shipping_branch_timings_branch_idx ON public.shipping_branch_timings (branch_id);

ALTER TABLE public.shipping_branch_timings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_branch_timings TO authenticated;
GRANT ALL ON public.shipping_branch_timings TO service_role;

DROP POLICY IF EXISTS shipping_access ON public.shipping_branch_timings;
CREATE POLICY shipping_access ON public.shipping_branch_timings
  FOR ALL TO authenticated
  USING (public.shipping_staff_access())
  WITH CHECK (public.shipping_staff_access());

ALTER TABLE public.shipping_sheets ADD COLUMN IF NOT EXISTS sender_name text;

INSERT INTO public.shipping_branch_timings (branch_id, weekday, opens_at, closes_at, is_closed)
SELECT b.id, d.weekday,
  CASE WHEN d.weekday = 5 THEN NULL ELSE time '10:00' END,
  CASE WHEN d.weekday = 5 THEN NULL ELSE time '18:00' END,
  d.weekday = 5
FROM public.shipping_branches b
CROSS JOIN generate_series(0, 6) AS d(weekday)
ON CONFLICT (branch_id, weekday) DO NOTHING;
