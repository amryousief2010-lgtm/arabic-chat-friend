-- ROLLBACK for 20261211200000_zodex_api_auto_status.sql. Touches only objects created there.
-- Instant OFF without rollback:  UPDATE public.zodex_api_auto_settings SET enabled = false, updated_at = now() WHERE id;
-- Orders already changed by the updater are listed in zodex_api_status_actions (applied = true) and in order_audit_log;
-- they are NOT reverted automatically — review that list first (export it before dropping the table).
DO $$
BEGIN
  PERFORM cron.unschedule(jobname) FROM cron.job WHERE jobname = 'zodex-api-auto-status';
END $$;
-- restore the 2-mode invoker from 20261209100752
CREATE OR REPLACE FUNCTION private.invoke_zodex_api_sync(p_mode text DEFAULT 'status')
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
DECLARE s text; u text; k text; rid bigint; m text; h jsonb;
BEGIN
 m := CASE WHEN lower(btrim(coalesce(p_mode,'status')))='reference' THEN 'reference' ELSE 'status' END;
 SELECT decrypted_secret INTO s FROM vault.decrypted_secrets WHERE name='zodex_cron_secret' LIMIT 1;
 IF s IS NULL OR btrim(s)='' THEN RETURN jsonb_build_object('skipped',true,'reason','missing_zodex_cron_secret'); END IF;
 SELECT decrypted_secret INTO u FROM vault.decrypted_secrets WHERE name='project_url' LIMIT 1;
 IF u IS NULL OR btrim(u)='' THEN RETURN jsonb_build_object('skipped',true,'reason','missing_project_url'); END IF;
 SELECT decrypted_secret INTO k FROM vault.decrypted_secrets WHERE name='project_anon_key' LIMIT 1;
 h := jsonb_build_object('Content-Type','application/json','x-zodex-cron-secret',s);
 IF k IS NOT NULL AND btrim(k)<>'' THEN h := h || jsonb_build_object('apikey',k); END IF;
 rid := net.http_post(url:=rtrim(btrim(u),'/')||'/functions/v1/sync-zodex-api-status',headers:=h,body:=jsonb_build_object('mode',m,'trigger_source','schedule'),timeout_milliseconds:=170000);
 RETURN jsonb_build_object('ok',true,'mode',m,'request_id',rid);
END; $function$;
REVOKE ALL ON FUNCTION private.invoke_zodex_api_sync(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.invoke_zodex_api_sync(text) TO postgres, service_role;
DROP TABLE IF EXISTS public.zodex_api_status_actions;
DROP TABLE IF EXISTS public.zodex_api_auto_settings;
-- Then redeploy sync-zodex-api-status from the previous commit (status/reference modes only), or leave it: without the
-- settings table the auto mode reads no row → OFF.
--   DELETE FROM supabase_migrations.schema_migrations WHERE version = '20261211200000';
