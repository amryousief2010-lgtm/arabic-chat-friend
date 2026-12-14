// Edge Function: sync-zodex-api-status
// SHADOW, READ-ONLY sync from the official Zodex shipping API (POST https://zodex-eg.com/api/shipment.php?action=...).
// It stores what Zodex says per waybill in zodex_api_shipments (+ sectors/costs in zodex_api_reference) so it can be
// compared with the scrape sync through the view zodex_api_vs_scrape. It NEVER writes orders or any pre-existing table.
//
// Auth: header x-zodex-cron-secret must equal env ZODEX_CRON_SECRET (same style as sync-zodex-shipments).
// Credentials: env ZODEX_API_USERNAME / ZODEX_API_PASSWORD (never logged or returned).
// Modes (POST JSON):
//   {mode:"status"}     getCurrentStatus in batches of <=50 (max 10 calls/min), statusHistory for a few changed bills.
//                       optional: max_bills (<=1000, default 500), history_max_calls (default 5), bills:["ZX..."] explicit list (<=200)
//   {mode:"reference"}  weekly refresh: getAllSectors + getAllDeliveryCost → zodex_api_reference
//   {mode:"auto"}       AUTO STATUS UPDATER (2026-12-11). Reads switch row zodex_api_auto_settings (missing row = OFF).
//                       Open linked orders → getCurrentStatus → rules in _shared/zodexApiAutoStatus.ts → every decision
//                       logged in zodex_api_status_actions; orders patched ONLY when enabled && !dry_run && the per-action
//                       switch is on. Body {dry_run:true} forces a report-only run even when the switch is off.
//                       It never writes orders.shipping_bill_no (linking stays with the scrape sync: the API has no phone/COD).
// A "Limit exceeded" answer stops the run as status=rate_limited (next tick retries); nothing is retried inside the run.
// A 401 / "User Not Found" stops the run immediately and is never retried.

import { createClient } from "npm:@supabase/supabase-js@2";
import { matchesCronSecret, readCronSecretHeader, ZODEX_CRON_SECRET_ENV } from "../_shared/cron-secret.ts";
import {
  chunk, mapStatusCode, MAX_WAYBILLS_PER_CALL, normalizeStatusText, parseCairoDate, RateLimiter, zodexCall, ZodexAuthError, ZodexRateLimitError,
} from "../_shared/zodexApiStatus.ts";
import {
  assertSafeOrderPatch, BLOCKED_BY_TRIGGER_SKIP, classifyStatusWrite, decideStatusAction, isManualWaybillOrder,
  MANUAL_WAYBILL_SKIP, noteLineFromPatch, notesAfterConfirmedChange, parseSettings, statusOnlyPatch, type OrderSnap,
} from "../_shared/zodexApiAutoStatus.ts";

const JSON_HEADERS = { "Content-Type": "application/json" };
/** The ONLY tables this function may write. orders and every pre-existing table are read-only here. */
const WRITABLE = new Set(["zodex_api_shipments", "zodex_api_reference", "zodex_api_sync_runs", "zodex_api_status_actions"]);
/** Open (non-final) order statuses the auto updater may move forward. */
const FINAL_FILTER = '("delivered","cancelled","returned","draft")';
const WALL_BUDGET_MS = 115_000;

