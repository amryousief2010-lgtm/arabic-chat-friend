import type { CocgoOrder, CocgoRouteRow } from "./api";
import { normalizeEgyptMobile, toLatinDigits } from "./format";
import { prepaidSummary } from "./prepaid";

/**
 * cocgo «طلباتي» — pure view logic (grouping by route, due-date rule, search, filters).
 * No React / no network here so it can be unit-tested.
 *
 * DUE-DATE RULE (assumption — coceg has NO scheduled/promised delivery date on orders):
 *   due day = assignment.postponed_until (when set)  else  Cairo calendar day of order_date + DUE_AFTER_DAYS.
 *   An order is «عاجل» when its due day is today or earlier (Cairo time).
 *   DUE_AFTER_DAYS = 3 (Amr, t734s3586: «عاجل لو عدّى 3 أيام من التسجيل»): orders registered today / 1 / 2 days ago are NOT urgent;
 *   registered 3 or more calendar days ago (Cairo) are urgent. postponed_until still overrides.
 */
export const DUE_AFTER_DAYS = 3;
export const UNCLASSIFIED = "غير مصنّف";
export const UNKNOWN_AREA = "منطقة غير محددة";

/** 'YYYY-MM-DD' of an instant in Cairo time. */
const CAIRO_DAY_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
export function cairoDay(d: Date | string | number): string {
  return CAIRO_DAY_FMT.format(new Date(d)); // one shared formatter: building a new Intl formatter per call made every keystroke slow on phones
}
/** Pure calendar arithmetic on 'YYYY-MM-DD'. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function diffDays(a: string, b: string): number {
  const f = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((f(a) - f(b)) / 86400000);
}

export function dueDay(o: Pick<CocgoOrder, "order_date" | "postponed_until">): string | null {
  if (o.postponed_until) return String(o.postponed_until).slice(0, 10);
  if (!o.order_date) return null;
  return addDays(cairoDay(o.order_date), DUE_AFTER_DAYS);
}
/** Days overdue (0 = due today, >0 = overdue, <0 = not due yet, null = unknown). */
export function overdueDays(o: Pick<CocgoOrder, "order_date" | "postponed_until">, today: string): number | null {
  const d = dueDay(o);
  return d ? diffDays(today, d) : null;
}
export function isUrgent(o: Pick<CocgoOrder, "order_date" | "postponed_until">, today: string): boolean {
  const n = overdueDays(o, today);
  return n !== null && n >= 0;
}
export function urgencyLabel(n: number): string {
  return n <= 0 ? "عاجل — مستحق اليوم" : n === 1 ? "عاجل — متأخر يوم" : `عاجل — متأخر ${n} أيام`;
}

// ------------------------------------------------------------------ routes (خط السير)
export interface AreaInfo { gov: string; area: string; key: string; classified: boolean }

export const UNKNOWN_CITY = "مدينة غير محددة";
/** Area text longer than this (or a multi-part address) is treated as a street address, not a city name. */
export const LONG_AREA_CHARS = 32;

/**
 * Same identity as «خط السير»: area_key / area_governorate come from cocgo_my_orders (same RPC helper
 * functions + alias table as cocgo_my_routes).
 * An area missing from the alias table (cocgo_my_routes is_aliased=false) still belongs to its governorate
 * when the order has a known one — it is grouped there under a city label (raw area if short; for a long
 * street address, a city of that governorate named in the address, else «مدينة غير محددة»).
 * «غير مصنّف» only when the order has no known governorate.
 */
function knownGov(g: string | null | undefined): string {
  const v = (g ?? "").trim();
  return v && v !== "غير محدد" && v !== UNCLASSIFIED ? v : "";
}

/** Street-address heuristic: long text, several comma/dash parts, or street words. */
export function isLongAddress(area: string): boolean {
  const t = area.trim();
  if (t.length > LONG_AREA_CHARS) return true;
  if (t.split(/[,،\-–]/).filter((x) => x.trim()).length >= 3) return true;
  return /(^|\s)(ش|شارع|بجوار|امام|أمام|خلف|عماره|عمارة|برج)\s/.test(t) && t.split(/\s+/).length > 3;
}

/** City of the same governorate (from the alias table, via cocgo_my_routes rows) named inside a long address. */
function cityFromAddress(address: string, gov: string, routes?: Map<string, CocgoRouteRow>): CocgoRouteRow | undefined {
  if (!routes) return undefined;
  const hay = " " + normText(address).replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
  const g = normText(gov);
  let best: CocgoRouteRow | undefined;
  let bestLen = 0;
  for (const r of routes.values()) {
    if (!r.is_aliased || normText(r.governorate) !== g) continue;
    // «دسوق», «محرم بك (الإسكندرية)» → «محرم بك»; skip governorate-only labels and the governorate name itself
    const name = normText(String(r.area ?? "").replace(/\([^)]*\)/g, " "));
    if (!name || name === g || name.includes("المحافظه فقط")) continue;
    if (hay.includes(" " + name + " ") && name.length > bestLen) { best = r; bestLen = name.length; }
  }
  return best;
}

