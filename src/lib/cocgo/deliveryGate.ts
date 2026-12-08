import type { CocgoOrder } from "./api";
import { FEE_BLOCKS_DELIVERY } from "./api";

/**
 * «تم التوصيل» لا تُسجَّل قبل ما المندوب يؤكّد مبلغ التوصيل (cocgo_mark_delivered بيرفض).
 * الطلب المسلَّم هو الوحيد اللي بيظهر في ③ «المبالغ المستحقة» — فلو التأكيد ناقص، الطلب يفضل «في الطريق».
 *
 * t739u (نفذ): لو الحالة pending_courier وفيه مبلغ مسجّل (> 0 أو بوكس) → «تم التوصيل» يفضل شغّال،
 * والضغط عليه يأكّد المبلغ ثم يسجّل التسليم في خطوة واحدة (oneStep). التأكيد نفسه يفضل إجباري.
 * t752u/t753u: الطلب العادي بيتسجّل من المبيعات من غير شحن، وتسجيل الشحن شغل المندوب. مفيش مبلغ مسجّل (صفر ومش بوكس)
 * + سعر منطقة حالي (cocgo_area_prices) → kind «enter»: مبلغ الشحن = سعر المنطقة بالظبط (للقراءة بس)، بيتضاف على العميل،
 * وضغطة واحدة تسجّله وتسجّل «تم التوصيل». السيرفر بيرفض أي مبلغ غيره.
 * t755u: المنطقة ملهاش سعر → kind «set_price»: المندوب يكتب سعر شحن المنطقة في شاشة التسليم (بيتحفظ كسعر المنطقة كمان)
 * ويسلّم بضغطة واحدة. اقتراح قديم (proposed) لطلب عادي → نفس المسار، من غير موافقة المبيعات. البوكس: زي ما هو.
 * مرفوض + فيه مبلغ مسجّل → تأكيد المسجّل في نفس الضغطة. البوكس: الشحن مسجّل فبيمشي «confirm» / box_higher_proposed زي ما هو.
 */
export type DeliveryGate =
  | { blocked: false }
  | { blocked: true; kind: "confirm"; fee: number; oneStep: boolean } // فيه مبلغ مسجّل (أو بوكس)
  | { blocked: true; kind: "enter"; price: number }                     // طلب عادي من غير شحن + سعر منطقة معتمد → ضغطة واحدة بالسعر ده (t752u/t753u)
  | { blocked: true; kind: "set_price" }                              // طلب عادي، المنطقة ملهاش سعر → المندوب يكتب سعر المنطقة هنا (t755u)
  | { blocked: true; kind: "waiting_sales" };                          // بوكس: مبلغ أعلى بانتظار المبيعات

type GateInput = Pick<CocgoOrder, "fee_status" | "fee_is_box" | "delivery_fee"> & Partial<Pick<CocgoOrder, "suggested_fee" | "suggested_source">>;

export function deliveryGate(o: GateInput): DeliveryGate {
  if (!FEE_BLOCKS_DELIVERY.includes(o.fee_status)) return { blocked: false };
  const fee = Number(o.delivery_fee || 0);
  const box = !!o.fee_is_box;
  if (o.fee_status === "box_higher_proposed") return { blocked: true, kind: "waiting_sales" };
  if (o.fee_status === "proposed") {
    // بوكس أو فيه مبلغ مسجّل → زي ما هو (بانتظار المبيعات). طلب عادي من غير شحن → المندوب يسجّل بنفسه (t755u)
    if (box || fee > 0) return { blocked: true, kind: "waiting_sales" };
  }
  if (box || fee > 0) return { blocked: true, kind: "confirm", fee, oneStep: o.fee_status === "pending_courier" || o.fee_status === "rejected" };
  const s = Number(o.suggested_fee ?? 0);
  if (o.suggested_source === "approved" && Number.isFinite(s) && s > 0) return { blocked: true, kind: "enter", price: s };
  return { blocked: true, kind: "set_price" };
}

/** هل زر «تأكيد تم التوصيل» مسموح؟ (مفتوح لو مفيش بوابة أو البوابة خطوة واحدة) */
export function deliverAllowed(g: DeliveryGate): boolean {
  return !g.blocked || (g.kind === "confirm" && g.oneStep) || g.kind === "enter" || g.kind === "set_price";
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
