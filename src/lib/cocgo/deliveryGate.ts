import type { CocgoOrder } from "./api";
import { FEE_BLOCKS_DELIVERY } from "./api";

/**
 * «تم التوصيل» لا تُسجَّل قبل ما المندوب يؤكّد مبلغ التوصيل (cocgo_mark_delivered بيرفض).
 * الطلب المسلَّم هو الوحيد اللي بيظهر في ③ «المبالغ المستحقة» — فلو التأكيد ناقص، الطلب يفضل «في الطريق».
 */
export type DeliveryGate =
  | { blocked: false }
  | { blocked: true; kind: "confirm"; fee: number }      // يقدر يأكّد بضغطة (فيه مبلغ مسجّل أو بوكس)
  | { blocked: true; kind: "propose" }                    // مفيش مبلغ مسجّل → لازم يقترح والمبيعات توافق
  | { blocked: true; kind: "waiting_sales" };             // مقترح بانتظار المبيعات

export function deliveryGate(o: Pick<CocgoOrder, "fee_status" | "fee_is_box" | "delivery_fee">): DeliveryGate {
  if (!FEE_BLOCKS_DELIVERY.includes(o.fee_status)) return { blocked: false };
  if (o.fee_status === "proposed" || o.fee_status === "box_higher_proposed") return { blocked: true, kind: "waiting_sales" };
  const fee = Number(o.delivery_fee || 0);
  if (o.fee_is_box || fee > 0) return { blocked: true, kind: "confirm", fee };
  return { blocked: true, kind: "propose" };
}

/** طلبات «في الطريق» اللي مبلغ توصيلها لسه بيمنع تسجيل التسليم. */
export function countFeeBlockedOnRoad(rows: CocgoOrder[]): number {
  return rows.filter((o) => (o.status === "out_for_delivery" || o.status === "postponed") && o.return_status !== "pending_sales" && deliveryGate(o).blocked).length;
}
