// Pure rules for the Zodex delivery-confirmation step (no Deno / network globals).
// Used by sync-zodex-api-status mode "auto" after it decides an order is delivered.
// Unit-tested in src/lib/__tests__/zodexDeliveryConfirm.test.ts.
//
// Rule (م. عمرو يوسف, 2026-12-14):
//   waybill linked + Zodex says delivered →
//     * delivered amount AND items match the coc order → confirmed receipt automatically
//       (collection_status = 'collected', delivery_confirmation = 'auto_confirmed').
//     * amount OR items differ → still delivered with its waybill, but delivery_confirmation = 'pending_review'
//       («قيد المراجعة»), a zodex_delivery_reviews row + an in-app notification for م. آلاء حامد. Not confirmed
//       receipt (collection_status stays as it is) until she confirms.
//
// What Zodex exposes (checked on prod 2026-12-14):
//   * API getCurrentStatus / statusHistory: status only (codes 5 تسليم ناجح, 18 تسليم جزئي, 21 مرتجع جزئي …). No COD, no items.
//   * Portal shippings page (scraped by sync-zodex-shipments): «مبلغ التحصيل» (COD), «اسم المنتج» (free text typed when
//     the waybill was created — NOT a structured list of delivered items), «نوع الخدمة», «نوع التاسك», «حالة الشحنة».
//   So there is no structured "delivered items" list anywhere. Item differences are detected from the signals that
//   do exist: partial-delivery / partial-return status (18 / 21), a replacement / partial service or task type, and a
//   COD that Zodex changed after the waybill was first seen. The product text is shown to م. آلاء for comparison.

export const PARTIAL_DELIVERY_CODES = new Set([18, 21]);

export type ConfirmVerdict = "auto_confirm" | "review";
export type ReviewReason =
  | "partial_delivery"      // API 18 تسليم جزئي
  | "partial_return"        // API 21 مرتجع جزئي
  | "amount_unknown"        // no Zodex COD for this waybill (not seen by the scrape)
  | "amount_differs"        // Zodex COD ≠ order total (and not order total + a known Zodex shipping fee)
  | "cod_changed_by_zodex"  // COD on Zodex changed after the waybill was first seen
  | "replacement_or_partial_service" // «نوع الخدمة» / «نوع التاسك» says replacement / partial / return
  | "order_total_missing"
  | "coc_cancelled_but_zodex_delivered" // backlog only: coc says cancelled, Zodex says delivered
  | "manual_waybill"        // backlog only: waybill typed by staff (lock_manual_waybill) → never auto-confirmed
  | "items_changed_after_send"; // addBulkShipments waybill: coc items/quantities edited after sending

export interface ShipmentSnapshot {
  cod: number | null;
  cod_first?: number | null;
  status_text?: string | null;
  product_text?: string | null;
  service_type?: string | null;
  task_type?: string | null;
}

export interface ConfirmInput {
  order_total: number | null | undefined;
  /** Prepaid / transfer / deposit already collected. Expected Zodex COD = total − prepaid. */
  order_prepaid?: number | null;
  order_delivery_fee?: number | null;
  api_code: number | null | undefined;
  snapshot: ShipmentSnapshot | null | undefined;
  /** Zodex shipping fees the customer pays on top of a coc order with delivery_fee = 0 (e.g. 110, 120). [] = strict. */
  shipping_fee_allowances: number[];
}

export interface ConfirmResult {
  verdict: ConfirmVerdict;
  reasons: ReviewReason[];
  delivered_amount: number | null;
  amount_match: "exact" | "shipping_fee" | null;
}

const CENT = 0.5;
const SERVICE_RE = /استبدال|تبديل|جزئ|مرتجع|ارتجاع|replace|exchange|partial|return/i;

const nFin = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Remaining cash Zodex should collect: total − prepaid. Null when total is missing / not finite. */
export function expectedCollectAmount(total: number | null | undefined, prepaid: number | null | undefined): number | null {
  const t = nFin(total);
  if (t == null) return null;
  return t - (nFin(prepaid) ?? 0);
}

export function compareAmount(total: number, cod: number, deliveryFee: number, allowances: number[]): "exact" | "shipping_fee" | null {
  if (Math.abs(cod - total) < CENT) return "exact";
  // Zodex adds its own shipping fee to COD only when the coc order did not already carry a delivery fee.
  if (!(deliveryFee > 0)) {
    for (const fee of allowances) if (Number.isFinite(fee) && fee > 0 && Math.abs(cod - total - fee) < CENT) return "shipping_fee";
  }
  return null;
}

