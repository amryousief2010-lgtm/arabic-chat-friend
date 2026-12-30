/** Live COC shipping mirror/pull helpers. Pure functions so vitest can cover idempotence. */

export const SHIPPING_BACKFILL_FROM = "2026-12-29T21:00:00.000Z"; // 2026-12-30 00:00 Asia/Riyadh
export const ZODEX_INITIAL_STATUS = 1; // طلب بيك أب
export const AGOUZA_WAREHOUSE_ID = "a970d469-37df-40e1-b99f-a49195a3778e";
export const AGOUZA_BRANCH_NAME = "فرع المهندسين";

export type ShippingSource = "coc_order" | "zodex_sync" | "zodex_import" | "coc";

export interface LiveShipment {
  waybill: string;
  order_id?: string | null;
  recipient_name?: string | null;
  phone1?: string | null;
  phone2?: string | null;
  address?: string | null;
  area_id?: string | null;
  governorate_id?: string | null;
  branch_id?: string | null;
  status_code: number;
  cod?: number | null;
  shipping_fee?: number | null;
  product_text?: string | null;
  moderator?: string | null;
  notes?: string | null;
  source: string;
}

export interface StatusHistoryRow {
  waybill: string;
  from_code: number | null;
  to_code: number;
  note?: string | null;
}

