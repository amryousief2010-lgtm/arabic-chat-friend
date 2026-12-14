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
  | "manual_waybill";       // backlog only: waybill typed by staff (lock_manual_waybill) → never auto-confirmed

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
  const cod = snap && snap.cod != null && Number.isFinite(Number(snap.cod)) && Number(snap.cod) > 0 ? Number(snap.cod) : null;
  const total = input.order_total != null && Number.isFinite(Number(input.order_total)) ? Number(input.order_total) : null;
  let amountMatch: "exact" | "shipping_fee" | null = null;

  if (total == null || !(total > 0)) reasons.push("order_total_missing");
  else if (cod == null) reasons.push("amount_unknown");
  else {
    amountMatch = compareAmount(total, cod, Number(input.order_delivery_fee || 0), input.shipping_fee_allowances || []);
    if (!amountMatch) reasons.push("amount_differs");
  }
  if (snap && cod != null && snap.cod_first != null && Number(snap.cod_first) > 0 && Math.abs(Number(snap.cod_first) - cod) >= CENT) {
    reasons.push("cod_changed_by_zodex");
  }
  if (snap && (SERVICE_RE.test(String(snap.service_type || "")) || SERVICE_RE.test(String(snap.task_type || "")))) {
    reasons.push("replacement_or_partial_service");
  }
  return { verdict: reasons.length ? "review" : "auto_confirm", reasons, delivered_amount: cod, amount_match: amountMatch };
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
