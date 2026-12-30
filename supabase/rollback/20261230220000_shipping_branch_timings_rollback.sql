DROP POLICY IF EXISTS shipping_access ON public.shipping_branch_timings;
DROP TABLE IF EXISTS public.shipping_branch_timings;
ALTER TABLE public.shipping_sheets DROP COLUMN IF EXISTS sender_name;