export function normalizeWaybill(value: string | null | undefined): string {
  return String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

export function isShippingWaybill(value: string | null | undefined): boolean {
  return /^ZX[0-9]+[PR]?$/.test(normalizeWaybill(value));
}

export function orderCod(total: number | null | undefined, prepaid: number): number | null {
  if (total == null || !Number.isFinite(Number(total))) return null;
  return Number(total) - (Number.isFinite(prepaid) ? prepaid : 0);
}

export function isAgouzaOrder(opts: {
  source_warehouse_id?: string | null;
  source_warehouse_name?: string | null;
  fulfillment_type?: string | null;
}): boolean {
  const name = String(opts.source_warehouse_name ?? "").trim();
  if (name && /عجوز/.test(name)) return true;
  if (String(opts.source_warehouse_id ?? "") === AGOUZA_WAREHOUSE_ID) return true;
  const ft = String(opts.fulfillment_type ?? "").trim().toLowerCase();
  return ft === "pickup" || ft === "delivery" ? String(opts.source_warehouse_id ?? "") === AGOUZA_WAREHOUSE_ID : false;
}

function filled(value: unknown): boolean {
  return value != null && String(value).trim() !== "";
}

/** Keep one row per waybill. Existing import/source wins; empty fields fill from the incoming row. */
export function mergeShipment(existing: LiveShipment | null, incoming: LiveShipment): LiveShipment {
  const waybill = normalizeWaybill(incoming.waybill);
  if (!existing) {
    return { ...incoming, waybill, status_code: incoming.status_code || ZODEX_INITIAL_STATUS };
  }
  const keepSource = existing.source === "zodex_import" || existing.source === "coc_order"
    ? existing.source
    : (incoming.source || existing.source);
  return {
    waybill,
    order_id: existing.order_id || incoming.order_id || null,
    recipient_name: filled(existing.recipient_name) ? existing.recipient_name : incoming.recipient_name,
    phone1: filled(existing.phone1) ? existing.phone1 : incoming.phone1,
    phone2: filled(existing.phone2) ? existing.phone2 : incoming.phone2,
    address: filled(existing.address) ? existing.address : incoming.address,
    area_id: existing.area_id || incoming.area_id || null,
    governorate_id: existing.governorate_id || incoming.governorate_id || null,
    branch_id: existing.branch_id || incoming.branch_id || null,
    status_code: existing.status_code,
    cod: existing.cod != null ? existing.cod : incoming.cod,
    shipping_fee: existing.shipping_fee != null ? existing.shipping_fee : incoming.shipping_fee,
    product_text: filled(existing.product_text) ? existing.product_text : incoming.product_text,
    moderator: filled(existing.moderator) ? existing.moderator : incoming.moderator,
    notes: filled(existing.notes) ? existing.notes : incoming.notes,
    source: keepSource,
  };
}

export function upsertByWaybill(store: Map<string, LiveShipment>, incoming: LiveShipment): { row: LiveShipment; created: boolean } {
  const key = normalizeWaybill(incoming.waybill);
  const existing = store.get(key) ?? null;
  const row = mergeShipment(existing, { ...incoming, waybill: key });
  store.set(key, row);
  return { row, created: !existing };
}

export function applyStatusChange(
  store: Map<string, LiveShipment>,
  history: StatusHistoryRow[],
  waybill: string,
  nextCode: number | null | undefined,
  note?: string | null,
): { changed: boolean; created: boolean } {
  if (nextCode == null || !Number.isFinite(Number(nextCode))) return { changed: false, created: false };
  const key = normalizeWaybill(waybill);
  const code = Number(nextCode);
  let row = store.get(key) ?? null;
  let created = false;
  if (!row) {
    row = { waybill: key, status_code: code, source: "zodex_sync" };
    store.set(key, row);
    history.push({ waybill: key, from_code: null, to_code: code, note: note ?? "zodex_sync" });
    return { changed: true, created: true };
  }
  if (row.status_code === code) return { changed: false, created: false };
  history.push({ waybill: key, from_code: row.status_code, to_code: code, note: note ?? "zodex_status" });
  store.set(key, { ...row, status_code: code });
  return { changed: true, created };
}

export function scrapeRowToShipment(row: {
  bill_no: string;
  receiver?: string | null;
  phones?: string[] | null;
  cod?: number | null;
  status_code?: number | null;
  moderator_text?: string | null;
  snap?: { product_text?: string | null; cod?: number | null } | null;
}): LiveShipment {
  const phones = row.phones || [];
  return {
    waybill: normalizeWaybill(row.bill_no),
    recipient_name: row.receiver || null,
    phone1: phones[0] || null,
    phone2: phones[1] || null,
    status_code: row.status_code ?? ZODEX_INITIAL_STATUS,
    cod: row.snap?.cod ?? row.cod ?? null,
    product_text: row.snap?.product_text || null,
    moderator: row.moderator_text || null,
    source: "zodex_sync",
  };
}

export const ZODEX_SCRAPE_STOPPED = "سحب زودكس متوقف — الإدخال يدوي";

export function formatSyncIndicator(state: {
  last_sync_at?: string | null;
  last_success_at?: string | null;
  mirrored_count?: number | null;
  pulled_count?: number | null;
  last_error?: string | null;
  scrape_pull_enabled?: boolean | null;
} | null): { lastSync: string; mirrored: number; pulled: number; error: string | null; pull: string | null } {
  const stopped = state?.scrape_pull_enabled !== true;
  return {
    lastSync: state?.last_success_at || state?.last_sync_at || "لم تتم بعد",
    mirrored: Number(state?.mirrored_count || 0),
    pulled: Number(state?.pulled_count || 0),
    pull: stopped ? ZODEX_SCRAPE_STOPPED : null,
    error: stopped
      ? null
      : state?.last_error
        ? String(state.last_error)
        : Number(state?.pulled_count || 0) === 0
          ? "سحب زودكس لم يتم"
          : null,
  };
}

/** Manual /shipping/new waybill. Empty means the page may still allocate a local number. */
export function parseManualWaybill(value: string | null | undefined): { ok: true; waybill: string | null } | { ok: false; reason: string } {
  const waybill = normalizeWaybill(value);
  if (!waybill) return { ok: true, waybill: null };
  if (!isShippingWaybill(waybill)) return { ok: false, reason: "رقم البوليصة لازم يكون ZX وبعده أرقام" };
  return { ok: true, waybill };
}

export function backfillWindowNeeded(opts: {
  backfillCompletedAt?: string | null;
  scrapeFrom: string;
}): boolean {
  if (opts.backfillCompletedAt) return false;
  return new Date(opts.scrapeFrom).getTime() > new Date(SHIPPING_BACKFILL_FROM).getTime();
}
