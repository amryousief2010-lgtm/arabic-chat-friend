// Pure helpers for the addBulkShipments DRY-RUN payload builder (phase 2). NO network, NO Deno globals, NO Zodex call.
// Field list comes from the official Zodex portal API docs (copied 2026-12-11, /workspace/capital/zodex-api/zodex_portal_api_docs.md):
//   POST https://zodex-eg.com/api/shipment.php?action=addBulkShipments, max 1000 shipments per request, ONE request for the whole batch,
//   body {user, password, shipments:[{sector_id*, keyword, product_name, product_desc, phone_1*, phone_2, service_type, price*, weight,
//   address*, notes, client_name*, order_id, email, client_id, quantity}]}  (* required). "user"/"password" must NOT be inside a shipment.
//   Response {"response":[{waybill, id, qr_code, order_id, sector_store_name}]} — order_id is echoed, so waybills map back to orders.
// The docs list NO cancel/update action and NO error codes for this endpoint.

import {
  isZodexUploadEligible,
  ZODEX_UPLOAD_INELIGIBLE_AR,
  type ZodexUploadOrder,
} from "./zodexEligibility.ts";

export const ADD_BULK_ACTION = "addBulkShipments";
export const MAX_SHIPMENTS_PER_REQUEST = 1000;
/** Zodex service_type: 1 = تسليم و تحصيل (deliver + collect COD). 2 (exchange) and 3 (return parcel) are never produced here. */
export const SERVICE_DELIVER_AND_COLLECT = 1;
/** Orders in these statuses are never shippable. */
export const FINAL_STATUSES = ["delivered", "cancelled", "returned", "draft"] as const;

export type ErrorCode =
  | "ORDER_NOT_FOUND" | "NOT_ZODEX_CARRIER" | "NOT_ZODEX_UPLOAD_ELIGIBLE" | "PICKUP_EXCLUDED" | "STATUS_NOT_SHIPPABLE" | "HAS_WAYBILL" | "ALREADY_SENT"
  | "SECTOR_MISSING" | "SECTOR_UNCONFIRMED" | "SECTOR_UNKNOWN"
  | "PHONE_INVALID" | "NAME_MISSING" | "ADDRESS_MISSING"
  | "COD_INVALID" | "COD_MISMATCH" | "PREPAID_NEGATIVE" | "PREPAID_EXCEEDS_TOTAL" | "WEIGHT_MISSING";
export type WarningCode = "WEIGHT_PARTIAL" | "PHONE2_DROPPED" | "SECTOR_BASIS_CHANGED" | "DUPLICATE_IN_BATCH" | "NOTES_TRUNCATED";

export const MESSAGES_AR: Record<ErrorCode | WarningCode, string> = {
  ORDER_NOT_FOUND: "الطلب غير موجود أو مش مسموح لك تشوفه",
  NOT_ZODEX_CARRIER: "الطلب مش على زودكس (شركة شحن أو مندوب خاص)",
  NOT_ZODEX_UPLOAD_ELIGIBLE: ZODEX_UPLOAD_INELIGIBLE_AR,
  PICKUP_EXCLUDED: "طلبات الاستلام من المخزن مستبعدة لحد ما م. عمرو يقرر",
  STATUS_NOT_SHIPPABLE: "حالة الطلب لا تسمح بالإرسال",
  HAS_WAYBILL: "الطلب عليه بوليصة بالفعل",
  ALREADY_SENT: "تم إرسال الطلب مسبقاً إلى زودكس",
  SECTOR_MISSING: "قطاع زودكس غير محدد",
  SECTOR_UNCONFIRMED: "قطاع زودكس لم يتم تأكيده من المودريتور",
  SECTOR_UNKNOWN: "القطاع غير موجود في قائمة زودكس أو غير نشط",
  PHONE_INVALID: "رقم الموبايل غير صحيح (لازم 11 رقم يبدأ بـ 010/011/012/015)",
  NAME_MISSING: "اسم العميل ناقص",
  ADDRESS_MISSING: "العنوان ناقص",
  COD_INVALID: "مبلغ التحصيل لازم يكون رقم صحيح صفر أو أكبر",
  COD_MISMATCH: "إجمالي الطلب مش مطابق لحساب الأصناف والشحن (راجع الطلب)",
  PREPAID_NEGATIVE: "المبلغ المدفوع مقدماً غير صحيح (فيه قيمة سالبة)",
  PREPAID_EXCEEDS_TOTAL: "المبلغ المدفوع مقدماً أكبر من إجمالي الطلب، التحصيل هيطلع بالسالب",
  WEIGHT_MISSING: "الوزن غير محسوب (الأصناف بدون وزن معروف)",
  WEIGHT_PARTIAL: "بعض الأصناف وزنها مجهول، الوزن المرسل جزئي",
  PHONE2_DROPPED: "الموبايل التاني غير صالح وتم تجاهله",
  SECTOR_BASIS_CHANGED: "المدينة اتغيرت بعد تأكيد القطاع، راجع القطاع",
  DUPLICATE_IN_BATCH: "فيه طلب تاني في نفس الدفعة بنفس الموبايل والمبلغ",
  NOTES_TRUNCATED: "الملاحظات اتقصّت",
};