export function decideDeliveryConfirmation(input: ConfirmInput): ConfirmResult {
  const reasons: ReviewReason[] = [];
  const code = input.api_code == null ? null : Number(input.api_code);
  if (code === 18) reasons.push("partial_delivery");
  if (code === 21) reasons.push("partial_return");

  const snap = input.snapshot ?? null;
  const snapCod = snap && snap.cod != null && Number.isFinite(Number(snap.cod)) ? Number(snap.cod) : null;
  const total = nFin(input.order_total);
  const prepaid = nFin(input.order_prepaid) ?? 0;
  const expected = total == null ? null : total - prepaid;
  let amountMatch: "exact" | "shipping_fee" | null = null;
  let delivered: number | null = snapCod != null && snapCod > 0 ? snapCod : null;

  if (total == null || total < 0) reasons.push("order_total_missing");
  else if (prepaid < 0 || (expected != null && expected < 0)) reasons.push("amount_differs");
  else if (expected === 0) {
    // Fully prepaid or zero-total: Zodex COD 0 is a real exact match, not a missing amount.
    if (snapCod === 0) { amountMatch = "exact"; delivered = 0; }
    else if (snapCod == null) reasons.push("amount_unknown");
    else {
      amountMatch = compareAmount(0, snapCod, Number(input.order_delivery_fee || 0), input.shipping_fee_allowances || []);
      if (!amountMatch) reasons.push("amount_differs");
      delivered = snapCod;
    }
  } else if (snapCod == null || !(snapCod > 0)) reasons.push("amount_unknown");
  else {
    amountMatch = compareAmount(expected!, snapCod, Number(input.order_delivery_fee || 0), input.shipping_fee_allowances || []);
    if (!amountMatch) reasons.push("amount_differs");
  }
  if (snap && delivered != null && snap.cod_first != null && Number.isFinite(Number(snap.cod_first)) && Math.abs(Number(snap.cod_first) - delivered) >= CENT) {
    reasons.push("cod_changed_by_zodex");
  }
  if (snap && (SERVICE_RE.test(String(snap.service_type || "")) || SERVICE_RE.test(String(snap.task_type || "")))) {
    reasons.push("replacement_or_partial_service");
  }
  return { verdict: reasons.length ? "review" : "auto_confirm", reasons, delivered_amount: delivered, amount_match: amountMatch };
}

/** Arabic labels for the review entry / notification. */
export const REASON_AR: Record<ReviewReason, string> = {
  partial_delivery: "تسليم جزئي على زودكس",
  partial_return: "مرتجع جزئي على زودكس",
  amount_unknown: "مبلغ التحصيل مش متاح من زودكس",
  amount_differs: "المبلغ المحصّل مختلف عن الأوردر",
  cod_changed_by_zodex: "زودكس غيّر مبلغ التحصيل بعد تسجيل البوليصة",
  replacement_or_partial_service: "نوع الخدمة/التاسك استبدال أو جزئي",
  order_total_missing: "إجمالي الأوردر غير مسجل",
  coc_cancelled_but_zodex_delivered: "الأوردر ملغي في coc وزودكس بيقول اتسلّم",
  manual_waybill: "بوليصة مسجلة يدوي",
  items_changed_after_send: "الأصناف أو الكميات اتعدلت في coc بعد إرسال البوليصة لزودكس",
};

export interface OrderItemLite { product_name?: string | null; offer_name?: string | null; quantity?: number | string | null; is_gift?: boolean | null }

export function itemsSummary(items: OrderItemLite[]): string {
  return items.map((i) => {
    const name = String(i.offer_name || i.product_name || "صنف").trim();
    const q = Number(i.quantity);
    return (Number.isFinite(q) && q > 0 ? q + " × " : "") + name + (i.is_gift ? " (هدية)" : "");
  }).join("، ");
}

/** Patch columns for the delivered order (on top of status/delivered_at). */
export function confirmationPatch(res: ConfirmResult, nowIso: string): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  if (res.delivered_amount != null) p.total_at_delivery = res.delivered_amount;
  if (res.verdict === "auto_confirm") {
    p.collection_status = "collected";
    p.collected_at = nowIso;
    p.delivery_confirmation = "auto_confirmed";
  } else {
    p.delivery_confirmation = "pending_review";
  }
  return p;
}

const fmt = (n: number | null | undefined) => (n == null || !Number.isFinite(Number(n)) ? "—" : String(Math.round(Number(n) * 100) / 100));

export function reviewNotification(e: {
  bill_no: string; order_number: string; customer_name: string | null; moderator_name: string | null;
  original_amount: number | null; delivered_amount: number | null; original_items: string; delivered_items: string | null;
  reasons: ReviewReason[];
}): { title: string; description: string } {
  return {
    title: "تسليم قيد المراجعة — بوليصة " + e.bill_no,
    description: [
      "الأوردر " + e.order_number,
      "العميل: " + (e.customer_name || "—"),
      "الموديريتور: " + (e.moderator_name || "—"),
      "المبلغ الأصلي " + fmt(e.original_amount) + " ج ← المحصّل " + fmt(e.delivered_amount) + " ج",
      "الأصناف الأصلية: " + (e.original_items || "—"),
      "الأصناف على زودكس: " + (e.delivered_items || "غير متاحة من زودكس"),
      "السبب: " + e.reasons.map((r) => REASON_AR[r]).join("، "),
    ].join(" • ").slice(0, 1900),
  };
}

