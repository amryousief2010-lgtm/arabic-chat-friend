/** Zodex phase-4 report catalog and light aggregations. */

export const REPORT_ALIASES: Record<string, string> = {
  "sender-age": "shipment-ages",
  "shipper-debt": "sender-payments",
  "sender-average": "sender-monthly",
};

export const ZODEX_REPORTS = [
  { id: "shipment-ages", path: "/shipping/reports/sender-age", title: "أعمار شحنات الراسلين" },
  { id: "monthly-pickup", path: "/shipping/reports/monthly-pickup", title: "البيك أب الشهري" },
  { id: "delivery-returns", path: "/shipping/reports/delivery-returns", title: "نسب التسليم والمرتجعات" },
  { id: "courier-turnover", path: "/shipping/reports/courier-turnover", title: "دوران المناديب" },
  { id: "courier-debt", path: "/shipping/reports/courier-debt", title: "أعمار مديونية المناديب" },
  { id: "sender-payments", path: "/shipping/reports/shipper-debt", title: "أعمار مدفوعات الراسلين" },
  { id: "sender-revenue", path: "/shipping/reports/sender-revenue", title: "متوسط إيراد الراسلين" },
  { id: "courier-commissions", path: "/shipping/reports/courier-commissions", title: "عمولات المناديب" },
  { id: "branch-costs", path: "/shipping/reports/branch-costs", title: "تكاليف الفروع" },
  { id: "sender-monthly", path: "/shipping/reports/sender-average", title: "متوسط شحنات الراسلين" },
  { id: "courier-daily", path: "/shipping/reports/courier-daily", title: "إحصائيات المندوب اليومية" },
  { id: "courier-stats", path: "/shipping/reports/courier-stats", title: "إحصائيات المناديب" },
  { id: "branch-deliveries", path: "/shipping/reports/branch-deliveries", title: "تسليمات الفروع" },
  { id: "stopped-senders", path: "/shipping/reports/stopped-senders", title: "الراسلون المتوقفون" },
] as const;

export type ZodexLookup = { id: number; label: string; code: string };

export const TASK_TYPES: ZodexLookup[] = [
  { id: 1, label: "استفسار", code: "1" },
  { id: 2, label: "شحنات", code: "2" },
  { id: 3, label: "تعويض", code: "3" },
  { id: 4, label: "تحقيق", code: "4" },
  { id: 5, label: "استعجال تسليم", code: "5" },
  { id: 6, label: "فقد شحنات", code: "6" },
  { id: 7, label: "شحنة مكسورة", code: "7" },
  { id: 8, label: "شحنة معلقة", code: "8" },
  { id: 9, label: "طلب توظيف", code: "9" },
  { id: 10, label: "طلب شراء", code: "10" },
  { id: 11, label: "استقالة", code: "11" },
  { id: 12, label: "مكافاء", code: "12" },
  { id: 13, label: "طلب اجازة", code: "13" },
  { id: 14, label: "سلفة", code: "14" },
];

export const TASK_STATUSES: ZodexLookup[] = [
  { id: 1, label: "قيد الانتظار", code: "pending" },
  { id: 2, label: "جارى التنفيذ", code: "onhold" },
  { id: 3, label: "غير قابلة للتنفيذ", code: "cant be executed" },
  { id: 4, label: "تم التنفيذ", code: "finished" },
  { id: 5, label: "تم تأكيد التنفيذ", code: "confirm on finished" },
  { id: 6, label: "تم الالغاء", code: "cancelled" },
  { id: 7, label: "في انتظار رد الراسل", code: "waiting shipper answer" },
  { id: 8, label: "تم رد الراسل", code: "shipper answered" },
  { id: 9, label: "فتح التاسك بعد الانتهاء", code: "open task after completion" },
];

export const REQUEST_TYPES: ZodexLookup[] = [
  { id: 1, label: "البيك أب", code: "بيك أب" },
  { id: 2, label: "حساب", code: "حساب" },
  { id: 3, label: "مرتجعات", code: "مرتجعات" },
  { id: 4, label: "خامات", code: "خامات" },
  { id: 5, label: "التعديل على شحنة", code: "تعديل على شحنة" },
  { id: 6, label: "تحديد ميعاد لشحنة", code: "تأجيل شحنة" },
  { id: 7, label: "الغاء شحنة", code: "الغاء شحنة" },
  { id: 8, label: "طلب آخر", code: "طلب آخر" },
];

