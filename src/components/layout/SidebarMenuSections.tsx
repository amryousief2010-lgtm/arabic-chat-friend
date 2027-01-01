import { Link, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import {
  Globe,
  Store,
  Hotel,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Bell,
  UsersRound,
  Target,
  Gift,
  AlertTriangle,
  Upload,
  UserCheck,
  Egg,
  FlaskConical,
  Bird,
  Beef,
  Factory,
  ClipboardList,
  BookOpen,
  History,
  Wheat,
  Warehouse,
  Link2,
  Truck,
  ChevronDown,
  Megaphone,
  PhoneCall,
  Network,
  TrendingUp,
  Calculator,
  ScrollText,
  MessageSquare,
  Mail,
  Wallet,
  LucideIcon,
  ShieldCheck,
  Boxes,
  ShieldAlert,
  Activity,
  Undo2,
  ClipboardCheck,
  FileText,
  Receipt,
  MapPin,
  CalendarClock,
  ArrowLeftRight,
  Tag,
  FileSpreadsheet,
  Eye,
  Phone,
  MessagesSquare,
  SlidersHorizontal,
  BellRing,
} from "lucide-react";
import { useAuth, AppRole } from "@/hooks/useAuth";
import { SIDEBAR_ITEM_MOVES, MARKETING_ONLY_EXTRA_PREFIXES } from "@/config/sidebarOverrides";
import { ZODEX_REVIEW_ALLOWED_ROLES } from "@/lib/warehouseHubPaths";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { useLabTreasuryApprovals } from "@/hooks/useLabTreasuryApprovals";
import { useExecutiveApprovals } from "@/hooks/useExecutiveApprovals";
import { useUnreadInternalMessages } from "@/hooks/useUnreadInternalMessages";
import { useMandatoryMessages } from "@/hooks/useMandatoryMessages";
import { findModeratorByName } from "@/constants/moderators";
import { CALLER_LOOKUP_PATH, CALLER_LOOKUP_ROLES } from "@/constants/callerLookup";
import { CHAT_MANAGEMENT_SHIFTS_PATH, CHAT_MANAGEMENT_SETTINGS_PATH, CHAT_MANAGEMENT_VIEW_ROLES, CHAT_SHIFTS_VIEW_ROLES, CHAT_MANAGEMENT_SECTION_ROLES, CHAT_INBOX_PATH, CHAT_INBOX_ROLES, CHAT_SUPERVISOR_PATH, CHAT_SUPERVISOR_ROLES, CHAT_PHONE_REVIEW_PATH, CHAT_PHONE_REVIEW_ROLES, CHAT_KPIS_PATH, CHAT_KPIS_ROLES, CHAT_AD_SPEND_PATH, CHAT_AD_SPEND_ROLES, CHAT_CALLS_PATH, CHAT_CALLS_ROLES } from "@/config/chatManagement";
import { cmGateAllows, isChatManagementPath, isCmKpiViewerPath } from "@/config/chatManagement";
import { AI_REPORTS_PATH, AI_REPORTS_ROLES } from "@/config/aiReports";
import { WEBSITE_ORDERS_PATH, WEBSITE_ORDERS_ROLES } from "@/config/websiteOrders";
import { B2B_QUOTES_LABEL, B2B_QUOTES_PATH, B2B_QUOTES_VIEW_ROLES } from "@/config/b2bQuotes";
import { WEBSITE_PRODUCTS_PATH, WEBSITE_PRODUCTS_ROLES } from "@/config/websiteProducts";
import { COSTS_AND_MARGINS_LABEL, COSTS_AND_MARGINS_PATH, COSTS_AND_MARGINS_ROLES } from "@/config/costsAndMargins";
import {
  HR_SECTION_ROLES,
  HR_SIDEBAR_GROUPS,
  hrGroupAllowedRoles,
  isHrNavPath,
  sidebarHrItemIsActive,
} from "@/config/hrSidebarGroups";
import { useCmFeatureGate } from "@/hooks/useCmFeatureGate";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface MenuItem {
  icon: LucideIcon;
  label: string;
  path: string;
  roles: AppRole[];
  /** Optional sub-group label. Items sharing the same group label appear inside a nested collapsible. */
  group?: string;
}

interface ModuleSection {
  id: string;
  icon: LucideIcon;
  label: string;
  roles: AppRole[];
  items: MenuItem[];
  /** If set, clicking the section header navigates here */
  path?: string;
}

export const moduleSections: ModuleSection[] = [
  {
    id: "overview",
    icon: LayoutDashboard,
    label: "الرئيسية",
    roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'warehouse_supervisor', 'production_manager', 'marketing_sales_manager', 'financial_manager', 'quality_manager', 'farm_manager', 'hatchery_manager', 'brooding_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'feed_factory_manager', 'hr_manager','marketing_sales_viewer','shipping_clerk'],
    items: [
      { icon: BookOpen, label: "دليل الموظف السريع", path: "/quick-guide", roles: ['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'accountant', 'warehouse_supervisor', 'production_manager', 'marketing_sales_manager', 'financial_manager', 'quality_manager', 'farm_manager', 'hatchery_manager', 'brooding_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'feed_factory_manager', 'hr_manager', 'shipping_company', 'private_delivery_rep','marketing_sales_viewer','shipping_clerk'] },
      { icon: TrendingUp, label: "لوحة تحكم المدير التنفيذي", path: "/executive-dashboard", roles: ['general_manager', 'executive_manager'] },
      { icon: ShieldCheck, label: "مركز الاعتمادات", path: "/approvals-center", roles: ['general_manager', 'executive_manager'] },
      { icon: BellRing, label: "التقارير والتنبيهات الذكية", path: AI_REPORTS_PATH, roles: AI_REPORTS_ROLES },
      { icon: BookOpen, label: "دليل تشغيل الموظفين", path: "/operations-guide", roles: ['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'brooding_manager', 'feed_factory_manager', 'meat_factory_manager', 'warehouse_supervisor', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'production_manager','marketing_sales_viewer'] },
      { icon: LayoutDashboard, label: "لوحة التحكم", path: "/", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager', 'financial_manager', 'production_manager','marketing_sales_viewer'] },
      // مخفي من السايد بار فقط - الرابط والصفحة والصلاحيات تعمل عند الفتح المباشر
      // { icon: TrendingUp, label: "اللوحات التنفيذية", path: "/executive-dashboards", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'financial_manager', 'accountant','marketing_sales_viewer'] },
      { icon: Network, label: "الهيكل التنظيمي", path: "/org-chart", roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'production_manager', 'marketing_sales_manager', 'financial_manager', 'quality_manager', 'farm_manager', 'hatchery_manager', 'brooding_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'feed_factory_manager', 'hr_manager','marketing_sales_viewer','shipping_clerk'] },
      { icon: Bell, label: "الإشعارات", path: "/notifications", roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'warehouse_supervisor', 'production_manager', 'marketing_sales_manager', 'financial_manager', 'quality_manager','marketing_sales_viewer'] },
      { icon: AlertTriangle, label: "طلبات التصحيح", path: "/correction-requests", roles: ['general_manager','executive_manager','slaughterhouse_manager','farm_manager','hatchery_manager','brooding_manager','meat_factory_manager','feed_factory_manager','production_manager','quality_manager'] },
      { icon: ScrollText, label: "سجل تدقيق حالات الطلبات", path: "/order-status-audit", roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'financial_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: MessageSquare, label: "إرسال رسالة داخلية", path: "/send-message", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'financial_manager', 'accountant','marketing_sales_viewer'] },
    ],
  },
  {
    id: "internal-messages",
    icon: Mail,
    label: "الرسائل الداخلية",
    roles: ['general_manager','executive_manager','sales_manager','sales_moderator','accountant','warehouse_supervisor','farm_manager','hatchery_manager','brooding_manager','slaughterhouse_manager','meat_factory_manager','feed_factory_manager','hr_manager','production_manager','marketing_sales_manager','financial_manager','quality_manager','shipping_company','private_delivery_rep','agouza_warehouse_keeper','brooding_dashboard_viewer','lab_treasury_keeper','lab_external_collector','lab_treasury_approver','slaughterhouse_custody_keeper','marketing_sales_viewer','lab_treasury_viewer','shipping_clerk'],
    items: [
      { icon: Mail, label: "الرسائل الداخلية", path: "/internal-messages", roles: ['general_manager','executive_manager','sales_manager','sales_moderator','accountant','warehouse_supervisor','farm_manager','hatchery_manager','brooding_manager','slaughterhouse_manager','meat_factory_manager','feed_factory_manager','hr_manager','production_manager','marketing_sales_manager','financial_manager','quality_manager','shipping_company','private_delivery_rep','agouza_warehouse_keeper','brooding_dashboard_viewer','lab_treasury_keeper','lab_external_collector','lab_treasury_approver','slaughterhouse_custody_keeper','marketing_sales_viewer','lab_treasury_viewer','shipping_clerk'] },
      { icon: AlertTriangle, label: "الرسائل الإلزامية", path: "/mandatory-messages", roles: ['general_manager','executive_manager','sales_manager','sales_moderator','accountant','warehouse_supervisor','farm_manager','hatchery_manager','brooding_manager','slaughterhouse_manager','meat_factory_manager','feed_factory_manager','hr_manager','production_manager','marketing_sales_manager','financial_manager','quality_manager','shipping_company','private_delivery_rep','agouza_warehouse_keeper','brooding_dashboard_viewer','lab_treasury_keeper','lab_external_collector','lab_treasury_approver','slaughterhouse_custody_keeper','marketing_sales_viewer','lab_treasury_viewer','shipping_clerk'] },
    ],
  },
  {
    id: "sales",
    icon: Megaphone,
    label: "1. المبيعات والطلبات",
    roles: ['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'accountant', 'warehouse_supervisor', 'marketing_sales_manager', 'financial_manager', 'quality_manager', 'meat_factory_manager','marketing_sales_viewer'],
    items: [
      { icon: Package, label: "المنتجات", path: "/products", roles: ['general_manager', 'executive_manager', 'sales_manager', 'warehouse_supervisor', 'marketing_sales_manager', 'quality_manager','marketing_sales_viewer'] },
      { icon: Calculator, label: COSTS_AND_MARGINS_LABEL, path: COSTS_AND_MARGINS_PATH, roles: COSTS_AND_MARGINS_ROLES },

      { icon: ShoppingCart, label: "الطلبات", path: "/orders", roles: ['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'accountant', 'warehouse_supervisor', 'marketing_sales_manager', 'financial_manager', 'quality_manager','marketing_sales_viewer'] },
      { icon: Phone, label: "استعلام عن متصل", path: CALLER_LOOKUP_PATH, roles: CALLER_LOOKUP_ROLES },
      { icon: Bird, label: "طلبات الكتاكيت", path: "/chick-orders", roles: ['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'accountant', 'financial_manager','marketing_sales_viewer'] },
      { icon: Globe, label: "طلبات الموقع", path: WEBSITE_ORDERS_PATH, roles: WEBSITE_ORDERS_ROLES },
      { icon: Store, label: "منتجات الموقع", path: WEBSITE_PRODUCTS_PATH, roles: WEBSITE_PRODUCTS_ROLES },
      { icon: Hotel, label: B2B_QUOTES_LABEL, path: B2B_QUOTES_PATH, roles: B2B_QUOTES_VIEW_ROLES },
      { icon: ShieldAlert, label: "موافقات تكرار الطلبات", path: "/duplicate-order-approvals", roles: ['general_manager','executive_manager','sales_manager'] },
      { icon: Users, label: "العملاء", path: "/customers", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: Gift, label: "صناديق العروض", path: "/offer-boxes", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: Truck, label: "ملخص توصيل الأوردرات", path: "/my-delivery-summary", roles: ['sales_moderator', 'general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager'] },
      { icon: Eye, label: "مراجعة أوردرات هاجر", path: "/hagar-orders-review", roles: ['sales_moderator'] },
      { icon: Target, label: "التارجت", path: "/sales-targets", roles: ['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: UsersRound, label: "أداء الفريق", path: "/team-performance", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: UserCheck, label: "أداء الموديراتور", path: "/moderator-performance", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: BarChart3, label: "التقارير", path: "/reports", roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'financial_manager', 'quality_manager','marketing_sales_viewer'] },
      { icon: MessageSquare, label: "حملات واتساب", path: "/marketing/whatsapp-campaigns", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: TrendingUp, label: "تحليل الأداء اليومي وخطة الشهر", path: "/sales/daily-performance-analysis", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'financial_manager', 'accountant','marketing_sales_viewer'] },
    ],
  },
  {
    id: "chat-management",
    icon: MessagesSquare,
    label: "إدارة المحادثات",
    roles: CHAT_MANAGEMENT_SECTION_ROLES,
    items: [
      { icon: MessagesSquare, label: "صندوق الرسائل", path: CHAT_INBOX_PATH, roles: CHAT_INBOX_ROLES },
      { icon: MessagesSquare, label: "كل المحادثات", path: CHAT_SUPERVISOR_PATH, roles: CHAT_SUPERVISOR_ROLES },
      { icon: SlidersHorizontal, label: "مراجعة الأرقام ودمج العملاء", path: CHAT_PHONE_REVIEW_PATH, roles: CHAT_PHONE_REVIEW_ROLES },
      { icon: BarChart3, label: "مؤشرات الأداء", path: CHAT_KPIS_PATH, roles: CHAT_KPIS_ROLES },
      { icon: Megaphone, label: "الإنفاق الإعلاني اليومي", path: CHAT_AD_SPEND_PATH, roles: CHAT_AD_SPEND_ROLES },
      { icon: PhoneCall, label: "مكالمات الخط الساخن", path: CHAT_CALLS_PATH, roles: CHAT_CALLS_ROLES },
      { icon: CalendarClock, label: "الشيفتات والإجازات", path: CHAT_MANAGEMENT_SHIFTS_PATH, roles: CHAT_SHIFTS_VIEW_ROLES },
      { icon: SlidersHorizontal, label: "إعدادات التوزيع والمؤشرات", path: CHAT_MANAGEMENT_SETTINGS_PATH, roles: CHAT_MANAGEMENT_VIEW_ROLES },
      // اختصار لصفحة قائمة أصلاً في قسم المبيعات؛ يظهر هنا فقط لمن تسمح له البوابة بالقسم.
      { icon: UserCheck, label: "أداء المودريتورز", path: "/moderator-performance", roles: ['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
    ],
  },
  {
    id: "social-media",
    icon: Megaphone,
    label: "2. السوشيال ميديا والتسويق",
    roles: ['general_manager', 'executive_manager', 'marketing_sales_manager', 'social_media_manager','marketing_sales_viewer'],
    items: [
      { icon: BarChart3, label: "لوحة التسويق والمبيعات", path: "/social-media/marketing-dashboard", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: LayoutDashboard, label: "لوحة السوشيال ميديا", path: "/social-media/dashboard", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager', 'social_media_manager','marketing_sales_viewer'] },
      { icon: ShoppingCart, label: "مراجعة الطلبات (قراءة فقط)", path: "/orders", roles: ['social_media_manager'] },
      { icon: ClipboardList, label: "تقرير السوشيال ميديا اليومي", path: "/social-media/daily", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager', 'social_media_manager','marketing_sales_viewer'] },
      { icon: CalendarClock, label: "تقرير السوشيال ميديا الأسبوعي", path: "/social-media/weekly", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager', 'social_media_manager','marketing_sales_viewer'] },
      { icon: History, label: "تقاريري السابقة", path: "/social-media/my-reports", roles: ['social_media_manager', 'general_manager', 'executive_manager', 'marketing_sales_manager'] },
      { icon: ShieldCheck, label: "مراجعة تقارير السوشيال ميديا", path: "/social-media/review", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: Receipt, label: "مصروفات السوشيال", path: "/social-media/expenses", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
      { icon: FileSpreadsheet, label: "تصدير التقارير", path: "/social-media/export", roles: ['general_manager', 'executive_manager', 'marketing_sales_manager','marketing_sales_viewer'] },
    ],
  },
  {
    id: "farm",
    icon: Egg,
    label: "3. مزرعة الأمهات والإنتاج",
    roles: ['general_manager', 'executive_manager', 'farm_manager', 'production_manager', 'quality_manager'],
    items: [
      { icon: Egg, label: "إدارة المزرعة", path: "/farm", roles: ['general_manager', 'executive_manager', 'farm_manager', 'production_manager', 'quality_manager'] },
      { icon: AlertTriangle, label: "الهالك / المكسور", path: "/farm-egg-waste", roles: ['general_manager', 'executive_manager', 'farm_manager', 'production_manager', 'quality_manager'] },
      { icon: Upload, label: "استيراد سجل الإنتاج (Excel)", path: "/farm-production-import", roles: ['general_manager'] },
    ],
  },
  {
    id: "hatchery",
    icon: FlaskConical,
    label: "4. المعمل وتفريخ الكتاكيت",
    roles: ['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'lab_external_collector','lab_treasury_viewer'],
    items: [
      // تم تبسيط القائمة الجانبية: كل الصفحات الفرعية متاحة من داخل صفحة معمل التفريخ والحضانات (Tabs + روابط سريعة)
      // كل المسارات القديمة لا تزال شغالة ومحفوظة في AnimatedRoutes
      { icon: FlaskConical, label: "معمل التفريخ والحضانات", path: "/modules/hatchery-lab", roles: ['general_manager', 'executive_manager', 'hatchery_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_approver','lab_treasury_viewer'] },
      // مستخدم خاص: المحصِّل الخارجي ليس له صفحة المعمل، يدخل مباشرة لصفحته
      { icon: Wallet, label: "تحصيلاتي لخزنة المعمل", path: "/my-lab-collections", roles: ['lab_external_collector'] },
    ],
  },
  {
    id: "brooding",
    icon: Bird,
    label: "5. التحضين والتسمين",
    roles: ['general_manager', 'executive_manager', 'brooding_manager', 'brooding_dashboard_viewer'],
    items: [
      { icon: Bird, label: "لوحة التحضين والتسمين", path: "/modules/brooding", roles: ['general_manager', 'executive_manager', 'brooding_manager', 'brooding_dashboard_viewer'] },
    ],
  },
  {
    id: "slaughterhouse",
    icon: Beef,
    label: "6. المجزر وإنتاج اللحوم",
    roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager', 'slaughterhouse_custody_keeper', 'lab_treasury_approver', 'financial_manager', 'main_treasury_accountant' as any, 'main_treasury_approver' as any],
    items: [
      { icon: Beef, label: "إدارة المجزر", path: "/modules/slaughterhouse", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager'] },
      { icon: Beef, label: "إذن ذبح النعام", path: "/modules/slaughterhouse/permit", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager'] },
      { icon: Package, label: "مخزن التغليف والتعبئة", path: "/modules/packaging", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager'] },
      { icon: Wallet, label: "خزنة عهدة المجزر — محمد شعلة", path: "/slaughterhouse-custody", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'lab_treasury_approver', 'slaughterhouse_custody_keeper'] },
      { icon: ShieldCheck, label: "الخزنة الرئيسية للشركة — أ. محمد شعلة", path: "/main-treasury", roles: ['general_manager', 'executive_manager', 'financial_manager', 'slaughterhouse_manager', 'main_treasury_accountant' as any, 'main_treasury_approver' as any] },
      { icon: Wheat, label: "مخزن علف المجزر — علف النعام التسمين", path: "/modules/slaughterhouse/feed-store", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'warehouse_supervisor', 'feed_factory_manager', 'production_manager'] },
    ],
  },
  {
    id: "meat-factory",
    icon: Factory,
    label: "7. مصنع اللحوم",
    roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor'],
    items: [
      // لوحة التحكم
      { group: "لوحة التحكم", icon: Factory, label: "لوحة مصنع اللحوم", path: "/meat-factory/dashboard", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager'] },
      { group: "لوحة التحكم", icon: Factory, label: "لوحة المشتريات والتصنيع (متقدم)", path: "/meat-factory/overview-dashboard", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'warehouse_supervisor'] },
      // التصنيع والتشغيل
      { group: "التصنيع والتشغيل", icon: Factory, label: "فاتورة تصنيع / سجل الفواتير", path: "/meat-factory/manufacturing", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager'] },
      { group: "التصنيع والتشغيل", icon: Factory, label: "تركيبات التصنيع (مرجع)", path: "/meat-factory/recipes", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager'] },
      // مخفي من السايدبار فقط — المسار والصفحة والصلاحيات تعمل عند الفتح المباشر
      // { group: "التصنيع والتشغيل", icon: Factory, label: "تصنيع المنتجات (شاشة قديمة)", path: "/modules/meat-factory", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager'] },
      { group: "التصنيع والتشغيل", icon: Factory, label: "العجينة المرحلة", path: "/meat-factory/carryover-dough", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor'] },
      // المشتريات والموردين
      { group: "المشتريات والموردين", icon: ShoppingCart, label: "فواتير مشتريات مصنع اللحوم", path: "/meat-factory/purchase-invoices", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant', 'financial_manager'] },
      // مخازن مصنع اللحوم — صفحة موحدة واحدة تجمع كل الشاشات كـ Tabs
      { group: "مخازن مصنع اللحوم", icon: Boxes, label: "المخزون الموحد", path: "/meat-factory/unified-inventory", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'financial_manager', 'warehouse_supervisor', 'accountant', 'quality_manager'] },
      { group: "التقارير", icon: TrendingUp, label: "ربحية الإنتاج", path: "/meat-factory/profit", roles: ['general_manager', 'executive_manager', 'financial_manager'] },
    ],
  },
  {
    id: "feed-factory",
    icon: Wheat,
    label: "8. مصنع الأعلاف",
    roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor'],
    items: [
      { icon: Wheat, label: "تصنيع الأعلاف", path: "/modules/feed-factory", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager'] },
      { icon: Wheat, label: "لوحة مصنع الأعلاف", path: "/feed-factory/dashboard", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager'] },
      { icon: Warehouse, label: "مخازن المصنع — خامات/جاهز/شراء/بيع/جرد", path: "/feed-factory/warehouses", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'financial_manager', 'warehouse_supervisor'] },
      { group: "التصنيع والتشغيل", icon: Wheat, label: "تركيبات الأعلاف", path: "/modules/feed-factory/recipes", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager'] },
      { group: "التصنيع والتشغيل", icon: Wheat, label: "فواتير تصنيع العلف", path: "/feed-factory/batches", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager'] },
      { icon: Wheat, label: "تقرير توزيع الأعلاف الشهري", path: "/feed-factory/monthly-report", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'warehouse_supervisor'] },
      { icon: Wallet, label: "حسابات الأقسام مع مصنع العلف", path: "/feed-factory/internal-accounts", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager', 'brooding_manager', 'slaughterhouse_manager', 'production_manager'] },
      { icon: FileSpreadsheet, label: "لوحة LV — ملف بيانات المصنع الرسمي", path: "/feed-factory/lv-dashboard", roles: ['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager'] },

      
      
    ],
  },
  {
    id: "shipping",
    icon: Truck,
    label: "الشحن",
    roles: ['shipping_clerk', 'shipping_courier', 'shipping_ops_manager', 'shipping_helpdesk', 'accountant', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'],
    items: [
      { icon: Truck, label: "كافة الشحنات", path: "/shipping", roles: ['shipping_clerk', 'shipping_ops_manager', 'shipping_helpdesk', 'accountant', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "طلبات البيك أب", path: "/shipping/pickup", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "قراءة الباركود", path: "/shipping/scan", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "متابعة المرتجعات", path: "/shipping/returns", roles: ['shipping_clerk', 'shipping_ops_manager', 'shipping_helpdesk', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "الشيتات", path: "/shipping/sheets", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "الأعضاء", path: "/shipping/members", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor'] },
      { icon: Truck, label: "شيت التوزيع", path: "/shipping/dispatch", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "الاستلام من المناديب", path: "/shipping/receive-couriers", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper'] },
      { icon: Truck, label: "مؤشرات المناديب", path: "/shipping/kpis", roles: ['shipping_clerk', 'shipping_ops_manager', 'accountant', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "شحناتي اليوم", path: "/shipping/courier", roles: ['shipping_courier', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "العمليات المالية", path: "/shipping/accounts", roles: ['accountant', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "الخزن", path: "/shipping/accounts/safes", roles: ['accountant', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "تقارير التحصيل", path: "/shipping/accounts/collections", roles: ['accountant', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "تقارير التوريد", path: "/shipping/accounts/supply", roles: ['accountant', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "تقرير الخزنة", path: "/shipping/accounts/cash", roles: ['accountant', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "مراجعة المحاسب", path: "/shipping/accounts/review", roles: ['accountant', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "التقارير", path: "/shipping/reports", roles: ['shipping_clerk', 'shipping_ops_manager', 'accountant', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "لوحة الملخص", path: "/shipping/dashboard", roles: ['shipping_ops_manager', 'accountant', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "مخزون الراسل", path: "/shipping/stock", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "التاسكات", path: "/shipping/tasks", roles: ['shipping_clerk', 'shipping_ops_manager', 'general_manager', 'executive_manager'] },
      { icon: Truck, label: "واتساب", path: "/shipping/whatsapp", roles: ['shipping_ops_manager', 'general_manager', 'executive_manager'] },
    ],
  },
  {
    id: "warehouses",
    icon: Warehouse,
    label: "9. المخازن",
    roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'production_manager', 'quality_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'agouza_warehouse_keeper', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager', 'accountant', 'financial_manager','marketing_sales_viewer'],
    items: [
      // "المتاح في المخازن" أصبح Tab داخل صفحة "إدارة المخازن"

      // مركز إدارة المخازن الموحّد — كل التابات والصفحات في شاشة واحدة
      { icon: Warehouse, label: "إدارة المخازن", path: "/modules/warehouses", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'production_manager', 'quality_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager', 'accountant', 'financial_manager','marketing_sales_viewer'] },
      { icon: Warehouse, label: "رصيد العجوزة والتوريد", path: "/modules/warehouses/agouza-supply", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'accountant', 'financial_manager', 'production_manager', 'meat_factory_manager'] },
      { icon: AlertTriangle, label: "مراجعة زودكس (فروق وربط)", path: "/modules/warehouses/zodex-review", roles: [...ZODEX_REVIEW_ALLOWED_ROLES] },
      { icon: Link2, label: "بطاقات غير مربوطة ومرشحة للدمج", path: "/modules/warehouses/merge-candidates", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor'] },
      { icon: ShieldCheck, label: "مطابقة دفتر المخزون", path: "/modules/warehouses/reconciliation", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager', 'cost_accountant', 'agouza_warehouse_keeper'] },
      { icon: Receipt, label: "كشف مبيعات المنفذ", path: "/modules/warehouses/outlet-statements", roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager'] },
      { icon: Beef, label: "متابعة استلامات المجزر والمصنع", path: "/modules/warehouses/receipts-follow-up", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'warehouse_supervisor', 'production_manager'] },
      { icon: Factory, label: "إنتاج لم يُنقل للمخزن الرئيسي", path: "/modules/warehouses/untransferred-production", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant'] },
      { icon: Beef, label: "مخرجات مجزر لم تُستلم", path: "/modules/warehouses/unreceived-slaughter", roles: ['general_manager', 'executive_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'warehouse_supervisor', 'production_manager'] },
      // تنبيهات وتشغيل
      // مخفي من السايدبار فقط — المسار والصفحة والصلاحيات تعمل عند الفتح المباشر
      // { icon: AlertTriangle, label: "مخزون منخفض", path: "/low-stock", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'production_manager'] },
      { icon: ClipboardList, label: "قائمة التصنيع", path: "/manufacturing-queue", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'production_manager'] },
      { icon: History, label: "سجل تزويد المخزون", path: "/stock-replenishment-log", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor'] },
      // أدوات إدارية متقدمة — للمدير العام/التنفيذي فقط
      // "مركز مراجعة المدير" انتقل إلى قسم 12. الإدارة والمالية والتقارير (المرحلة الرابعة)
      { icon: Boxes, label: "محرك المخزون", path: "/inventory", roles: ['general_manager', 'executive_manager'] },
      { icon: ShieldCheck, label: "مطابقة المخزون (تخطيط)", path: "/stock-reconciliation", roles: ['general_manager', 'executive_manager'] },
      { icon: ShieldCheck, label: "اعتماد وصفات الإنتاج (BOM)", path: "/bom-approval", roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager'] },
      { icon: Factory, label: "دفعات مصنع اللحوم", path: "/meat-factory/batches", roles: ['general_manager', 'executive_manager'] },
      // مكرر — موجود داخل قسم مصنع الأعلاف
    ],
  },
  {
    id: "private-delivery",
    icon: Truck,
    label: "10. المندوب الخاص وخطوط السير",
    roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'financial_manager', 'main_treasury_approver' as any, 'marketing_sales_manager', 'warehouse_supervisor', 'private_delivery_rep', 'sales_moderator','marketing_sales_viewer'],
    items: [
      { icon: Truck, label: "لوحة المندوب الخاص", path: "/private-courier", roles: ['general_manager','executive_manager','sales_manager','marketing_sales_manager','accountant','warehouse_supervisor','private_delivery_rep','marketing_sales_viewer'] },
      { icon: Wallet, label: "تحصيل المندوب الخاص", path: "/private-delivery-collection", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager'] },
      { icon: ShoppingCart, label: "تخطيط الخطوط والتعيين", path: "/private-courier/planning", roles: ['general_manager','executive_manager','sales_manager','marketing_sales_manager','marketing_sales_viewer'] },
      { icon: Truck, label: "إدارة خطوط السير", path: "/private-courier/routes", roles: ['general_manager','executive_manager','sales_manager','marketing_sales_manager','marketing_sales_viewer'] },
      { icon: ShoppingCart, label: "طلباتي (مندوب)", path: "/private-courier/my-deliveries", roles: ['private_delivery_rep'] },
      { icon: Package, label: "تسليم المخزن", path: "/private-courier/handovers", roles: ['general_manager','executive_manager','warehouse_supervisor','sales_manager'] },
      { icon: ShoppingCart, label: "تقرير التحصيل", path: "/private-courier/collections", roles: ['general_manager','executive_manager','sales_manager','accountant','financial_manager','main_treasury_approver' as any] },
      { icon: ShoppingCart, label: "طلباتي (قديم)", path: "/orders", roles: ['private_delivery_rep'] },
      // مخفي من السايدبار فقط — المسار والصفحة والصلاحيات تعمل عند الفتح المباشر
      // { icon: Truck, label: "خطوط السير (قديم)", path: "/delivery-routes", roles: ['general_manager', 'executive_manager', 'private_delivery_rep'] },
      { icon: Truck, label: "أسعار شحن المندوب الخاص", path: "/private-delivery-pricing", roles: ['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'private_delivery_rep', 'sales_moderator','marketing_sales_viewer'] },
      { icon: Bell, label: "الإشعارات", path: "/notifications", roles: ['private_delivery_rep'] },
    ],
  },
  {
    id: "hr",
    icon: UsersRound,
    label: "11. الموارد البشرية",
    roles: HR_SECTION_ROLES,
    items: HR_SIDEBAR_GROUPS.map((group) => ({
      icon: group.icon,
      label: group.label,
      path: group.path,
      roles: hrGroupAllowedRoles(group),
    })),
  },
  {
    id: "management",
    icon: BarChart3,
    label: "12. الإدارة والمالية والتقارير",
    roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'main_treasury_accountant' as any, 'main_treasury_approver' as any, 'slaughterhouse_manager', 'production_manager', 'meat_factory_manager', 'feed_factory_manager', 'quality_manager', 'warehouse_supervisor'],
    items: [
      { icon: ShieldCheck, label: "مركز مراجعة المدير", path: "/manager-review", roles: ['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager', 'meat_factory_manager', 'feed_factory_manager', 'quality_manager'] },
      { icon: Wallet, label: "الميزانية الشهرية للأقسام", path: "/modules/department-monthly-budget", roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager'] },

      { icon: Wallet, label: "موقف ميزانيات الأقسام", path: "/modules/departments-status", roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager'] },
      { icon: Wallet, label: "التقارير المالية", path: "/financial-reports", roles: ['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'sales_manager'] },
      { icon: ShieldCheck, label: "الخزنة الرئيسية للشركة — أ. محمد شعلة", path: "/main-treasury", roles: ['general_manager', 'executive_manager', 'financial_manager', 'main_treasury_accountant' as any, 'main_treasury_approver' as any] },
      { icon: Tag, label: "الأسعار الداخلية بين الأقسام", path: "/modules/internal-prices-settings", roles: ['general_manager', 'executive_manager', 'financial_manager', 'slaughterhouse_manager', 'production_manager'] },
      { icon: Factory, label: "نظرة عامة على المصانع", path: "/factories/overview", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager'] },
      { icon: Factory, label: "تقارير المصانع", path: "/factories/reports", roles: ['general_manager', 'executive_manager', 'meat_factory_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'quality_manager'] },
    ],
  },
  {
    id: "system",
    icon: Settings,
    label: "النظام والأدوات",
    roles: ['general_manager'],
    items: [
      { icon: Settings, label: "الإعدادات", path: "/settings", roles: ['general_manager'] },
      { icon: Upload, label: "استيراد بيانات المبيعات التاريخية", path: "/import-sales", roles: ['general_manager'] },
    ],
  },
];

interface SidebarMenuProps {
  onItemClick?: () => void;
}

export const SidebarMenuSections = ({ onItemClick }: SidebarMenuProps) => {
  const location = useLocation();
  const { role, roles, profile, user } = useAuth();
  const { unreadCount } = useUnreadNotifications();
  const { total: labApprovalsCount } = useLabTreasuryApprovals();
  const { unreadCount: unreadInternalMessages } = useUnreadInternalMessages();
  const { pendingCount: mandatoryPending } = useMandatoryMessages();
  const { counts: approvalsCounts } = useExecutiveApprovals();
  const approvalsCount = approvalsCounts.all;
  // Sales moderators now use the same /orders page as managers (RLS scopes
  // them to their own rows). The previous override sent them to a stripped-
  // down log view, which the user explicitly asked to remove.
  const ordersPathOverride: string | null = null;

  const userRoles: AppRole[] = roles && roles.length > 0 ? roles : (role ? [role] : []);
  const hasAnyRole = (allowed: AppRole[]) => userRoles.some((r) => allowed.includes(r));

  const itemMatchesPath = (itemPath: string, pathname: string) =>
    itemPath === pathname || sidebarHrItemIsActive(itemPath, pathname);

  const activeSectionId = moduleSections.find((s) =>
    s.items.some((i) => itemMatchesPath(i.path, location.pathname))
    || (s.id === "hr" && isHrNavPath(location.pathname))
  )?.id;

  const SCROLL_KEY = "sidebarScrollTop";
  const SECTIONS_KEY = "openedSidebarSections";

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    let saved: Record<string, boolean> = {};
    try {
      const raw = sessionStorage.getItem(SECTIONS_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {}
    return {
      overview: true,
      sales: activeSectionId === "sales" || activeSectionId === undefined,
      ...saved,
      [activeSectionId ?? "overview"]: true,
    };
  });

  // Persist open sections
  useEffect(() => {
    try {
      sessionStorage.setItem(SECTIONS_KEY, JSON.stringify(openSections));
    } catch {}
  }, [openSections]);

  const navRef = useRef<HTMLElement | null>(null);

  // Restore scroll on mount
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    try {
      const saved = sessionStorage.getItem(SCROLL_KEY);
      if (saved) {
        const top = parseInt(saved, 10);
        if (!Number.isNaN(top)) {
          // Defer to after layout/paint
          requestAnimationFrame(() => {
            el.scrollTop = top;
          });
        }
      }
    } catch {}
  }, []);

  // Save scroll on user scroll (throttled via rAF)
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        try {
          sessionStorage.setItem(SCROLL_KEY, String(el.scrollTop));
        } catch {}
        ticking = false;
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const { mode: cmMode, loading: cmGateLoading, allowed: cmAllowed, kpiViewer: cmKpiViewer } = useCmFeatureGate(!!user);
  const cmVisible = !cmGateLoading && (cmAllowed ?? cmGateAllows(userRoles, cmMode));

  // في صفحات «إدارة المحادثات»: مرّر القائمة حتى يظهر الرابط النشط (روابط القسم كانت تقع أسفل حافة الشاشة).
  useEffect(() => {
    const el = navRef.current;
    if (!el || !isChatManagementPath(location.pathname)) return;
    const id = window.setTimeout(() => {
      const a = el.querySelector<HTMLElement>(`a[href="${location.pathname}"]`);
      if (!a) return;
      const top = a.offsetTop - el.offsetTop;
      if (top < el.scrollTop || top + a.offsetHeight > el.scrollTop + el.clientHeight) {
        el.scrollTop = Math.max(0, top - el.clientHeight / 2);
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [location.pathname, cmVisible]);

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };


  // Apply config-driven cross-section moves (see @/config/sidebarOverrides).
  // Runs before role filtering so the item's original `roles` list is honored.
  const sectionsWithMoves: ModuleSection[] = (() => {
    if (SIDEBAR_ITEM_MOVES.length === 0) return moduleSections;
    // Detach every moved item from its source section.
    const movedItems = new Map<string, MenuItem>();
    const stripped = moduleSections.map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        const move = SIDEBAR_ITEM_MOVES.find((m) => m.path === item.path);
        if (move) {
          movedItems.set(item.path, item);
          return false;
        }
        return true;
      }),
    }));
    // Re-insert each into its target section at the requested position.
    return stripped.map((section) => {
      const incoming = SIDEBAR_ITEM_MOVES.filter((m) => m.toSectionId === section.id);
      if (incoming.length === 0) return section;
      const items = [...section.items];
      for (const move of incoming) {
        const item = movedItems.get(move.path);
        if (!item) continue;
        const anchorIdx = move.after ? items.findIndex((i) => i.path === move.after) : -1;
        if (anchorIdx >= 0) items.splice(anchorIdx + 1, 0, item);
        else items.push(item);
      }
      return { ...section, items };
    });
  })();

  // Marketing-only users (only role = marketing_sales_manager, e.g. Mohamed Sayed)
  // get a strict allowlist of sidebar paths. Users with additional roles
  // (e.g. آلاء who also holds sales_manager) are unaffected.
  const isMarketingOnly =
    userRoles.length > 0 && userRoles.every((r) => r === 'marketing_sales_manager');
  const MARKETING_ONLY_ALLOWED_PATH_PREFIXES = [
    '/social-media', '/reports', '/notifications', '/internal-messages',
    '/permissions', '/org-chart',
    ...MARKETING_ONLY_EXTRA_PREFIXES,
  ];
  const isPathAllowedForMarketingOnly = (path: string) =>
    MARKETING_ONLY_ALLOWED_PATH_PREFIXES.some(
      (p) => path === p || path.startsWith(p + '/'),
    );

  // بوابة «إدارة المحادثات»: القسم مخفي تماماً عن غير المدير العام في وضع general_manager_only (وأثناء التحميل).

  const visibleSections = sectionsWithMoves
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!hasAnyRole(item.roles)) return false;
        if ((isChatManagementPath(item.path) || section.id === 'chat-management') && !cmVisible
          && !(cmKpiViewer && !cmGateLoading && isCmKpiViewerPath(item.path))) return false;
        if (isMarketingOnly && !isPathAllowedForMarketingOnly(item.path)) return false;
        // مراجعة أوردرات هاجر: تظهر لنورا فقط (قراءة فقط)
        if (item.path === '/hagar-orders-review') {
          const isNoura =
            findModeratorByName(profile?.full_name)?.slug === 'noura' ||
            (user?.email || '').toLowerCase().startsWith('noura');
          if (!isNoura) return false;
        }
        return true;
      }),
    }))
    .filter((section) => hasAnyRole(section.roles) && section.items.length > 0);

  return (
    <nav ref={navRef} className="flex-1 p-3 space-y-1 overflow-y-auto">
      {visibleSections.map((section) => {
        const isOpen = openSections[section.id] ?? false;
        const hasActiveItem = section.items.some((i) => itemMatchesPath(i.path, location.pathname))
          || (section.id === "hr" && isHrNavPath(location.pathname));

        return (
          <Collapsible
            key={section.id}
            open={isOpen}
            onOpenChange={() => toggleSection(section.id)}
          >
            {section.path ? (
              <div
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-right ${
                  hasActiveItem
                    ? "bg-sidebar-accent text-sidebar-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50"
                }`}
              >
                <Link
                  to={section.path}
                  onClick={(e) => {
                    e.stopPropagation();
                    onItemClick?.();
                  }}
                  className="flex items-center gap-3 flex-1"
                >
                  <section.icon className="w-5 h-5 shrink-0" />
                  <span className="font-semibold text-sm flex-1 text-right">{section.label}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  className="p-1 rounded-md hover:bg-sidebar-accent/50"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
              </div>
            ) : (
              <CollapsibleTrigger
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-right ${
                  hasActiveItem
                    ? "bg-sidebar-accent text-sidebar-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50"
                }`}
              >
                <section.icon className="w-5 h-5 shrink-0" />
                <span className="font-semibold text-sm flex-1 text-right">{section.label}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </CollapsibleTrigger>
            )}
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              <div className="mt-1 mr-3 space-y-1 border-r-2 border-sidebar-border pr-3">
                {(() => {
                  // If any item has a `group`, render grouped collapsibles; otherwise flat.
                  const hasGroups = section.items.some((i) => i.group);
                  const renderLink = (item: MenuItem) => {
                    const targetPath = ordersPathOverride && item.path === "/orders" ? ordersPathOverride : item.path;
                    const isActive = location.pathname === targetPath
                      || sidebarHrItemIsActive(item.path, location.pathname);
                    const showBadge = item.path === "/notifications" && unreadCount > 0;
                    const showLabBadge = item.path === "/lab-treasury" && labApprovalsCount > 0;
                    const showInternalMsgBadge = item.path === "/internal-messages" && unreadInternalMessages > 0;
                    const showApprovalsBadge = item.path === "/approvals-center" && approvalsCount > 0;
                    const showMandatoryBadge = item.path === "/mandatory-messages" && mandatoryPending > 0;
                    return (
                      <Link
                        key={item.path + item.label}
                        to={targetPath}
                        onClick={onItemClick}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                        }`}
                      >
                        <item.icon className="w-4 h-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {showBadge && (
                          <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-xs">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </Badge>
                        )}
                        {showLabBadge && (
                          <Badge className="h-5 min-w-5 px-1.5 text-xs bg-amber-500 hover:bg-amber-600">
                            {labApprovalsCount > 99 ? "99+" : labApprovalsCount}
                          </Badge>
                        )}
                        {showInternalMsgBadge && (
                          <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-xs">
                            {unreadInternalMessages > 99 ? "99+" : unreadInternalMessages}
                          </Badge>
                        )}
                        {showApprovalsBadge && (
                          <Badge className="h-5 min-w-5 px-1.5 text-xs bg-purple-600 hover:bg-purple-700">
                            {approvalsCount > 99 ? "99+" : approvalsCount}
                          </Badge>
                        )}
                        {showMandatoryBadge && (
                          <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-xs animate-pulse">
                            {mandatoryPending > 99 ? "99+" : mandatoryPending}
                          </Badge>
                        )}
                      </Link>
                    );
                  };

                  if (!hasGroups) return section.items.map(renderLink);

                  // Mixed mode: ungrouped items render flat; grouped items render in
                  // collapsibles preserving their first-occurrence position.
                  const renderedGroups = new Set<string>();
                  return section.items.map((item) => {
                    if (!item.group) return renderLink(item);
                    if (renderedGroups.has(item.group)) return null;
                    renderedGroups.add(item.group);
                    const groupItems = section.items.filter((i) => i.group === item.group);
                    const groupKey = `${section.id}::${item.group}`;
                    const groupHasActive = groupItems.some((i) => i.path === location.pathname);
                    const groupOpen = openSections[groupKey] ?? groupHasActive;
                    return (
                      <Collapsible
                        key={groupKey}
                        open={groupOpen}
                        onOpenChange={() => toggleSection(groupKey)}
                      >
                        <CollapsibleTrigger
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-semibold transition-colors text-right ${
                            groupHasActive ? "bg-sidebar-accent/70 text-sidebar-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/40"
                          }`}
                        >
                          <span className="flex-1 text-right">{item.group}</span>
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${groupOpen ? "rotate-180" : ""}`} />
                        </CollapsibleTrigger>
                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                          <div className="mt-1 mr-2 space-y-1 border-r border-sidebar-border/60 pr-2">
                            {groupItems.map(renderLink)}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  });
                })()}
              </div>
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </nav>
  );
};
