import type { ShippingPerm } from "./permissions";

export type ZodexNavItem = {
  label: string;
  to?: string;
  perm?: ShippingPerm;
  icon?: string;
  clerkHidden?: boolean;
  children?: ZodexNavItem[];
};

/** Routes the Zodex follow-up role «المتابعه شحنات وشكاوي العملاء» cannot open. */
export const CLERK_BLOCKED_PATHS = [
  "/shipping/staff",
  "/shipping/branches/new",
  "/shipping/whatsapp",
  "/shipping/inventory",
  "/shipping/inventory-log",
  "/shipping/branch-dashboard",
  "/shipping/branch-timings",
] as const;

export function clerkRouteBlocked(pathname: string, roles: readonly string[] | null | undefined) {
  if (!roles?.includes("shipping_clerk")) return false;
  if (roles.some((role) => role === "general_manager" || role === "executive_manager" || role === "shipping_ops_manager")) return false;
  return CLERK_BLOCKED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Same 17 top items and submenu order as the Zodex admin portal. */
export const ZODEX_NAV: ZodexNavItem[] = [
  { label: "الرئيسية", to: "/shipping/home" },
  { label: "Dashboard", to: "/shipping/dashboard" },
  {
    label: "الشحنات",
    children: [
      { label: "شحنات المناديب", to: "/shipping/courier-shipments", perm: "view_all_shipments", icon: "icon-user" },
      { label: "شحنات الراسلين", to: "/shipping/shipper-shipments", icon: "icon-user" },
      { label: "شحنات قيد التشغيل", to: "/shipping/operating", icon: "icon-user" },
      { label: "المؤجلات", to: "/shipping/postponed", perm: "view_all_shipments", icon: "icon-user" },
      { label: "شحنات تجاوزت ايام التشغيل", to: "/shipping/overdue-operating", icon: "icon-user" },
      { label: "طلبات البيك أب", to: "/shipping/pickup", perm: "view_pickup", icon: "icon-rocket" },
      { label: "كافة الشحنات", to: "/shipping", perm: "view_all_shipments", icon: "icon-rocket" },
      { label: "متابعة المرتجعات", to: "/shipping/returns", perm: "view_returns", icon: "icon-grid" },
      { label: "فحص الشحنات بالباركود", to: "/shipping/check", perm: "scan_receive", icon: "icon-grid" },
      { label: "قراءة الباركود", to: "/shipping/scan", perm: "scan_receive", icon: "icon-grid" },
      { label: "الشحنات المحذوفة", to: "/shipping/deleted", icon: "icon-trash" },
      { label: "اضافة شحنة بالذكاء الاصطناعي", to: "/shipping/add-ai", icon: "icon-plus" },
      { label: "رفع شيت اكسيل بالذكاء الاصطناعي", to: "/shipping/excel-ai", icon: "icon-plus" },
      { label: "شحنات قيد التشغيل", to: "/shipping/stores-operating", icon: "icon-grid" },
      { label: "الشحنات المتأخرة", to: "/shipping/failed", perm: "view_all_shipments", icon: "icon-grid" },
      { label: "شحنات بدون مناطق", to: "/shipping/no-area", icon: "icon-rocket" },
      { label: "شحنات بدون مناطق بالذكاء الاصطناعي", to: "/shipping/no-area-ai", icon: "icon-plus" },
      { label: "تصدير الشحنات", to: "/shipping/export", icon: "icon-grid" },
    ],
  },
  {
    label: "الحسابات",
    children: [
      { label: "حسابات الموظفين", to: "/shipping/accounts/cash", icon: "icon-user" },
      { label: "تقارير التوريدات (الفواتير)", to: "/shipping/accounts/supply", icon: "icon-speech" },
      { label: "كافة العمليات المالية", to: "/shipping/accounts", icon: "icon-puzzle" },
      { label: "اضافة عملية مالية", to: "/shipping/accounts", clerkHidden: true, icon: "icon-rocket" },
      { label: "تقرير حسابات العملاء", to: "/shipping/shipper-accounts", icon: "icon-user" },
      { label: "تقرير الكاش و الارباح و الخسائر", to: "/shipping/accounts/cash", icon: "icon-wallet" },
      { label: "تقارير التوريدات (دفعات الراسلين)", to: "/shipping/accounts/supply", icon: "icon-disc" },
      { label: "تقارير التحصيلات (التحصيل من المناديب)", to: "/shipping/accounts/collections", icon: "icon-disc" },
      { label: "العميات المالية المحذوفة", to: "/shipping/deleted-fin", icon: "icon-wallet" },
      { label: "شيتات التوريد النقدي", to: "/shipping/cash-sheets", icon: "icon-wallet" },
      { label: "انشاء تقارير التوريد المجمعة", to: "/shipping/cash-sheets", clerkHidden: true, icon: "icon-disc" },
      { label: "تصدير العمليات المالية", to: "/shipping/export-fin", icon: "icon-grid" },
    ],
  },
  {
    label: "الأعضاء",
    children: [
      { label: "تحركات المناديب على الخريطة", to: "/shipping/locations", icon: "icon-users" },
      { label: "كافة الأعضاء", to: "/shipping/members", icon: "icon-users" },
      { label: "تقرير الراسلين المتوقفين", to: "/shipping/reports/stopped-senders", icon: "icon-users" },
    ],
  },
  {
    label: "شيتات الشحنات",
    children: [
      { label: "شيتات البيك أب", to: "/shipping/sheets?type=pickup", perm: "view_sheets", icon: "icon-rocket" },
      { label: "شيتات المرتجعات", to: "/shipping/sheets?type=returned", perm: "view_sheets", icon: "icon-rocket" },
      { label: "شيتات السفر", to: "/shipping/sheets?type=travel", perm: "view_sheets", icon: "icon-rocket" },
      { label: "شيتات سفر المرتجعات", to: "/shipping/sheets?type=returned_travel", perm: "view_sheets", icon: "icon-rocket" },
      { label: "شيتات المناديب", to: "/shipping/sheets?type=courier", perm: "view_sheets", icon: "icon-rocket" },
    ],
  },
  { label: "التاسكات", to: "/shipping/tasks" },
  {
    label: "التقارير",
    children: [
      { label: "تقرير البيك أب الشهري", to: "/shipping/reports/monthly-pickup", icon: "icon-rocket" },
      { label: "تقرير نسب التسليمات والمرتجعات", to: "/shipping/reports/delivery-returns", icon: "icon-docs" },
      { label: "تقرير معدل دوران شحنات المناديب", to: "/shipping/courier-turnover", perm: "view_courier_kpis", icon: "icon-docs" },
      { label: "تقرير اعمار شحنات الراسلين", to: "/shipping/reports/sender-age", icon: "icon-docs" },
      { label: "تقرير اعمار المتحصلات المتاخرة", to: "/shipping/reports/courier-debt", icon: "icon-docs" },
      { label: "تقرير اعمار مدفوعات الراسلين", to: "/shipping/reports/shipper-debt", icon: "icon-docs" },
      { label: "تقرير متوسط إيراد الراسلين", to: "/shipping/reports/sender-revenue", icon: "icon-rocket" },
      { label: "تقرير عمولات المناديب", to: "/shipping/reports/courier-commissions", icon: "icon-rocket" },
      { label: "تقرير تكاليف الفروع", to: "/shipping/accounts/branches", icon: "icon-rocket" },
      { label: "تقرير متوسط شحنات الراسلين", to: "/shipping/reports/sender-average", icon: "icon-docs" },
      { label: "احصائيات عمل المندوب اليومية", to: "/shipping/courier-stats", perm: "view_courier_kpis", icon: "icon-user" },
      { label: "احصائيات عمل المندوب", to: "/shipping/kpis", perm: "view_courier_kpis", icon: "icon-user" },
      { label: "تقرير تسليمات الفروع", to: "/shipping/reports/branch-deliveries", icon: "icon-rocket" },
    ],
  },
  { label: "المحادثات", to: "/shipping/chats" },
  { label: "الملاحظات", to: "/shipping/notes", perm: "view_notes" },
  { label: "طلبات العملاء (الراسلين)", to: "/shipping/requests" },
  { label: "الشكاوى و متابعتها", to: "/shipping/complaints" },
  { label: "المناطق", to: "/shipping/areas", perm: "view_areas" },
  { label: "صلاحيات الادارة", to: "/shipping/staff", clerkHidden: true },
  {
    label: "الفروع",
    children: [
      { label: "عرض الفروع", to: "/shipping/branches", perm: "view_branches", icon: "icon-bar-chart" },
      { label: "اضافة فرع", to: "/shipping/branches/new", perm: "view_branches", clerkHidden: true, icon: "icon-home" },
      { label: "تقرير مؤشرات الفروع", to: "/shipping/branch-kpis", icon: "icon-home" },
      { label: "جرد الشحنات", to: "/shipping/inventory", perm: "inventory_count", clerkHidden: true, icon: "icon-rocket" },
      { label: "عمليات جرد الشحنات", to: "/shipping/inventory-log", perm: "inventory_count", clerkHidden: true, icon: "icon-rocket" },
      { label: "داش بورد الفروع", to: "/shipping/branch-dashboard", clerkHidden: true, icon: "icon-grid" },
      { label: "شحنات الفروع", to: "/shipping/branch-shipments", icon: "icon-grid" },
      { label: "تحديد الوقت للفروع", to: "/shipping/branch-timings", clerkHidden: true, icon: "icon-grid" },
    ],
  },
  { label: "سيستم التخزين للتجار", to: "/shipping/stock" },
  { label: "حملات الواتساب", to: "/shipping/whatsapp", clerkHidden: true },
];

export const MISSING_SCREENS: Record<string, string> = {
  "seller-app": "تطبيق البائع",
  terms: "الشروط والأحكام",
  "shipper-shipments": "شحنات الراسلين",
  operating: "شحنات قيد التشغيل",
  "overdue-operating": "شحنات تجاوزت ايام التشغيل",
  deleted: "الشحنات المحذوفة",
  "add-ai": "اضافة شحنة بالذكاء الاصطناعي",
  "excel-ai": "رفع شيت اكسيل بالذكاء الاصطناعي",
  "stores-operating": "شحنات قيد التشغيل",
  "no-area": "شحنات بدون مناطق",
  "no-area-ai": "شحنات بدون مناطق بالذكاء الاصطناعي",
  export: "تصدير الشحنات",
  "shipper-accounts": "تقرير حسابات العملاء",
  "deleted-fin": "العميات المالية المحذوفة",
  "cash-sheets": "شيتات التوريد النقدي",
  "aggregate-supply": "انشاء تقارير التوريد المجمعة",
  "export-fin": "تصدير العمليات المالية",
  notes: "الملاحظات",
  "add-branch": "اضافة فرع",
  "branch-kpis": "تقرير مؤشرات الفروع",
  "inventory-log": "عمليات جرد الشحنات",
  "branch-dashboard": "داش بورد الفروع",
  "branch-shipments": "شحنات الفروع",
  "branch-timings": "تحديد الوقت للفروع",
};