export function areaInfo(o: CocgoOrder, routes?: Map<string, CocgoRouteRow>): AreaInfo {
  const key = (o.area_key ?? "").trim();
  const route = key ? routes?.get(key) : undefined;
  const rawArea = (route?.area ?? o.area ?? "").trim();
  const area = rawArea || UNKNOWN_AREA;
  const gov = knownGov(route?.governorate) || knownGov(o.area_governorate);
  const unclassified = (): AreaInfo => ({ gov: UNCLASSIFIED, area, key: key || "~" + area, classified: false });
  if (!gov) return unclassified();
  // routes unavailable → alias status unknown; only a long street address is treated as unlisted
  const aliased = route ? route.is_aliased : !isLongAddress(rawArea);
  if (aliased) return { gov, area, key: key || "~" + area, classified: true };
  // not in the alias table, but the governorate is known → keep it under that governorate
  if (!isLongAddress(rawArea)) return { gov, area, key: key || "~" + area, classified: true };
  const city = cityFromAddress(rawArea, gov, routes);
  if (city) return { gov, area: city.area, key: city.area_key, classified: true };
  return { gov, area: UNKNOWN_CITY, key: "~unknown-city|" + gov, classified: true };
}

// ------------------------------------------------------------------ search
const AR_DIACRITICS = /[\u064B-\u0652\u0640]/g;
/** Bidi / zero-width marks that phones add when a number or name is copied from WhatsApp, contacts or a web page (they break digit-only checks). */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g;
export function normText(s: string | null | undefined): string {
  return toLatinDigits(String(s ?? "")).toLowerCase().replace(AR_DIACRITICS, "")
    .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
}
/** Search-only normalisation: normText + invisible marks removed + ؤ→و, ئ→ي, ٱ→ا (so «رؤوف»/«رووف», «هيئة»/«هيية» match). */
export function searchText(s: string | null | undefined): string {
  return normText(String(s ?? "").replace(INVISIBLE, "").replace(/\u00a0/g, " ")).replace(/ٱ/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
}
function phoneForms(p: string | null | undefined): string[] {
  if (!p) return [];
  const digits = toLatinDigits(p.replace(INVISIBLE, "")).replace(/\D/g, "");
  if (!digits) return [];
  const core = normalizeEgyptMobile(digits);
  return core ? [digits, core, "0" + core, "20" + core] : [digits];
}
interface SearchIndex { hay: string; hayTight: string; phones: string[] }
const indexCache = new WeakMap<CocgoOrder, SearchIndex>();
function searchIndex(o: CocgoOrder): SearchIndex {
  let ix = indexCache.get(o);
  if (!ix) {
    const hay = searchText([o.order_number, o.customer_name, o.customer_first_name, o.area, o.governorate, o.area_governorate].filter(Boolean).join(" "));
    ix = { hay, hayTight: hay.replace(/ /g, ""), phones: [...phoneForms(o.customer_phone), ...phoneForms(o.customer_phone2)] };
    indexCache.set(o, ix);
  }
  return ix;
}
/**
 * cocgo search: order number, customer name (any word order, «عبد الله»/«عبدالله», hamza/yaa/taa normalisation),
 * area/governorate, and mobile — full or partial, Arabic/Persian/Latin digits, 0 / +20 / 0020 / 20 prefixes, spaces, dashes, brackets, bidi marks.
 */
export function matchesSearch(o: CocgoOrder, rawQuery: string): boolean {
  const q = searchText(rawQuery);
  if (!q) return true;
  const ix = searchIndex(o);
  if (ix.hay.includes(q)) return true;
  // phone: the query is only digits once phone punctuation is ignored
  const compact = q.replace(/[\s+\-().,/\\\u066c\u066b]/g, "");
  if (/^\d+$/.test(compact) && compact.length >= 2) {
    const qs = compact.replace(/^0020|^20(?=1)|^0/, "");
    if (ix.phones.some((f) => f.includes(compact) || (qs.length >= 2 && f.includes(qs)))) return true;
    return false;
  }
  const tight = q.replace(/ /g, "");
  if (tight.length > 1 && ix.hayTight.includes(tight)) return true;
  const tokens = q.split(" ").filter(Boolean);
  return tokens.length > 1 && tokens.every((t) => ix.hay.includes(t) || ix.hayTight.includes(t));
}

// ------------------------------------------------------------------ filters
export type DateFilter = "all" | "today" | "yesterday" | "older" | "pick";
export type FeeFilter = "all" | "need_fee" | "wait_sales" | "confirmed";
export interface OrderFilters {
  query: string; gov: string | null; areaKey: string | null; fee: FeeFilter; date: DateFilter; pickedDay: string; urgentOnly: boolean; todayOnly: boolean;
}
export const EMPTY_FILTERS: OrderFilters = { query: "", gov: null, areaKey: null, fee: "all", date: "all", pickedDay: "", urgentOnly: false, todayOnly: false };

export const FEE_FILTER_LABEL: Record<FeeFilter, string> = {
  all: "كل الحالات", need_fee: "بانتظار تأكيدك", wait_sales: "بانتظار المبيعات", confirmed: "مبلغ التوصيل مؤكَّد",
};
export function feeBucket(o: Pick<CocgoOrder, "fee_status">): Exclude<FeeFilter, "all"> | "none" {
  switch (o.fee_status) {
    case "pending_courier": case "rejected": return "need_fee";
    case "proposed": case "box_higher_proposed": return "wait_sales";
    case "confirmed": case "accepted": case "customer_agreed": case "customer_refused": return "confirmed";
    default: return "none";
  }
}

export function applyFilters(rows: CocgoOrder[], f: OrderFilters, today: string, routes?: Map<string, CocgoRouteRow>): CocgoOrder[] {
  const yesterday = addDays(today, -1);
  return rows.filter((o) => {
    if (!matchesSearch(o, f.query)) return false;
    const info = areaInfo(o, routes);
    if (f.gov && info.gov !== f.gov) return false;
    if (f.areaKey && info.key !== f.areaKey) return false;
    if (f.fee !== "all" && feeBucket(o) !== f.fee) return false;
    const day = o.order_date ? cairoDay(o.order_date) : "";
    if (f.todayOnly && day !== today) return false;
    if (f.date === "today" && day !== today) return false;
    if (f.date === "yesterday" && day !== yesterday) return false;
    if (f.date === "older" && !(day && day < yesterday)) return false;
    if (f.date === "pick" && f.pickedDay && day !== f.pickedDay) return false;
    if (f.urgentOnly && !isUrgent(o, today)) return false;
    return true;
  });
}
export function hasActiveFilters(f: OrderFilters): boolean {
  return !!(f.query.trim() || f.gov || f.areaKey || f.fee !== "all" || f.date !== "all" || f.urgentOnly || f.todayOnly);
}

// ------------------------------------------------------------------ grouping
export interface AreaGroup { key: string; area: string; orders: CocgoOrder[]; urgent: number }
export interface GovGroup { gov: string; areas: AreaGroup[]; total: number; urgent: number }

const byOldest = (a: CocgoOrder, b: CocgoOrder) =>
  (new Date(a.order_date).getTime() || 0) - (new Date(b.order_date).getTime() || 0) || a.order_number.localeCompare(b.order_number);

/** governorate → area → orders (oldest first). Busiest / most urgent groups first; غير مصنّف last. */
export function groupOrders(rows: CocgoOrder[], today: string, routes?: Map<string, CocgoRouteRow>): GovGroup[] {
  const govs = new Map<string, Map<string, AreaGroup>>();
  for (const o of rows) {
    const info = areaInfo(o, routes);
    let areas = govs.get(info.gov); if (!areas) { areas = new Map(); govs.set(info.gov, areas); }
    let a = areas.get(info.key); if (!a) { a = { key: info.key, area: info.area, orders: [], urgent: 0 }; areas.set(info.key, a); }
    a.orders.push(o); if (isUrgent(o, today)) a.urgent++;
  }
  const out: GovGroup[] = [...govs.entries()].map(([gov, areas]) => {
    const list = [...areas.values()].map((a) => ({ ...a, orders: a.orders.sort(byOldest) }))
      .sort((x, y) => y.urgent - x.urgent || y.orders.length - x.orders.length || x.area.localeCompare(y.area, "ar"));
    return { gov, areas: list, total: list.reduce((n, a) => n + a.orders.length, 0), urgent: list.reduce((n, a) => n + a.urgent, 0) };
  });
  return out.sort((x, y) => (x.gov === UNCLASSIFIED ? 1 : 0) - (y.gov === UNCLASSIFIED ? 1 : 0) || y.urgent - x.urgent || y.total - x.total || x.gov.localeCompare(y.gov, "ar"));
}

// ------------------------------------------------------------------ sort + money (t825u)
export type SortKey = "area" | "newest" | "oldest" | "amount";
export const SORT_LABEL: Record<SortKey, string> = { area: "حسب المنطقة", newest: "الأحدث", oldest: "الأقدم", amount: "المبلغ (الأعلى)" };

/** «المطلوب تحصيله» لطلب = نفس رقم الكارت (remaining_due بعد المدفوع مقدماً). */
export function dueAmount(o: CocgoOrder): number { return prepaidSummary(o).remaining; }
export function sumDue(rows: CocgoOrder[]): number { return Math.round(rows.reduce((s, o) => s + dueAmount(o), 0) * 100) / 100; }

/** Flat sort for newest / oldest / amount. "area" keeps the input order (grouping decides). */
export function sortOrders(rows: CocgoOrder[], key: SortKey): CocgoOrder[] {
  const t = (o: CocgoOrder) => new Date(o.order_date).getTime() || 0;
  const list = [...rows];
  if (key === "newest") return list.sort((a, b) => t(b) - t(a) || b.order_number.localeCompare(a.order_number));
  if (key === "oldest") return list.sort(byOldest);
  if (key === "amount") return list.sort((a, b) => dueAmount(b) - dueAmount(a) || byOldest(a, b));
  return list;
}
