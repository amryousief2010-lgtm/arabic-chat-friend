import type { CocgoOrder } from "./api";
import { FEE_BLOCKS_DELIVERY } from "./api";

/**
 * «تم التوصيل» لا تُسجَّل قبل ما المندوب يؤكّد مبلغ التوصيل (cocgo_mark_delivered بيرفض).
 * الطلب المسلَّم هو الوحيد اللي بيظهر في ③ «المبالغ المستحقة» — فلو التأكيد ناقص، الطلب يفضل «في الطريق».
 *
 * t739u (نفذ): لو الحالة pending_courier وفيه مبلغ مسجّل (> 0 أو بوكس) → «تم التوصيل» يفضل شغّال،
 * والضغط عليه يأكّد المبلغ ثم يسجّل التسليم في خطوة واحدة (oneStep). التأكيد نفسه يفضل إجباري.
 * t752u/t753u: الطلب العادي بيتسجّل من المبيعات من غير شحن، وتسجيل الشحن شغل المندوب. مفيش مبلغ مسجّل (صفر ومش بوكس)
 * + سعر منطقة معتمد (cocgo_area_prices) → kind «enter»: مبلغ الشحن = سعر المنطقة بالظبط (للقراءة بس)، بيتضاف على العميل،
 * وضغطة واحدة تسجّله وتسجّل «تم التوصيل». السيرفر بيرفض أي مبلغ غيره. من غير سعر معتمد → kind «propose» (اقتراح + موافقة المبيعات).
 * مرفوض + فيه مبلغ مسجّل → تأكيد المسجّل في نفس الضغطة. البوكس: الشحن مسجّل فبيمشي «confirm» / box_higher_proposed زي ما هو.
 */
export type DeliveryGate =
  | { blocked: false }
  | { blocked: true; kind: "confirm"; fee: number; oneStep: boolean } // فيه مبلغ مسجّل (أو بوكس)
  | { blocked: true; kind: "enter"; price: number }                     // طلب عادي من غير شحن + سعر منطقة معتمد → ضغطة واحدة بالسعر ده (t752u/t753u)
  | { blocked: true; kind: "propose" }                                 // مفيش سعر منطقة معتمد → اقتراح + موافقة المبيعات
  | { blocked: true; kind: "waiting_sales" };                          // مقترح بانتظار المبيعات

export function deliveryGate(o: Pick<CocgoOrder, "fee_status" | "fee_is_box" | "delivery_fee"> & Partial<Pick<CocgoOrder, "suggested_fee" | "suggested_source">>): DeliveryGate {
  if (!FEE_BLOCKS_DELIVERY.includes(o.fee_status)) return { blocked: false };
  if (o.fee_status === "proposed" || o.fee_status === "box_higher_proposed") return { blocked: true, kind: "waiting_sales" };
  const fee = Number(o.delivery_fee || 0);
  if (o.fee_is_box || fee > 0) return { blocked: true, kind: "confirm", fee, oneStep: o.fee_status === "pending_courier" || o.fee_status === "rejected" };
  const s = Number(o.suggested_fee ?? 0);
  if (o.suggested_source === "approved" && Number.isFinite(s) && s > 0) return { blocked: true, kind: "enter", price: s };
  return { blocked: true, kind: "propose" };
}

/** هل زر «تأكيد تم التوصيل» مسموح؟ (مفتوح لو مفيش بوابة أو البوابة خطوة واحدة) */
export function deliverAllowed(g: DeliveryGate): boolean {
  return !g.blocked || (g.kind === "confirm" && g.oneStep) || g.kind === "enter";
}

/** طلبات «في الطريق» اللي مبلغ توصيلها لسه بيمنع تسجيل التسليم. */
export function countFeeBlockedOnRoad(rows: CocgoOrder[]): number {
  return rows.filter((o) => (o.status === "out_for_delivery" || o.status === "postponed") && o.return_status !== "pending_sales" && deliveryGate(o).blocked).length;
}

/**
 * تأكيد المبلغ ثم التسليم بالتسلسل. لو التأكيد نجح والتسليم فشل، المرة الجاية هتعمل التسليم بس
 * (لأن fee_status هيبقى confirmed بعد إعادة التحميل). needConfirm=false → تسليم مباشر.
 */
export async function confirmThenDeliver(
  needConfirm: boolean,
  confirm: () => Promise<unknown>,
  deliver: () => Promise<unknown>,
): Promise<{ confirmed: boolean }> {
  let confirmed = false;
  if (needConfirm) { await confirm(); confirmed = true; }
  try { await deliver(); }
  catch (e) {
    if (e && typeof e === "object") (e as { feeConfirmed?: boolean }).feeConfirmed = confirmed;
    throw e;
  }
  return { confirmed };
}

/** مبلغ كتبه المندوب بنفسه (مؤكَّد، ومفيش مبلغ مسجّل من المبيعات). */
export function isCourierEnteredFee(o: Pick<CocgoOrder, "fee_status" | "fee_proposed" | "delivery_fee" | "fee_is_box">): boolean {
  return o.fee_status === "confirmed" && o.fee_proposed != null && !o.fee_is_box && Number(o.delivery_fee || 0) <= 0;
}