export interface OrderItemSnap { quantity: number; unit: string | null; pack_weight_kg: number | null; product_name: string | null; product_id?: string | null; is_gift?: boolean | null; offer_name?: string | null }
export interface OrderSnap {
  id: string; order_number: string; status: string | null;
  shipping_company: string | null; fulfillment_type: string | null; shipping_bill_no: string | null;
  source_warehouse_id?: string | null; source_warehouse_name?: string | null;
  zodex_sent_at?: string | null;
  subtotal: number | null; discount: number | null; delivery_fee: number | null; extra_charge: number | null; total: number | null;
  deposit_amount: number | null; vodafone_cash_amount: number | null; instapay_amount: number | null; bank_transfer_amount: number | null; other_amount: number | null;
  notes: string | null; delivery_address: string | null;
  customer_name: string | null; customer_phone: string | null; customer_phone2: string | null; customer_address: string | null;
  customer_governorate: string | null; customer_city: string | null;
  zodex_sector_id: number | null; zodex_sector_confirmed: boolean; zodex_sector_basis: string | null;
  items: OrderItemSnap[];
  /** orders -> order_offer_instances (offer/box badge on the coceg order card). Optional. */
  offer_instances?: { offer_name: string | null; quantity?: number | null }[] | null;
}
export interface SectorSnap { sector_id: number; is_active: boolean }

export interface ZodexShipment {
  sector_id: string; product_name: string; product_desc: string; phone_1: string; phone_2?: string;
  service_type: number; price: number; weight: string; address: string; notes?: string; client_name: string; order_id: string;
}
export interface OrderResult { order_id: string; order_number: string; ok: boolean; errors: { code: ErrorCode; message: string }[]; warnings: { code: WarningCode; message: string }[]; shipment?: ZodexShipment; cod?: number; weight_kg?: number | null }

const num = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** Prepaid / transfer / deposit fields that reduce the cash Zodex should collect. */
export const PREPAID_FIELDS = ["deposit_amount", "vodafone_cash_amount", "instapay_amount", "bank_transfer_amount", "other_amount"] as const;

export type PrepaidOrderFields = Partial<Record<(typeof PREPAID_FIELDS)[number], number | string | null | undefined>>;

/** Sum of prepaid amounts. Missing / non-numeric values count as 0; callers must reject negatives separately. */
export function prepaidAmount(o: PrepaidOrderFields | null | undefined): number {
  if (!o) return 0;
  return PREPAID_FIELDS.reduce((s, k) => s + num(o[k]), 0);
}

/** True when any prepaid field is present and negative (or non-numeric after being set). */
export function hasNegativePrepaid(o: PrepaidOrderFields | null | undefined): boolean {
  if (!o) return false;
  for (const k of PREPAID_FIELDS) {
    const raw = o[k];
    if (raw == null || raw === "") continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return true;
  }
  return false;
}

