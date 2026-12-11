-- Zodex API shadow sync — cron wiring (REHEARSAL). Read-only calls to sync-zodex-api-status.
-- Uses the existing vault secrets zodex_cron_secret + project_url (same as private.invoke_scheduled_zodex_sync).
-- Rollback: supabase/rollback/20261209100734_zodex_api_shadow_sync_rollback.sql
CREATE OR REPLACE FUNCTION private.invoke_zodex_api_sync(p_mode text DEFAULT 'status')
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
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

DO $$
BEGIN
  PERFORM cron.unschedule(jobname) FROM cron.job WHERE jobname IN ('zodex-api-status-30min','zodex-api-reference-weekly');
  PERFORM cron.schedule('zodex-api-status-30min',     '*/30 * * * *', $c$SELECT private.invoke_zodex_api_sync('status');$c$);
  PERFORM cron.schedule('zodex-api-reference-weekly', '0 3 * * 6',    $c$SELECT private.invoke_zodex_api_sync('reference');$c$);
END $$;
