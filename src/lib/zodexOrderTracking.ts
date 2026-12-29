/** Sheet-like Zodex order tracking: colours, groups, list-price value, COD cyan. */

export const TRACKING_READ_ROLES = [
  "general_manager",
  "executive_manager",
  "sales_manager",
  "marketing_sales_manager",
  "warehouse_supervisor",
  "agouza_warehouse_keeper",
  "accountant",
  "financial_manager",
  "marketing_sales_viewer",
] as const;

export const FULL_PHONE_ROLES = [
  "general_manager",
  "executive_manager",
  "sales_manager",
  "accountant",
  "warehouse_supervisor",
  "agouza_warehouse_keeper",
  "financial_manager",
] as const;

export type TrackingGroup =
  | "warehouse"
  | "in_delivery"
  | "delivered_unsettled"
  | "settled"
  | "cancelled";

export interface TrackingItem {
  name: string;
  qty: number;
  unit_price?: number | null;
  list_price?: number | null;
  is_gift?: boolean | null;
}

export interface TrackingRowInput {
  bill_no: string;
  order_number?: string | null;
  created_at: string;
  customer_name?: string | null;
  phone?: string | null;
  area?: string | null;
  moderator?: string | null;
  items?: TrackingItem[] | null;
  discount?: number | null;
  coceg_total?: number | null;
  delivery_fee?: number | null;
  snapshot_cod?: number | null;
  actual_cod?: number | null;
  updated_cod?: number | null;
  status_id?: number | null;
  status_ar?: string | null;
  coceg_status?: string | null;
  last_event_at?: string | null;
  last_synced_at?: string | null;
  settlement_no?: string | null;
  closed_invoice_no?: string | null;
  deposit_amount?: number | null;
  vodafone_cash_amount?: number | null;
  instapay_amount?: number | null;
  bank_transfer_amount?: number | null;
  other_amount?: number | null;
  notes?: string | null;
}

export interface TrackingRowView extends TrackingRowInput {
  products_label: string;
  list_value: number;
  sheet_value: number;
  value_differs: boolean;
  cod: number;
  prepaid: boolean;
  cyan_cod: boolean;
  group: TrackingGroup;
  settlement_key: string | null;
  row_bg: string;
  cancelled: boolean;
}

const WAREHOUSE_CODES = new Set([1, 2, 3, 100]);
const DELIVERY_CODES = new Set([4, 6, 13, 27]);
const DELIVERED_CODES = new Set([5, 18, 21]);
const CANCEL_CODES = new Set([7, 8, 14, 19, 20, 25]);

const SETTLEMENT_PALETTE = [
  "#C2DCBE", "#FF99CC", "#99FF66", "#33CCFF", "#FFFFCC", "#FF6699", "#00FFFF", "#B7E1CD", "#F8CBAD",
];

export function prepaidAmount(r: TrackingRowInput): number {
  return [r.deposit_amount, r.vodafone_cash_amount, r.instapay_amount, r.bank_transfer_amount, r.other_amount]
    .reduce((s, n) => s + (Number(n) || 0), 0);
}

export function isPrepaidTransfer(r: TrackingRowInput): boolean {
  if (prepaidAmount(r) > 0) return true;
  const notes = String(r.notes || "");
  return /محول المبلغ|تحويل|انستا|فودافون كاش|مدفوع مقدم/.test(notes);
}

export function listPriceValue(items: TrackingItem[] | null | undefined): number {
  let sum = 0;
  for (const it of items || []) {
    if (it.is_gift) continue;
    const qty = Number(it.qty) || 0;
    const list = it.list_price != null && Number.isFinite(Number(it.list_price))
      ? Number(it.list_price)
      : Number(it.unit_price) || 0;
    sum += qty * list;
  }
  return Math.round(sum * 100) / 100;
}

export function sheetOrderValue(listValue: number, discount: number | null | undefined): number {
  return Math.round((listValue - (Number(discount) || 0)) * 100) / 100;
}

export function productsLabel(items: TrackingItem[] | null | undefined): string {
  return (items || [])
    .map((i) => `${Number(i.qty) || 0} × ${i.name || "صنف"}`)
    .join("، ");
}

export function resolveCod(r: TrackingRowInput): number {
  if (r.updated_cod != null && Number.isFinite(Number(r.updated_cod))) return Number(r.updated_cod);
  if (r.actual_cod != null && Number.isFinite(Number(r.actual_cod))) return Number(r.actual_cod);
  if (r.snapshot_cod != null && Number.isFinite(Number(r.snapshot_cod))) return Number(r.snapshot_cod);
  const total = Number(r.coceg_total) || 0;
  return Math.max(0, total - prepaidAmount(r));
}

export function isCancelledRow(r: TrackingRowInput): boolean {
  const st = String(r.coceg_status || "");
  if (["cancelled", "ملغى", "ملغي", "returned", "مرتجع"].includes(st)) return true;
  if (r.status_id != null && CANCEL_CODES.has(Number(r.status_id))) return true;
  return /مرتجع|ملغى|ملغي|رفض/.test(String(r.status_ar || ""));
}

export function trackingGroup(r: TrackingRowInput): TrackingGroup {
  if (isCancelledRow(r)) return "cancelled";
  const settled = !!(r.settlement_no || r.closed_invoice_no);
  const code = r.status_id == null ? null : Number(r.status_id);
  if (settled) return "settled";
  if (code != null && DELIVERED_CODES.has(code)) return "delivered_unsettled";
  if (String(r.coceg_status) === "delivered" && (code == null || DELIVERED_CODES.has(code) || code === 5)) {
    return "delivered_unsettled";
  }
  if (code != null && DELIVERY_CODES.has(code)) return "in_delivery";
  if (code != null && WAREHOUSE_CODES.has(code)) return "warehouse";
  if (code == null && String(r.coceg_status) !== "delivered") return "warehouse";
  return "in_delivery";
}

