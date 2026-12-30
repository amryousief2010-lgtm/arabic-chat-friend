-- Fast newest-first paging for the shipping list. Apply on rehearsal only for this job.
CREATE INDEX IF NOT EXISTS shipping_shipments_created_at_idx
  ON public.shipping_shipments (created_at DESC, id DESC);
