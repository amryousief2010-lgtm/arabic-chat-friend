// Edge Function: sync-zodex-shipments
// Scrapes Zodex's "كافة الشحنات" (shippings.php) page which lists every waybill
// (including newly-registered pickups that aren't delivered yet), and links the
// bill number (ZX...) to matching local orders by customer phone.
// Complements sync-zodex-deliveries (which only sees closed/delivered rows).
//
// Automatic path: pg_cron job `sync-zodex-awb-auto` (every 5 minutes, quick)
// POSTs here with header `x-zodex-cron-secret` matching env ZODEX_CRON_SECRET
// (Vault `zodex_cron_secret`). Weekly full review is a separate cron
// (`sync-zodex-awb-weekly-full`). Manual path: Zodex Review «مزامنة الآن»
// still uses the logged-in user JWT + ops role check.
//
// Gateway: verify_jwt=false on THIS function only so pg_net can call without
// a service_role JWT. Auth is enforced in-function (cron secret OR user JWT).
//
// Portal credentials (never hardcoded, never logged). Env first, then Vault:
//   ZODEX_USERNAME / zodex_portal_username
//   ZODEX_PASSWORD / zodex_portal_password
//   ZODEX_PORTAL_SESSION / zodex_portal_session  — optional PHPSESSID
// Every portal row is filtered to shipper نعام العاصمة id 215.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  AGOUZA_WAREHOUSE_ID,
  amountMatchesZodex,
  collectAwbCandidates,
  dedupeByBill,
  indexAwbCandidate,
  isAutoLinkCandidate,
  pickAutoLinkWinner,
  parseZodexDate,
  phoneIndexKeys,
  pickAwbLinkWinner,
  filterAwbCandidatesByMonth,
  resolveScheduledMode,
  resolveWindow,
  rowInWindow,
  shouldStopPaging,
  type SyncMode,
  type SyncWindow,
} from "../_shared/zodexSync.ts";
import {
  MODERATOR_LINK_REASON,
  normalizeArabicName,
  COMPETING_REASON,
  LEGACY_EMPTY_MODERATOR_REASON,
  findCompetingWaybills,
  isEmptyModeratorText,
  moderatorsInZodexText,
  orderModeratorId,
  type CompetingInput,
  pickModeratorLinkWinner,
  type ModeratorRef,
} from "../_shared/zodexModeratorLink.ts";
import {
  isAuthResponse,
  isServiceRoleBearer,
  isZodexCronSecret,
  requireVerifiedUser,
  userHasAnyRole,
  ZODEX_SYNC_ALLOWED_ROLES,
} from "../_shared/require-user.ts";
import { ZodexPortalClient, loginErrorPayload, ZODEX_PORTAL_PASSWORD_ENV, ZODEX_PORTAL_USERNAME_ENV } from "../_shared/zodexPortalLogin.ts";
import {
  belongsToShipper215,
  extractShipperHintFromText,
  filterShipper215Rows,
  ZODEX_SHIPPER_215_QUERY,
  ZODEX_SHIPPER_ID,
} from "../_shared/zodexShipperFilter.ts";
import { persistWaybillStatus, recordSyncHealth } from "../_shared/zodexStatusApply.ts";
import { mapStatusCode } from "../_shared/zodexApiStatus.ts";
import { SHIPPING_BACKFILL_FROM, backfillWindowNeeded } from "../_shared/shippingLiveSync.ts";

const ITEMS_PER_PAGE = 50;
// Hard safety ceiling on pages; the real stop condition is the time window.
const MAX_PAGES_CEILING = 20;
const DEFAULT_MAX_PAGES = 8;
/** Schedule overlap lock. A real waybill run finishes in seconds; 5 min is plenty. */
export const RUNNING_LOCK_MINUTES = 5;
const LOOKBACK_DAYS_FOR_ORDER_MATCH = 14;
/**
 * Waybill ↔ order rule. "moderator" (default, Amr 14 Dec 2026): phone (phone/phone2) AND the
 * moderator named in Zodex «رقم الطلب» must match the order's moderator; amount ignored.
 * "legacy" = previous phone + amount rule; rollback switch via the edge secret ZODEX_LINK_RULE=legacy.
 */
const LINK_RULE: "moderator" | "legacy" =
  (Deno.env.get("ZODEX_LINK_RULE") || "").trim().toLowerCase() === "legacy" ? "legacy" : "moderator";

function stripDigits(s: string): string {
  return String(s || "").replace(/[\d\u0660-\u0669+()\-]/g, " ").replace(/\s+/g, " ").trim();
}

async function phoneHash(p: string): Promise<string> {
  const last9 = String(p).replace(/[^\d]/g, "").slice(-9);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(last9));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
// Main warehouse system took over on 2026-07-01 (Cairo). Only match orders
// created on/after this date; earlier orders were handled by the old system.
const MAIN_WAREHOUSE_START_DATE = "2026-06-30T22:00:00.000Z"; // 2026-07-01 00:00 Cairo


function normalizePhone(s: string | null | undefined): string {
  if (!s) return "";
  const digits = String(s).replace(/[^\d]/g, "");
  return digits.replace(/^0020|^\+20|^20/, "0").slice(-11);
}

function normalizeBillNo(s: string | null | undefined): string {
  return String(s || "").trim().toUpperCase().replace(/\s+/g, "");
}

class ZodexClient extends ZodexPortalClient {}

interface ShipRow {
  bill_no: string;
  phones: string[];
  cod: number;
  status: string;
  receiver: string;
  /** Column «التاريخ» → bill creation date (ISO). */
  created_at: string | null;
  /** Column «اخر تغيير بالحالة» → last modification (ISO), used as updated_at. */
  updated_at: string | null;
  /** Column «رقم الطلب»: staff write the moderator's name here (may carry her phone). "" when the column is not found. */
  moderator_text: string;
  shipper_id: number | null;
  shipper_name: string;
  /** Delivery-confirmation snapshot (2026-12-14): header-located cells, "" / null when the header shift did not validate. */
  snap?: { cod: number | null; product_text: string; service_type: string; task_type: string; status_text: string; payment_status: string };
}


