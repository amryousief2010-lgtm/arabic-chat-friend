// Edge Function: sync-zodex-collections
//
// Hourly unattended «delivered AND remitted by Zodex ⇒ collected» marking.
//
// Why this exists (28 Nov 2026): sync-zodex-deliveries scrapes users.php?action=showBalance,
// but the Zodex account we log in with is a *shipper* account without permission for that
// page ("ليس لديك صلاحية لمشاهدة تلك الصفحة"), so it has parsed 0 rows and marked nothing.
// The shipments listing (shippings.php, already read every 5 minutes by
// sync-zodex-shipments) DOES carry what we need per waybill: the shipment status
// («تسليم ناجح») and the closed supply-invoice number («نعام العاصمة-<n>»).
//
// Rule (same one the old function used: "delivered on a closed invoice"):
//   Zodex status == تسليم ناجح  AND  an invoice number is present
//   ⇒ the linked order (by shipping_bill_no) becomes delivered + collected.
// A delivered waybill WITHOUT an invoice is NOT marked: Zodex has not paid us yet,
// and that is exactly the «زودكس المستحق» figure the assistant reports.
//
// Zodex stays READ-ONLY: GET pages only (plus the login POST). Writes go to coceg
// tables only: orders (status/collection fields, same as the in-app sheet upload) and
// one zodex_sync_runs row per run. No notifications, no missing-order rows, no
// auto-linking (sync-zodex-shipments owns linking).
//
// Auth: x-zodex-cron-secret (pg_cron, Vault zodex_cron_secret) OR service-role JWT OR a
// verified user with a finance/warehouse role. Gateway JWT check is off (config.toml).
//
// Body: { lookback_days?: 30, max_pages?: 30, dry_run?: false }

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  dedupeByBill,
  rowInWindow,
  shouldStopPaging,
  type SyncWindow,
} from "../_shared/zodexSync.ts";
import {
  decideCollection,
  type OrderForCollection,
  parseCollectionRows,
  STATUS_DELIVERED,
  type CollectionRow,
} from "../_shared/zodexCollections.ts";
import {
  isAuthResponse,
  isServiceRoleBearer,
  isZodexCronSecret,
  requireVerifiedUser,
  userHasAnyRole,
} from "../_shared/require-user.ts";

const ZODEX_BASE = "https://zodex-eg.com/admin-area";
const ITEMS_PER_PAGE = 50;
const DEFAULT_LOOKBACK_DAYS = 30;
const DEFAULT_MAX_PAGES = 30;
const MAX_PAGES_CEILING = 100;
const TIME_BUDGET_MS = 110_000;
const SCHEDULE_RUNNING_LOCK_MINUTES = 5;
const ORDER_CHUNK = 150;

/** Roles that may trigger a manual run (it writes collection status). */
const COLLECTIONS_ALLOWED_ROLES = [
  "general_manager",
  "executive_manager",
  "warehouse_supervisor",
  "agouza_warehouse_keeper",
  "financial_manager",
  "accountant",
] as const;

// ---------- Zodex client (read-only) ----------

class ZodexClient {
  private cookies = new Map<string, string>();
  private cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  private captureCookies(res: Response) {
    const list: string[] = (res.headers as any).getSetCookie?.() ??
      (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")!] : []);
    for (const line of list) {
      const m = line.match(/^\s*([^=;]+)=([^;]*)/);
      if (m) this.cookies.set(m[1].trim(), m[2].trim());
    }
  }
  async login(email: string, password: string) {
    const g = await fetch(`${ZODEX_BASE}/login.php`, { headers: { "User-Agent": "Mozilla/5.0" }, redirect: "manual" });
    this.captureCookies(g); await g.text();
    const body = new URLSearchParams({ email, password, location: "", authorize: "1", "remember-me": "1" });
    const p = await fetch(`${ZODEX_BASE}/login.php`, {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: this.cookieHeader(),
      },
      body, redirect: "manual",
    });
    this.captureCookies(p); await p.text();
    const idx = await this.get("/index.php");
    if (idx.includes('id="email"') && idx.includes('id="password"')) {
      throw new Error("Zodex login failed - still on login page");
    }
  }
  async get(path: string, params?: Record<string, string | number>) {
    const url = new URL(`${ZODEX_BASE}${path}`);
    if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
    const r = await fetch(url.toString(), { headers: { "User-Agent": "Mozilla/5.0", Cookie: this.cookieHeader() } });
    this.captureCookies(r);
    return await r.text();
  }
}