/**
 * Zodex COD (`price` / `zodex_bulk_sent_cod.sent_cod`) = order total − prepaid.
 * Returns null when total is missing / not finite.
 */
export function zodexCollectAmount(total: number | null | undefined, prepaid: number): number | null {
  if (total == null || !Number.isFinite(Number(total))) return null;
  return Number(total) - prepaid;
}

/** Same normalisation as SQL zodex_norm(). Keep in sync with the migration. */
export function normalizeArabic(t: string | null | undefined): string {
  return String(t ?? "").toLowerCase()
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[-_/\\.,;:()،؛"'!?؟]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Egyptian mobile: 11 digits 01[0125]xxxxxxxx. Accepts +20 / 0020 / spaces / Arabic digits. Returns null when invalid. */
export function normalizeEgyptMobile(raw: string | null | undefined): string | null {
  let d = String(raw ?? "").replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/\D/g, "");
  if (d.startsWith("0020")) d = d.slice(4); else if (d.startsWith("20") && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith("1")) d = "0" + d;
  return /^01[0125]\d{8}$/.test(d) ? d : null;
}

export function maskPhone(p: string | null | undefined): string { const d = String(p ?? ""); return d.length >= 4 ? "*******" + d.slice(-3) : "***"; }

/** Weight in kg. order_items.quantity is already KILOGRAMS for unit «كجم» products (price is per kg; verified quantity×unit_price = subtotal).
 *  For other units we multiply by pack_weight_kg when it exists; otherwise the line is unknown (never guessed). */
export function computeWeightKg(items: OrderItemSnap[]): { kg: number; unknownLines: number; knownLines: number } {
  let kg = 0, unknown = 0, known = 0;
  for (const it of items) {
    const q = num(it.quantity);
    if (it.unit === "كجم") { kg += q; known++; }
    else if (it.pack_weight_kg != null && num(it.pack_weight_kg) > 0) { kg += q * num(it.pack_weight_kg); known++; }
    else unknown++;
  }
  return { kg: Math.round(kg * 1000) / 1000, unknownLines: unknown, knownLines: known };
}

export function formatWeight(kg: number): string {
  const s = String(Math.round(kg * 1000) / 1000);
  return (s + " kg").slice(0, 20);
}

// -- Item text sent to Zodex, in the SAME wording as the coceg order card (2026-12-22, m. Amr / m. Alaa) --
// Mirrors src/pages/Orders.tsx (formatItemQty + name cleaning + summarizeOrderItems): e.g. "2 ك رقاب", "ك كفتة",
// "نص لحم قطع", "ربع ك لحم مدخن". Keep in sync with the card.

export const PRODUCT_NAME_MAX = 250;

const CARD_MASS_UNITS = ["كجم", "كيلو", "كيلوجرام", "kg", "جم", "جرام", "g"];
const isCardMass = (u?: string | null) => CARD_MASS_UNITS.includes((u || "").trim().toLowerCase());

/** Same as Orders.tsx formatItemQty. */
export function formatCardQty(qty: number, unit?: string | null): string {
  const mass = isCardMass(unit);
  let q = qty;
  let suffix = unit || "";
  if (mass) {
    suffix = "ك";
    if (unit === "جم" || unit === "جرام" || unit === "g") q = qty / 1000;
  }
  const fractions: Record<string, string> = { "0.25": "ربع", "0.5": "نص", "0.75": "٣/٤" };
  const whole = Math.floor(q);
  const frac = +(q - whole).toFixed(2);
  const fracLabel = fractions[String(frac)];
  let qtyStr: string;
  if (whole === 0 && fracLabel) qtyStr = fracLabel;
  else if (whole > 0 && fracLabel) qtyStr = `${whole + " و" + fracLabel}`;
  else if (whole === 1 && frac === 0) qtyStr = "";
  else qtyStr = q % 1 === 0 ? String(whole) : String(q);
  if (mass && whole === 0 && fracLabel === "نص") suffix = "";
  if (!suffix) return qtyStr || String(q);
  return qtyStr ? `${qtyStr + " " + suffix}` : suffix;
}

/** Same name cleaning as the coceg order card: drops "(عرض)" and the word "نعام". */
export function cleanCardName(name: string): string {
  const cleaned = String(name ?? "")
    .replace(/\s*\(عرض\)\s*/g, " ")
    .replace(/(^|\s)نعام(?=\s|$)/g, "$1")
    .replace(/\s+/g, " ").trim();
  return cleaned || String(name ?? "").trim();
}

const normSummaryName = (name: string) =>
  (name || "").replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().toLowerCase();

/** Same grouping as src/lib/orderItemSummary.ts summarizeOrderItems (same product + unit, mass unified to kg),
 *  plus gift lines kept separate so the "(هدية)" tag stays accurate. */
export function cardItemLines(items: OrderItemSnap[]): string[] {
  const map = new Map<string, { name: string; quantity: number; unit: string | null; gift: boolean }>();
  for (const it of items || []) {
    const rawName = String(it.product_name ?? "");
    // Orders.tsx: unit = products.unit || 'كجم'
    const unit0 = it.unit || "كجم";
    const mass = isCardMass(unit0);
    const u = unit0.trim().toLowerCase();
    const unitKey = mass ? "kg" : u;
    const idKey = it.product_id ? "id:" + it.product_id : "nm:" + normSummaryName(rawName);
    const gift = !!it.is_gift;
    const key = idKey + "|" + unitKey + (gift ? "|gift" : "");
    const qty = num(it.quantity) / (["جم", "جرام", "g"].includes(u) ? 1000 : 1);
    const ex = map.get(key);
    if (ex) ex.quantity = +(ex.quantity + qty).toFixed(4);
    else map.set(key, { name: rawName, quantity: +qty.toFixed(4), unit: mass ? "كجم" : unit0, gift });
  }
  const lines: string[] = [];
  for (const g of map.values()) {
    const name = cleanCardName(g.name);
    if (!name) continue;
    lines.push(formatCardQty(g.quantity, g.unit) + " " + name + (g.gift ? " (هدية)" : ""));
  }
  return lines;
}

/** Offer / box badge(s) exactly as the coceg card shows them (offer instances first, else item offer_name). */
export function cardOfferLabels(o: Pick<OrderSnap, "items" | "offer_instances">): string[] {
  const inst = (o.offer_instances || []).filter((e) => String(e?.offer_name ?? "").trim() !== "");
  if (inst.length) return inst.map((e) => { const q = num(e.quantity) || 1; return String(e.offer_name).trim() + (q > 1 ? " × " + q : ""); });
  const set: string[] = [];
  for (const it of o.items || []) { const n = String(it.offer_name ?? "").trim(); if (n && !set.includes(n)) set.push(n); }
  return set;
}

/** Join lines with "، " and cut at a whole line when longer than max (adds "…" only when something was cut). */
export function joinWithin(lines: string[], max: number, sep = "، "): string {
  const full = lines.join(sep);
  if (full.length <= max) return full;
  const kept: string[] = [];
  for (const l of lines) {
    const cand = [...kept, l].join(sep) + "…";
    if (cand.length > max) break;
    kept.push(l);
  }
  if (kept.length) return kept.join(sep) + "…";
  return (lines[0] ?? "").slice(0, Math.max(0, max - 1)) + "…";
}

/** product_name (<=250): coceg-card item lines, e.g. "2 ك رقاب" or "نص لحم قطع، ك كفتة، …". */
function productNames(items: OrderItemSnap[]): string {
  return joinWithin(cardItemLines(items), PRODUCT_NAME_MAX);
}
/** product_desc: offer/box name (if any) + every coceg-card item line, e.g. "بوكس العاصمة 1420: نص لحم قطع، ك كفتة، …". */
export function productDesc(o: Pick<OrderSnap, "items" | "offer_instances">): string {
  const lines = cardItemLines(o.items || []);
  const offers = cardOfferLabels(o);
  const body = lines.join("، ");
  return offers.length ? offers.join(" + ") + ": " + body : body;
}

/** Validate ONE order and build its shipment. The order is never modified; delivery_fee / offer prices are read only for the total check. */
export interface BuildOptions { allow_pickup?: boolean; }

export function buildOrderShipment(o: OrderSnap, sectors: Map<number, SectorSnap>, opts: BuildOptions = {}): OrderResult {
  const errors: OrderResult["errors"] = [];
  const warnings: OrderResult["warnings"] = [];
  const E = (code: ErrorCode) => errors.push({ code, message: MESSAGES_AR[code] });
  const W = (code: WarningCode) => warnings.push({ code, message: MESSAGES_AR[code] });

  if (o.shipping_company != null && String(o.shipping_company).trim() !== "") E("NOT_ZODEX_CARRIER");
  // GM rule: upload to Zodex ONLY for Agouza pickup / Agouza delivery (no private courier).
  if (!isZodexUploadEligible(o as ZodexUploadOrder)) E("NOT_ZODEX_UPLOAD_ELIGIBLE");
  // 2026-12-21 (م. عمرو يوسف): طلبات الاستلام من العجوزة (pickup) تتسجل وتتربط زي الطلبات العادية.
  if (o.fulfillment_type !== "pickup" && o.fulfillment_type !== "delivery") {
    E("PICKUP_EXCLUDED");
  }
  if (!o.status || (FINAL_STATUSES as readonly string[]).includes(o.status)) E("STATUS_NOT_SHIPPABLE");
  if (o.shipping_bill_no && String(o.shipping_bill_no).trim() !== "") E("HAS_WAYBILL");
  if (String(o.zodex_sent_at ?? "").trim() !== "") E("ALREADY_SENT");

  // sector: must be set, confirmed by a moderator and still active in the Zodex list
  if (o.zodex_sector_id == null) E("SECTOR_MISSING");
  else {
    const s = sectors.get(Number(o.zodex_sector_id));
    if (!s || !s.is_active) E("SECTOR_UNKNOWN");
    else if (!o.zodex_sector_confirmed) E("SECTOR_UNCONFIRMED");
    else if (o.zodex_sector_basis != null) {
      const now = normalizeArabic(o.customer_governorate) + "|" + normalizeArabic(o.customer_city);
      if (now !== o.zodex_sector_basis) W("SECTOR_BASIS_CHANGED");
    }
  }

  const phone1 = normalizeEgyptMobile(o.customer_phone);
  if (!phone1) E("PHONE_INVALID");
  let phone2: string | undefined;
  if (String(o.customer_phone2 ?? "").trim() !== "") {
    const p2 = normalizeEgyptMobile(o.customer_phone2);
    if (p2 && p2 !== phone1) phone2 = p2; else if (!p2) W("PHONE2_DROPPED");
  }
  const name = String(o.customer_name ?? "").trim();
  if (!name) E("NAME_MISSING");
  const address = String(o.delivery_address ?? "").trim() || String(o.customer_address ?? "").trim();
  if (!address) E("ADDRESS_MISSING");

  // COD sent to Zodex is remaining cash: total − prepaid (deposit / InstaPay / Vodafone Cash / bank / other).
  // total may be 0 (100% discount) and prepaid may cover the full total; both yield COD 0, which Zodex accepts.
  const total = o.total == null ? NaN : Number(o.total);
  if (!Number.isFinite(total) || total < 0 || Math.round(total) !== total) E("COD_INVALID");
  else {
    const parts = num(o.subtotal) - num(o.discount) + num(o.delivery_fee) + num(o.extra_charge);
    if (Math.abs(parts - total) > 0.5) E("COD_MISMATCH");
  }
  if (hasNegativePrepaid(o)) E("PREPAID_NEGATIVE");
  const prepaid = prepaidAmount(o);
  const cod = Number.isFinite(total) ? total - prepaid : NaN;
  if (Number.isFinite(total) && prepaid > total) E("PREPAID_EXCEEDS_TOTAL");
  else if (Number.isFinite(cod) && (cod < 0 || Math.round(cod) !== cod)) E("COD_INVALID");

  const w = computeWeightKg(o.items || []);
  if (!(w.kg > 0)) E("WEIGHT_MISSING"); else if (w.unknownLines > 0) W("WEIGHT_PARTIAL");

  const base: OrderResult = { order_id: o.id, order_number: o.order_number, ok: false, errors, warnings };
  if (errors.length) return base;

  let notes = String(o.notes ?? "").trim();
  if (notes.length > 500) { notes = notes.slice(0, 500); W("NOTES_TRUNCATED"); }
  const shipment: ZodexShipment = {
    sector_id: String(o.zodex_sector_id),
    product_name: productNames(o.items) || "منتجات لحوم",
    product_desc: productDesc(o),
    phone_1: phone1!,
    ...(phone2 ? { phone_2: phone2 } : {}),
    service_type: SERVICE_DELIVER_AND_COLLECT,
    price: cod,
    weight: formatWeight(w.kg),
    address,
    ...(notes ? { notes } : {}),
    client_name: name.slice(0, 250),
    order_id: String(o.order_number).slice(0, 255),
  };
  return { ...base, ok: true, shipment, cod, weight_kg: w.kg };
}

export interface BuildResult {
  dry_run: true;
  action: typeof ADD_BULK_ACTION;
  docs: "zodex_portal_api_docs 2026-12-11";
  requested: number; ready: number; failed: number;
  /** Body WITHOUT credentials. The future sender adds user/password server-side; this builder never has them. */
  body: { shipments: ZodexShipment[] };
  results: OrderResult[];
}

export function buildBulkPayload(orders: OrderSnap[], missingIds: string[], sectors: Map<number, SectorSnap>, opts: BuildOptions = {}): BuildResult {
  if (orders.length + missingIds.length > MAX_SHIPMENTS_PER_REQUEST) throw new Error("TOO_MANY_ORDERS: max " + MAX_SHIPMENTS_PER_REQUEST);
  const results: OrderResult[] = orders.map((o) => buildOrderShipment(o, sectors, opts));
  for (const id of missingIds) results.push({ order_id: id, order_number: "", ok: false, warnings: [], errors: [{ code: "ORDER_NOT_FOUND", message: MESSAGES_AR.ORDER_NOT_FOUND }] });
  // duplicates inside the batch (same phone + COD): warn on the later ones, never silently drop
  const seen = new Map<string, string>();
  for (const r of results) {
    if (!r.ok || !r.shipment) continue;
    const key = r.shipment.phone_1 + "|" + r.shipment.price;
    if (seen.has(key)) r.warnings.push({ code: "DUPLICATE_IN_BATCH", message: MESSAGES_AR.DUPLICATE_IN_BATCH });
    else seen.set(key, r.order_number);
  }
  const shipments = results.filter((r) => r.ok && r.shipment).map((r) => r.shipment!);
  return { dry_run: true, action: ADD_BULK_ACTION, docs: "zodex_portal_api_docs 2026-12-11", requested: results.length, ready: shipments.length, failed: results.length - shipments.length, body: { shipments }, results };
}

export interface ZodexBulkResponseRow {
  waybill: string;
  id: string | null;
  qr_code: string | null;
  order_id: string;
  sector_store_name: string | null;
}

/** Parses both { response: [...] } and bare [...] shapes from addBulkShipments. */
export function parseAddBulkResponse(payload: unknown): ZodexBulkResponseRow[] {
  const raw = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as Record<string, unknown>).response)
      ? ((payload as Record<string, unknown>).response as unknown[])
      : [];
  const rows: ZodexBulkResponseRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const waybill = String(r.waybill ?? "").trim();
    const order_id = String(r.order_id ?? "").trim();
    if (!order_id) continue;
    rows.push({
      waybill,
      id: r.id != null && String(r.id).trim() !== "" ? String(r.id).trim() : null,
      qr_code: r.qr_code != null && String(r.qr_code).trim() !== "" ? String(r.qr_code).trim() : null,
      order_id,
      sector_store_name: r.sector_store_name != null && String(r.sector_store_name).trim() !== "" ? String(r.sector_store_name).trim() : null,
    });
  }
  return rows;
}
