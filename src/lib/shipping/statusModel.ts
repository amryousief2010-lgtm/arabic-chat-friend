/** Zodex status model mirrored for COC shipping. Codes and web transitions from statuses.csv. */

export interface ShippingStatus {
  code: number;
  nameAr: string;
  nameEn: string;
  color: string;
  next: number[];
  needsReason: boolean;
  needsPostponeDate: boolean;
}

const S = (
  code: number, nameAr: string, nameEn: string, color: string, next: number[],
  extra: Partial<ShippingStatus> = {},
): ShippingStatus => ({
  code, nameAr, nameEn, color, next,
  needsReason: code === 13,
  needsPostponeDate: code === 6 || code === 800,
  ...extra,
});

export const UNKNOWN_STATUS_CODE = 0;

export const SHIPPING_STATUSES: ShippingStatus[] = [
  S(0, "بدون حالة", "Unknown", "#6b7280", []),
  S(1, "طلب بيك أب", "Pickup Request", "#c800ff", [2, 3, 32]),
  S(2, "تم استلام البيك أب", "Pickup Done", "#ff6600", [3, 4]),
  S(3, "تم الاستلام في المخزن", "Warehouse Received", "#3337a3", [4, 16, 19, 27]),
  S(4, "قيد التوصيل", "Out For Delivery", "#01901f", [3, 5, 6, 13, 17, 18, 19, 20, 25]),
  S(5, "تسليم ناجح", "Success Delivery", "#999100", []),
  S(6, "شحنة مؤجلة", "Time Scheduled", "#01dad7", [3, 4, 6, 7, 13, 16]),
  S(7, "تم الارتجاع للمخزن", "Returned to Warehouse", "#006894", [3, 6, 7, 8, 14, 19, 27, 28]),
  S(8, "تقفيل المرتجع", "Returns Closing", "#000000", [27, 28]),
  S(13, "فشل التسليم", "Un-Delivered", "#e9021d", [3, 4, 5, 6, 16, 20, 25, 28, 31]),
  S(14, "تم الارتجاع للراسل", "Returned to Shipper", "#999999", [3, 6, 7, 8, 14, 19, 27, 28]),
  S(16, "في الطريق للمخزن", "Dispatch to Warehouse", "#000000", [3]),
  S(17, "استبدال او استلام طرد", "Replacement / Cargo Receiving", "#000000", [7, 8, 16, 28, 31]),
  S(18, "تسليم جزئي", "Partial Delivery", "#000000", []),
  S(19, "تهرب بعد الوصول و التنسيق", "Escaped", "#000000", [3, 7, 28, 31]),
  S(20, "رفض الاستلام و تم دفع الشحن", "Returned & Cost Paid", "#000000", [7, 28, 31]),
  S(21, "مرتجع جزئي", "Partial Return", "#000000", [7, 21, 28, 31]),
  S(22, "مرتجع استبدال", "Replacement - Return", "#e1ff00", [7, 21, 28, 31]),
  S(24, "طرد مرتجع", "Cargo - Return", "#000000", [7, 8, 16, 28]),
  S(25, "رفض الاستلام و رفض والدفع", "Refused Received & Payment", "#e9021d", [7, 8, 16, 28, 31]),
  S(26, "في الطريق إلي الفرع", "Dispatch to Store", "#000000", [3]),
  S(27, "في الطريق للتاجر", "Dispatch to Shipper", "#000000", [7, 14]),
  S(28, "مرتجعات الى", "Return to", "#000000", [7]),
  S(31, "مرتجعات بالفرع", "Returned in Bransh", "#000000", [7, 28]),
  S(32, "تخصيص البيك أب", "Pickup Assignment", "#000000", []),
  S(100, "معلقة (متابعة مع الراسل)", "Hold (Follow with Shipper)", "#000000", [3, 4, 5, 6, 7, 8, 14, 17, 18, 19, 27, 28, 105]),
  S(105, "مرتجعات انتجريشن", "Integration Returns", "#000000", []),
  S(110, "خروج للمخزن وعدم وصول", "Out to Branch & didn't arrive", "#000000", [3, 4, 5, 6, 7, 8, 14, 17, 18, 19, 27, 28]),
  S(115, "استلام انتجريشن", "Receive Integration", "#000000", [3]),
  S(120, "وصول لمخزن خطأ", "Receive in wrong Branch", "#000000", [3, 4, 5, 6, 7, 8, 14, 17, 18, 19, 27, 28]),
  S(125, "استلام في الفرع", "Branch Received", "#000000", [4, 16, 19, 100]),
  S(135, "تم تاكيد الافادة", "for sure", "#1e1414", [6, 13, 19]),
  S(155, "جاهز للاستلام (بواسطة الراسل)", "Ready for Receiving (by Shipper)", "#000000", [5, 6, 13, 17, 18, 20, 25]),
  S(330, "تخصيص البيك أب", "Customizing the pickup", "#e9021d", []),
  S(400, "توجيه إلى منطقة التوزيع", "توجيه إلى منطقة التوزيع", "#000000", []),
  S(450, "توجيه من منطقة التوزيع", "توجيه من منطقة التوزيع", "#000000", [115]),
  S(700, "تأكيد الاستلام - واتساب", "تأكيد الاستلام - واتساب", "#00b344", [5, 6, 13, 16, 17, 18, 19, 20, 25, 26, 125]),
  S(750, "جاهز للاستلام (واتساب)", "جاهز للاستلام (واتساب)", "#000000", [3, 4, 5, 6, 13, 16, 17, 18, 20, 25, 26, 125]),
  S(800, "تأجيل (عبر الواتساب)", "تأجيل (عبر الواتساب)", "#000000", [3, 4]),
];