// ---------- Orders created from coc via addBulkShipments (2026-12-21, option 1) ----------
// coc itself sent the COD (price), items and quantities to Zodex, and code 5 «تسليم ناجح» means the shipment was
// delivered as sent. So the sent COD (zodex_bulk_sent_cod) stands in for the missing Zodex COD — but only compared
// apples-to-apples with the CURRENT order: expected COD = current total − current prepaid. Any edit after sending
// (total, prepaid/deposit, items or quantities) → review by م. آلاء. Codes 18 / 21 are always review (existing rule).

export interface BulkSentCod {
  sent_cod: number | null;
  order_total_at_send?: number | null;
  prepaid_at_send?: number | null;
  items_fingerprint?: string | null;
  product_desc?: string | null;
}

export interface PrepaidFields {
  deposit_amount?: number | string | null; vodafone_cash_amount?: number | string | null;
  instapay_amount?: number | string | null; bank_transfer_amount?: number | string | null; other_amount?: number | string | null;
}

const n0 = (v: unknown): number => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

/** Same prepaid definition as zodexPayload.ts: deposit + Vodafone Cash + InstaPay + bank transfer + other. */
export function prepaidAmount(o: PrepaidFields | null | undefined): number {
  if (!o) return 0;
  return n0(o.deposit_amount) + n0(o.vodafone_cash_amount) + n0(o.instapay_amount) + n0(o.bank_transfer_amount) + n0(o.other_amount);
}

/** Normalized fingerprint of the coc items: name × quantity (+ gift flag), grouped and sorted. */
export function itemsFingerprint(items: OrderItemLite[]): string {
  const m = new Map<string, number>();
  for (const i of items || []) {
    const name = String(i.product_name || i.offer_name || "").trim().replace(/\s+/g, " ");
    const k = name + (i.is_gift ? " (هدية)" : "");
    m.set(k, (m.get(k) || 0) + n0(i.quantity));
  }
  return [...m.entries()].map(([k, q]) => k + " × " + (Math.round(q * 1000) / 1000)).sort().join(" | ");
}

export interface BulkConfirmContext {
  order_total: number | null | undefined;
  prepaid_now: number;
  items_fingerprint_now: string | null;
  sent: BulkSentCod | null | undefined;
  /** true when a real Zodex COD (scrape snapshot / link-time) exists for this waybill → existing rules unchanged. */
  has_zodex_cod: boolean;
}

/**
 * Adjusts a confirmation result for a waybill created by addBulkShipments.
 * Returns the result unchanged when there is no sent-COD record or a real Zodex COD exists.
 */
export function applyBulkSentCod(res: ConfirmResult, ctx: BulkConfirmContext): ConfirmResult {
  const sent = ctx.sent;
  if (!sent || ctx.has_zodex_cod) return res;
  const sentCod = sent.sent_cod != null && Number.isFinite(Number(sent.sent_cod)) ? Number(sent.sent_cod) : null;
  const reasons: ReviewReason[] = res.reasons.filter((r) => r !== "amount_unknown" && r !== "amount_differs" && r !== "order_total_missing");
  let amountMatch: ConfirmResult["amount_match"] = null;
  const total = ctx.order_total != null && Number.isFinite(Number(ctx.order_total)) ? Number(ctx.order_total) : null;
  const prepaid = n0(ctx.prepaid_now);
  if (total == null || total < 0) reasons.push("order_total_missing");
  else if (sentCod == null || sentCod < 0) reasons.push("amount_unknown");
  else {
    const expected = total - prepaid;
    // strict: the price we sent must equal what the courier should collect now (no shipping-fee allowance —
    // coc sent the exact price itself). COD 0 is valid when total is 0 or prepaid covers the total.
    if (prepaid < 0 || expected < 0) reasons.push("amount_differs");
    else if (expected >= 0 && Math.abs(sentCod - expected) < CENT) amountMatch = "exact";
    else reasons.push("amount_differs");
    if (sent.order_total_at_send != null && Math.abs(Number(sent.order_total_at_send) - total) >= CENT && !reasons.includes("amount_differs")) {
      reasons.push("amount_differs");
    }
    if (sent.prepaid_at_send != null && Math.abs(n0(sent.prepaid_at_send) - prepaid) >= CENT && !reasons.includes("amount_differs")) {
      reasons.push("amount_differs");
    }
  }
  if (sent.items_fingerprint != null && ctx.items_fingerprint_now != null && sent.items_fingerprint !== ctx.items_fingerprint_now) {
    reasons.push("items_changed_after_send");
  }
  return { verdict: reasons.length ? "review" : "auto_confirm", reasons, delivered_amount: sentCod, amount_match: amountMatch };
}
