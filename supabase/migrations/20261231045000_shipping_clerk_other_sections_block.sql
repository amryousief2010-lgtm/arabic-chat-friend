-- shipping_clerk keeps every shipping table, including all safes,
-- financial transactions, and collection reports.
-- A user whose only role is shipping_clerk cannot read or write other
-- COC sections, except the profile directory, internal messages, and
-- the work locations used by the public org chart.
-- Apply on rehearsal only.

CREATE OR REPLACE FUNCTION public.shipping_clerk_only()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'shipping_clerk'::public.app_role)
     AND NOT EXISTS (
       SELECT 1
       FROM public.user_roles r
       WHERE r.user_id = auth.uid()
         AND r.role <> 'shipping_clerk'::public.app_role
     );
$$;

REVOKE ALL ON FUNCTION public.shipping_clerk_only() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipping_clerk_only() TO authenticated;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relrowsecurity
      AND c.relname NOT LIKE 'shipping_%'
      AND c.relname NOT LIKE 'zodex_%'
      AND c.relname NOT IN (
        'profiles',
        'user_roles',
        'profile_directory',
        'internal_messages',
        'internal_message_recipients',
        'internal_message_replies',
        'internal_message_attachments',
        'hr_work_locations',
        'user_presence'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS shipping_clerk_block ON public.%I', r.relname);
    EXECUTE format(
      'CREATE POLICY shipping_clerk_block ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.shipping_clerk_only()) WITH CHECK (NOT public.shipping_clerk_only())',
      r.relname
    );
  END LOOP;
END $$;
