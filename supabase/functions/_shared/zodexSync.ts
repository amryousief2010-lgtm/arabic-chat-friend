// Shared helpers for Zodex incremental sync.
// Pure functions only (no Deno/Supabase imports) so they can be unit-tested.

export type SyncMode = "quick" | "full";

/** Overlap window applied to quick syncs, in hours. */
export const OVERLAP_HOURS = 48;
/** Default lookback (days) for a full review when the user gives none. */
export const DEFAULT_FULL_DAYS = 30;
/**
 * First-ever scheduled (quick) run, when there is no stored successful sync yet.
 * Starting from a 30-day window never completes: 30 days of shipments is more
 * than the page budget, so pagination stays incomplete, the state row is never
 * written, and every run repeats the same 30-day attempt forever (live since
 * 14 Sep). A 7-day bootstrap fits inside the page budget; once it completes the
 * normal 48h-overlap quick window takes over. A manual full review still uses
 * the period the user chose (default 30 days).
 */
export const BOOTSTRAP_DAYS = 7;
/** Automatic full review cadence, in days. */
export const FULL_REVIEW_INTERVAL_DAYS = 7;

export interface SyncWindow {
  mode: SyncMode;
  /** ISO string — start of the period we review. */
  from: string;
  /** ISO string — end of the period (cycle start time). */
  to: string;
  /** True when no previous successful sync existed. */
  first_run: boolean;
}

/**
 * Resolve the period to review.
 * - quick: last successful sync minus the 48h overlap → cycle start.
 * - quick without a stored timestamp (first run): BOOTSTRAP_DAYS → cycle start.
 * - full: requested number of days (default 30) → cycle start.
 */
export function resolveWindow(opts: {
  mode: SyncMode;
  lastSuccessAt: string | null | undefined;
  cycleStart: string;
  fullDays?: number;
}): SyncWindow {
  const to = opts.cycleStart;
  const toMs = new Date(to).getTime();
  const fullDays = Math.min(
    180,
    Math.max(1, opts.fullDays || (opts.mode === "quick" ? BOOTSTRAP_DAYS : DEFAULT_FULL_DAYS)),
  );

  if (opts.mode === "quick" && opts.lastSuccessAt) {
    const from = new Date(
      new Date(opts.lastSuccessAt).getTime() - OVERLAP_HOURS * 3600_000,
    ).toISOString();
    return { mode: "quick", from, to, first_run: false };
  }

  return {
    mode: "full",
    from: new Date(toMs - fullDays * 86400_000).toISOString(),
    to,
    first_run: !opts.lastSuccessAt,
  };
}

/** Should the weekly automatic full review run now? */
export function shouldRunWeeklyFullReview(
  lastFullReviewAt: string | null | undefined,
  now: string,
): boolean {
  if (!lastFullReviewAt) return true;
  const age = new Date(now).getTime() - new Date(lastFullReviewAt).getTime();
  return age >= FULL_REVIEW_INTERVAL_DAYS * 86400_000;
}

/**
 * Frequent AWB cron must stay "quick". A 30-day scrape on every scheduled
 * tick (when last_full_review_at is null / stale) hits WORKER_RESOURCE_LIMIT
 * and then never advances last_successful_zodex_sync_at — so auto-copy stalls
 * until someone clicks «مزامنة الآن».
 *
 * Weekly full review is a *separate* cron that POSTs `{ mode: "full" }`.
 * Manual UI clicks keep the requested mode.
 */
export function resolveScheduledMode(opts: {
  requestedMode: SyncMode;
  triggerSource: string;
  lastFullReviewAt: string | null | undefined;
  now: string;
}): SyncMode {
  if (opts.requestedMode === "full") return "full";
  return "quick";
}

/** "2026-07-04 04:42 PM" / "2026-07-04" → ISO (Cairo +02:00). */
export function parseZodexDate(s: string | null | undefined): string | null {
  const t = String(s || "");
  const m = t.match(/(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2})\s*(AM|PM)?)?/i);
  if (!m) return null;
  let hh = m[4] ? parseInt(m[4], 10) : 0;
  const mm = m[5] ? parseInt(m[5], 10) : 0;
  const ap = (m[6] || "").toUpperCase();
  if (ap === "PM" && hh < 12) hh += 12;
  if (ap === "AM" && hh === 12) hh = 0;
  return `${m[1]}-${m[2]}-${m[3]}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+02:00`;
}

export interface DatedRow {
  /** Creation date of the bill (column «التاريخ»). */
  created_at: string | null;
  /** Last status change (column «اخر تغيير بالحالة»), acts as updated_at. */
  updated_at: string | null;
}