const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: JSON_HEADERS });

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  const provided = readCronSecretHeader(req.headers);
  if (!(await matchesCronSecret(provided, Deno.env.get(ZODEX_CRON_SECRET_ENV) || ""))) {
    return reply({ error: "Unauthorized" }, 401);
  }

  const user = Deno.env.get("ZODEX_API_USERNAME") || "";
  const password = Deno.env.get("ZODEX_API_PASSWORD") || "";
  if (!user || !password) return reply({ error: "Zodex API credentials are not configured" }, 500);
  const creds = { user, password };

  let body: any = {};
  try { body = await req.json(); } catch { /* defaults */ }
  const mode = body.mode === "reference" ? "reference" : body.mode === "auto" ? "auto" : "status";
  const triggerSource = body.trigger_source === "schedule" ? "schedule" : "manual";

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  /** Guarded write handle: any attempt to write a table outside WRITABLE throws before it reaches the DB. */
  const w = (table: string) => {
    if (!WRITABLE.has(table)) throw new Error("write blocked: " + table + " is read-only for this function");
    return sb.from(table);
  };

  // Overlap lock (this function's own run table only).
  const { data: running } = await sb.from("zodex_api_sync_runs").select("id")
    .eq("status", "running").eq("mode", mode)
    .gte("started_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1).maybeSingle();
  if (running) return reply({ success: true, skipped: true, reason: "already_running" });

  const started = Date.now();
  const { data: run, error: runErr } = await w("zodex_api_sync_runs")
    .insert({ mode, trigger_source: triggerSource, status: "running" }).select("id").single();
  if (runErr || !run) return reply({ error: "cannot create run row", detail: runErr?.message }, 500);

  const stats: Record<string, any> = { mode, calls_status: 0, calls_history: 0, calls_reference: 0, bills_requested: 0, bills_returned: 0, unmapped: 0, not_returned: 0, status_changes: 0, unmapped_texts: {} as Record<string, number> };
  // auto mode: ≤8 calls/min, ≥7 s apart (Zodex answered "Limit exceeded" at ~6.5 s spacing after ~40 calls).
  const limiter = mode === "auto" ? new RateLimiter(8, 7000) : new RateLimiter();
  let finalStatus = "success";
  let errorMessage: string | null = null;

  try {
    if (mode === "reference") {
      const sectors = await zodexCall("getAllSectors", {}, creds, limiter); stats.calls_reference++;
      const costs = await zodexCall("getAllDeliveryCost", {}, creds, limiter); stats.calls_reference++;
      const rows = new Map<number, Record<string, unknown>>();
      const now = new Date().toISOString();
      for (const s of sectors) {
        const id = Number(s.id); if (!Number.isFinite(id)) continue;
        rows.set(id, { sector_id: id, sector_name: s.name ?? null, gov_id: s.gov_id != null ? String(s.gov_id) : null, gov_name: s.gov_name ?? null, key_words: s.key_words ?? null, in_sector_list: true, refreshed_at: now });
      }
      for (const c of costs) {
        const id = Number(c.sector_id); if (!Number.isFinite(id)) continue;
        const prev = rows.get(id) ?? { sector_id: id, sector_name: c.sector_name ?? null, in_sector_list: false };
        rows.set(id, { ...prev, sector_name: (prev as any).sector_name ?? c.sector_name ?? null, costing_delivery: c.costing_delivery ?? null, costing_replace: c.costing_replace ?? null, in_cost_list: true, refreshed_at: now });
      }
      const list = [...rows.values()].map((r) => ({
        sector_name: null, gov_id: null, gov_name: null, key_words: null, costing_delivery: null, costing_replace: null,
        in_sector_list: false, in_cost_list: false, refreshed_at: now, ...r,
      }));
      for (const part of chunk(list, 300)) {
        const { error } = await w("zodex_api_reference").upsert(part, { onConflict: "sector_id" });
        if (error) throw new Error("reference upsert: " + error.message);
      }
      stats.sectors = sectors.length; stats.cost_rows = costs.length; stats.reference_rows = list.length;
    } else if (mode === "auto") {
      const { data: setRow } = await sb.from("zodex_api_auto_settings").select("*").eq("id", true).maybeSingle();
      const settings = parseSettings(setRow as any);
      const dry = body.dry_run === true || settings.dry_run;
      stats.settings = settings; stats.dry_run = dry;
      if (!settings.enabled && body.dry_run !== true) {
        stats.skipped = "switch_off";
        finalStatus = "skipped";
      } else {
        const lookbackDays = Math.min(120, Math.max(1, Number(body.lookback_days) || 60));
        const since = new Date(Date.now() - lookbackDays * 86400_000).toISOString();
        const orders: any[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await sb.from("orders")
            .select("id, order_number, status, shipping_bill_no, shipping_bill_source, shipping_company, source_warehouse_id, notes, delivered_at, created_at, shipping_bill_manual_at")
            .ilike("shipping_bill_no", "ZX%").not("status", "in", FINAL_FILTER).gte("created_at", since)
            .order("created_at").range(from, from + 999);
          if (error) throw new Error("orders read: " + error.message);
          orders.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        stats.open_orders = orders.length;
        const ids = orders.map((o) => o.id);
        const bills = orders.map((o) => String(o.shipping_bill_no).trim().toUpperCase());
        const closed = new Set<string>();
        const linkedAt = new Map<string, string>();
        for (const part of chunk(ids, 200)) {
          const { data: ci } = await sb.from("zodex_closed_invoice_orders").select("order_id, bill_no").in("order_id", part);
          for (const r of ci || []) closed.add("o:" + (r as any).order_id);
          const { data: au } = await sb.from("zodex_bill_link_audit").select("order_id, bill_no, created_at").in("order_id", part);
          for (const r of (au || []) as any[]) {
            const k = r.order_id + "|" + String(r.bill_no || "").toUpperCase();
            if (!linkedAt.has(k) || linkedAt.get(k)! < r.created_at) linkedAt.set(k, r.created_at);
          }
        }
        for (const part of chunk(bills, 200)) {
          const { data: ci } = await sb.from("zodex_closed_invoice_orders").select("bill_no").in("bill_no", part);
          for (const r of ci || []) closed.add("b:" + String((r as any).bill_no).toUpperCase());
        }

        // live statuses
        const apiByBill = new Map<string, { code: number | null; status_ar: string | null; status_en: string | null }>();
        let stopped: string | null = null;
        for (const batch of chunk(bills, MAX_WAYBILLS_PER_CALL)) {
          if (Date.now() - started > WALL_BUDGET_MS) { stopped = "time_budget"; break; }
          try {
            const rows = await zodexCall("getCurrentStatus", { waybill: batch }, creds, limiter); stats.calls_status++;
            for (const r of rows) if (r?.waybill) {
              apiByBill.set(String(r.waybill).trim().toUpperCase(), { code: mapStatusCode(r.name_ar, r.name_en), status_ar: r.name_ar ?? null, status_en: r.name_en ?? null });
            }
          } catch (e) { if (e instanceof ZodexRateLimitError) { stopped = "rate_limited"; break; } throw e; }
        }
        stats.bills_requested = bills.length; stats.bills_returned = apiByBill.size;

        const nowIso = new Date().toISOString();
        const stamp = new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
        const counts: Record<string, number> = {};
        const actionRows: Record<string, unknown>[] = [];
        let applied = 0;
        let historyCalls = 0;
        const histMax = Math.min(15, Math.max(0, body.history_max_calls != null ? Number(body.history_max_calls) : 8));
        for (const o of orders) {
          const bill = String(o.shipping_bill_no).trim().toUpperCase();
          const api = apiByBill.get(bill);
          if (!api) { counts.not_returned = (counts.not_returned || 0) + 1; continue; }
          const snap: OrderSnap = {
            id: o.id, order_number: o.order_number, status: o.status, shipping_company: o.shipping_company,
            source_warehouse_id: o.source_warehouse_id, notes: o.notes, delivered_at: o.delivered_at,
            in_closed_invoice: closed.has("o:" + o.id) || closed.has("b:" + bill),
            linked_at: linkedAt.get(o.id + "|" + bill) ?? o.shipping_bill_manual_at ?? null,
          };
          let statusDate: string | null = null;
          let d = decideStatusAction(snap, { code: api.code, status_ar: api.status_ar }, settings, { nowIso, stamp });
          if (d.action === "mark_delivered" && !stopped && historyCalls < histMax && Date.now() - started < WALL_BUDGET_MS) {
            try {
              const h = await zodexCall("statusHistory", { waybill: bill }, creds, limiter); stats.calls_history++; historyCalls++;
              const last = [...h].sort((a, b) => String(a.date_created).localeCompare(String(b.date_created))).pop();
              statusDate = parseCairoDate(last?.date_created);
              d = decideStatusAction(snap, { code: api.code, status_ar: api.status_ar, status_date: statusDate }, settings, { nowIso, stamp });
            } catch (e) { if (e instanceof ZodexRateLimitError) stopped = "rate_limited"; else throw e; }
          }
          const key = d.action !== "none" ? d.action + (d.allowed ? "" : ":" + d.skip) : String(d.skip);
          counts[key] = (counts[key] || 0) + 1;
          if (d.action === "none" && (d.skip === "still_open")) continue;
          const row: Record<string, unknown> = {
            run_id: run.id, bill_no: bill, order_id: o.id, order_number: o.order_number, from_status: o.status,
            to_status: d.to_status ?? null, action: d.action, skip_reason: d.skip ?? null, api_status_code: api.code,
            api_status_ar: api.status_ar, api_status_date: statusDate, dry_run: dry, applied: false, error: null,
          };
          if (d.action !== "none" && d.patch && isManualWaybillOrder(o.shipping_bill_source)) {
            // Manual waybill (shipping_bill_source = 'manual', same condition as lock_manual_waybill): staff-owned.
            // Never written, no note, and not counted against max_updates_per_run.
            row.skip_reason = MANUAL_WAYBILL_SKIP;
            counts.manual_waybill_skipped = (counts.manual_waybill_skipped || 0) + 1;
          } else if (!dry && d.allowed && d.patch && applied < settings.max_updates_per_run) {
            assertSafeOrderPatch(d.patch);
            // 1) status/marker columns only — the note is written afterwards, only after a confirmed change.
            const statusPatch = statusOnlyPatch(d.patch);
            assertSafeOrderPatch(statusPatch);
            // forward-only + race-safe: only if the order still has the status we decided on.
            // RETURNING gives the row AFTER BEFORE triggers, so a trigger that reverted the status is visible.
            const { data: upd, error: uErr } = await sb.from("orders").update(statusPatch).eq("id", o.id).eq("status", o.status).select("id, status, notes");
            const res = classifyStatusWrite({ error: uErr, rows: upd as any }, d.to_status);
            if (res.outcome === "error") row.error = res.error ?? null;
            else if (res.outcome === "status_changed_meanwhile") row.error = "status_changed_meanwhile";
            else if (res.outcome === "blocked_by_trigger") {
              row.skip_reason = BLOCKED_BY_TRIGGER_SKIP;
              counts.blocked_by_trigger = (counts.blocked_by_trigger || 0) + 1;
            } else {
              row.applied = true; applied++;
              // 2) note, only now that the status change is confirmed, and never a duplicate.
              const line = noteLineFromPatch(d.patch, o.notes);
              const curNotes = (upd as any)[0]?.notes ?? null;
              const newNotes = notesAfterConfirmedChange(curNotes, line);
              if (newNotes != null) {
                const { error: nErr } = await sb.from("orders").update({ notes: newNotes }).eq("id", o.id);
                if (nErr) row.error = "note: " + nErr.message.slice(0, 280);
              }
              if (d.release_agouza) {
                try { await sb.rpc("release_agouza_stock_reservation", { p_order_id: o.id, p_reason: "zodex_api_return_sync" }); }
                catch (e) { row.error = "release_agouza: " + String((e as Error)?.message || e).slice(0, 200); }
              }
            }
          } else if (!dry && d.allowed && applied >= settings.max_updates_per_run) row.skip_reason = "max_updates_per_run";
          actionRows.push(row);
        }
        for (const part of chunk(actionRows, 300)) {
          const { error } = await w("zodex_api_status_actions").insert(part);
          if (error) throw new Error("actions insert: " + error.message);
        }
        stats.decisions = counts; stats.applied = applied; stats.logged = actionRows.length;
        if (stopped) { stats.stopped = stopped; finalStatus = stopped === "rate_limited" ? "rate_limited" : "partial"; }
      }
    } else {
      // ---- pick waybills (read-only RPC over orders + our table) ----
      const maxBills = Math.min(1000, Math.max(1, Number(body.max_bills) || 500));
      const explicit: string[] = Array.isArray(body.bills) ? body.bills.map((b: unknown) => String(b).trim().toUpperCase()).filter(Boolean).slice(0, 200) : [];
      let picks: { bill_no: string; order_id: string | null; order_status: string | null }[] = [];
      if (explicit.length) {
        const { data } = await sb.from("orders").select("id, status, shipping_bill_no").in("shipping_bill_no", explicit);
        picks = (data || []).map((o: any) => ({ bill_no: o.shipping_bill_no, order_id: o.id, order_status: o.status }));
        const known = new Set(picks.map((p) => p.bill_no));
        for (const b of explicit) if (!known.has(b)) picks.push({ bill_no: b, order_id: null, order_status: null });
      } else {
        const { data, error } = await sb.rpc("zodex_api_pick_bills", { p_limit: maxBills, p_recheck_hours: 24 });
        if (error) throw new Error("pick bills: " + error.message);
        picks = (data || []) as any[];
      }
      stats.bills_requested = picks.length;
      const pickBy = new Map(picks.map((p) => [p.bill_no, p]));

      // previous snapshot (to detect changes) — read of our own table
      const prev = new Map<string, any>();
      for (const part of chunk(picks.map((p) => p.bill_no), 300)) {
        const { data } = await sb.from("zodex_api_shipments").select("bill_no, status_code, prev_status_code, status_changed_at, history_fetched_at").in("bill_no", part);
        for (const r of data || []) prev.set((r as any).bill_no, r);
      }

      const nowIso = () => new Date().toISOString();
      const changedForHistory: string[] = [];
      let partial = false;
      const maxCalls = Math.min(20, Math.max(1, Number(body.max_calls) || 10));
      for (const batch of chunk(picks.map((p) => p.bill_no), MAX_WAYBILLS_PER_CALL)) {
        if (stats.calls_status >= maxCalls || Date.now() - started > WALL_BUDGET_MS) { partial = true; break; }
        const rows = await zodexCall("getCurrentStatus", { waybill: batch }, creds, limiter); stats.calls_status++;
        const byBill = new Map<string, any>();
        for (const r of rows) if (r?.waybill) byBill.set(String(r.waybill).trim().toUpperCase(), r);
        // Two row shapes, upserted separately: supabase-js bulk upsert nulls columns missing from some rows.
        const upserts: Record<string, unknown>[] = [];
        const missingRows: Record<string, unknown>[] = [];
        for (const bill of batch) {
          const pick = pickBy.get(bill)!;
          const r = byBill.get(bill);
          const before = prev.get(bill);
          if (!r) {
            stats.not_returned++;
            missingRows.push({ bill_no: bill, order_id: pick.order_id, coceg_status_at_fetch: pick.order_status, fetch_error: "not_returned", fetched_at: nowIso() });
            continue;
          }
          stats.bills_returned++;
          const code = mapStatusCode(r.name_ar, r.name_en);
          if (code == null) {
            stats.unmapped++;
            const key = normalizeStatusText(r.name_ar) || String(r.name_en || "?");
            stats.unmapped_texts[key] = (stats.unmapped_texts[key] || 0) + 1;
          }
          const changed = !before || before.status_code !== code;
          if (before && before.status_code !== code) stats.status_changes++;
          if (changed || !before?.history_fetched_at) changedForHistory.push(bill);
          upserts.push({
            bill_no: bill, order_id: pick.order_id, status_ar: r.name_ar ?? null, status_en: r.name_en ?? null,
            status_norm: normalizeStatusText(r.name_ar), status_code: code,
            prev_status_code: changed ? (before ? before.status_code ?? null : null) : (before?.prev_status_code ?? null),
            status_changed_at: changed ? nowIso() : (before?.status_changed_at ?? null),
            coceg_status_at_fetch: pick.order_status, fetch_error: null, raw: r, fetched_at: nowIso(),
          });
        }
        if (upserts.length) {
          const { error } = await w("zodex_api_shipments").upsert(upserts, { onConflict: "bill_no" });
          if (error) throw new Error("shipments upsert: " + error.message);
        }
        if (missingRows.length) {
          const { error } = await w("zodex_api_shipments").upsert(missingRows, { onConflict: "bill_no" });
          if (error) throw new Error("shipments upsert (not returned): " + error.message);
        }
      }

      // ---- statusHistory for a few changed/new bills (one call per bill) ----
      const histMax = Math.min(10, Math.max(0, body.history_max_calls != null ? Number(body.history_max_calls) : 5));
      for (const bill of changedForHistory.slice(0, histMax)) {
        if (Date.now() - started > WALL_BUDGET_MS) { partial = true; break; }
        const rows = await zodexCall("statusHistory", { waybill: bill }, creds, limiter); stats.calls_history++;
        const sorted = [...rows].sort((a, b) => String(a.date_created).localeCompare(String(b.date_created)));
        const last = sorted[sorted.length - 1];
        const { error } = await w("zodex_api_shipments").update({
          history: sorted, history_fetched_at: nowIso(),
          status_date: parseCairoDate(last?.date_created), scheduled_date: parseCairoDate(last?.scheduled_date),
          reason_ar: last?.reason_ar ?? null, reason_en: last?.reason_en ?? null,
        }).eq("bill_no", bill);
        if (error) throw new Error("history update: " + error.message);
      }
      stats.history_pending = Math.max(0, changedForHistory.length - histMax);
      if (partial) { finalStatus = "partial"; stats.partial = true; }
    }
  } catch (e) {
    if (e instanceof ZodexRateLimitError) { finalStatus = "rate_limited"; errorMessage = "Zodex API Limit exceeded (stopped, next tick retries)"; }
    else if (e instanceof ZodexAuthError) { finalStatus = "auth_failed"; errorMessage = "Zodex API 401 User Not Found (not retried)"; }
    else { finalStatus = "failed"; errorMessage = String((e as Error)?.message || e).slice(0, 500); }
  }

  await w("zodex_api_sync_runs").update({
    status: finalStatus, finished_at: new Date().toISOString(), error_message: errorMessage,
    calls_status: stats.calls_status, calls_history: stats.calls_history, calls_reference: stats.calls_reference,
    bills_requested: stats.bills_requested, bills_returned: stats.bills_returned, unmapped_count: stats.unmapped, summary: stats,
  }).eq("id", run.id);

  return reply({ success: ["success", "partial", "skipped", "rate_limited"].includes(finalStatus), status: finalStatus, run_id: run.id, error: errorMessage, stats }, finalStatus === "auth_failed" ? 502 : 200);
});