export const STATUS_BY_CODE = new Map(SHIPPING_STATUSES.map((s) => [s.code, s]));

export const FAILURE_REASONS = [
  { id: 1, name: "رفض الاستلام و رفض الدفع" },
  { id: 2, name: "شحنة ملغاه" },
  { id: 3, name: "رقم خاطئ" },
  { id: 4, name: "تهرب قبل الوصول والتنسيق" },
  { id: 5, name: "شحنة مرتجع" },
  { id: 6, name: "جودة المنتج غير مقبولة" },
  { id: 12, name: "التليفون مغلق باستمرار" },
  { id: 13, name: "العميل لا يرد" },
  { id: 14, name: "العميل لم يطلب شىء" },
  { id: 15, name: "العميل بيكنسل" },
  { id: 17, name: "العميل لغى الاوردر" },
  { id: 18, name: "اختلاف سعر المنتج" },
] as const;

export const SERVICE_TYPES = [
  { id: 1, name: "تسليم و تحصيل" },
  { id: 2, name: "استبدال" },
  { id: 3, name: "جلب مرتجع" },
  { id: 4, name: "تحصيل فقط" },
  { id: 5, name: "تسليم بريدي" },
  { id: 6, name: "تسليم نفس اليوم" },
] as const;

export function canTransition(from: number, to: number): boolean {
  if (from === to) return false;
  const st = STATUS_BY_CODE.get(from);
  if (!st) return false;
  if (st.next.length === 0 && from === 5) return false;
  return st.next.includes(to);
}

/** Partial return uses R suffix; exchange/replacement uses P. */
export function childWaybill(parent: string, kind: "partial_return" | "exchange"): string {
  const base = parent.replace(/[PR]$/i, "");
  return base + (kind === "partial_return" ? "R" : "P");
}

/** Return shipping cost is recorded only after تقفيل المرتجع (status 8). */
export function returnCostAllowed(statusCode: number): boolean {
  return statusCode === 8;
}

export function statusLabel(code: number | null | undefined): string {
  if (code == null) return "—";
  return STATUS_BY_CODE.get(code)?.nameAr || String(code);
}