/** updated_at first, created_at as fallback. */
export function rowEffectiveDate(row: DatedRow): string | null {
  return row.updated_at || row.created_at || null;
}

/** Is this Zodex row inside the reviewed period? */
export function rowInWindow(row: DatedRow, win: SyncWindow): boolean {
  const d = rowEffectiveDate(row);
  if (!d) return true; // unknown date → never silently skipped
  const ms = new Date(d).getTime();
  return ms >= new Date(win.from).getTime();
}

/**
 * Zodex lists newest first and ignores its own from/to filter on the shipments
 * page, so we paginate until rows fall before the window start. `graceOages`
 * pages of older rows are tolerated before stopping (out-of-order rows).
 */
export function shouldStopPaging(
  pageRows: DatedRow[],
  win: SyncWindow,
  gracePagesLeft: number,
): { stop: boolean; gracePagesLeft: number } {
  if (!pageRows.length) return { stop: true, gracePagesLeft };
  const anyInWindow = pageRows.some((r) => rowInWindow(r, win));
  if (anyInWindow) return { stop: false, gracePagesLeft: 2 };
  const left = gracePagesLeft - 1;
  return { stop: left <= 0, gracePagesLeft: left };
}

/** Deduplicate bills by waybill number, keeping the freshest row. */
export function dedupeByBill<T extends DatedRow & { bill_no: string }>(rows: T[]): T[] {
  const map = new Map<string, T>();
  for (const r of rows) {
    const key = String(r.bill_no || "").trim().toUpperCase();
    if (!key) continue;
    const prev = map.get(key);
    if (!prev) { map.set(key, r); continue; }
    const a = rowEffectiveDate(prev);
    const b = rowEffectiveDate(r);
    if (b && (!a || new Date(b).getTime() > new Date(a).getTime())) map.set(key, r);
  }
  return [...map.values()];
}

/** Locked rule: Zodex COD is often our order total plus this shipping fee. */
export const ZODEX_SHIPPING_FEE_EGP = 110;

/** Default COD vs order-total tolerance (EGP) when not using the +110 rule. */
export const ZODEX_AMOUNT_TOLERANCE_EGP = 5;

/** Normalize to 11-digit 01… form when possible. */
export function normalizeZodexPhone(s: string | null | undefined): string {
  if (!s) return "";
  const digits = String(s).replace(/[^\d]/g, "");
  return digits.replace(/^0020|^20/, "0").slice(-11);
}

/** True when the cell looks like an Egyptian mobile, not a random numeric column. */
export function looksLikeEgyptianMobile(s: string | null | undefined): boolean {
  const n = normalizeZodexPhone(s);
  return /^01\d{9}$/.test(n);
}

/** Pure phone cell (no Arabic name glued on) — used to rescan when layout shifts. */
export function isPurePhoneCell(s: string | null | undefined): boolean {
  const t = String(s || "").trim();
  if (!/^[\d\s+()\-]{10,20}$/.test(t)) return false;
  return looksLikeEgyptianMobile(t);
}

/**
 * Same customer phone even when one side is 01… and the other is 2 / +20.
 * Last-9 match is deterministic; do not treat 1-digit typos as equal here
 * (that belongs to review scoring, not unlink / auto-link).
 */
export function phonesMatchLoose(a?: string | null, b?: string | null): boolean {
  const x = normalizeZodexPhone(a);
  const y = normalizeZodexPhone(b);
  if (!x || !y) return false;
  if (x === y) return true;
  return x.slice(-9) === y.slice(-9) && x.length >= 9 && y.length >= 9;
}

export type ZodexAmountMatch = {
  ok: boolean;
  via: "exact" | "shipping_fee" | null;
  diff: number;
};

/**
 * Deterministic amount key: totals within ±5 EGP, or Zodex COD == order + 110
 * (locked shipping-fee rule). Broader 30–160 windows are review-only and must
 * not auto-link.
 */
export function amountMatchesZodex(
  orderTotal: number,
  zodexCod: number,
  tolerance = ZODEX_AMOUNT_TOLERANCE_EGP,
): ZodexAmountMatch {
  const total = Number(orderTotal || 0);
  const cod = Number(zodexCod || 0);
  if (!(total > 0 && cod > 0)) return { ok: false, via: null, diff: 0 };
  const raw = Math.abs(cod - total);
  if (raw <= tolerance) return { ok: true, via: "exact", diff: raw };
  const ship = Math.abs(cod - total - ZODEX_SHIPPING_FEE_EGP);
  if (ship < 0.5) return { ok: true, via: "shipping_fee", diff: ship };
  return { ok: false, via: null, diff: Math.min(raw, ship) };
}

