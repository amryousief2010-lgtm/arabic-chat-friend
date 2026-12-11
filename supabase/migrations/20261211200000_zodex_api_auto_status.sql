-- Zodex API AUTO STATUS UPDATER (2026-12-11) — switch row, decision log, cron. Additive only.
-- Depends on 20261209100734_zodex_api_shadow_sync_tables.sql + 20261209100752_zodex_api_shadow_sync_cron.sql.
-- Linking is NOT done here: the Zodex API has no receiver phone / COD / listing, so waybill→order linking stays
-- with sync-zodex-shipments (scrape). This updater never writes orders.shipping_bill_no.
-- Rollback: supabase/rollback/20261211200000_zodex_api_auto_status_rollback.sql

-- ---------- 1) feature switch (single row). Ships OFF + dry-run. Turning it off = one UPDATE, effective next tick ----------
CREATE TABLE IF NOT EXISTS public.zodex_api_auto_settings (
  id                   boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled              boolean NOT NULL DEFAULT false,   -- master switch: false = the cron tick does nothing
  dry_run              boolean NOT NULL DEFAULT true,    -- true = log decisions only, never patch orders
  apply_returns        boolean NOT NULL DEFAULT false,   -- API 7/8/14 → cancelled (same patch as the scrape returns step)
  apply_delivered      boolean NOT NULL DEFAULT false,   -- API 5 → delivered (collection_status untouched)
  max_updates_per_run  integer NOT NULL DEFAULT 30 CHECK (max_updates_per_run BETWEEN 0 AND 200),
  min_link_age_minutes integer NOT NULL DEFAULT 60 CHECK (min_link_age_minutes BETWEEN 0 AND 10080),
  note                 text,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  updated_by           uuid
);
INSERT INTO public.zodex_api_auto_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

-- ---------- 2) decision log (every non-trivial decision, dry or applied) ----------
CREATE TABLE IF NOT EXISTS public.zodex_api_status_actions (
  id              bigserial PRIMARY KEY,
  run_id          bigint REFERENCES public.zodex_api_sync_runs(id) ON DELETE SET NULL,
  source          text NOT NULL DEFAULT 'api',
  bill_no         text NOT NULL,
  order_id        uuid,            -- no FK on purpose (never locks orders)
  order_number    text,
  from_status     text,
  to_status       text,
  action          text NOT NULL,   -- cancel_return | mark_delivered | none
  skip_reason     text,
  api_status_code smallint,
  api_status_ar   text,
  api_status_date timestamptz,
  dry_run         boolean NOT NULL,
  applied         boolean NOT NULL DEFAULT false,
  error           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zodex_api_status_actions_bill_idx    ON public.zodex_api_status_actions (bill_no);
CREATE INDEX IF NOT EXISTS zodex_api_status_actions_created_idx ON public.zodex_api_status_actions (created_at DESC);
CREATE INDEX IF NOT EXISTS zodex_api_status_actions_order_idx   ON public.zodex_api_status_actions (order_id);

-- ---------- 3) RLS: same read roles as the shadow tables; switch editable by general_manager / sales_manager only ----------
ALTER TABLE public.zodex_api_auto_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zodex_api_status_actions ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['zodex_api_auto_settings','zodex_api_status_actions'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_read_roles', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (has_any_role(auth.uid(), ARRAY['general_manager'::app_role,'executive_manager'::app_role,'sales_manager'::app_role,'warehouse_supervisor'::app_role,'marketing_sales_manager'::app_role,'accountant'::app_role,'financial_manager'::app_role]))$p$,
      t || '_read_roles', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;
DROP POLICY IF EXISTS zodex_api_auto_settings_update_managers ON public.zodex_api_auto_settings;
CREATE POLICY zodex_api_auto_settings_update_managers ON public.zodex_api_auto_settings FOR UPDATE TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['general_manager'::app_role,'sales_manager'::app_role]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['general_manager'::app_role,'sales_manager'::app_role]));
GRANT UPDATE (enabled, dry_run, apply_returns, apply_delivered, max_updates_per_run, min_link_age_minutes, note, updated_at, updated_by)
  ON public.zodex_api_auto_settings TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.zodex_api_status_actions_id_seq TO service_role;

-- ---------- 4) invoker accepts 'auto' (same vault secrets as before) ----------
CREATE OR REPLACE FUNCTION private.invoke_zodex_api_sync(p_mode text DEFAULT 'status')
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE s text; u text; k text; rid bigint; m text; h jsonb;
BEGIN
 m := CASE lower(btrim(coalesce(p_mode,'status'))) WHEN 'reference' THEN 'reference' WHEN 'auto' THEN 'auto' ELSE 'status' END;
 -- cheap exit: switch off → no HTTP call at all
 IF m = 'auto' AND NOT coalesce((SELECT enabled FROM public.zodex_api_auto_settings WHERE id), false) THEN
   RETURN jsonb_build_object('skipped',true,'reason','switch_off');
 END IF;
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

-- ---------- 5) cron: every 20 min at :07/:27/:47 (away from the scrape :00/:05… ticks and the */30 shadow status run) ----------
DO $$
BEGIN
  PERFORM cron.unschedule(jobname) FROM cron.job WHERE jobname = 'zodex-api-auto-status';
  PERFORM cron.schedule('zodex-api-auto-status', '7,27,47 * * * *', $c$SELECT private.invoke_zodex_api_sync('auto');$c$);
END $$;
