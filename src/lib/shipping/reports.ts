/** Zodex phase-4 report catalog and light aggregations. */

export const ZODEX_REPORTS = [
  { id: "shipment-ages", path: "/shipping/reports/shipment-ages", title: "أعمار شحنات الراسلين" },
  { id: "monthly-pickup", path: "/shipping/reports/monthly-pickup", title: "البيك أب الشهري" },
  { id: "delivery-returns", path: "/shipping/reports/delivery-returns", title: "نسب التسليم والمرتجعات" },
  { id: "courier-turnover", path: "/shipping/reports/courier-turnover", title: "دوران المناديب" },
  { id: "courier-debt", path: "/shipping/reports/courier-debt", title: "أعمار مديونية المناديب" },
  { id: "sender-payments", path: "/shipping/reports/sender-payments", title: "أعمار مدفوعات الراسلين" },
  { id: "sender-revenue", path: "/shipping/reports/sender-revenue", title: "متوسط إيراد الراسلين" },
  { id: "courier-commissions", path: "/shipping/reports/courier-commissions", title: "عمولات المناديب" },
  { id: "branch-costs", path: "/shipping/reports/branch-costs", title: "تكاليف الفروع" },
  { id: "sender-monthly", path: "/shipping/reports/sender-monthly", title: "متوسط الراسل الشهري" },
  { id: "courier-daily", path: "/shipping/reports/courier-daily", title: "إحصائيات المندوب اليومية" },
  { id: "courier-stats", path: "/shipping/reports/courier-stats", title: "إحصائيات المناديب" },
  { id: "branch-deliveries", path: "/shipping/reports/branch-deliveries", title: "تسليمات الفروع" },
  { id: "stopped-senders", path: "/shipping/reports/stopped-senders", title: "الراسلون المتوقفون" },
] as const;

export const TASK_TYPES = [
  "متابعة شحنة", "تعديل بيانات", "تأجيل", "مرتجع", "تحصيل", "شكوى", "بيك أب",
  "تأكيد عنوان", "اتصال بالعميل", "مراجعة سعر", "استبدال", "إلغاء", "تحديث حالة", "أخرى",
] as const;

export const TASK_STATUSES = [
  "جديدة", "قيد التنفيذ", "بانتظار العميل", "بانتظار المندوب", "مؤجلة", "مكتملة", "ملغاة", "مرفوضة", "معاد فتحها",
] as const;

export const REQUEST_TYPES = [
  "بيك أب", "حساب", "مرتجعات", "خامات", "تعديل شحنة", "جدولة", "إلغاء", "أخرى",
] as const;

export const COMPLAINT_TYPES = ["تأخير", "تلف", "سلوك المندوب", "أخرى"] as const;
export const COMPLAINT_STATUSES = ["جديدة", "قيد المتابعة", "بانتظار الراسل", "تم الحل", "مغلقة", "مرفوضة"] as const;

export function ageDays(iso: string | null | undefined, now = new Date()): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000));
}

export function ageBucket(days: number): string {
  if (days <= 1) return "يوم 1";
  if (days <= 3) return "2-3";
  if (days <= 7) return "4-7";
  if (days <= 14) return "8-14";
  return "أكثر من أسبوعين";
}

export function rate(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export function slaWithinDays(hours: number, slaDays = 3): boolean {
  return hours <= slaDays * 24;
}

export type ReportShipment = {
  waybill: string;
  status_code: number;
  cod: number | null;
  created_at: string;
  updated_at?: string | null;
  courier_id?: string | null;
  branch_id?: string | null;
  governorate_id?: string | null;
  failure_reason_id?: number | null;
  sender_name?: string | null;
};

export function shipmentAgeRows(rows: ReportShipment[], now = new Date()) {
  const active = rows.filter((r) => ![5, 8, 14].includes(r.status_code));
  const buckets = new Map<string, { count: number; cod: number }>();
  for (const row of active) {
    const bucket = ageBucket(ageDays(row.created_at, now));
    const cur = buckets.get(bucket) || { count: 0, cod: 0 };
    cur.count += 1;
    cur.cod += Number(row.cod) || 0;
    buckets.set(bucket, cur);
  }
  return [...buckets.entries()].map(([bucket, v]) => ({ الراسل: "نعام العاصمة", العمر: bucket, العدد: v.count, التحصيل: v.cod }));
}

export function pickupByDay(rows: ReportShipment[], monthPrefix: string) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const day = row.created_at?.slice(0, 10);
    if (!day?.startsWith(monthPrefix)) continue;
    map.set(day, (map.get(day) || 0) + 1);
  }
  return [...map.entries()].sort().map(([day, count]) => ({ اليوم: day, العدد: count }));
}

export function deliveryReturnRows(rows: ReportShipment[], govName: (id: string | null | undefined) => string) {
  const map = new Map<string, { delivered: number; returned: number; total: number }>();
  for (const row of rows) {
    const key = govName(row.governorate_id);
    const cur = map.get(key) || { delivered: 0, returned: 0, total: 0 };
    cur.total += 1;
    if (row.status_code === 5 || row.status_code === 18) cur.delivered += 1;
    if ([7, 8, 14, 20, 21, 25].includes(row.status_code)) cur.returned += 1;
    map.set(key, cur);
  }
  return [...map.entries()].map(([gov, v]) => ({
    المحافظة: gov,
    تسليم: v.delivered,
    مرتجع: v.returned,
    "نسبة التسليم": rate(v.delivered, v.total),
    "نسبة المرتجع": rate(v.returned, v.total),
  }));
}