export function settlementColor(settlementNo: string, orderIndex: number): string {
  let h = 0;
  for (const ch of settlementNo) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SETTLEMENT_PALETTE[(h + orderIndex) % SETTLEMENT_PALETTE.length];
}

export function rowBackground(group: TrackingGroup, settlementNo: string | null, settlementIndex: number): string {
  if (group === "cancelled") return "#F4CCCC";
  if (group === "in_delivery") return "#F79646";
  if (group === "delivered_unsettled") return "#FFF2CC";
  if (group === "settled" && settlementNo) return settlementColor(settlementNo, settlementIndex);
  return "#FFFFFF";
}

export function buildTrackingView(r: TrackingRowInput, settlementIndex = 0): TrackingRowView {
  const list_value = listPriceValue(r.items);
  const sheet_value = sheetOrderValue(list_value, r.discount);
  const coceg = Number(r.coceg_total) || 0;
  const group = trackingGroup(r);
  const settlement_key = r.settlement_no || r.closed_invoice_no || null;
  const cod = resolveCod(r);
  const prepaid = isPrepaidTransfer(r);
  return {
    ...r,
    products_label: productsLabel(r.items),
    list_value,
    sheet_value,
    value_differs: Math.abs(sheet_value - coceg) >= 0.5,
    cod,
    prepaid,
    cyan_cod: cod === 0 || prepaid,
    group,
    settlement_key,
    cancelled: group === "cancelled",
    row_bg: rowBackground(group, settlement_key, settlementIndex),
  };
}

export function groupTrackingRows(rows: TrackingRowInput[]): {
  active: TrackingRowView[];
  cancelled: TrackingRowView[];
} {
  const settlementOrder: string[] = [];
  for (const r of rows) {
    const key = r.settlement_no || r.closed_invoice_no;
    if (key && !settlementOrder.includes(key)) settlementOrder.push(key);
  }
  const views = rows.map((r) => {
    const key = r.settlement_no || r.closed_invoice_no || "";
    const idx = key ? settlementOrder.indexOf(key) : 0;
    return buildTrackingView(r, Math.max(0, idx));
  });
  const rank: Record<TrackingGroup, number> = {
    settled: 0, delivered_unsettled: 1, in_delivery: 2, warehouse: 3, cancelled: 4,
  };
  const active = views.filter((v) => !v.cancelled).sort((a, b) => {
    if (rank[a.group] !== rank[b.group]) return rank[a.group] - rank[b.group];
    if (a.group === "settled") {
      const ia = settlementOrder.indexOf(a.settlement_key || "");
      const ib = settlementOrder.indexOf(b.settlement_key || "");
      if (ia !== ib) return ia - ib;
    }
    return String(b.created_at).localeCompare(String(a.created_at));
  });
  const cancelled = views.filter((v) => v.cancelled);
  return { active, cancelled };
}

export function filterTrackingRows(
  rows: TrackingRowView[],
  f: { q?: string; status?: string; moderator?: string; area?: string; from?: string; to?: string },
): TrackingRowView[] {
  const q = (f.q || "").trim().toLowerCase();
  return rows.filter((r) => {
    if (f.status && f.status !== "all") {
      if (f.status === "cancelled" && !r.cancelled) return false;
      if (f.status !== "cancelled" && r.group !== f.status) return false;
    }
    if (f.moderator && f.moderator !== "all" && String(r.moderator || "") !== f.moderator) return false;
    if (f.area && f.area !== "all" && String(r.area || "") !== f.area) return false;
    if (f.from && r.created_at < f.from) return false;
    if (f.to && r.created_at > f.to) return false;
    if (!q) return true;
    const hay = [r.bill_no, r.phone, r.customer_name, r.order_number].join(" ").toLowerCase();
    return hay.includes(q);
  });
}

export function canSeeFullPhone(roles: readonly string[] | null | undefined): boolean {
  return !!roles && roles.some((r) => (FULL_PHONE_ROLES as readonly string[]).includes(r));
}

export function maskTrackingPhone(phone: string | null | undefined, full: boolean): string {
  if (full) return phone || "—";
  const digits = String(phone ?? "").replace(/[^0-9]/g, "");
  if (digits.length < 7) return digits ? "***" : "—";
  return `${digits.slice(0, 3)}*****${digits.slice(-3)}`;
}

const cairoYmd = (now: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const v = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${v("year")}-${v("month")}-${v("day")}`;
};

/** Current Cairo month, first day → today. Default tracking range. */
export function currentCairoMonthRange(now: Date = new Date()): { from: string; to: string } {
  const today = cairoYmd(now);
  return { from: today.slice(0, 8) + "01", to: today };
}

/** Inclusive last 30 Cairo calendar days, ending today. */
export function last30CairoDaysRange(now: Date = new Date()): { from: string; to: string } {
  const today = cairoYmd(now);
  const [y, m, d] = today.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d - 29));
  const from = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}-${String(start.getUTCDate()).padStart(2, "0")}`;
  return { from, to: today };
}

/** Previous Cairo calendar month, first day → last day. */
export function previousCairoMonthRange(now: Date = new Date()): { from: string; to: string } {
  const today = cairoYmd(now);
  const [y, m] = today.split("-").map(Number);
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const lastDay = new Date(Date.UTC(prevY, prevM, 0)).getUTCDate();
  const mm = String(prevM).padStart(2, "0");
  return { from: `${prevY}-${mm}-01`, to: `${prevY}-${mm}-${String(lastDay).padStart(2, "0")}` };
}