export const REQUEST_STATUSES: ZodexLookup[] = [
  { id: 1, label: "قيد الانتظار", code: "pending" },
  { id: 2, label: "تم تخصيص المندوب", code: "courier notified" },
  { id: 3, label: "استلام البيك أب في المخزن", code: "delivered to the warehouse" },
  { id: 4, label: "الغاء", code: "canceled" },
  { id: 5, label: "استلام بيك أب (عدد فقط)", code: "pickup delivered shipments count" },
  { id: 6, label: "استلام بيك أب (شحنات فعلية)", code: "pickup delivered shipment ids" },
  { id: 7, label: "الهاتف لا يرد", code: "phone not answered" },
  { id: 8, label: "الهاتف مغلق", code: "phone switched off" },
];

export const REQUEST_TRANSPORTS: ZodexLookup[] = [
  { id: 1, label: "موتوسكيل", code: "motorcycle" },
  { id: 2, label: "ميني فان", code: "minivan" },
  { id: 3, label: "دبابة", code: "pickup_car" },
  { id: 4, label: "جامبو", code: "truck" },
];

export const COMPLAINT_TYPES: ZodexLookup[] = [
  { id: 1, label: "شكوى تخص التوصيل", code: "شكوى تخص التوصيل" },
  { id: 2, label: "شكوى تخص الحسابات", code: "شكوى تخص الحسابات" },
  { id: 3, label: "شكوى تخص المرتجعات", code: "شكوى تخص المرتجعات" },
  { id: 4, label: "شكوى تخص أداء المناديب", code: "شكوى تخص أداء المناديب" },
];

export const COMPLAINT_STATUSES: ZodexLookup[] = [
  { id: 1, label: "قيد الانتظار", code: "pending" },
  { id: 2, label: "جارى التنفيذ", code: "onhlold" },
  { id: 3, label: "تم التنفيذ", code: "finished" },
  { id: 4, label: "تم التعويض", code: "compensated" },
  { id: 5, label: "تم قبول التعويض", code: "compensation_approved" },
  { id: 6, label: "تم رفض التعويض", code: "compensation_rejected" },
];

export const MERCHANT_CATEGORIES = [
  { id: 14, name: "دقة زعتر", sender: "غيث" },
  { id: 15, name: "ميرامية", sender: "غيث" },
  { id: 16, name: "عجوة", sender: "غيث" },
  { id: 17, name: "زعتر برى", sender: "غيث" },
  { id: 18, name: "1/4 لتر زجاج", sender: "غيث" },
  { id: 19, name: "1/2 لتر زجاج", sender: "غيث" },
  { id: 20, name: "1 لتر زجاج", sender: "غيث" },
  { id: 21, name: "1/2 لتر بلاستيك", sender: "غيث" },
  { id: 22, name: "1 لتر بلاستيك", sender: "غيث" },
  { id: 23, name: "لحم نعام مشفى", sender: "نعام العاصمة" },
  { id: 25, name: "مصنعات لحم نعام", sender: "نعام العاصمة" },
] as const;