export type BalanceCellSource = "positional" | "scanned" | "none";

export interface MappedBalanceRow {
  bill_no: string;
  customer_phone: string;
  raw_date_text: string;
  /** ISO Cairo timestamp, or null when the HTML date column could not be parsed. Never invent `now()`. */
  shipment_date: string | null;
  cod_amount: number;
  shipping_fee: number;
  operation_type: string;
  shipment_status: string;
  moderator_cell: string;
  region: string;
  zodex_receiver: string;
  scrape_warnings: string[];
  phone_source: BalanceCellSource;
  date_source: BalanceCellSource;
}

function parseMoneyCell(s: string): number {
  const n = parseFloat(String(s || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Map a Zodex balance-page `<td>` row onto fields.
 *
 * Positional layout (waybill at index `billIdx`, historically 5):
 * receiver=3, operation=4, waybill=5, moderator=6, status=7, customer phone=8,
 * shipping fee=9, region=10, COD=11, date=14.
 *
 * If a layout shift makes the positional phone/date invalid, rescan *only*
 * pure-phone cells and parseable date cells. Do not invent a date or phone.
 */
export function mapBalanceCells(cells: string[], billIdx: number): MappedBalanceRow {
  const warnings: string[] = [];
  const base = billIdx - 5;
  const get = (i: number) => cells[base + i] ?? "";
  const bill_no = String(get(5) || cells[billIdx] || "").trim().toUpperCase().replace(/\s+/g, "");

  let customer_phone = get(8);
  let phone_source: BalanceCellSource = "positional";
  if (!looksLikeEgyptianMobile(customer_phone)) {
    warnings.push("phone_positional_invalid");
    const scanned = cells.find((c) => isPurePhoneCell(c));
    if (scanned) {
      customer_phone = scanned;
      phone_source = "scanned";
      warnings.push("phone_rescanned");
    } else {
      customer_phone = "";
      phone_source = "none";
    }
  }

  let raw_date_text = get(14);
  let shipment_date = parseZodexDate(raw_date_text);
  let date_source: BalanceCellSource = "positional";
  if (!shipment_date) {
    warnings.push("date_positional_unparsed");
    for (const c of cells) {
      const iso = parseZodexDate(c);
      if (iso) {
        raw_date_text = c;
        shipment_date = iso;
        date_source = "scanned";
        warnings.push("date_rescanned");
        break;
      }
    }
    if (!shipment_date) date_source = "none";
  }

  const cod_amount = parseMoneyCell(get(11));
  const shipping_fee = parseMoneyCell(get(9));
  if (!(cod_amount > 0)) warnings.push("cod_positional_empty");

  return {
    bill_no,
    customer_phone: normalizeZodexPhone(customer_phone),
    raw_date_text,
    shipment_date,
    cod_amount,
    shipping_fee,
    operation_type: get(4),
    shipment_status: get(7),
    moderator_cell: get(6),
    region: get(10),
    zodex_receiver: get(3),
    scrape_warnings: warnings,
    phone_source,
    date_source,
  };
}

export const AGOUZA_WAREHOUSE_ID = "a970d469-37df-40e1-b99f-a49195a3778e";

/** Statuses that must never receive an auto-copied Zodex waybill. */
export const NON_SHIPPABLE_STATUSES = new Set([
  "cancelled", "ملغى", "ملغي",
  "draft", "مسودة",
  "returned", "مرتجع", "مرتجع نهائي",
]);

export type ExpectedZodexShipmentOrder = {
  status?: string | null;
  shipping_company?: string | null;
  source_warehouse_id?: string | null;
  fulfillment_type?: string | null;
};

/** Private courier (مندوب خاص) never goes through the capital carrier — never auto-linked. */
export const PRIVATE_COURIER = "مندوب خاص";
export function isPrivateCourier(o: { shipping_company?: string | null }): boolean {
  return (o.shipping_company || "").trim() === PRIVATE_COURIER;
}
export function isCancelledStatus(status: string | null | undefined): boolean {
  return ["cancelled", "ملغى", "ملغي"].includes((status || "").trim());
}

/**
 * Orders that should get a Zodex ZX (Cairo/Giza Agouza delivery / شركة شحن).
 * 28/10: customer pickup (استلام من المقر/الفرع) IS shipped through the capital
 * carrier and must be linked like any delivery order. Private courier stays out.
 */
export function isExpectedZodexShipment(o: ExpectedZodexShipmentOrder): boolean {
  if (NON_SHIPPABLE_STATUSES.has(o.status || "")) return false;
  const sc = (o.shipping_company || "").trim();
  if (sc === "مندوب خاص") return false;
  if (sc && !/zodex|زودكس/i.test(sc)) return false;
  if (/zodex|زودكس/i.test(sc)) return true;
  if (o.source_warehouse_id === AGOUZA_WAREHOUSE_ID) return true;
  // Unclassified (no warehouse / company) may still have gone via Zodex.
  if (!o.source_warehouse_id && !sc) return true;
  return false;
}

/**
 * Auto-link eligibility (28/10 rules): same carrier rules as isExpectedZodexShipment,
 * but a cancelled/returned order is STILL eligible so its waybill is linked for the
 * record (link only — no status, stock or money change). Drafts and private courier never.
 */
export function isAutoLinkCandidate(o: ExpectedZodexShipmentOrder): boolean {
  const st = (o.status || "").trim();
  if (st === "draft" || st === "مسودة") return false;
  if (isPrivateCourier(o)) return false;
  return isExpectedZodexShipment({ ...o, status: null });
}

export type AutoLinkFlag = "cancelled_order_doc";
export type AutoLinkPick<T> =
  | { winner: T; reason: string; flags: AutoLinkFlag[]; blocked?: undefined }
  /** Amount differs: NOT linked — goes to review with the suggested order. */
  | { blocked: "amount_mismatch"; suggested: T; cod: number; order_total: number; reason: string };

/**
 * Pick the order for a waybill among same-phone, same-month candidates.
 * - Open orders are preferred; a cancelled order is used only when no open one exists.
 * - A return/cancel waybill links only to an already-cancelled order (documentation).
 * - 28/10 (decision): when the bill COD differs from the order amount, do NOT link —
 *   return `blocked: "amount_mismatch"` so it is listed for review before any link.
 */
export function pickAutoLinkWinner<T extends { id: string; total?: number | null; created_at: string; status?: string | null }>(
  candidates: T[],
  cod: number,
  opts: { returnBill?: boolean } = {},
): AutoLinkPick<T> | null {
  const cancelled = candidates.filter((c) => isCancelledStatus(c.status));
  const open = candidates.filter((c) => !isCancelledStatus(c.status));
  const pool = opts.returnBill ? cancelled : (open.length ? open : cancelled);
  const picked = pickAwbLinkWinner(pool, cod);
  if (!picked) return null;
  const total = Number(picked.winner.total || 0);
  if (cod > 0 && !amountMatchesZodex(total, cod).ok) {
    return { blocked: "amount_mismatch", suggested: picked.winner, cod, order_total: total, reason: "amount_mismatch" };
  }
  const flags: AutoLinkFlag[] = [];
  if (isCancelledStatus(picked.winner.status)) flags.push("cancelled_order_doc");
  return { winner: picked.winner, reason: picked.reason + flags.map((f) => "_" + f).join(""), flags };
}

/** Orders list: «+ بوليصة» / «تعديل البوليصة» only when Zodex last-mile is expected. */
export function shouldOfferManualWaybill(o: ExpectedZodexShipmentOrder): boolean {
  return isExpectedZodexShipment(o);
}

/** Normalized 01… plus last-9 so 01 / 20 / +20 collide. */
export function phoneIndexKeys(...phones: Array<string | null | undefined>): string[] {
  const keys = new Set<string>();
  for (const raw of phones) {
    const n = normalizeZodexPhone(raw);
    if (!n) continue;
    keys.add(n);
    if (n.length >= 9) keys.add(n.slice(-9));
  }
  return [...keys];
}

export function indexAwbCandidate<T extends { id: string }>(
  map: Map<string, T[]>,
  order: T,
  phone?: string | null,
  phone2?: string | null,
): void {
  for (const k of phoneIndexKeys(phone, phone2)) {
    const list = map.get(k) ?? [];
    if (!list.some((o) => o.id === order.id)) list.push(order);
    map.set(k, list);
  }
}

export function collectAwbCandidates<T extends { id: string }>(
  zodexPhones: string[],
  map: Map<string, T[]>,
  claimedIds: Set<string>,
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const k of phoneIndexKeys(...zodexPhones)) {
    for (const o of map.get(k) || []) {
      if (seen.has(o.id) || claimedIds.has(o.id)) continue;
      seen.add(o.id);
      out.push(o);
    }
  }
  return out;
}

export type AwbLinkPick<T> = { winner: T; reason: string };

/**
 * Prefer phone + (exact ±5 or locked +110 shipping fee). If COD is off,
 * still FIFO-link the oldest same-phone delivery order (previous behaviour).
 */
export function pickAwbLinkWinner<T extends { id: string; total?: number | null; created_at: string }>(
  candidates: T[],
  cod: number,
): AwbLinkPick<T> | null {
  if (!candidates.length) return null;
  let list = candidates;
  let reason = "phone_only";
  if (cod > 0) {
    const amountOk = list.filter((c) => amountMatchesZodex(Number(c.total || 0), cod).ok);
    if (amountOk.length) {
      list = amountOk;
      reason = "phone_and_cod";
    }
  }
  if (list.length > 1) reason += "_fifo";
  list = [...list].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  return { winner: list[0], reason };
}

// ---------------------------------------------------------------------------
// Same-month rule for waybill auto-link.
// A Zodex waybill must link to the order registered in the SAME Cairo calendar
// month as the waybill (bill creation date), never to an older order of a
// previous month for the same phone (ZX804110470 was FIFO-linked to an August
// order while the customer's September order was waiting for it).
// ---------------------------------------------------------------------------

/**
 * Late-night grace: an order created in the final hours of the previous month
 * may still take a waybill created early in the new month, but ONLY when no
 * same-month candidate exists for that phone AND the COD amount matches.
 * Set to 0 to forbid any previous-month link.
 */
export const AWB_PREV_MONTH_GRACE_HOURS = 24;

const CAIRO_MONTH_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
});