function normalizeBillNo(s: string | null | undefined): string {
  return String(s || "").trim().toUpperCase().replace(/\s+/g, "");
}

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// ---------- handler ----------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  let triggerSource = "manual";
  let triggeredBy: string | null = null;
  if (await isZodexCronSecret(req) || isServiceRoleBearer(req)) {
    triggerSource = "schedule";
  } else {
    const verified = await requireVerifiedUser(req, corsHeaders, supabase);
    if (isAuthResponse(verified)) return verified;
    const allowed = await userHasAnyRole(supabase, verified.user.id, COLLECTIONS_ALLOWED_ROLES);
    if (!allowed) return json({ error: "Forbidden" }, 403);
    triggeredBy = verified.user.id;
  }

  let body: any = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const lookbackDays = Math.min(120, Math.max(1, Number(body.lookback_days) || DEFAULT_LOOKBACK_DAYS));
  const maxPages = Math.min(MAX_PAGES_CEILING, Math.max(1, Number(body.max_pages) || DEFAULT_MAX_PAGES));
  const dryRun = body.dry_run === true;

  // Overlapping scrapes waste Zodex logins; only the unattended path yields.
  if (triggerSource === "schedule") {
    const { data: running } = await supabase.from("zodex_sync_runs")
      .select("id").eq("status", "running")
      .gte("started_at", new Date(Date.now() - SCHEDULE_RUNNING_LOCK_MINUTES * 60_000).toISOString())
      .limit(1).maybeSingle();
    if (running) return json({ success: true, skipped: true, reason: "already_running" });
  }

  const cycleStart = new Date().toISOString();
  const win: SyncWindow = {
    mode: "quick",
    from: new Date(Date.now() - lookbackDays * 86400_000).toISOString(),
    to: cycleStart,
    first_run: false,
  };

  const { data: run } = await supabase.from("zodex_sync_runs").insert({
    trigger_source: triggerSource,
    triggered_by: triggeredBy,
    status: "running",
    sync_mode: "quick",
    window_from: win.from,
    window_to: win.to,
  }).select().single();

  const stats = {
    scope: "collections",
    dry_run: dryRun,
    lookback_days: lookbackDays,
    pages_fetched: 0,
    pagination_complete: false,
    rows_read: 0,
    delivered_rows: 0,
    delivered_with_invoice: 0,
    delivered_no_invoice: 0,
    orders_found: 0,
    not_linked: 0,
    would_mark_collected: 0,
    marked_collected: 0,
    newly_delivered: 0,
    marked_value: 0,
    already_collected: 0,
    skipped_cancelled: 0,
    skipped_returned: 0,
    skipped_manual_waybill: 0,
    not_applied: 0,
    amount_mismatch: 0,
    update_errors: 0,
  };
  const errors: string[] = [];
  let runClosed = false;
  const startedMs = Date.now();

  try {
    const client = new ZodexClient();
    let loginErr: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await client.login(Deno.env.get("ZODEX_USERNAME")!, Deno.env.get("ZODEX_PASSWORD")!);
        loginErr = null;
        break;
      } catch (e) {
        loginErr = e;
        if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 4000));
      }
    }
    if (loginErr) throw loginErr;

    // shippings.php lists newest first and ignores its own date filter, so page until
    // two consecutive pages are entirely older than the window start.
    const fetched: CollectionRow[] = [];
    let grace = 2;
    for (let page = 1; page <= maxPages; page++) {
      if (Date.now() - startedMs > TIME_BUDGET_MS) { errors.push(`time_budget: stopped before page ${page}`); break; }
      const html = await client.get("/shippings.php", { items: ITEMS_PER_PAGE, page });
      const rows = parseCollectionRows(html);
      stats.pages_fetched++;
      if (!rows.length) { stats.pagination_complete = true; break; }
      fetched.push(...rows.filter((r) => rowInWindow(r, win)));
      if (rows.length < ITEMS_PER_PAGE / 2) { stats.pagination_complete = true; break; }
      const s = shouldStopPaging(rows, win, grace);
      grace = s.gracePagesLeft;
      if (s.stop) { stats.pagination_complete = true; break; }
    }
    if (!stats.pagination_complete && !errors.some((e) => e.startsWith("time_budget"))) {
      errors.push("page_budget: window start not reached");
    }
    const all = dedupeByBill(fetched);
    stats.rows_read = all.length;

    const delivered = all.filter((r) => r.status === STATUS_DELIVERED);
    stats.delivered_rows = delivered.length;
    const candidates = delivered.filter((r) => !!r.invoice_no);
    stats.delivered_with_invoice = candidates.length;
    stats.delivered_no_invoice = delivered.length - candidates.length;

    // Load linked orders by waybill (one query per chunk, not per row).
    const byBill = new Map<string, OrderForCollection>();
    const bills = candidates.map((r) => r.bill_no);
    for (let i = 0; i < bills.length; i += ORDER_CHUNK) {
      const { data, error } = await supabase.from("orders")
        .select("id, shipping_bill_no, shipping_bill_source, status, collection_status, total, total_at_delivery, delivered_at")
        .in("shipping_bill_no", bills.slice(i, i + ORDER_CHUNK));
      if (error) { errors.push(`orders_lookup: ${error.message}`); continue; }
      for (const o of (data || []) as any[]) byBill.set(normalizeBillNo(o.shipping_bill_no), o);
    }

    const nowIso = new Date().toISOString();
    for (const row of candidates) {
      if (Date.now() - startedMs > TIME_BUDGET_MS) { errors.push("time_budget: stopped marking early"); break; }
      const order = byBill.get(row.bill_no);
      if (!order) { stats.not_linked++; continue; }
      stats.orders_found++;
      const d = decideCollection(row, order, nowIso);
      if (d.action === "skip") {
        if (d.reason === "already_collected") stats.already_collected++;
        else if (d.reason === "cancelled") stats.skipped_cancelled++;
        else if (d.reason === "order_returned") stats.skipped_returned++;
        else if (d.reason === "manual_waybill") stats.skipped_manual_waybill++;
        else stats.amount_mismatch++;
        continue;
      }
      stats.would_mark_collected++;
      if (dryRun) continue;
      // One order per statement (the bulk-delivery cap trigger is exempt for service_role anyway).
      const { data: after, error } = await supabase.from("orders").update(d.patch).eq("id", order.id)
        .select("collection_status").maybeSingle();
      if (error) { stats.update_errors++; errors.push(`update ${row.bill_no}: ${error.message}`.slice(0, 160)); continue; }
      // A DB guard can silently discard the change: count it honestly instead of "marked".
      if ((after as any)?.collection_status !== "collected") { stats.not_applied++; continue; }
      stats.marked_collected++;
      if (d.flips_delivered) stats.newly_delivered++;
      stats.marked_value += Number(order.total || 0);
    }

    const complete = errors.length === 0 && stats.pagination_complete;
    runClosed = true;
    await supabase.from("zodex_sync_runs").update({
      status: complete ? "success" : "completed_with_errors",
      finished_at: new Date().toISOString(),
      summary: { ...stats, errors },
      total_rows: stats.rows_read,
      delivered_matched: stats.marked_collected,
      pages_fetched: stats.pages_fetched,
      orders_compared: stats.orders_found,
      error_message: errors.length ? errors.join(" | ").slice(0, 2000) : null,
    }).eq("id", run!.id);

    return json({ ok: true, run_id: run!.id, complete, ...stats, errors });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    runClosed = true;
    await supabase.from("zodex_sync_runs").update({
      status: "failed", finished_at: new Date().toISOString(),
      error_message: msg.slice(0, 2000), summary: { ...stats, errors },
    }).eq("id", run!.id);
    return json({ ok: false, error: msg, ...stats }, 500);
  } finally {
    if (!runClosed && run?.id) {
      try {
        await supabase.from("zodex_sync_runs").update({
          status: "failed", finished_at: new Date().toISOString(),
          error_message: "collections run ended without closing (finally guard)",
        }).eq("id", run.id).eq("status", "running");
      } catch (_e) { /* best effort */ }
    }
  }
});
