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
//                       DELIVERY CONFIRMATION (2026-12-14, switch apply_delivery_confirmation): a delivered decision is compared
//                       with the Zodex COD (zodex_bill_cod: scrape snapshot / link-time COD) and partial-delivery signals —
//                       match → confirmed receipt (collection_status collected, delivery_confirmation auto_confirmed);
//                       difference → delivery_confirmation pending_review + zodex_delivery_reviews row + notification to م. آلاء.
//   {mode:"confirm_backlog"} ONE-TIME, idempotent pass over orders ALREADY delivered (or cancelled) whose last logged Zodex API
//                       status is delivered (5/18/21) and that have no delivery_confirmation yet; also lists open
//                       waybill_sync_conflicts for review. Dry-run (counts + list) unless body {apply:true}. No Zodex API calls.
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
import {
  applyBulkSentCod, confirmationPatch, decideDeliveryConfirmation, itemsFingerprint, itemsSummary, prepaidAmount,
  type BulkSentCod, reviewNotification, type ConfirmResult, type OrderItemLite,
  type ReviewReason, type ShipmentSnapshot,
} from "../_shared/zodexDeliveryConfirm.ts";
import { persistWaybillStatus, recordSyncHealth } from "../_shared/zodexStatusApply.ts";

const ALAA_USER_ID = "77b71c5f-cfa8-42bc-85de-ae536a3ec1c1"; // م. آلاء حامد (sales manager)
const CONFIRM_CODES = new Set([5, 18, 21]);