/** "YYYY-MM" of an order timestamp in Cairo time. */
export function cairoMonthKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const parts = CAIRO_MONTH_FMT.formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return y && m ? `${y}-${m}` : null;
}

/**
 * "YYYY-MM" of a Zodex bill date. Zodex dates are Cairo wall-clock text; take the
 * written date literally (parseZodexDate pins +02:00, which is wrong in summer
 * time and would push 23:xx on the last day into the next month).
 */
export function zodexBillMonthKey(iso: string | null | undefined): string | null {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-\d{2}/);
  if (m) return `${m[1]}-${m[2]}`;
  return cairoMonthKey(iso);
}

/** Start of the bill month (Cairo wall clock) as epoch ms — approximate to ±1h, fine for a grace window. */
function cairoMonthStartMs(monthKey: string): number {
  // Use +03:00 / +02:00 by probing which one Intl agrees on.
  for (const off of ["+03:00", "+02:00"]) {
    const ms = new Date(`${monthKey}-01T00:00:00${off}`).getTime();
    if (cairoMonthKey(new Date(ms).toISOString()) === monthKey &&
        cairoMonthKey(new Date(ms - 1).toISOString()) !== monthKey) return ms;
  }
  return new Date(`${monthKey}-01T00:00:00+02:00`).getTime();
}