export const MERCHANT_PRODUCTS_215 = [
  { id: 156, name: "كباب", categoryId: 23, description: "كباب", price: 190, sku: "", stock: 24, shelf: "1", bundle: false },
  { id: 155, name: "دبوس بالعضم", categoryId: 23, description: "دبوس 7 ك بالعضم", price: 2450, sku: "", stock: 0, shelf: "1", bundle: false },
  { id: 154, name: "دهن", categoryId: 23, description: "نص دهن", price: 50, sku: "", stock: 5, shelf: "1", bundle: false },
  { id: 153, name: "موزه", categoryId: 23, description: "نص موزه", price: 225, sku: "", stock: 2, shelf: "1", bundle: false },
  { id: 151, name: "شيش", categoryId: 25, description: "نص شيش", price: 190, sku: "", stock: 5, shelf: "1", bundle: false },
  { id: 150, name: "شاورما", categoryId: 25, description: "نص شاورما", price: 195, sku: "", stock: 5, shelf: "1", bundle: false },
  { id: 149, name: "مفروم", categoryId: 25, description: "نص مفروم", price: 150, sku: "", stock: 98, shelf: "1", bundle: false },
  { id: 148, name: "سجق", categoryId: 25, description: "نص سجق", price: 150, sku: "", stock: 35, shelf: "1", bundle: false },
  { id: 147, name: "برجر", categoryId: 25, description: "نص برجر", price: 150, sku: "", stock: 65, shelf: "1", bundle: false },
  { id: 146, name: "كفته", categoryId: 25, description: "نص كفته", price: 150, sku: "", stock: 71, shelf: "1", bundle: false },
  { id: 145, name: "حواوشى", categoryId: 25, description: "نص حواوشى", price: 110, sku: "", stock: 50, shelf: "1", bundle: false },
  { id: 144, name: "طرب", categoryId: 25, description: "نص طرب", price: 195, sku: "", stock: 4, shelf: "1", bundle: false },
  { id: 143, name: "شرائح رول", categoryId: 23, description: "نص شرائح رول", price: 225, sku: "", stock: 4, shelf: "1", bundle: false },
  { id: 142, name: "كوارع", categoryId: 23, description: "نص كوارع", price: 130, sku: "", stock: 9, shelf: "1", bundle: false },
  { id: 141, name: "رقاب", categoryId: 23, description: "نص رقاب", price: 150, sku: "", stock: 3, shelf: "1", bundle: false },
  { id: 140, name: "قوانص", categoryId: 23, description: "نص قوانص", price: 130, sku: "", stock: 8, shelf: "1", bundle: false },
  { id: 139, name: "قلب", categoryId: 23, description: "نص قلب", price: 130, sku: "", stock: 10, shelf: "1", bundle: false },
  { id: 138, name: "كبده", categoryId: 23, description: "نص كبده", price: 225, sku: "", stock: 10, shelf: "1", bundle: false },
  { id: 137, name: "اسكالوب", categoryId: 23, description: "نص اسكالوب", price: 225, sku: "", stock: 2, shelf: "1", bundle: false },
  { id: 136, name: "تلبيانكو", categoryId: 23, description: "نص تلبيانكو", price: 225, sku: "", stock: 9, shelf: "1", bundle: false },
  { id: 135, name: "قطعية الدبوس", categoryId: 23, description: "نص كيلو قطعية الدبوس", price: 225, sku: "", stock: 3, shelf: "1", bundle: false },
  { id: 133, name: "فراشة نعام", categoryId: 23, description: "نص فراشة نعام", price: 225, sku: "", stock: 2, shelf: "1", bundle: false },
  { id: 132, name: "نص استيك نعام", categoryId: 23, description: "نص استيك نعام", price: 225, sku: "", stock: 11, shelf: "1", bundle: false },
  { id: 131, name: "لحم نعام مشفي", categoryId: 23, description: "نص لحمه مشفي", price: 225, sku: "", stock: 13, shelf: "1", bundle: false },
] as const;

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
  id?: string;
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

export type CourierSafe = {
  display_name: string;
  kind: string;
  branch_name?: string | null;
  imported_balance?: number | null;
  created_at?: string | null;
};

export function courierDebtRows(safes: CourierSafe[], now = new Date(), branchName?: string | null) {
  const scope = branchName?.trim() || "";
  return safes
    .filter((safe) => safe.kind === "courier")
    .filter((safe) => !scope || (safe.branch_name || "").trim() === scope)
    .map((safe) => ({
      المندوب: safe.display_name,
      الرصيد: Number(safe.imported_balance) || 0,
      العمر: ageBucket(ageDays(safe.created_at, now)),
    }));
}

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

function cairoDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export function pickupByDay(rows: ReportShipment[], monthPrefix: string) {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (!row.created_at) continue;
    const day = cairoDay(row.created_at);
    if (!day.startsWith(monthPrefix)) continue;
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