const JSON_HEADERS = { "Content-Type": "application/json" };
/** The ONLY tables this function may write. orders and every pre-existing table are read-only here. */
const WRITABLE = new Set([
  "zodex_api_shipments", "zodex_api_reference", "zodex_api_sync_runs", "zodex_api_status_actions",
  "zodex_delivery_reviews", "notifications", // delivery confirmation (2026-12-14)
]);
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
  const creds = { user, password };

  let body: any = {};
  try { body = await req.json(); } catch { /* defaults */ }
  const mode = body.mode === "reference" ? "reference" : body.mode === "auto" ? "auto"
    : body.mode === "confirm_backlog" ? "confirm_backlog" : "status";
  const triggerSource = body.trigger_source === "schedule" ? "schedule" : "manual";
  // confirm_backlog makes no Zodex API call, so it runs without API credentials.
  if (mode !== "confirm_backlog" && (!user || !password)) return reply({ error: "Zodex API credentials are not configured" }, 500);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  /** Guarded write handle: any attempt to write a table outside WRITABLE throws before it reaches the DB. */
  const w = (table: string) => {
    if (!WRITABLE.has(table)) throw new Error("write blocked: " + table + " is read-only for this function");
    return sb.from(table);
  };

  // ---------- delivery confirmation helpers (2026-12-14) ----------
  async function loadConfirmInputs(orderIds: string[], bills: string[]) {
    const cod = new Map<string, ShipmentSnapshot & { source: string | null }>();
    for (const part of chunk([...new Set(bills)], 200)) {
      const { data, error } = await sb.rpc("zodex_bill_cod", { p_bills: part });
      if (error) throw new Error("zodex_bill_cod: " + error.message);
      for (const r of (data || []) as any[]) cod.set(String(r.bill_no).toUpperCase(), {
        cod: r.cod == null ? null : Number(r.cod), cod_first: r.cod_first == null ? null : Number(r.cod_first),
        product_text: r.product_text, service_type: r.service_type, task_type: r.task_type, source: r.source,
      });
    }
    const items = new Map<string, OrderItemLite[]>();
    for (const part of chunk([...new Set(orderIds)], 200)) {
      const { data, error } = await sb.from("order_items").select("order_id, product_name, offer_name, quantity, is_gift").in("order_id", part);
      if (error) throw new Error("order_items read: " + error.message);
      for (const it of (data || []) as any[]) { const a = items.get(it.order_id) || []; a.push(it); items.set(it.order_id, a); }
    }
    // addBulkShipments waybills: what coc itself sent (2026-12-21). Keyed order_id|BILL.
    const sent = new Map<string, BulkSentCod>();
    const prepaid = new Map<string, number>();
    for (const part of chunk([...new Set(orderIds)], 200)) {
      const { data, error } = await sb.from("zodex_bulk_sent_cod")
        .select("order_id, bill_no, sent_cod, order_total_at_send, prepaid_at_send, items_fingerprint, product_desc").in("order_id", part);
      if (error) throw new Error("zodex_bulk_sent_cod read: " + error.message);
      for (const r of (data || []) as any[]) sent.set(r.order_id + "|" + String(r.bill_no).toUpperCase(), {
        sent_cod: r.sent_cod == null ? null : Number(r.sent_cod), order_total_at_send: r.order_total_at_send,
        prepaid_at_send: r.prepaid_at_send, items_fingerprint: r.items_fingerprint, product_desc: r.product_desc,
      });
      const { data: po, error: pErr } = await sb.from("orders")
        .select("id, deposit_amount, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount").in("id", part);
      if (pErr) throw new Error("orders prepaid read: " + pErr.message);
      for (const r of (po || []) as any[]) prepaid.set(r.id, prepaidAmount(r));
    }
    return { cod, items, sent, prepaid };
  }
  /** Confirmation incl. the addBulkShipments sent-COD rule. */
  function confirmWithBulk(o: any, bill: string, apiCode: number | null, allowances: number[],
    ci: { cod: Map<string, ShipmentSnapshot & { source: string | null }>; items: Map<string, OrderItemLite[]>; sent: Map<string, BulkSentCod>; prepaid: Map<string, number> }): ConfirmResult {
    const snap = ci.cod.get(bill) ?? null;
    const prepaidNow = ci.prepaid.get(o.id) ?? 0;
    const base = decideDeliveryConfirmation({
      order_total: o.total, order_prepaid: prepaidNow, order_delivery_fee: o.delivery_fee, api_code: apiCode, snapshot: snap, shipping_fee_allowances: allowances,
    });
    const sent = ci.sent.get(o.id + "|" + bill);
    if (!sent) return base;
    const hasZodex = !!snap && snap.cod != null && Number.isFinite(Number(snap.cod)) && Number(snap.cod) >= 0;
    const res = applyBulkSentCod(base, {
      order_total: o.total, prepaid_now: prepaidNow, items_fingerprint_now: itemsFingerprint(ci.items.get(o.id) || []),
      sent, has_zodex_cod: hasZodex,
    });
    if (!hasZodex && !snap?.product_text && sent.product_desc) ci.cod.set(bill, { cod: null, product_text: sent.product_desc, source: "bulk_sent", ...(snap || {}) } as any);
    return res;
  }
  function groupItems(list: OrderItemLite[]): OrderItemLite[] {
    const m = new Map<string, OrderItemLite>();
    for (const i of list) {
      const k = String(i.offer_name || i.product_name || "") + (i.is_gift ? "|g" : "");
      const cur = m.get(k);
      if (cur) cur.quantity = Number(cur.quantity || 0) + Number(i.quantity || 0); else m.set(k, { ...i, quantity: Number(i.quantity || 0) });
    }
    return [...m.values()];
  }
  /** Insert the review row (once per order+bill) and, only when new, the in-app notification for م. آلاء. */
  async function writeReview(o: any, bill: string, conf: ConfirmResult, items: OrderItemLite[], snap: ShipmentSnapshot | undefined,
    api: { code: number | null; status_ar: string | null }, source: string): Promise<"inserted" | "exists"> {
    const { data: ex } = await sb.from("zodex_delivery_reviews").select("id").eq("kind", "delivery").eq("order_id", o.id).eq("bill_no", bill).maybeSingle();
    if (ex) return "exists";
    const entry = {
      bill_no: bill, order_number: o.order_number, customer_name: o.customers?.name ?? null, moderator_name: o.moderator ?? null,
      original_amount: o.total == null ? null : Number(o.total), delivered_amount: conf.delivered_amount,
      original_items: itemsSummary(groupItems(items)), delivered_items: snap?.product_text ?? null, reasons: conf.reasons,
    };
    const { error } = await w("zodex_delivery_reviews").insert({
      kind: "delivery", order_id: o.id, status: "pending", zodex_status_code: api.code, zodex_status_ar: api.status_ar, source, ...entry,
    });
    if (error) throw new Error("review insert: " + error.message);
    const n = reviewNotification(entry);
    const { error: nErr } = await w("notifications").insert({ ...n, type: "zodex_delivery_review", target_user_id: ALAA_USER_ID, order_id: o.id });
    if (nErr) throw new Error("notification insert: " + nErr.message);
    return "inserted";
  }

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
            .select("id, order_number, status, shipping_bill_no, shipping_bill_source, shipping_company, source_warehouse_id, notes, delivered_at, created_at, shipping_bill_manual_at, total, delivery_fee, moderator, customers(name)")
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
        for (const o of orders) {
          const bill = String(o.shipping_bill_no).trim().toUpperCase();
          const api = apiByBill.get(bill);
          if (!api) continue;
          try {
            await persistWaybillStatus(sb, {
              bill_no: bill, shipper_id: 215, status_id: api.code,
              status_ar: api.status_ar, status_en: api.status_en, source: "api",
              event_at: new Date().toISOString(),
            });
          } catch { /* tracking persist must not stop the auto updater */ }
        }

        const nowIso = new Date().toISOString();
        const stamp = new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
        const counts: Record<string, number> = {};
        // delivery confirmation inputs, only for orders Zodex reports delivered / partially delivered
        const confOrders = settings.apply_delivery_confirmation
          ? orders.filter((o) => { const a = apiByBill.get(String(o.shipping_bill_no).trim().toUpperCase()); return a && a.code != null && CONFIRM_CODES.has(a.code); })
          : [];
        const confIn = confOrders.length
          ? await loadConfirmInputs(confOrders.map((o) => o.id), confOrders.map((o) => String(o.shipping_bill_no).trim().toUpperCase()))
          : { cod: new Map(), items: new Map(), sent: new Map(), prepaid: new Map() };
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
          let conf: ConfirmResult | null = null;
          if (d.action === "mark_delivered" && settings.apply_delivery_confirmation && d.patch) {
            conf = confirmWithBulk(o, bill, api.code, settings.shipping_fee_allowances, confIn as any);
            d = { ...d, patch: { ...d.patch, ...confirmationPatch(conf, nowIso) } };
            counts["confirm:" + conf.verdict] = (counts["confirm:" + conf.verdict] || 0) + 1;
          }
          const key = d.action !== "none" ? d.action + (d.allowed ? "" : ":" + d.skip) : String(d.skip);
          counts[key] = (counts[key] || 0) + 1;
          if (d.action === "none" && (d.skip === "still_open")) continue;
          const row: Record<string, unknown> = {
            run_id: run.id, bill_no: bill, order_id: o.id, order_number: o.order_number, from_status: o.status,
            to_status: d.to_status ?? null, action: d.action, skip_reason: d.skip ?? null, api_status_code: api.code,
            api_status_ar: api.status_ar, api_status_date: statusDate, dry_run: dry, applied: false, error: null,
            confirmation: conf?.verdict ?? null, confirmation_reasons: conf ? conf.reasons : null,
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
              if (conf && conf.verdict === "review") {
                try {
                  const wr = await writeReview(o, bill, conf, confIn.items.get(o.id) || [], confIn.cod.get(bill), api, "sync-zodex-api-status:auto");
                  counts["review_" + wr] = (counts["review_" + wr] || 0) + 1;
                } catch (e) { row.error = String((e as Error)?.message || e).slice(0, 280); }
              }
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
    } else if (mode === "confirm_backlog") {
      // ---- ONE-TIME backlog: already delivered orders with a Zodex delivered status and no confirmation yet ----
      const { data: setRow } = await sb.from("zodex_api_auto_settings").select("*").eq("id", true).maybeSingle();
      const settings = parseSettings(setRow as any);
      const apply = body.apply === true;
      stats.dry_run = !apply; stats.shipping_fee_allowances = settings.shipping_fee_allowances;
      const nowIso = new Date().toISOString();
      // last logged Zodex API status per waybill
      const lastCode = new Map<string, { code: number | null; status_ar: string | null }>();
      const { data: acts, error: aErr } = await sb.rpc("zodex_api_last_status_codes", {});
      if (aErr) throw new Error("zodex_api_last_status_codes: " + aErr.message);
      for (const r of (acts || []) as any[]) lastCode.set(String(r.bill_no).toUpperCase(), { code: r.api_status_code, status_ar: r.api_status_ar });
      const bills = [...lastCode.entries()].filter(([, v]) => v.code != null && CONFIRM_CODES.has(v.code)).map(([b]) => b);
      const orders: any[] = [];
      for (const part of chunk(bills, 200)) {
        const { data, error } = await sb.from("orders")
          .select("id, order_number, status, collection_status, delivery_confirmation, shipping_bill_no, shipping_bill_source, total, delivery_fee, moderator, customers(name)")
          .in("shipping_bill_no", part);
        if (error) throw new Error("orders read: " + error.message);
        orders.push(...(data || []));
      }
      const confIn = await loadConfirmInputs(orders.map((o) => o.id), orders.map((o) => String(o.shipping_bill_no).toUpperCase()));
      const { cod, items } = confIn;
      const counts: Record<string, number> = {};
      const list: Record<string, unknown>[] = [];
      for (const o of orders) {
        const bill = String(o.shipping_bill_no).trim().toUpperCase();
        const api = lastCode.get(bill)!;
        const st = String(o.status || "");
        if (o.delivery_confirmation) { counts.already_flagged = (counts.already_flagged || 0) + 1; continue; }
        if (o.collection_status === "collected") { counts.already_collected = (counts.already_collected || 0) + 1; continue; }
        if (st !== "delivered" && st !== "cancelled") { counts.not_delivered_in_coc = (counts.not_delivered_in_coc || 0) + 1; continue; }
        let conf = confirmWithBulk(o, bill, api.code, settings.shipping_fee_allowances, confIn as any);
        const extra: ReviewReason[] = [];
        if (st === "cancelled") extra.push("coc_cancelled_but_zodex_delivered");
        if (isManualWaybillOrder(o.shipping_bill_source)) extra.push("manual_waybill");
        if (extra.length) conf = { ...conf, verdict: "review", reasons: [...conf.reasons, ...extra] };
        const k = st === "cancelled" ? "review_cancelled_conflict" : conf.verdict;
        counts[k] = (counts[k] || 0) + 1;
        const snap = cod.get(bill);
        list.push({ bill_no: bill, order_number: o.order_number, verdict: conf.verdict, reasons: conf.reasons,
          original_amount: Number(o.total), delivered_amount: conf.delivered_amount, cod_source: snap?.source ?? null });
        if (!apply) continue;
        // delivered orders: write the confirmation columns (never status). Cancelled orders: review entry only.
        if (st === "delivered") {
          const patch = confirmationPatch(conf, nowIso);
          assertSafeOrderPatch(patch);
          const { data: upd, error } = await sb.from("orders").update(patch).eq("id", o.id).eq("status", "delivered")
            .is("delivery_confirmation", null).neq("collection_status", "collected").select("id, delivery_confirmation");
          if (error) { counts.errors = (counts.errors || 0) + 1; continue; }
          if (!upd || !upd.length || (upd as any)[0].delivery_confirmation !== patch.delivery_confirmation) { counts.not_written = (counts.not_written || 0) + 1; continue; }
          counts.applied = (counts.applied || 0) + 1;
        }
        if (conf.verdict === "review") {
          const wr = await writeReview(o, bill, conf, items.get(o.id) || [], snap, api, "sync-zodex-api-status:confirm_backlog");
          counts["review_" + wr] = (counts["review_" + wr] || 0) + 1;
        }
      }
      // open waybill sync conflicts → review items (never auto-confirmed)
      const { data: wc, error: wcErr } = await sb.from("waybill_sync_conflicts")
        .select("id, order_id, manual_bill_no, incoming_bill_no, source, created_at, orders(order_number, total, moderator, customers(name))")
        .is("resolved_at", null);
      if (wcErr) throw new Error("conflicts read: " + wcErr.message);
      counts.open_sync_conflicts = (wc || []).length;
      if (apply) {
        for (const c of (wc || []) as any[]) {
          const { data: ex } = await sb.from("zodex_delivery_reviews").select("id").eq("conflict_id", c.id).maybeSingle();
          if (ex) { counts.conflict_review_exists = (counts.conflict_review_exists || 0) + 1; continue; }
          const { error } = await w("zodex_delivery_reviews").insert({
            kind: "sync_conflict", conflict_id: c.id, order_id: c.order_id, bill_no: c.manual_bill_no || c.incoming_bill_no,
            status: "pending", reasons: ["waybill_sync_conflict:" + c.source], order_number: c.orders?.order_number ?? null,
            customer_name: c.orders?.customers?.name ?? null, moderator_name: c.orders?.moderator ?? null,
            original_amount: c.orders?.total ?? null, source: "sync-zodex-api-status:confirm_backlog",
          });
          if (error) throw new Error("conflict review insert: " + error.message);
          counts.conflict_review_inserted = (counts.conflict_review_inserted || 0) + 1;
        }
      }
      stats.backlog = counts; stats.backlog_list = list.slice(0, 300);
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
          try {
            await persistWaybillStatus(sb, {
              bill_no: bill, shipper_id: 215, status_id: code,
              status_ar: r.name_ar ?? null, status_en: r.name_en ?? null, source: "api",
              event_at: nowIso(),
            });
          } catch { /* tracking persist is additive */ }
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

  const apiOk = ["success", "partial", "skipped", "rate_limited"].includes(finalStatus);
  await recordSyncHealth(sb, "official_api", apiOk && finalStatus !== "rate_limited", errorMessage, apiOk ? null : finalStatus);

  return reply({ success: ["success", "partial", "skipped", "rate_limited"].includes(finalStatus), status: finalStatus, run_id: run.id, error: errorMessage, stats }, finalStatus === "auth_failed" ? 502 : 200);
});
