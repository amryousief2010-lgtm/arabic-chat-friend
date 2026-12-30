-- Restore the incrementing health writer from 20261229120000. Does not drop health rows.
DROP FUNCTION IF EXISTS public.zodex_portal_failures_since_success();