function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

// Lightweight regex-based parser. The previous implementation used deno_dom's
// WASM DOMParser which blew the edge function CPU budget on large pages
// (WORKER_RESOURCE_LIMIT). Regex scanning is ~100x cheaper here.
function parseShippingRows(html: string, dbg?: any): ShipRow[] {
  const rows: ShipRow[] = [];
  const seen = new Set<string>();

  // «رقم الطلب» column: located from the table header. Live shippings.php rows have ONE td
  // fewer than the header has th (the hidden «منطقة الراسل الفرعى» column has no cell), and some
  // rows carry an extra trailing cell, so the index is NOT taken by position alone: for each row
  // we try a left shift of 1, 0, 2 and accept the first where the «مبلغ التحصيل» cell is numeric
  // and the «موبايل 1» cell is a pure phone. No shift validates → moderator_text "" (never guess).
  const norm = (t: string) => normalizeArabicName(t);
  const headerRows: string[][] = [];
  for (const hr of html.split(/<tr[\s>]/i)) {
    if (!/<th[\s>]/i.test(hr)) continue;
    const ths: string[] = [];
    const thRe = /<th[^>]*>([\s\S]*?)<\/th>/gi;
    let hm: RegExpExecArray | null;
    while ((hm = thRe.exec(hr)) !== null) ths.push(stripTags(hm[1]));
    if (ths.length) headerRows.push(ths);
  }
  const hdr = headerRows.find((h) => h.some((t) => norm(t) === norm("رقم الطلب"))) ?? null;
  const hOrder = hdr ? hdr.findIndex((t) => norm(t) === norm("رقم الطلب")) : -1;
  const hCod = hdr ? hdr.findIndex((t) => norm(t) === norm("مبلغ التحصيل")) : -1;
  const hPhone1 = hdr ? hdr.findIndex((t) => norm(t) === norm("موبايل 1") || /^موبايل\s*1$/.test(t.trim())) : -1;
  const hIdx = (name: string) => (hdr ? hdr.findIndex((t) => norm(t) === norm(name)) : -1);
  const hProduct = hIdx("اسم المنتج"), hService = hIdx("نوع الخدمة"), hTask = hIdx("نوع التاسك");
  const hShipStatus = hIdx("حالة الشحنة"), hPay = hIdx("Payment Status");
  if (dbg) {
    dbg.headers = hdr ?? headerRows[0] ?? [];
    dbg.header_idx = { order_no: hOrder, cod: hCod, phone1: hPhone1 };
  }

  const chunks = html.split(/<tr[\s>]/i);
  let candidateTrs = 0;
  for (const chunk of chunks) {
    if (!/ZX\d+/.test(chunk)) continue;
    const cells: string[] = [];
    const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let m: RegExpExecArray | null;
    while ((m = tdRe.exec(chunk)) !== null) {
      cells.push(stripTags(m[1]));
      if (cells.length > 40) break;
    }
    if (!cells.length) continue;

    let bill = "";
    for (const c of cells) {
      const bm = c.match(/ZX\d+/);
      if (bm) { bill = normalizeBillNo(bm[0]); break; }
    }
    if (!bill) continue;
    candidateTrs++;
    if (seen.has(bill)) continue;
    seen.add(bill);

    // Only pure-phone cells (موبايل 1 / موبايل 2), never "name + phone" cells.
    const phoneSet = new Set<string>();
    for (const c of cells) {
      if (!c) continue;
      if (!/^[\d\s+()\-]{10,20}$/.test(c)) continue;
      const compact = c.replace(/[^\d]/g, "");
      if (/^01\d{9}$/.test(compact)) phoneSet.add(compact);
    }

    let cod = 0;
    for (const c of cells) {
      if (/^\d{2,7}(\.\d+)?$/.test(c)) {
        const n = parseFloat(c);
        if (n > cod) cod = n;
      }
    }

    let status = "";
    for (const c of cells) {
      if (c.length > 60) continue;
      if (/طلب بيك أب|بيك اب|جاري التوصيل|تسليم|مرتجع|مؤجل|ملغى|رفض|الغاء/.test(c)) {
        status = c; break;
      }
    }
    let receiver = "";
    for (const c of cells) {
      if (c.length >= 2 && c.length <= 30 && /[\u0600-\u06FF]/.test(c) && !/\d/.test(c)) {
        receiver = c; break;
      }
    }

    // Dates: the first date-looking cell is «التاريخ» (creation); the last one
    // is the most recent change («اخر تغيير بالحالة» / «موعد التأجيل»).
    const dates: string[] = [];
    for (const c of cells) {
      const iso = parseZodexDate(c);
      if (iso) dates.push(iso);
    }
    const createdAt = dates.length ? dates[0] : null;
    let updatedAt: string | null = null;
    for (const d of dates) {
      if (!updatedAt || new Date(d).getTime() > new Date(updatedAt).getTime()) updatedAt = d;
    }

    let oIdx: number | undefined;
    if (hdr && hOrder >= 0 && hCod >= 0 && hPhone1 >= 0) {
      for (const shift of [1, 0, 2]) {
        const cc = cells[hCod - shift];
        const pc = cells[hPhone1 - shift];
        if (cc !== undefined && pc !== undefined && /^\d{1,7}(\.\d+)?$/.test(cc) && /^[\d\s+()\-]{10,20}$/.test(pc) && cells[hOrder - shift] !== undefined) {
          oIdx = hOrder - shift;
          break;
        }
      }
    }
    const moderatorText = oIdx !== undefined ? (cells[oIdx] || "") : "";
    let snap: ShipRow["snap"] = undefined;
    if (oIdx !== undefined) {
      const shift = hOrder - oIdx;
      const at = (h: number) => (h >= 0 && cells[h - shift] !== undefined ? String(cells[h - shift]).slice(0, 300) : "");
      const codCell = at(hCod);
      snap = {
        cod: /^\d{1,7}(\.\d+)?$/.test(codCell) ? parseFloat(codCell) : null,
        product_text: at(hProduct), service_type: at(hService), task_type: at(hTask), status_text: at(hShipStatus), payment_status: at(hPay),
      };
    }
    if (dbg) {
      dbg.rows_total = (dbg.rows_total || 0) + 1;
      if (oIdx === undefined) dbg.rows_without_order_no_col = (dbg.rows_without_order_no_col || 0) + 1;
      dbg.td_lens = dbg.td_lens || {};
      if (oIdx !== undefined) { dbg.shifts = dbg.shifts || {}; const k = String(hOrder - oIdx); dbg.shifts[k] = (dbg.shifts[k] || 0) + 1; }
      dbg.td_lens[cells.length] = (dbg.td_lens[cells.length] || 0) + 1;
      dbg.samples = dbg.samples || {};
      const sl = (dbg.samples[cells.length] = dbg.samples[cells.length] || []);
      if (sl.length < 3) sl.push(cells.map((c) => c.replace(/\d{7,}/g, "#").slice(0, 60)));
    }

    const hint = extractShipperHintFromText(cells.join(" "));
    rows.push({
      bill_no: bill,
      phones: [...phoneSet],
      cod,
      status,
      receiver,
      created_at: createdAt,
      updated_at: updatedAt,
      moderator_text: moderatorText,
      shipper_id: hint.shipper_id != null ? Number(hint.shipper_id) : null,
      shipper_name: hint.shipper_name || "",
      snap,
    });

  }
  if (dbg) dbg.candidate_trs = candidateTrs;

  return rows;
}





Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // In-app callers use supabase.functions.invoke (user JWT + ops role).
  // Scheduled jobs send x-zodex-cron-secret (preferred) or a service-role JWT.
  // The public anon/publishable key is never treated as a cron trigger.
  let triggerSource = "manual";
  let triggeredBy: string | null = null;
  if (await isZodexCronSecret(req) || isServiceRoleBearer(req)) {
    triggerSource = "schedule";
  } else {
    const verified = await requireVerifiedUser(req, corsHeaders, supabase);
    if (isAuthResponse(verified)) return verified;
    const allowed = await userHasAnyRole(supabase, verified.user.id, ZODEX_SYNC_ALLOWED_ROLES);
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    triggeredBy = verified.user.id;
  }

  // Scrape pull stays off. The Zodex API cannot list shipments, and portal login
  // has been captcha-blocked since 2026-12-20. Do not attempt login or record a failure.
  const { data: pullFlag } = await supabase
    .from("shipping_sync_state")
    .select("scrape_pull_enabled")
    .eq("id", true)
    .maybeSingle();
  const rehearsal = String(Deno.env.get("SUPABASE_URL") || "").includes("dnhmilojeuvmjazoqlzi");
  if (rehearsal || (pullFlag as { scrape_pull_enabled?: boolean } | null)?.scrape_pull_enabled !== true) {
    return new Response(JSON.stringify({
      success: true,
      skipped: true,
      reason: "scrape_pull_disabled",
      message: "سحب زودكس متوقف — الإدخال يدوي",
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  // Overlapping scrapes waste Zodex logins and can hit WORKER_RESOURCE_LIMIT.
  if (triggerSource === "schedule") {
    const { data: running } = await supabase.from("zodex_sync_runs")
      .select("id")
      .eq("status", "running")
      // 5 min (was 20): a manual run that was killed mid-way must not block the schedule.
      .gte("started_at", new Date(Date.now() - RUNNING_LOCK_MINUTES * 60_000).toISOString())
      .limit(1)
      .maybeSingle();
    if (running) {
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "already_running" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  let body: any = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const requestedMode: SyncMode = body.mode === "full" ? "full" : "quick";
  const fullDays = Number(body.full_days) || undefined;

  // Timestamp of the cycle START — becomes the new "last successful sync" on
  // full success, so rows created while the sync runs are never skipped.
  const cycleStart = new Date().toISOString();

  const { data: syncState } = await supabase
    .from("zodex_sync_state")
    .select("last_successful_zodex_sync_at, last_full_review_at")
    .eq("id", true)
    .maybeSingle();

  const effectiveMode = resolveScheduledMode({
    requestedMode,
    triggerSource,
    lastFullReviewAt: (syncState as any)?.last_full_review_at || null,
    now: cycleStart,
  });
  const maxPages = Math.min(
    MAX_PAGES_CEILING,
    Math.max(1, Number(body.max_pages) || (effectiveMode === "full" ? MAX_PAGES_CEILING : DEFAULT_MAX_PAGES)),
  );

  const win: SyncWindow = resolveWindow({
    mode: effectiveMode,
    lastSuccessAt: (syncState as any)?.last_successful_zodex_sync_at || null,
    cycleStart,
    fullDays,
    scheduledQuick: triggerSource === "schedule" && requestedMode === "quick",
  });
  const { data: shippingState } = await supabase
    .from("shipping_sync_state")
    .select("backfill_completed_at, backfill_from")
    .eq("id", true)
    .maybeSingle();
  // dry_run: log in, read and DECIDE, but write nothing (no run row, no link, no audit, no state).
  const dryRun = body.dry_run === true;

  const { data: run } = dryRun ? { data: { id: null as any } } : await supabase.from("zodex_sync_runs").insert({
    trigger_source: triggerSource,
    triggered_by: triggeredBy,
    status: "running",
    sync_mode: win.mode,
    window_from: win.from,
    window_to: win.to,
  }).select().single();


  const stats: Record<string, any> = {
    scope: "shippings",
    sync_mode: win.mode,
    first_run: win.first_run,
    window_from: win.from,
    window_to: win.to,
    previous_success_at: (syncState as any)?.last_successful_zodex_sync_at || null,
    pages_fetched: 0,
    pagination_complete: false,
    bills_fetched: 0,
    orders_compared: 0,
    total_rows: 0,
    linked: 0,
    already_linked: 0,
    no_phone_in_row: 0,
    no_matching_order: 0,
    ambiguous_skipped: 0,
    unresolved: 0,
    linked_examples: [] as any[],
    link_failures: [] as any[],
    retries: 0,
    link_rule: LINK_RULE,
    dry_run: dryRun,
    moderator_failures: {} as Record<string, number>,
    moderator_names_unmatched: {} as Record<string, number>,
    linked_amount_differs: 0,
  };

  const errors: string[] = [];

  // Retry helper with exponential backoff (max 3 attempts)
  async function withRetry<T>(label: string, fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
    let lastErr: any;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (e: any) {
        lastErr = e;
        if (attempt >= maxAttempts) break;
        stats.retries++;
        const backoff = attempt === 1 ? 5000 : attempt === 2 ? 15000 : 45000;
        console.warn(`[zodex] retry ${attempt}/${maxAttempts} for ${label}: ${e?.message || e}`);
        await new Promise((r) => setTimeout(r, backoff));
      }
    }
    throw lastErr;
  }

  try {
    const client = new ZodexClient();
    await withRetry("login", () => client.loginFromEnv(supabase));
    stats.portal_user_env = ZODEX_PORTAL_USERNAME_ENV;
    stats.portal_password_env = ZODEX_PORTAL_PASSWORD_ENV;
    stats.shipper_id = ZODEX_SHIPPER_ID;

    // ---- INCREMENTAL FETCH ----
    // shippings.php ignores its from/to parameters (verified), and lists rows
    // newest-first. So we page through until rows fall before the window start,
    // tolerating 2 "grace" pages of out-of-order rows before stopping.
    const fetched: ShipRow[] = [];
    let pagesFetched = 0;
    let paginationComplete = false;
    let sawOlderThanWindow = false;
    const parseDbg: any = {};
    let gracePagesLeft = 2;
    for (let page = 1; page <= maxPages; page++) {
      const html = await withRetry(`page ${page}`, () =>
        client.get("/shippings.php", { items: ITEMS_PER_PAGE, page, ...ZODEX_SHIPPER_215_QUERY })
      );
      const parsed = parseShippingRows(html, parseDbg);
      const pageHasForeignShipper = /shipper|الراسل|client_id/i.test(html) && !html.includes("نعام العاصمة") && /ZX\d+/.test(html);
      const filtered = filterShipper215Rows(parsed, { requireHint: pageHasForeignShipper });
      const rows = filtered.kept.filter((r) => belongsToShipper215(r, { requireHint: false }));
      stats.discarded_not_215 = (stats.discarded_not_215 || 0) + filtered.discarded + (parsed.length - filtered.kept.length - filtered.discarded);
      pagesFetched++;
      if (!rows.length) { paginationComplete = true; break; }
      fetched.push(...rows.filter((r) => rowInWindow(r, win)));
      if (rows.length < ITEMS_PER_PAGE / 2) { paginationComplete = true; break; } // last page
      if (rows.some((r) => !rowInWindow(r, win))) sawOlderThanWindow = true;
      const s = shouldStopPaging(rows, win, gracePagesLeft);
      gracePagesLeft = s.gracePagesLeft;
      if (s.stop) { paginationComplete = true; break; }
    }
    // A quick run that already read rows OLDER than its window has seen everything inside it,
    // even if the page cap ended the loop before the 2 grace pages: that is a complete cycle
    // (otherwise the timestamp is never saved and every run falls back to a wide scrape).
    if (!paginationComplete && sawOlderThanWindow && win.mode === "quick") paginationComplete = true;
    stats.moderator_column = { headers: parseDbg.headers ?? [], rows_total: parseDbg.rows_total ?? 0, rows_without_column: parseDbg.rows_without_order_no_col ?? 0, shifts: parseDbg.shifts ?? {}, header_idx: parseDbg.header_idx ?? null, td_lens: parseDbg.td_lens ?? {} };
    // Idempotency: one row per waybill, freshest wins (48h overlap re-reads rows).
    const allRows: ShipRow[] = dedupeByBill(fetched).filter((r) => belongsToShipper215(r));

    stats.total_rows = allRows.length;

    // Shipping pull uses the same fetched rows. Linking window stays unchanged.
    // One-time backfill from 2026-12-30 00:00 Riyadh may page further without linking those extra rows.
    const shippingFetched: ShipRow[] = [...allRows];
    const backfillFrom = String((shippingState as any)?.backfill_from || SHIPPING_BACKFILL_FROM);
    const needBackfillPages = !dryRun && backfillWindowNeeded({
      backfillCompletedAt: (shippingState as any)?.backfill_completed_at || null,
      scrapeFrom: win.from,
    });
    if (needBackfillPages) {
      const backfillWin: SyncWindow = { mode: "full", from: backfillFrom, to: win.to, first_run: false };
      let extraGrace = 2;
      for (let page = pagesFetched + 1; page <= MAX_PAGES_CEILING; page++) {
        const html = await withRetry(`shipping-backfill page ${page}`, () =>
          client.get("/shippings.php", { items: ITEMS_PER_PAGE, page, ...ZODEX_SHIPPER_215_QUERY })
        );
        const parsed = parseShippingRows(html);
        const filtered = filterShipper215Rows(parsed, { requireHint: false });
        const rows = filtered.kept.filter((r) => belongsToShipper215(r, { requireHint: false }));
        pagesFetched++;
        if (!rows.length) break;
        shippingFetched.push(...rows.filter((r) => rowInWindow(r, backfillWin)));
        const s = shouldStopPaging(rows, backfillWin, extraGrace);
        extraGrace = s.gracePagesLeft;
        if (s.stop) break;
      }
    } else if (!dryRun && !(shippingState as any)?.backfill_completed_at) {
      shippingFetched.push(...fetched.filter((r) => {
        const d = r.created_at || r.updated_at;
        return !d || new Date(d).getTime() >= new Date(backfillFrom).getTime();
      }));
    }
    const shippingRows: ShipRow[] = dedupeByBill(shippingFetched).filter((r) => belongsToShipper215(r));

    if (!dryRun) {
      let pulled = 0;
      let mirrored = 0;
      let shippingError: string | null = null;
      for (const r of shippingRows) {
        const code = mapStatusCode(r.snap?.status_text || r.status);
        try {
          const { data: up, error: upErr } = await supabase.rpc("shipping_upsert_from_zodex", {
            p_row: {
              waybill: r.bill_no,
              recipient_name: r.receiver || null,
              phone1: r.phones?.[0] || null,
              phone2: r.phones?.[1] || null,
              status_code: code,
              cod: r.snap?.cod ?? r.cod,
              product_text: r.snap?.product_text || null,
              moderator: r.moderator_text || null,
              created_at: r.created_at,
            },
          });
          if (upErr) shippingError = upErr.message;
          else if ((up as any)?.created) pulled++;
        } catch (e) {
          shippingError = e instanceof Error ? e.message : String(e);
        }
      }
      for (const r of allRows) {
        try {
          const code = mapStatusCode(r.snap?.status_text || r.status);
          await persistWaybillStatus(supabase, {
            bill_no: r.bill_no, shipper_id: 215, status_id: code,
            status_ar: r.snap?.status_text || r.status, source: "portal",
            actual_cod: r.snap?.cod ?? r.cod, event_at: r.updated_at || r.created_at || cycleStart,
          });
        } catch { /* status persist is additive; linking continues */ }
      }
      if (!(shippingState as any)?.backfill_completed_at) {
        try {
          const { data: bf, error: bfErr } = await supabase.rpc("shipping_backfill_live", { p_from: backfillFrom });
          if (bfErr) shippingError = bfErr.message;
          else {
            mirrored += Number((bf as any)?.mirrored || 0);
            pulled += Number((bf as any)?.pulled || 0);
          }
        } catch (e) {
          shippingError = e instanceof Error ? e.message : String(e);
        }
      }
      stats.shipping_pulled = pulled;
      stats.shipping_mirrored = mirrored;
      try {
        await supabase.rpc("shipping_record_sync_state", {
          p_ok: !shippingError,
          p_mirrored: mirrored,
          p_pulled: pulled,
          p_error: shippingError,
          p_backfill_done: !(shippingState as any)?.backfill_completed_at && !shippingError,
        });
      } catch { /* indicator must not break the scrape */ }
    }

    // Delivery-confirmation snapshot (2026-12-14): store COD / product text / service type per waybill. Read-only for
    // linking (nothing below uses it); non-fatal; never in dry runs.
    if (!dryRun) {
      const snapRows = allRows.filter((r) => r.snap).map((r) => ({
        bill_no: r.bill_no, cod: r.snap!.cod, status_text: r.snap!.status_text || r.status, product_text: r.snap!.product_text,
        service_type: r.snap!.service_type, task_type: r.snap!.task_type, payment_status: r.snap!.payment_status, moderator_text: r.moderator_text,
      }));
      let upserted = 0;
      for (let i = 0; i < snapRows.length; i += 500) {
        try {
          const { data, error } = await supabase.rpc("upsert_zodex_shipment_snapshots", { p_rows: snapRows.slice(i, i + 500) });
          if (error) { stats.snapshot_error = String(error.message).slice(0, 200); break; }
          upserted += Number(data || 0);
        } catch (e) { stats.snapshot_error = String((e as Error)?.message || e).slice(0, 200); break; }
      }
      stats.snapshots_upserted = upserted;
    }
    stats.bills_fetched = allRows.length;
    stats.pages_fetched = pagesFetched;
    stats.pagination_complete = paginationComplete;
    stats.returns_marked = 0;
    stats.returns_skipped_already = 0;
    stats.returns_no_order = 0;
    stats.returns_examples = [] as any[];

    const claimedThisRun = new Set<string>();
    // Scope candidate orders to the reviewed period (plus the matching lookback),
    // instead of scanning every order in the system.
    const windowMin = new Date(
      new Date(win.from).getTime() - LOOKBACK_DAYS_FOR_ORDER_MATCH * 86400_000,
    ).toISOString();
    // Never match orders older than the main-warehouse cutover date.
    const minCreated = windowMin > MAIN_WAREHOUSE_START_DATE ? windowMin : MAIN_WAREHOUSE_START_DATE;


    // ---- BATCH LOOKUPS (avoid per-row queries → CPU limit) ----
    const allBillNos = [...new Set(allRows.map((r) => r.bill_no))];

    // 1) Bills already linked → one query (keep order info for returns processing)
    const linkedByBill = new Map<string, { id: string; status: string; source_warehouse_id: string | null; notes: string | null; order_number: string }>();
    for (let i = 0; i < allBillNos.length; i += 500) {
      const slice = allBillNos.slice(i, i + 500);
      const { data } = await supabase.from("orders")
        .select("id, order_number, status, source_warehouse_id, notes, shipping_bill_no")
        .in("shipping_bill_no", slice);
      for (const r of (data || []) as any[]) linkedByBill.set(String(r.shipping_bill_no), r);
    }
    const alreadyLinkedSet = new Set<string>(linkedByBill.keys());


    // 1b) Moderators (cm_moderators) for the «رقم الطلب» comparison.
    let moderators: ModeratorRef[] = [];
    if (LINK_RULE === "moderator") {
      const { data: mods, error: modErr } = await supabase.from("cm_moderators").select("id, display_name, canonical_name");
      if (modErr) errors.push("moderators: " + modErr.message);
      moderators = (mods || []) as ModeratorRef[];
    }

    // 2) Unlinked delivery-side candidates in the window. Index by 01… and last-9
    // so Zodex 01XXXXXXXXX matches customers.phone / phone2 stored as 20… / +20.
    // 28/10: pickup is a candidate; private courier never; cancelled only for record-keeping links.
    const candidatesByPhone = new Map<string, any[]>();
    const CAND_PAGE = 1000;
    const CAND_CAP = 5000;
    let candFrom = 0;
    while (candFrom < CAND_CAP) {
      const { data: candPage, error: candErr } = await supabase.from("orders")
        .select("id, order_number, total, created_at, customer_id, fulfillment_type, shipping_company, source_warehouse_id, status, moderator_id, moderator, customers!inner(phone, phone2)")
        .is("shipping_bill_no", null)
        .gte("created_at", minCreated)
        .order("created_at", { ascending: true })
        .range(candFrom, candFrom + CAND_PAGE - 1);
      if (candErr) {
        errors.push(`candidates: ${candErr.message}`);
        break;
      }
      const rows = (candPage || []) as any[];
      for (const o of rows) {
        if (!isAutoLinkCandidate({
          status: o.status,
          shipping_company: o.shipping_company,
          source_warehouse_id: o.source_warehouse_id,
          fulfillment_type: o.fulfillment_type,
        })) continue;
        indexAwbCandidate(candidatesByPhone, o, o.customers?.phone, o.customers?.phone2);
      }
      if (rows.length < CAND_PAGE) break;
      candFrom += CAND_PAGE;
    }


    // How many local orders were actually pulled in for comparison this run.
    const comparedIds = new Set<string>();
    for (const o of linkedByBill.values()) comparedIds.add(o.id);
    for (const list of candidatesByPhone.values()) for (const o of list) comparedIds.add(o.id);
    stats.orders_compared = comparedIds.size;


    // 3) Match in memory, then UPDATE only the winners
    const auditInserts: any[] = [];
    // Statuses that indicate a return/rejection on Zodex.
    const RETURN_RE_LINK = /مرتجع|مرفوض|رفض|راجع|إلغاء|الغاء|ملغى/;
    stats.returns_link_skipped = 0;

    // Amr 14 Dec 2026: waybills of the same moderator + same customer phone that compete for the
    // same unlinked candidate order(s) in this scrape → NONE of them is linked (manual link).
    const competing = new Map<string, string[]>();
    if (LINK_RULE === "moderator") {
      const inputs: CompetingInput[] = [];
      for (const row of allRows) {
        if (!row.phones.length || alreadyLinkedSet.has(row.bill_no)) continue;
        const modIds = moderatorsInZodexText(row.moderator_text, moderators);
        if (modIds.length !== 1) continue;
        const pc = collectAwbCandidates(row.phones, candidatesByPhone, new Set<string>());
        if (!pc.length) continue;
        const mc = filterAwbCandidatesByMonth(pc, row.created_at, row.cod, cycleStart);
        const mine = mc.list.filter((c: any) => orderModeratorId(c, moderators) === modIds[0]);
        if (!mine.length) continue;
        inputs.push({ bill_no: row.bill_no, moderatorIds: modIds, phoneKeys: phoneIndexKeys(...row.phones).filter((k: string) => k.length === 9), candidateOrderIds: mine.map((c: any) => c.id) });
      }
      for (const [k, v] of findCompetingWaybills(inputs)) competing.set(k, v);
    }
    stats.competing_bills = competing.size;
    stats.legacy_empty_moderator_linked = 0;

    for (const row of allRows) {

      const failure = (reason: string, extra: Record<string, any> = {}) => {
        if (stats.link_failures.length < 50) {
          stats.link_failures.push({ bill_no: row.bill_no, reason, phones: row.phones, cod: row.cod, ...extra });
        }
      };

      if (!row.phones.length) { stats.no_phone_in_row++; failure("no_phone_in_row"); continue; }
      if (alreadyLinkedSet.has(row.bill_no)) { stats.already_linked++; continue; }
      // A return bill is linked ONLY to an already-cancelled order (documentation).
      // It never claims an open order by phone guess, so the returns step below can
      // never cancel the wrong order or release stock.
      const isReturnBill = !!(row.status && RETURN_RE_LINK.test(row.status));


      if (competing.has(row.bill_no)) {
        stats.no_matching_order++;
        stats.moderator_failures[COMPETING_REASON] = (stats.moderator_failures[COMPETING_REASON] || 0) + 1;
        failure(COMPETING_REASON, { competing_with: competing.get(row.bill_no), moderator_text: stripDigits(row.moderator_text) });
        continue;
      }

      const phoneCandidates = collectAwbCandidates(row.phones, candidatesByPhone, claimedThisRun);


      if (!phoneCandidates.length) {
        stats.no_matching_order++;
        failure("no_matching_phone", { candidates_total: 0 });
        continue;
      }

      // Same calendar month only: a waybill never links to an older order of a
      // previous month for the same phone (see filterAwbCandidatesByMonth).
      const monthPick = filterAwbCandidatesByMonth(phoneCandidates, row.created_at, row.cod, cycleStart);
      const candidates = monthPick.list;
      if (!candidates.length) {
        stats.no_same_month_order = (stats.no_same_month_order || 0) + 1;
        failure("no_same_month_order", {
          bill_month: monthPick.bill_month,
          bill_date: row.created_at,
          candidate_dates: phoneCandidates.map((c: any) => c.created_at),
        });
        continue;
      }

      let picked: { winner: any; reason: string; flags: string[]; score: number };
      const emptyModeratorFallback = LINK_RULE === "moderator" && isEmptyModeratorText(row.moderator_text);
      if (LINK_RULE === "moderator" && !emptyModeratorFallback) {
        // Amr 14 Dec 2026: phone + moderator name in Zodex «رقم الطلب». Amount does not matter.
        // Name mismatch → NOT linked (manual link as before).
        const mp = pickModeratorLinkWinner(candidates, {
          zodexModeratorText: row.moderator_text,
          moderators,
          billCreatedAt: row.created_at,
          cod: row.cod,
          returnBill: isReturnBill,
        });
        if (mp.failure) {
          stats.moderator_failures[mp.failure] = (stats.moderator_failures[mp.failure] || 0) + 1;
          const nameOnly = stripDigits(row.moderator_text);
          if (mp.failure === "moderator_name_unknown" && nameOnly) {
            const key = nameOnly.slice(0, 40);
            if (key in stats.moderator_names_unmatched || Object.keys(stats.moderator_names_unmatched).length < 50) {
              stats.moderator_names_unmatched[key] = (stats.moderator_names_unmatched[key] || 0) + 1;
            }
          }
          stats.no_matching_order++;
          failure(mp.failure, { moderator_text: nameOnly, ...(mp.detail || {}) });
          continue;
        }
        if (!mp.amountOk) stats.linked_amount_differs++;
        picked = { winner: mp.winner, reason: mp.reason, flags: mp.flags, score: 1 };
      } else {
        const lp = pickAutoLinkWinner(candidates, row.cod, { returnBill: isReturnBill });
        if (!lp) {
          if (isReturnBill) {
            stats.returns_link_skipped++;
            failure("return_bill_not_auto_linked", { status: row.status });
          } else {
            stats.no_matching_order++;
            failure("no_matching_phone", { candidates_total: candidates.length });
          }
          continue;
        }
        // Amount differs → NOT linked; listed for review (unresolved) with both amounts.
        if (lp.blocked) {
          stats.amount_mismatch = (stats.amount_mismatch || 0) + 1;
          failure("amount_mismatch", {
            cod: lp.cod, order_total: lp.order_total,
            suggested_order: (lp.suggested as any).order_number,
          });
          continue;
        }
        picked = emptyModeratorFallback
          ? { winner: lp.winner, reason: LEGACY_EMPTY_MODERATOR_REASON, flags: lp.flags, score: 0.7 }
          : { winner: lp.winner, reason: lp.reason, flags: lp.flags, score: lp.flags.length ? 0.5 : (lp.reason.includes("cod") ? 1 : 0.7) };
      }
      // Cancelled order: documentation link only (status/stock/ledger never touched).
      if (picked.flags.length) {
        stats.review_flags = stats.review_flags || [];
        if (stats.review_flags.length < 50) {
          stats.review_flags.push({ bill_no: row.bill_no, order_number: picked.winner.order_number, flags: picked.flags });
        }
      }
      const winner = picked.winner;
      const matchReason = monthPick.scope === "prev_month_grace"
        ? `${picked.reason}_prev_month_grace`
        : picked.reason;

      const { error: updErr } = dryRun ? { error: null } : await supabase.from("orders")
        .update({ shipping_bill_no: row.bill_no })
        .eq("id", winner.id)
        .is("shipping_bill_no", null);
      if (updErr) {
        errors.push(`link ${row.bill_no}→${winner.order_number}: ${updErr.message}`);
        failure("update_error", { message: updErr.message });
        continue;
      }
      claimedThisRun.add(winner.id);
      stats.linked++;
      if (picked.reason === LEGACY_EMPTY_MODERATOR_REASON) stats.legacy_empty_moderator_linked++;
      auditInserts.push({
        bill_no: row.bill_no,
        order_id: winner.id,
        match_reason: matchReason,
        match_score: picked.score,
      });

      if (stats.linked_examples.length < 20) {
        stats.linked_examples.push({
          bill_no: row.bill_no,
          order_number: winner.order_number,
          phone: row.phones[0],
          cod: row.cod,
          reason: matchReason,
          candidates_considered: candidates.length,
        });
      }
    }

    // dry_run: report the decisions, write nothing. debug_rows carry NO phone numbers (hashes only).
    if (dryRun) {
      let debugRows: any[] | undefined;
      if (body.debug_rows === true) {
        debugRows = [];
        for (const r of allRows) {
          debugRows.push({
            bill_no: r.bill_no,
            created_at: r.created_at,
            updated_at: r.updated_at,
            status: r.status,
            cod: r.cod,
            moderator_text: stripDigits(r.moderator_text),
            has_moderator_phone: /\d{8,}/.test(r.moderator_text),
            phone_hashes: await Promise.all(r.phones.map(phoneHash)),
          });
        }
      }
      return new Response(JSON.stringify({ success: true, dry_run: true, stats, errors, would_link: auditInserts.length, parse_samples: body.debug_rows === true ? parseDbg.samples : undefined, debug_rows: debugRows }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Batch audit insert
    if (auditInserts.length) {
      try { await supabase.from("zodex_bill_link_audit").insert(auditInserts); } catch (_e) { /* non-fatal */ }
    }

    // ---- RETURNS PROCESSING ----
    // Any Zodex row whose status text indicates a return/rejection → mark linked order as cancelled.
    // Refresh the bill→order map to include bills we just linked in this run.
    const RETURN_RE = /مرتجع|مرفوض|رفض|راجع|إلغاء|الغاء|ملغى/;
    const returnRows = allRows.filter((r) => r.status && RETURN_RE.test(r.status));
    if (returnRows.length) {
      const missingBills = returnRows.map((r) => r.bill_no).filter((b) => !linkedByBill.has(b));
      if (missingBills.length) {
        for (let i = 0; i < missingBills.length; i += 500) {
          const slice = missingBills.slice(i, i + 500);
          const { data } = await supabase.from("orders")
            .select("id, order_number, status, source_warehouse_id, notes, shipping_bill_no")
            .in("shipping_bill_no", slice);
          for (const r of (data || []) as any[]) linkedByBill.set(String(r.shipping_bill_no), r);
        }
      }

      stats.returns_conflict_delivered = 0;
      stats.returns_conflicts = [] as any[];
      for (const row of returnRows) {
        const ord = linkedByBill.get(row.bill_no);
        if (!ord) { stats.returns_no_order++; continue; }
        if (ord.status === "cancelled") { stats.returns_skipped_already++; continue; }
        // Guard: a customer can have more than one bill on Zodex (one delivered,
        // one returned). Never auto-cancel an order that is already confirmed
        // delivered — flag it for manual review instead.
        if (ord.status === "delivered") {
          stats.returns_conflict_delivered++;
          if (stats.returns_conflicts.length < 20) {
            stats.returns_conflicts.push({
              bill_no: row.bill_no, order_number: ord.order_number, zodex_status: row.status,
            });
          }
          continue;
        }
        // Guard: bills linked heuristically in this very run are not trustworthy
        // enough to cancel on.
        if (claimedThisRun.has(ord.id)) { stats.returns_skipped_already++; continue; }


        const stamp = new Date().toLocaleString("ar-EG");
        const reason = `مرتجع من زودكس (${row.status || "مرتجع"})`;
        const prefix = ord.notes ? ord.notes + "\n" : "";
        const newNotes = `${prefix}[مرتجع - ${stamp}] ${reason}`;

        const { error: upErr } = await supabase.from("orders").update({
          status: "cancelled",
          notes: newNotes,
          update_status_marker: "cancelled",
          update_status_updated_at: new Date().toISOString(),
        } as any).eq("id", ord.id).neq("status", "cancelled");
        if (upErr) { errors.push(`return ${row.bill_no}: ${upErr.message}`); continue; }

        // Release Agouza reservation if applicable
        if (ord.source_warehouse_id === AGOUZA_WAREHOUSE_ID) {
          try {
            await supabase.rpc("release_agouza_stock_reservation", {
              p_order_id: ord.id, p_reason: "zodex_return_sync",
            });
          } catch (e: any) {
            console.warn(`release_agouza failed for ${ord.order_number}:`, e?.message || e);
          }
        }

        stats.returns_marked++;
        if (stats.returns_examples.length < 20) {
          stats.returns_examples.push({
            bill_no: row.bill_no, order_number: ord.order_number, zodex_status: row.status,
          });
        }
      }
    }



    // ---- SYNC STATE COMMIT ----
    // Only a fully clean cycle (login OK + every page fetched + comparison
    // finished + no unhandled error) may advance the last-successful timestamp.
    stats.unresolved = stats.no_matching_order + stats.no_phone_in_row + stats.ambiguous_skipped + (stats.amount_mismatch || 0);
    const fullyComplete = errors.length === 0 && paginationComplete;
    stats.complete = fullyComplete;
    if (fullyComplete) {
      const patch: Record<string, any> = {
        id: true,
        last_successful_zodex_sync_at: cycleStart,
        last_sync_mode: win.mode,
      };
      if (win.mode === "full") patch.last_full_review_at = cycleStart;
      const { error: stErr } = await supabase.from("zodex_sync_state").upsert(patch, { onConflict: "id" });
      if (stErr) console.warn("zodex_sync_state upsert failed:", stErr.message);
    }

    // Close the run row before recounting health, so this cycle's
    // completed_with_errors / success status is included in the count.
    if (!dryRun) {
      await supabase.from("zodex_sync_runs").update({
        status: fullyComplete ? "success" : "completed_with_errors",
        summary: stats,
        pipeline_counts: { linked: stats.linked, already_linked: stats.already_linked, total_rows: stats.total_rows, returns_marked: stats.returns_marked },
        total_rows: stats.total_rows,
        sync_mode: win.mode,
        window_from: win.from,
        window_to: win.to,
        pages_fetched: stats.pages_fetched,
        orders_compared: stats.orders_compared,
        unresolved_count: stats.unresolved,
        error_message: errors.length ? errors.join(" | ").slice(0, 2000) : null,
        finished_at: new Date().toISOString(),
      }).eq("id", run!.id);
    }

    if (!dryRun && fullyComplete) {
      await recordSyncHealth(supabase, "portal_pull", true);
    } else if (!dryRun) {
      await recordSyncHealth(supabase, "portal_pull", false, errors.join(" | ").slice(0, 500) || "ZODEX_PORTAL_SYNC_INCOMPLETE", "ZODEX_PORTAL_SYNC_INCOMPLETE");
    }


    return new Response(JSON.stringify({ success: true, stats, errors }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    const login = loginErrorPayload(e);
    if (!dryRun) await supabase.from("zodex_sync_runs").update({
      status: "failed",
      summary: { ...stats, error_code: login.error_code },
      error_message: String(login.error || e?.message || e).slice(0, 2000),
      finished_at: new Date().toISOString(),
    }).eq("id", run!.id);
    if (!dryRun) await recordSyncHealth(supabase, "portal_pull", false, login.error, login.error_code);
    if (!dryRun) {
      try {
        await supabase.rpc("shipping_record_sync_state", {
          p_ok: false,
          p_mirrored: 0,
          p_pulled: 0,
          p_error: String(login.error || e?.message || e).slice(0, 500),
        });
      } catch { /* indicator must not hide the scrape failure response */ }
    }
    return new Response(JSON.stringify({ success: false, error: login.error, error_code: login.error_code, stats }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