export type AwbMonthFilter<T> = {
  list: T[];
  /** "same_month" | "prev_month_grace" | "none" */
  scope: "same_month" | "prev_month_grace" | "none";
  bill_month: string;
  rejected_other_month: number;
};

/**
 * Restrict same-phone candidates to the waybill's calendar month.
 * - billDate: the waybill's own date (Zodex «التاريخ» / shipment date / date_added).
 *   When missing, the reference date (sync time) is used — "this month".
 * - Orders from a later month than the bill are dropped too.
 * - Previous-month orders are allowed only within the late-night grace window,
 *   only when no same-month candidate exists, and only on a COD amount match.
 */
export function filterAwbCandidatesByMonth<T extends { created_at: string; total?: number | null }>(
  candidates: T[],
  billDate: string | null | undefined,
  cod: number,
  referenceDate: string = new Date().toISOString(),
  graceHours: number = AWB_PREV_MONTH_GRACE_HOURS,
): AwbMonthFilter<T> {
  const billMonth = zodexBillMonthKey(billDate) || cairoMonthKey(referenceDate) || "";
  const same = candidates.filter((c) => cairoMonthKey(c.created_at) === billMonth);
  const rejected = candidates.length - same.length;
  if (same.length) return { list: same, scope: "same_month", bill_month: billMonth, rejected_other_month: rejected };
  if (graceHours > 0 && billMonth) {
    const start = cairoMonthStartMs(billMonth);
    const grace = candidates.filter((c) => {
      const t = new Date(c.created_at).getTime();
      return t < start && t >= start - graceHours * 3600_000 &&
        amountMatchesZodex(Number(c.total || 0), cod).ok;
    });
    if (grace.length) {
      return { list: grace, scope: "prev_month_grace", bill_month: billMonth, rejected_other_month: candidates.length - grace.length };
    }
  }
  return { list: [], scope: "none", bill_month: billMonth, rejected_other_month: rejected };
}
