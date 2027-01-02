import { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from "react";
import WebsiteFreeShipWarning from "@/components/orders/WebsiteFreeShipWarning";
import { orderNeedsFreeShipWarning } from "@/lib/websiteFreeShipWarning";
import { Link, useSearchParams } from "react-router-dom";
import { summarizeOrderItems } from "@/lib/orderItemSummary";
import { CollapsibleNotes } from "@/components/CollapsibleNotes";
import { formatOfferTotalsLine, orderHasOffer } from "@/lib/offerBoxOrder";
import ModeratorQuickAccessCards from "@/components/sales/ModeratorQuickAccessCards";
import ModeratorsAggregateSummary from "@/components/sales/ModeratorsAggregateSummary";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShoppingCart, Eye, Truck, CheckCircle, XCircle, Plus, Trash2, Pencil, ChevronDown, ChevronUp, PackageOpen, PackagePlus, FileDown, FileText, KeyRound, MapPin, Printer, AlertCircle, AlertTriangle, Wallet, Zap, UserCog, Search } from "lucide-react";
import { printOrderInvoice } from "@/lib/printUtils";
import { OrderHistoryChevron, OrderHistoryPanel } from "@/components/orders/OrderHistoryInline";
import { cairoYearStartUTC, cairoTodayStartUTC, toCairoDateString } from "@/lib/cairoDate";
import {
  ALL_YEARS_VALUE,
  currentCairoMonthLabel,
  currentMonthSearchBadge,
  hasOrderListOperationalFilters,
  implicitOperationalFilterUsesCurrentMonth,
  orderMatchesListDateScope,
  resolveEffectiveOrderListYear,
  resolveOrderListDateBounds,
  shouldRestrictOrdersToCurrentMonth,
  type OrderListYearPin,
} from "@/lib/orderListYearFilter";
import { EGYPT_GOVERNORATES, governorateId, governorateLabel } from "@/lib/governorates";
import { PERIOD_OPTIONS, PeriodPreset, resolvePeriod, formatPeriodLabel } from "@/lib/orderPeriod";
import {
  EMPTY_YEAR_COUNTS,
  resolveYearGroupCounts,
  withTimeout,
  yearCountsFromOrders,
} from "@/lib/orderYearCounts";
import { exportOrdersToCSV, exportOrdersToPDF } from "@/utils/exportOrders";
import EditOrderItemsDialog from "@/components/orders/EditOrderItemsDialog";
import SwapOfferDialog from "@/components/orders/SwapOfferDialog";
import AddOfferDialog from "@/components/orders/AddOfferDialog";
import EditAddressWarehouseDialog from "@/components/orders/EditAddressWarehouseDialog";
import EditCustomerInfoDialog from "@/components/orders/EditCustomerInfoDialog";
import { RelinkBillDialog } from "@/components/warehouses/RelinkBillDialog";
import { ManualWaybillDialog } from "@/components/orders/ManualWaybillDialog";
import PhoneWithCopy from "@/components/orders/PhoneWithCopy";
import DiscrepancyBanner from "@/components/orders/DiscrepancyBanner";
import QuickDeliveryDialog from "@/components/orders/QuickDeliveryDialog";
import ReassignOwnerDialog from "@/components/orders/ReassignOwnerDialog";
import { MODERATORS, FILTER_MARKETERS, EXTRA_MARKETERS, findModeratorByName, isOrderForModerator, matchesModeratorGroup } from "@/constants/moderators";
import { ModeratorOwnKgCounter } from "@/components/sales/ModeratorKgCounters";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { fetchReviewedOrderIdsForUser, mergeFetchedReviewMarks } from "@/lib/fetchReviewedOrderIds";
import { fetchOrderItemsForOrderIds, groupOrderItemsByOrderId } from "@/lib/fetchOrderItemsForOrders";
import { isStaleOrderFetch, loadOrderPageWithItems } from "@/lib/fetchOrderPages";
import { itemsFromSearchPayload } from "@/lib/searchOrderItems";
import {
  isAbortedOrderSearchError,
  isIncompleteOrderSearch,
  isLatestOrderSearch,
  isRunnableOrderSearch,
  ORDER_SEARCH_MIN_CHARS_HINT,
  replaceOrderSearchAbort,
} from "@/lib/orderListSearch";
import { SEARCH_ORDERS_RESULT_CAP, withSearchOrdersAbortSignal } from "@/lib/searchOrdersRpc";
import { readOrdersQueryParam } from "@/lib/ordersPageLink";
import {
  ZODEX_REVIEW_CONFIRM_ROLES, ZODEX_REVIEW_READ_ROLES, hasAnyRoleOf, readReviewPendingParam,
} from "@/lib/zodexDeliveryReview";
import { usePendingZodexReviews } from "@/hooks/usePendingZodexReviews";
import ZodexDeliveryReviewPanel from "@/components/orders/ZodexDeliveryReviewPanel";
import { useOrderListSearch } from "@/hooks/useOrderListSearch";
import {
  orderMatchesProductFilter,
  productFilterLookups,
  productIdsMatchingFilter,
  type CatalogProduct,
} from "@/lib/orderProductFilter";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import { CocgoReturnRequestsPanel } from "@/components/orders/CocgoReturnRequestsPanel";
import CocgoCourierDrawer from "@/components/orders/CocgoCourierDrawer";
import { CocgoOrderBadges } from "@/components/orders/CocgoOrderBadges";
import { useCocgoOrderBadges } from "@/hooks/useCocgoOrderBadges";
import { formatDate, formatDateTime } from "@/lib/dateFormat";
import {
  AGOUZA_WAREHOUSE_ID,
  releaseAgouzaForOrder,
} from "@/lib/agouzaReservations";
import { MAIN_WAREHOUSE_ID } from "@/lib/warehouseItemFilters";
import { shouldOfferManualWaybill } from "@/lib/zodexClassify";
import {
  collectionMethodMeta,
  getCollectionMethodMeta,
  getUpdateMarkerMeta,
  type CollectionMethod,
  type UpdateStatusMarker,
} from "@/lib/orders/statusMarkerMeta";

const OrdersAnalytics = lazy(() => import("@/components/dashboard/OrdersAnalytics"));
const ModeratorDailyReportDialog = lazy(() => import("@/components/orders/ModeratorDailyReportDialog"));
const ZodexBulkSendDialog = lazy(() => import("@/components/orders/ZodexBulkSendDialog"));

const AnalyticsFallback = () => (
  <div className="mb-4 py-8 text-center text-sm text-muted-foreground">جارٍ تحميل لوحة التحليلات…</div>
);

type YearGroup = "all" | "2026" | "pre2026";

type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

interface OrderItem {
  id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  unit?: string;
  offer_name?: string | null;
}

interface OrderOfferInstance {
  offer_name: string;
  quantity: number;
}

interface Order {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_phone2?: string | null;
  status: OrderStatus;
  payment_method: string;
  payment_status: string;
  collection_status: string;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  notes: string | null;
  delivery_address: string | null;
  created_at: string;
  delivered_at: string | null;
  created_by: string | null;
  moderator_name: string;
  governorate: string | null;
  shipping_company: string | null;
  source: string | null;
  fulfillment_type: string | null;
  source_warehouse_id: string | null;
  source_warehouse_name: string | null;
  route_id: string | null;
  route_name: string | null;
  items: OrderItem[];
  offer_instances: OrderOfferInstance[];
  update_status_marker?: string | null;
  update_status_updated_at?: string | null;
  collection_method?: string | null;
  courier_cash_due?: number | null;
  vodafone_cash_amount?: number | null;
  instapay_amount?: number | null;
  bank_transfer_amount?: number | null;
  other_amount?: number | null;
  free_amount?: number | null;
  transfer_reference?: string | null;
  collection_updated_at?: string | null;
  shipping_bill_no?: string | null;
  // حقول ربط زودكس — لاستبعاد الطلبات اللي اتبعتت قبل كده من شاشة الإرسال الجماعي
  zodex_shipment_id?: string | null;
  zodex_sent_at?: string | null;
  extra_charge?: number | null;
}

// Fulfillment filter keys
const fulfillmentOptions: { value: string; label: string }[] = [
  { value: 'pickup_main', label: 'استلام من المخزن الرئيسي' },
  { value: 'delivery_main', label: 'توصيل بالمندوب الخاص (كيمو)' },
  { value: 'pickup_agouza', label: 'استلام من العجوزة' },
  { value: 'delivery_agouza', label: 'توصيل من العجوزة' },
  { value: 'shipping_company', label: 'شركة شحن' },
];

// Sales manager who must approve private-delivery-rep edits (م. آلاء حامد)
const SALES_MANAGER_ID = '77b71c5f-cfa8-42bc-85de-ae536a3ec1c1';

// Arabic normalization for search: strip diacritics/tatweel, unify hamza/ta-marbuta/alef-maksura.
const normalizeArabic = (s: string): string =>
  (s || "")
    .toString()
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "") // tashkeel + tatweel
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();

// تحويل الأرقام العربية/الفارسية إلى أرقام إنجليزية حتى يعمل البحث برقم الموبايل
// أو رقم الطلب سواء كُتب ١٢٣ أو 123.
const toAsciiDigits = (s: string): string =>
  (s || "")
    .toString()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

const statusColors: Record<OrderStatus, string> = {
  pending: "bg-warning text-warning-foreground",
  processing: "bg-primary text-primary-foreground",
  shipped: "bg-chart-4 text-primary-foreground",
  delivered: "bg-success text-success-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};

const statusLabels: Record<OrderStatus, string> = {
  pending: "قيد الانتظار",
  processing: "جاري التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التوصيل",
  cancelled: "مرتجع",
};

const paymentLabels: Record<string, string> = {
  cash: "نقدي",
  online: "إلكتروني",
};

const paymentStatusLabels: Record<string, string> = {
  pending: "قيد الانتظار",
  paid: "مدفوع",
  failed: "فشل",
};

const isMassUnit = (u?: string) => {
  const n = (u || '').trim().toLowerCase();
  return ['كجم', 'كيلو', 'كيلوجرام', 'kg', 'جم', 'جرام', 'g'].includes(n);
};

const formatItemQty = (qty: number, unit?: string): string => {
  const mass = isMassUnit(unit);
  let q = qty;
  let suffix = unit || '';
  if (mass) {
    suffix = 'ك';
    if (unit === 'جم' || unit === 'جرام' || unit === 'g') q = qty / 1000;
  }
  const fractions: Record<string, string> = {
    '0.25': 'ربع',
    '0.5': 'نص',
    '0.75': '٣/٤',
  };
  const whole = Math.floor(q);
  const frac = +(q - whole).toFixed(2);
  const fracLabel = fractions[String(frac)];

  let qtyStr: string;
  if (whole === 0 && fracLabel) qtyStr = fracLabel;
  else if (whole > 0 && fracLabel) qtyStr = `${whole} و${fracLabel}`;
  else if (whole === 1 && frac === 0) qtyStr = '';
  else qtyStr = q % 1 === 0 ? String(whole) : String(q);

  // للوحدات الوزنية: نلغى لاحقة "ك" فقط لما الكمية "نص" (مثلاً "نص كفتة")،
  // أما "1 ك لحمة" أو "2 ك سجق" نخليها زى ما هى.
  if (mass && whole === 0 && fracLabel === 'نص') suffix = '';


  if (!suffix) return qtyStr || String(q);
  return qtyStr ? `${qtyStr} ${suffix}` : suffix;
};

export interface OrdersPageProps {
  /** عند تمريره: تعرض الصفحة أوردرات هذه المسوقة فقط (شاشة مراجعة) */
  reviewModeratorGroup?: string;
}

const ALAA_USER_ID = "77b71c5f-cfa8-42bc-85de-ae536a3ec1c1";

function normalizeGovernorate(raw?: string | null): string {
  return String(raw ?? "")
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ـ/g, "")
    .replace(/[\s\p{P}،؛؟]+/gu, "");
}

function isCairoOrGiza(governorate?: string | null): boolean {
  const normalized = normalizeGovernorate(governorate);
  const bare = normalized.replace(/^ال/, "");
  return normalized === "القاهره" || normalized === "الجيزه" || bare === "قاهره" || bare === "جيزه";
}

const Orders = ({ reviewModeratorGroup }: OrdersPageProps = {}) => {
 const { user, profile, isShippingCompany, isAccountant, isSalesModerator, isPrivateDeliveryRep, isWarehouseSupervisor, isGeneralManager, isSalesManager, isExecutiveManager, roles, canUpdateOrderStatusForOrder, canDeleteOrders, canEditOrderItems, canManageOrders } = useAuth();
  // سجل الطلب داخل الكارت: المدير العام ومديرة المبيعات فقط (نفس سياسة RLS على order_audit_log)
  const canViewOrderHistory = isGeneralManager || isSalesManager;
  const [historyOpenIds, setHistoryOpenIds] = useState<Set<string>>(() => new Set());
  const toggleHistory = (id: string) =>
    setHistoryOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const isSocialMediaManager = roles?.includes('social_media_manager') ?? false;
   const canExportExcel = isGeneralManager || isExecutiveManager || roles.includes('marketing_sales_manager');
   // صلاحية إضافة/تعديل رقم بوليصة زودكس يدويًا على الأوردر (م/آلاء + الإدارة العليا + مدير المبيعات)
   const canEditShippingBill =
     isGeneralManager ||
     isExecutiveManager ||
     (roles || []).includes('marketing_sales_manager') ||
     (roles || []).includes('sales_manager');
   // صلاحية إدارة/اختيار طريقة التحصيل — الأدوار المسؤولة عن التحصيل فعلياً فقط.
   // الأدوار التسويقية (مثل مديرة التسويق م/آلاء) تحدّث الحالة فقط بدون فتح شاشة التحصيل.
   const rolesList = (roles || []) as string[];
   const canSetCollectionMethod =
     isGeneralManager ||
     isExecutiveManager ||
     isWarehouseSupervisor ||
     isAccountant ||
     isShippingCompany ||
     isPrivateDeliveryRep ||
     rolesList.includes('financial_manager') ||
     rolesList.includes('main_treasury_accountant') ||
     rolesList.includes('main_treasury_approver') ||
     rolesList.includes('treasury_accountant') ||
     rolesList.includes('courier');
   // صلاحية تحديث حالة الأوردر إلى "تم التسليم للعميل".
   // مسموح: التسويق (م/آلاء) ومدير المبيعات والإدارة العليا وشركات الشحن/المندوبين.
   // ممنوع: مسؤول المخزن (عبدالمنعم) والمحاسبون/الخزنة — دورهم بعد التسليم فقط (ضبط التحصيل).
   const canMarkDelivered =
     isGeneralManager ||
     isExecutiveManager ||
     rolesList.includes('marketing_sales_manager') ||
     rolesList.includes('sales_manager') ||
     isShippingCompany ||
     isPrivateDeliveryRep ||
     rolesList.includes('courier');
   // زر «تسليم سريع» — مقصور على م/آلاء (مديرة التسويق والمبيعات) والمدير التنفيذي والمدير العام فقط.
   // الموديريتور (البنات) ممنوعات؛ والسيرفر يرفض أي تغيير حالة منهن (trigger على orders).
   const canQuickDeliver =
     isGeneralManager ||
     isExecutiveManager ||
     rolesList.includes('marketing_sales_manager');
   const canBulkSendZodex =
     isGeneralManager ||
     isExecutiveManager ||
     rolesList.includes('sales_manager') ||
     rolesList.includes('marketing_sales_manager') ||
     rolesList.includes('sales_moderator') ||
     rolesList.includes('accountant');
   const [zodexBulkOpen, setZodexBulkOpen] = useState(false);
   // صلاحية نقل الأوردر من مسوقة إلى أخرى — مقصورة على مديرة التسويق والإدارة العليا فقط
   const canReassignOwner =
     isGeneralManager ||
     isExecutiveManager ||
     (rolesList.includes('marketing_sales_manager') && rolesList.includes('sales_manager'));
   const [reassignOrder, setReassignOrder] = useState<Order | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  // M4-B: per-order Agouza reservation status. Drives the Agouza-only badge and
  // blocks delivery confirmation when no active/committed reservation exists.
  // 'active' = held, 'committed' = stock already deducted, 'released' = freed,
  // 'shortage' = order saved but reservation refused due to insufficient stock,
  // 'none' = no reservation row found.
  type AgouzaResvStatus = 'active' | 'committed' | 'released' | 'shortage' | 'none';
  const [agouzaResvMap, setAgouzaResvMap] = useState<Record<string, AgouzaResvStatus>>({});

  // Overrides for optimistic status changes — re-applied after every background
  // pagination batch so that a user's status change does not get visually
  // "reverted" by a later batch arriving from the still-running fetch loop.
  const statusOverridesRef = useRef<Map<string, { status: OrderStatus; delivered_at: string | null }>>(new Map());
  const applyStatusOverrides = useCallback((list: Order[]): Order[] => {
    if (statusOverridesRef.current.size === 0) return list;
    return list.map((o) => {
      const ov = statusOverridesRef.current.get(o.id);
      return ov ? { ...o, status: ov.status, delivered_at: ov.delivered_at } : o;
    });
  }, []);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  // Marks are loaded only for orders already in the list. One unpaged
  // user-wide query is truncated by PostgREST at 1,000 rows.
  const reviewedFetchStartedRef = useRef<Set<string>>(new Set());
  const reviewWriteSeqRef = useRef<Map<string, number>>(new Map());
  const pendingReviewWritesRef = useRef<Map<string, number>>(new Map());
  const reviewOpSeqRef = useRef(0);
  const reviewUserIdRef = useRef<string | null>(null);
  const reviewMountedRef = useRef(true);

  useEffect(() => {
    reviewMountedRef.current = true;
    return () => {
      reviewMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const userId = user?.id ?? null;
    if (reviewUserIdRef.current !== userId) {
      reviewUserIdRef.current = userId;
      reviewedFetchStartedRef.current = new Set();
      reviewWriteSeqRef.current = new Map();
      pendingReviewWritesRef.current = new Map();
      reviewOpSeqRef.current = 0;
      setReviewedIds(new Set());
    }
    if (!userId) return;

    const seen = reviewedFetchStartedRef.current;
    const pending: string[] = [];
    for (const order of orders) {
      if (!order.id || seen.has(order.id)) continue;
      seen.add(order.id);
      pending.push(order.id);
    }
    if (pending.length === 0) return;

    const startSeq = reviewOpSeqRef.current;
    const userAtStart = userId;
    void (async () => {
      try {
        const reviewed = await fetchReviewedOrderIdsForUser(userId, pending);
        if (!reviewMountedRef.current || reviewUserIdRef.current !== userAtStart) return;
        setReviewedIds((prev) =>
          mergeFetchedReviewMarks(prev, pending, reviewed, {
            localWriteSeq: reviewWriteSeqRef.current,
            fetchStartSeq: startSeq,
            pendingIds: new Set(pendingReviewWritesRef.current.keys()),
          }),
        );
      } catch {
        if (!reviewMountedRef.current || reviewUserIdRef.current !== userAtStart) return;
        for (const id of pending) seen.delete(id);
      }
    })();
  }, [user?.id, orders]);

  const toggleReviewed = async (orderId: string, next: boolean) => {
    if (!user?.id) return;
    const seq = ++reviewOpSeqRef.current;
    pendingReviewWritesRef.current.set(orderId, seq);
    reviewWriteSeqRef.current.set(orderId, seq);
    setReviewedIds(prev => {
      const n = new Set(prev);
      next ? n.add(orderId) : n.delete(orderId);
      return n;
    });
    const { error } = await supabase
      .from('order_review_status')
      .upsert(
        { order_id: orderId, user_id: user.id, is_reviewed: next, reviewed_at: next ? new Date().toISOString() : null },
        { onConflict: 'order_id,user_id' }
      );
    if (pendingReviewWritesRef.current.get(orderId) !== seq) return;
    pendingReviewWritesRef.current.delete(orderId);
    if (error) {
      toast.error('تعذر حفظ حالة المراجعة');
      reviewWriteSeqRef.current.delete(orderId);
      setReviewedIds(prev => {
        const n = new Set(prev);
        next ? n.delete(orderId) : n.add(orderId);
        return n;
      });
      return;
    }
    // Any fetch that started before this write was stored must not flip the circle back.
    reviewWriteSeqRef.current.set(orderId, ++reviewOpSeqRef.current);
  };
  const [approvedEditOrderIds, setApprovedEditOrderIds] = useState<Set<string>>(new Set());
  const [pendingEditOrderIds, setPendingEditOrderIds] = useState<Set<string>>(new Set());
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) => {
    setExpandedItems(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const [expandedDetails, setExpandedDetails] = useState<Set<string>>(new Set());
  const toggleDetails = (id: string) => {
    setExpandedDetails(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [swapOfferOrder, setSwapOfferOrder] = useState<Order | null>(null);
  const [addOfferOrder, setAddOfferOrder] = useState<Order | null>(null);
  const [editAddressOrder, setEditAddressOrder] = useState<Order | null>(null);
  const [editCustomerOrder, setEditCustomerOrder] = useState<Order | null>(null);
  const [billOrder, setBillOrder] = useState<Order | null>(null);
  const [manualBillOrder, setManualBillOrder] = useState<Order | null>(null);

  const handlePrintOrder = (order: Order) => {
    printOrderInvoice({
      order_number: order.order_number,
      created_at: order.created_at,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      delivery_address: order.delivery_address,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      notes: order.notes,
      items: order.items.map((it) => ({
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        total_price: it.total_price,
        product_unit: it.unit,
        offer_name: it.offer_name,
      })),
      subtotal: order.subtotal,
      discount: order.discount,
      delivery_fee: order.delivery_fee,
      total: order.total,
      source_warehouse_name: order.source_warehouse_name,
      created_by_name: order.moderator_name,
      shipping_bill_no: order.shipping_bill_no,
    });
  };
  const initialParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const [filterStatus, setFilterStatus] = useState<string>(initialParams.get("status") || "all");
  // فلتر «محتاج مراجعة تسليم» (?review=pending): الأوردرات اللي ليها مراجعة تسليم زودكس معلّقة — نفس مصدر تبويب «تسليم قيد المراجعة».
  // بيظهر بس للأدوار اللي RLS بتسمحلها تقرا zodex_delivery_reviews.
  const [reviewFilter, setReviewFilter] = useState<boolean>(() => readReviewPendingParam(initialParams));
  const canSeeDeliveryReviews = hasAnyRoleOf(roles as string[], ZODEX_REVIEW_READ_ROLES);
  const canConfirmDeliveryReviews = hasAnyRoleOf(roles as string[], ZODEX_REVIEW_CONFIRM_ROLES);
  const reviewFilterOn = reviewFilter && canSeeDeliveryReviews;
  const pendingReviews = usePendingZodexReviews(canSeeDeliveryReviews);
  // cocgo: filter «طلبات المندوب الخاص» (orders that have a cocgo courier assignment)
  const [cocgoOnly, setCocgoOnly] = useState(false);
  // cocgo: courier progress / fee / cash badges for the orders currently listed
  const cocgoBadges = useCocgoOrderBadges(useMemo(() => orders.map((o) => o.id), [orders]));
  const [filterWarehouseChip, setFilterWarehouseChip] = useState<"all" | "main" | "agouza">(() => {
    try {
      const v = localStorage.getItem("orders.filterWarehouseChip");
      if (v === "all" || v === "main" || v === "agouza") return v;
    } catch {}
    return "all";
  });
  useEffect(() => {
    try { localStorage.setItem("orders.filterWarehouseChip", filterWarehouseChip); } catch {}
  }, [filterWarehouseChip]);
  const [filterModerator, setFilterModerator] = useState<string>("all");
  const [filterProduct, setFilterProduct] = useState<string>("all");
  const [filterGovernorate, setFilterGovernorate] = useState<string>(initialParams.get("gov") || "all");
  // فلتر الفترة الزمنية (حسب تاريخ تسجيل الأوردر)
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>(
    (initialParams.get("period") as PeriodPreset) || "none",
  );
  const [periodFrom, setPeriodFrom] = useState<string>(initialParams.get("from") || "");
  const [periodTo, setPeriodTo] = useState<string>(initialParams.get("to") || "");
  const activePeriod = useMemo(
    () => resolvePeriod(periodPreset, periodFrom, periodTo),
    [periodPreset, periodFrom, periodTo],
  );
  const [filterFulfillment, setFilterFulfillment] = useState<string>("all");
  const [filterRoute, setFilterRoute] = useState<string>("all");
  const [filterCollectionMethod, setFilterCollectionMethod] = useState<string>("all");
  const initialFy = initialParams.get("fy");
  const [filterMonth, setFilterMonth] = useState<string>(initialParams.get("fm") || ALL_YEARS_VALUE);
  const [filterYear, setFilterYear] = useState<string>(
    initialFy && initialFy !== ALL_YEARS_VALUE ? initialFy : ALL_YEARS_VALUE,
  );
  const [yearPin, setYearPin] = useState<OrderListYearPin>(initialFy ? "explicit" : "implicit");
  const [availableRoutes, setAvailableRoutes] = useState<{ id: string; name: string; color: string }[]>([]);
  const [availableProducts, setAvailableProducts] = useState<string[]>([]);
  // كتالوج كامل لكل المنتجات المسجلة (حتى لو مش موجودة في الأوردرات المحمّلة حاليًا).
  // المعرّف لازم يفضل مع الاسم الحالي عشان فلتر المنتج يلاقي الأوردرات القديمة
  // اللي اتحفظت باسم سابق لنفس المنتج.
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const productFilterOptions = useMemo(() => {
    const set = new Set<string>();
    catalogProducts.forEach((p) => p.name && set.add(p.name));
    availableProducts.forEach((n) => n && set.add(n));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [catalogProducts, availableProducts]);
  const catalogIdsForProductFilter = useMemo(
    () => productIdsMatchingFilter(filterProduct, catalogProducts),
    [filterProduct, catalogProducts],
  );
  const catalogIdsForProductFilterKey = catalogIdsForProductFilter.join(",");
  const [searchParams, setSearchParams] = useSearchParams();
  const yearParam = searchParams.get("year");
  const todayParam = searchParams.get("today") === "1";
  const rawChannelParam = searchParams.get("channel");
  const channelParam = rawChannelParam === 'shipping' ? null : rawChannelParam; // 'main' | 'agouza' | 'unclassified' | null
  const rangeParam = searchParams.get("range"); // '3d' | null
  const productIdParam = searchParams.get("product_id");
  const productNameParam = searchParams.get("product_name");
  // حفظ الفلاتر في رابط الصفحة حتى لا تضيع عند التحديث أو الرجوع
  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    const put = (k: string, v: string) => { if (v && v !== "all" && v !== "none") next.set(k, v); else next.delete(k); };
    put("gov", filterGovernorate);
    put("status", filterStatus);
    put("period", periodPreset);
    put("from", periodPreset === "custom" ? periodFrom : "");
    put("to", periodPreset === "custom" ? periodTo : "");
    put("fm", filterMonth);
    if (reviewFilter) next.set("review", "pending"); else next.delete("review");
    if (yearPin === "explicit") next.set("fy", filterYear);
    else next.delete("fy");
    if (next.toString() !== window.location.search.replace(/^\?/, "")) {
      setSearchParams(next, { replace: true });
    }
  }, [filterGovernorate, filterStatus, periodPreset, periodFrom, periodTo, filterMonth, filterYear, yearPin, reviewFilter]);
  const yearGroup: YearGroup =
    yearParam === "2026" || yearParam === "pre2026" || yearParam === "all"
      ? (yearParam as YearGroup)
      : "all";
  const setYearGroup = (v: YearGroup) => {
    const next = new URLSearchParams(searchParams);
    if (v === "all") next.delete("year");
    else next.set("year", v);
    setSearchParams(next, { replace: true });
  };
  const clearDashboardFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("today");
    next.delete("channel");
    next.delete("range");
    next.delete("product_id");
    next.delete("product_name");
    setSearchParams(next, { replace: true });
  };
  // تنظيف فلتر channel=shipping القديم من الرابط تلقائيًا
  useEffect(() => {
    if (rawChannelParam === 'shipping') {
      const next = new URLSearchParams(searchParams);
      next.delete('channel');
      setSearchParams(next, { replace: true });
    }
  }, [rawChannelParam]);
  // فتح نافذة ضبط التحصيل تلقائيًا عند وجود ?mixed=<orderId>
  const mixedParam = searchParams.get("mixed");
  const [searchTruncated, setSearchTruncated] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);
  // الكتابة تشغّل search_orders بعد هدوء قصير. الزر وEnter يبحثان فورًا.
  // أقل من 3 حروف لا يستدعي search_orders. الاستجابة الأقدم تُهمل لو بدأ استعلام أحدث (requestSeq)،
  // والطلب السابق يُلغى بـ AbortController حتى لا تتراكم استعلامات البحث على Postgres.
  const fetchOrdersRef = useRef<(searchOverride?: string) => void>(() => {});
  const {
    draft: draftSearch,
    setDraft: setDraftSearch,
    applied: appliedSearch,
    applyNow: triggerSearchNow,
    clear: clearOrderSearch,
    setAndApply: setAndApplyOrderSearch,
  } = useOrderListSearch((query) => {
    void fetchOrdersRef.current(query);
  });
  const clearSearch = () => {
    setSearchTruncated(false);
    clearOrderSearch();
  };
  // رابط من صفحة تانية (مراجعة زودكس «تسليم قيد المراجعة»): /orders?q=ORD-... → خانة البحث متعبّية والبحث شغّال على الطلب ده بس.
  // من غير q السلوك زي ما هو.
  const qParam = readOrdersQueryParam(searchParams);
  const appliedQRef = useRef<string | null>(null);
  useEffect(() => {
    if (!qParam || appliedQRef.current === qParam) return;
    appliedQRef.current = qParam;
    setAndApplyOrderSearch(qParam);
  }, [qParam, setAndApplyOrderSearch]);
  const [quickDeliveryOpen, setQuickDeliveryOpen] = useState(false);
  const [modDailyReportOpen, setModDailyReportOpen] = useState(false);
  const isMobile = useIsMobile();
  // تحميل المزيد يدويًا على الموبايل لتقليل الحمل الأولي
  const [hasMorePages, setHasMorePages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const paginationRef = useRef<{
    nextPage: number;
    startDate: string | null;
    endDate: string | null;
    pageSize: number;
    mode: "date" | "product" | "moderator";
    leftoverIds?: string[];
    moderatorOr?: string;
  }>({ nextPage: 1, startDate: null, endDate: null, pageSize: 100, mode: "date" });
  const requestSeq = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  useEffect(() => () => {
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
  }, []);
  const now = new Date();
  const operationalFiltersActive = hasOrderListOperationalFilters({
    status: filterStatus,
    warehouseChip: filterWarehouseChip,
    month: filterMonth,
    fulfillment: filterFulfillment,
    route: filterRoute,
    governorate: filterGovernorate,
    product: filterProduct,
    collectionMethod: filterCollectionMethod,
    moderator: filterModerator,
  });
  const effectiveYear = resolveEffectiveOrderListYear({
    filterYear,
    yearPin,
    operationalFiltersActive,
    yearGroup,
    hasExplicitPeriod: !!activePeriod,
    now,
  });
  const handleYearChange = (value: string) => {
    setYearPin("explicit");
    setFilterYear(value);
  };
  const [collectionMismatch, setCollectionMismatch] = useState<{
    orderId: string;
    orderNumber: string;
    deliveredTotal: number;
    currentTotal: number;
  } | null>(null);

  // افتراضياً نحمّل طلبات الشهر الحالي فقط لتسريع الواجهة.
  // البحث — حتى مع شهر أو سنة أو فترة محددة — يجلب المطابقات من كل الشهور والسنوات.
  // مسح مربع البحث يعيد عرض النطاق الافتراضي (الشهر الحالي).
  // شركات الشحن قد لا يكون لديها طلبات في الشهر الحالي (مثلاً زودكس آخر طلب لها في 2025)
  // لتفادي ظهور صفحة فارغة افتراضياً، نحمّل لهم كل الطلبات المسموح بها بدلاً من تقييد الشهر الحالي.
  // فلتر تشغيلي بلا شهر أو فترة أو سنة يثبّت الشهر الحالي (القاهرة)، لا سنة 2026 كلها.
  // فلتر المنتج مش ضمن التضييق الضمني: من غير سنة أو شهر صريح يبحث في كل السنوات،
  // والقوائم والشرائح الصفراء تعكس النطاق الفعلي.
  const filteredToCurrentMonth = implicitOperationalFilterUsesCurrentMonth({
    operationalFiltersActive,
    yearPin,
    hasExplicitPeriod: !!activePeriod,
    hasSearch: !!appliedSearch,
    filterMonth,
    yearGroup,
    product: filterProduct,
  });
  const restrictToCurrentMonth = shouldRestrictOrdersToCurrentMonth({
    hasSearch: !!appliedSearch,
    hasPeriod: !!activePeriod,
    filterMonth,
    effectiveYear,
    yearPin,
    yearGroup,
    isShippingCompany,
    product: filterProduct,
  });

  useEffect(() => {
    fetchOrders();



    (async () => {
      const { data } = await supabase.from('delivery_routes').select('id,name,color').order('name', { ascending: true });
      setAvailableRoutes((data as any[]) || []);
    })();
  }, [filterMonth, filterYear, effectiveYear, yearPin, yearGroup, activePeriod?.fromYMD, activePeriod?.toYMD, filterProduct, filterModerator, catalogIdsForProductFilterKey, reviewFilterOn]);

  // تحميل كتالوج المنتجات لفلتر المنتجات — بعد أول رسم حتى لا ينافس جلب الطلبات
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const loaded: CatalogProduct[] = [];
      const seenIds = new Set<string>();
      const PAGE = 1000;
      for (let page = 0; page < 20; page++) {
        const { data, error } = await supabase
          .from('products')
          .select('id, name')
          .order('name', { ascending: true })
          .range(page * PAGE, page * PAGE + PAGE - 1);
        if (error || !data || data.length === 0) break;
        data.forEach((p: any) => {
          const id = p?.id ? String(p.id) : "";
          const name = p?.name ? String(p.name) : "";
          if (!id || !name || seenIds.has(id)) return;
          seenIds.add(id);
          loaded.push({ id, name });
        });
        if (data.length < PAGE) break;
      }
      if (!cancelled) setCatalogProducts(loaded);
    }, 2000);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, []);


  // M4-B: Reload Agouza reservation status whenever the visible orders set changes.
  // Read-only; Agouza-only — other warehouses are skipped entirely.
  useEffect(() => {
    const agouzaIds = orders
      .filter((o) => o.source_warehouse_id === AGOUZA_WAREHOUSE_ID)
      .map((o) => o.id);
    if (agouzaIds.length === 0) { setAgouzaResvMap({}); return; }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const map: Record<string, AgouzaResvStatus> = {};
      for (let i = 0; i < agouzaIds.length; i += 500) {
        const chunk = agouzaIds.slice(i, i + 500);
        const { data: resvs } = await supabase
          .from('agouza_stock_reservations')
          .select('order_id,status')
          .in('order_id', chunk);
        (resvs || []).forEach((r: any) => {
          const prev = map[r.order_id];
          if (r.status === 'committed') map[r.order_id] = 'committed';
          else if (r.status === 'active' && prev !== 'committed') map[r.order_id] = 'active';
          else if (!prev) map[r.order_id] = 'released';
        });
        chunk.forEach((id) => { if (!map[id]) map[id] = 'none'; });
      }
      if (!cancelled) setAgouzaResvMap(map);
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders.length]);


  // بعد تأكيد مراجعة تسليم من كارت الطلب: نعيد تحميل المراجعات المعلّقة (الكارت يختفي من الفلتر)
  // ونقرا حالة الطلب والتحصيل لسطر واحد عشان الكارت في «كل الطلبات» يعرض اللي اتغيّر.
  const handleDeliveryReviewConfirmed = async (orderId: string) => {
    void pendingReviews.reload();
    try {
      const { data } = await supabase.from('orders').select('status, collection_status').eq('id', orderId).maybeSingle();
      if (data) {
        setOrders((prev) => prev.map((o) => (o.id === orderId
          ? { ...o, status: (data as any).status as OrderStatus, collection_status: ((data as any).collection_status || 'not_collected') as any }
          : o)));
      }
    } catch (e) {
      console.error('Error refreshing order after delivery review:', e);
    }
  };

  // بعد حفظ تعديل منتجات طلب: نحدّث الطلب ده بس بدل إعادة تحميل القائمة كلها.
  // إعادة التحميل الكاملة كانت بتوصل لحد مهلة قاعدة البيانات (8 ثواني) فتظهر
  // «حدث خطأ أثناء جلب الطلبات» رغم إن الحفظ نجح، فالمسوقة تعيد الإضافة.
  const refreshSingleOrder = async (orderId: string) => {
    try {
      const [ordRes, itemsRes] = await Promise.all([
        supabase
          .from('orders')
          .select('subtotal, discount, delivery_fee, extra_charge, total, order_offer_instances (offer_name, quantity)')
          .eq('id', orderId)
          .maybeSingle(),
        supabase
          .from('order_items')
          .select('id,order_id,product_id,product_name,quantity,unit_price,total_price,offer_name,is_half_kg,is_gift')
          .eq('order_id', orderId),
      ]);
      if (ordRes.error) throw ordRes.error;
      if (itemsRes.error) throw itemsRes.error;
      const o: any = ordRes.data;
      if (!o) return;
      const patch = (prev: any) => ({
        ...prev,
        subtotal: Number(o.subtotal),
        discount: Number(o.discount),
        delivery_fee: Number(o.delivery_fee),
        extra_charge: Number(o.extra_charge) || 0,
        total: Number(o.total),
        offer_instances: ((o.order_offer_instances || []) as any[]).map((entry: any) => ({
          offer_name: entry.offer_name,
          quantity: Number(entry.quantity) || 1,
        })),
        items: ((itemsRes.data || []) as any[]).map((item: any) => {
          const old = (prev.items || []).find((x: any) => x.product_id && x.product_id === item.product_id);
          return {
            id: item.id,
            product_id: item.product_id ?? null,
            product_name: item.product_name,
            quantity: Number(item.quantity),
            unit_price: Number(item.unit_price),
            total_price: Number(item.total_price),
            unit: old?.unit || 'كجم',
            offer_name: item.offer_name ?? null,
            is_half_kg: !!item.is_half_kg,
            is_gift: !!item.is_gift,
          };
        }),
      });
      setOrders((prev) => prev.map((ord) => (ord.id === orderId ? patch(ord) : ord)));
      setSelectedOrder((prev: any) => (prev && prev.id === orderId ? patch(prev) : prev));
    } catch (error) {
      console.error('Error refreshing saved order:', error);
      toast.warning('التعديل اتحفظ ✅ بس القائمة ماتحدّثتش. ماتعيدش الإضافة — حدّث الصفحة لو محتاج تشوف التغيير');
    }
  };

  const fetchOrders = async (searchOverride?: string) => {
    const rawSearch = (searchOverride ?? appliedSearch).trim();
    // 1–2 characters stay in the box; do not run search_orders or reset the list.
    if (isIncompleteOrderSearch(rawSearch)) {
      if (searchOverride !== undefined) setSearchBusy(false);
      return;
    }
    const activeSearch = isRunnableOrderSearch(rawSearch) ? rawSearch : "";
    const restrictToCurrentMonthForFetch = shouldRestrictOrdersToCurrentMonth({
      hasSearch: !!activeSearch,
      hasPeriod: !!activePeriod,
      filterMonth,
      effectiveYear,
      yearPin,
      yearGroup,
      isShippingCompany,
      product: filterProduct,
    });
    const scopeImplicitYearToCurrentMonth = implicitOperationalFilterUsesCurrentMonth({
      operationalFiltersActive,
      yearPin,
      hasExplicitPeriod: !!activePeriod,
      hasSearch: !!activeSearch,
      filterMonth,
      yearGroup,
      product: filterProduct,
    });

    const seq = ++requestSeq.current;
    searchAbortRef.current = replaceOrderSearchAbort(searchAbortRef.current);
    const searchSignal = searchAbortRef.current.signal;
    // searchOverride: بحث فوري أو كتابة متأخرة أو مسح. تحميل الصفحة وتغيير الفلاتر لا يمرّرانه.
    const fromSearchUi = searchOverride !== undefined;
    // A search keeps the current cards on screen. The full-page spinner stays
    // for the first load, when there is nothing to keep visible.
    if (!activeSearch) setLoading(true);
    if (fromSearchUi) setSearchBusy(true);
    try {
      // فلتر السنة الفعّال: السنة الحالية عند أي فلتر تشغيلي، أو اختيار المستخدم
      // الصريح («كل السنوات» / سنة محددة). الفترة الزمنية وتبويب السنة يبقيان
      // أولوية النطاق الخاص بهما. الحدود بتوقيت القاهرة.
      const { startDate, endDate } = resolveOrderListDateBounds({
        activePeriod,
        effectiveYear,
        filterMonth,
        yearGroup,
        restrictToCurrentMonth: restrictToCurrentMonthForFetch,
        scopeImplicitYearToCurrentMonth,
        hasSearch: !!activeSearch,
        now,
      });


      // أعمدة محددة بدلاً من * لتقليل الحمولة (نفس البيانات المستعملة في الواجهة فقط)
      const ORDER_COLS = [
        'id','order_number','customer_id','status','payment_method','payment_status',
        'collection_status','subtotal','discount','delivery_fee','total','notes',
        'delivery_address','created_at','delivered_at','created_by','moderator',
        'shipping_company','source','fulfillment_type','source_warehouse_id','route_id',
        'update_status_marker','update_status_updated_at',
        'collection_method','courier_cash_due','collection_updated_at',
        'vodafone_cash_amount','instapay_amount','free_amount','shipping_bill_no','extra_charge',
        'zodex_shipment_id','zodex_sent_at',
      ].join(',');
      // الخرائط المساعدة تُبنى بشكل تراكمي حتى يظهر الجدول بسرعة
      const profilesMap: Record<string, string> = {};
      const productsMap: Record<string, string> = {};
      const warehousesMap: Record<string, string> = {};
      const routesMap: Record<string, string> = {};
      const productNamesSet = new Set<string>();

      const formatBatch = (ordersData: any[], itemsByOrder: Record<string, any[]>): Order[] =>
        ordersData.map((order: any) => ({
          id: order.id,
          order_number: order.order_number,
          customer_id: order.customer_id,
          customer_name: order.customers?.name || 'عميل غير معروف',
          customer_phone: order.customers?.phone || order.customers?.phone2 || '',
          customer_phone2: order.customers?.phone2 || null,
          status: order.status as OrderStatus,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          collection_status: (order as any).collection_status || 'not_collected',
          subtotal: Number(order.subtotal),
          discount: Number(order.discount),
          delivery_fee: Number(order.delivery_fee),
          extra_charge: Number(order.extra_charge) || 0,
          total: Number(order.total),
          notes: order.notes,
          delivery_address: order.delivery_address,
          created_at: order.created_at,
          delivered_at: (order as any).delivered_at ?? null,
          created_by: order.created_by,
          moderator_name:
            (order.created_by && profilesMap[order.created_by]) ||
            order.moderator ||
            '-',
          governorate: (order.customers as any)?.governorate ?? null,
          shipping_company: order.shipping_company ?? null,
          source: (order as any).source ?? null,
          fulfillment_type: (order as any).fulfillment_type ?? null,
          source_warehouse_id: (order as any).source_warehouse_id ?? null,
          source_warehouse_name: (order as any).source_warehouse_id
            ? (warehousesMap[(order as any).source_warehouse_id] ?? null)
            : null,
          route_id: (order as any).route_id ?? null,
          route_name: (order as any).route_id
            ? (routesMap[(order as any).route_id] ?? null)
            : null,
          items: (itemsByOrder[order.id] || []).map((item: any) => ({
            id: item.id,
            product_id: item.product_id ?? null,
            product_name: item.product_name,
            quantity: Number(item.quantity),
            unit_price: Number(item.unit_price),
            total_price: Number(item.total_price),
            unit: (item.product_id && productsMap[item.product_id]) || 'كجم',
            offer_name: (item as any).offer_name ?? null,
            is_half_kg: !!(item as any).is_half_kg,
            is_gift: !!(item as any).is_gift,
          })),
          offer_instances: ((order as any).order_offer_instances || []).map((entry: any) => ({
            offer_name: entry.offer_name,
            quantity: Number(entry.quantity) || 1,
          })),
          update_status_marker: ((order as any).update_status_marker ?? null) as string | null,
          update_status_updated_at: (order as any).update_status_updated_at ?? null,
          collection_method: ((order as any).collection_method ?? null) as string | null,
          courier_cash_due: (order as any).courier_cash_due != null ? Number((order as any).courier_cash_due) : 0,
          vodafone_cash_amount: (order as any).vodafone_cash_amount != null ? Number((order as any).vodafone_cash_amount) : 0,
          instapay_amount: (order as any).instapay_amount != null ? Number((order as any).instapay_amount) : 0,
          bank_transfer_amount: (order as any).bank_transfer_amount != null ? Number((order as any).bank_transfer_amount) : 0,
          other_amount: (order as any).other_amount != null ? Number((order as any).other_amount) : 0,
          free_amount: (order as any).free_amount != null ? Number((order as any).free_amount) : 0,
          transfer_reference: (order as any).transfer_reference ?? null,
          collection_updated_at: (order as any).collection_updated_at ?? null,
          shipping_bill_no: (order as any).shipping_bill_no ?? null,
          zodex_shipment_id: (order as any).zodex_shipment_id ?? null,
          zodex_sent_at: (order as any).zodex_sent_at ?? null,
        }));

      const loadLookups = async (orders: any[], items: any[]) => {
        const newCreators = Array.from(new Set(
          orders.map((o: any) => o.created_by).filter((id: string) => id && !profilesMap[id])
        )) as string[];
        const newProducts = Array.from(new Set(
          items.map((it: any) => it.product_id).filter((id: string) => id && !productsMap[id])
        )) as string[];
        const newWarehouses = Array.from(new Set(
          orders.map((o: any) => o.source_warehouse_id).filter((id: string) => id && !warehousesMap[id])
        )) as string[];
        const newRoutes = Array.from(new Set(
          orders.map((o: any) => o.route_id).filter((id: string) => id && !routesMap[id])
        )) as string[];

        await Promise.all([
          newCreators.length > 0
            ? supabase.from('profile_directory').select('id, full_name').in('id', newCreators).then(({ data }) => {
                (data || []).forEach((p: any) => { profilesMap[p.id] = p.full_name; });
              })
            : Promise.resolve(),
          newProducts.length > 0
            ? supabase.from('products').select('id, unit').in('id', newProducts).then(({ data }) => {
                (data || []).forEach((p: any) => { productsMap[p.id] = p.unit; });
              })
            : Promise.resolve(),
          newWarehouses.length > 0
            ? supabase.from('warehouses').select('id, name').in('id', newWarehouses).then(({ data }) => {
                (data || []).forEach((w: any) => { warehousesMap[w.id] = w.name; });
              })
            : Promise.resolve(),
          newRoutes.length > 0
            ? supabase.from('delivery_routes').select('id, name').in('id', newRoutes).then(({ data }) => {
                (data || []).forEach((r: any) => { routesMap[r.id] = r.name; });
              })
            : Promise.resolve(),
        ]);
      };

      // ====== فرع البحث: استدعاء واحد بدل سلسلة الطلبات الخمسة ======
      if (activeSearch) {
        // البحث يمتد لكل الشهور والسنوات حتى مع شهر أو سنة أو فترة محددة:
        // p_from و p_to يبقيان فارغين. لا نمرّر فلاتر الحالة والمخزن والمنتج
        // حتى لا تختفي صفوف كان البحث يظهرها. صلاحيات الحساب (RLS و created_by) كما هي.
        // PostgREST returns at most 1000 rows per call. Asking for more is
        // silently truncated, so request the cap and tell the user when it fills.
        const SEARCH_RESULT_CAP = SEARCH_ORDERS_RESULT_CAP;
        const { data: searchRows, error: searchErr } = await withSearchOrdersAbortSignal(
          supabase.rpc('search_orders', {
            p_query: activeSearch,
            p_limit: SEARCH_RESULT_CAP,
            p_offset: 0,
            p_from: startDate ?? undefined,
            p_to: endDate ?? undefined,
          }),
          searchSignal,
        );
        if (searchSignal.aborted || isAbortedOrderSearchError(searchErr)) return;
        if (searchErr) throw searchErr;
        if (!isLatestOrderSearch(seq, requestSeq.current)) return;
        const searchList = (searchRows || []) as any[];
        setSearchTruncated(searchList.length >= SEARCH_RESULT_CAP);
        const ords = searchList.map((row) => {
          if (row.created_by && row.creator_name) profilesMap[row.created_by] = row.creator_name;
          if (row.source_warehouse_id && row.warehouse_name) warehousesMap[row.source_warehouse_id] = row.warehouse_name;
          if (row.route_id && row.route_name) routesMap[row.route_id] = row.route_name;
          const items = itemsFromSearchPayload(row.items);
          items.forEach((it: any) => {
            if (it.product_id && it.unit) productsMap[it.product_id] = it.unit;
            if (it.product_name) productNamesSet.add(it.product_name);
          });
          return {
            ...row,
            customers: {
              name: row.customer_name,
              phone: row.customer_phone,
              phone2: row.customer_phone2,
              governorate: row.governorate,
            },
            order_offer_instances: Array.isArray(row.offer_instances) ? row.offer_instances : [],
            order_items: items,
          };
        });
        const byOrder: Record<string, any[]> = {};
        ords.forEach((o: any) => { byOrder[o.id] = o.order_items || []; });
        const formatted = formatBatch(ords, byOrder);
        // ندمج نتائج الخادم مع الطلبات المحمّلة مسبقًا بدل استبدالها، حتى لا تختفي
        // نتيجة مطابقة موجودة بالفعل في الصفحة لو لم يلتقطها استعلام الخادم.
        // الفلترة النهائية تتم بالمطابقة المطبّعة على العميل كما كانت.
        setOrders((prev) => {
          const map = new Map<string, Order>();
          prev.forEach((o) => map.set(o.id, o));
          applyStatusOverrides(formatted).forEach((o) => map.set(o.id, o));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
          );
        });
        setAvailableProducts(Array.from(productNamesSet).sort((a, b) => a.localeCompare(b, 'ar')));
        setHasMorePages(false);
        return;
      }

      setSearchTruncated(false);

      // ====== فرع «محتاج مراجعة تسليم»: كل الأوردرات اللي عليها مراجعة زودكس معلّقة (من أي شهر/سنة) ======
      // استعلام واحد للمراجعات + استعلام واحد بمعرّفات الأوردرات (بدون استعلام لكل كارت). الصلاحيات (RLS) زي ما هي.
      if (reviewFilterOn) {
        const reviewRows = await pendingReviews.reload();
        const reviewOrderIds = Array.from(new Set(reviewRows.map((r) => r.order_id).filter((x): x is string => !!x)));
        const SELECT_WITH_REL_R = `${ORDER_COLS}, customers (name, phone, phone2, governorate), order_offer_instances (offer_name, quantity)`;
        const collected: any[] = [];
        for (let i = 0; i < reviewOrderIds.length; i += 200) {
          const { data: chunkRows, error: chunkErr } = await supabase
            .from('orders')
            .select(SELECT_WITH_REL_R)
            .in('id', reviewOrderIds.slice(i, i + 200));
          if (chunkErr) throw chunkErr;
          collected.push(...((chunkRows || []) as any[]));
        }
        collected.sort((a, b) => {
          const dt = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          return dt !== 0 ? dt : String(b.id).localeCompare(String(a.id));
        });
        const collectedIds = collected.map((o) => o.id);
        const [reviewItems] = await Promise.all([
          collectedIds.length ? fetchOrderItemsForOrderIds(collectedIds) : Promise.resolve([] as any[]),
          loadLookups(collected, []),
        ]);
        await loadLookups([], reviewItems);
        reviewItems.forEach((it: any) => { if (it.product_name) productNamesSet.add(it.product_name); });
        if (!isLatestOrderSearch(seq, requestSeq.current)) return;
        paginationRef.current = { nextPage: 1, startDate: null, endDate: null, pageSize: 100, mode: "date" };
        setOrders(applyStatusOverrides(formatBatch(collected, groupOrderItemsByOrderId(collectedIds, reviewItems))));
        setAvailableProducts(Array.from(productNamesSet).sort((a, b) => a.localeCompare(b, 'ar')));
        setHasMorePages(false);
        setLoading(false);
        return;
      }

      // ====== فرع فلتر المنتج: نجلب من الخادم كل الأوردرات التي تحتوي هذا المنتج ======
      // بدون هذا الفرع كنا نعتمد على التحميل بالصفحات (الأحدث أولاً) فتظهر النتائج
      // ناقصة (مثلاً تقف عند شهر 6) قبل اكتمال تحميل السنة كلها.
      // المطابقة بمعرّف المنتج الحالي (مش بالاسم المحفوظ على السطر) عشان إعادة تسمية
      // المنتج ما تخبيش الأوردرات القديمة. الاسم الحرفي يفضل للأسطر غير المربوطة.
      // الشهر والسنة يتطبقوا على استعلام الطلبات تحت، والحالة على العميل.
      // البحث لسه مسار منفصل وبيتجاهل فلاتر الصفحة زي ما كان.
      if (filterProduct !== 'all') {
        const matchedIds = new Set<string>();
        const ITEM_STEP = 1000;
        const scanOrderItemOrderIds = async (applyFilter: (query: any) => any) => {
          const orderIds = new Set<string>();
          let previousItemId: string | null = null;
          for (let p = 0; ; p++) {
            let query = supabase
              .from('order_items')
              .select('id, order_id');
            query = applyFilter(query);
            const { data: idRows, error: idErr } = await query
              .order('id', { ascending: true })
              .range(p * ITEM_STEP, (p + 1) * ITEM_STEP - 1);
            if (idErr) throw idErr;
            const pageRows = idRows || [];
            if (pageRows.length === 0) break;
            const firstId = pageRows[0]?.id ? String(pageRows[0].id) : "";
            if (firstId && previousItemId && firstId === previousItemId) {
              throw new Error('Order item page did not advance');
            }
            previousItemId = firstId || previousItemId;
            pageRows.forEach((r: any) => r.order_id && orderIds.add(String(r.order_id)));
            if (pageRows.length < ITEM_STEP) break;
          }
          return orderIds;
        };
        const lookups = productFilterLookups(filterProduct, catalogProducts);
        const foundSets = await Promise.all(lookups.map(async (lookup) => {
          if (lookup.kind === 'product_name') {
            return scanOrderItemOrderIds((query) => query.eq('product_name', lookup.productName));
          }
          const orderIds = new Set<string>();
          const ID_CHUNK = 100;
          for (let i = 0; i < lookup.productIds.length; i += ID_CHUNK) {
            const chunk = lookup.productIds.slice(i, i + ID_CHUNK);
            const pageIds = await scanOrderItemOrderIds((query) => query.in('product_id', chunk));
            pageIds.forEach((id) => orderIds.add(id));
          }
          return orderIds;
        }));
        foundSets.forEach((ids) => ids.forEach((id) => matchedIds.add(id)));
        const allIds = Array.from(matchedIds);
        const HEADER_CHUNK = 200;
        const headers: { id: string; created_at: string }[] = [];
        for (let i = 0; i < allIds.length; i += HEADER_CHUNK) {
          const chunk = allIds.slice(i, i + HEADER_CHUNK);
          let hq = supabase.from('orders').select('id, created_at').in('id', chunk);
          if (startDate) hq = hq.gte('created_at', startDate);
          if (endDate) hq = hq.lt('created_at', endDate);
          const { data: headerRows, error: headerErr } = await hq;
          if (headerErr) throw headerErr;
          (headerRows || []).forEach((row: any) => headers.push({ id: String(row.id), created_at: row.created_at }));
        }
        headers.sort((a, b) => {
          const dt = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          if (dt !== 0) return dt;
          return String(b.id).localeCompare(String(a.id));
        });
        const mobileProduct = typeof window !== 'undefined' && window.innerWidth < 768;
        const PRODUCT_PAGE = mobileProduct ? 30 : 100;
        const pageHeaders = headers.slice(0, PRODUCT_PAGE);
        const leftoverIds = headers.slice(PRODUCT_PAGE).map((row) => row.id);
        const SELECT_WITH_REL = `${ORDER_COLS}, customers (name, phone, phone2, governorate), order_offer_instances (offer_name, quantity)`;
        let acc: Order[] = [];
        if (pageHeaders.length > 0) {
          const pageIds = pageHeaders.map((row) => row.id);
          const { data: ordsData, error: ordsErr } = await supabase
            .from('orders')
            .select(SELECT_WITH_REL)
            .in('id', pageIds);
          if (ordsErr) throw ordsErr;
          const ords = (ordsData || []) as any[];
          ords.sort((a, b) => {
            const dt = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            if (dt !== 0) return dt;
            return String(b.id).localeCompare(String(a.id));
          });
          const orderIds = ords.map((o) => o.id);
          const [itemsData] = await Promise.all([
            fetchOrderItemsForOrderIds(orderIds),
            loadLookups(ords, []),
          ]);
          await loadLookups([], itemsData);
          itemsData.forEach((it: any) => { if (it.product_name) productNamesSet.add(it.product_name); });
          acc = formatBatch(ords, groupOrderItemsByOrderId(orderIds, itemsData));
        }
        if (!isLatestOrderSearch(seq, requestSeq.current)) return;
        paginationRef.current = {
          nextPage: 1,
          startDate,
          endDate,
          pageSize: PRODUCT_PAGE,
          mode: "product",
          leftoverIds,
        };
        setOrders(applyStatusOverrides(acc));
        setHasMorePages(leftoverIds.length > 0);
        setLoading(false);
        return;
      }



      // ====== فرع فلتر المسوقة: نجلب كل أوردراتها من الخادم ======
      // بدون هذا الفرع كانت الفلترة تتم على الصفحات المحمّلة فقط، فتظهر النتيجة
      // فارغة لمسوقة أوردراتها خارج أول صفحة (مثل مريم).
      if (filterModerator !== 'all') {
        const modCfg = findModeratorByName(filterModerator);
        const aliases = modCfg ? modCfg.aliases : [filterModerator];
        // أرقام المستخدمين الذين تطابق أسماؤهم المسوقة (لأوردرات بدون حقل moderator)
        const { data: profs } = await supabase.from('profile_directory').select('id, full_name');
        const creatorIds = (profs || [])
          .filter((p: any) => p.full_name && aliases.some((a) => normalizeArabic(p.full_name).includes(normalizeArabic(a))))
          .map((p: any) => p.id);
        const extra = EXTRA_MARKETERS.find((e) => e.canonicalModerator === modCfg?.canonicalModerator);
        if (extra && !creatorIds.includes(extra.userId)) creatorIds.push(extra.userId);
        const orParts = aliases.map((a) => `moderator.ilike.%${a}%`);
        if (creatorIds.length > 0) orParts.push(`created_by.in.(${creatorIds.join(',')})`);
        const selectWithRel = `${ORDER_COLS}, customers (name, phone, phone2, governorate), order_offer_instances (offer_name, quantity)`;
        const mobileMod = typeof window !== 'undefined' && window.innerWidth < 768;
        const MOD_PAGE = mobileMod ? 30 : 100;
        const loaded = await loadOrderPageWithItems({
          isStale: () => !isLatestOrderSearch(seq, requestSeq.current),
          fetchItems: fetchOrderItemsForOrderIds,
          pageSize: MOD_PAGE,
          from: 0,
          fetchOrderPage: async ({ from, to }) => {
            let q = supabase
              .from('orders')
              .select(selectWithRel)
              .or(orParts.join(','))
              .order('created_at', { ascending: false })
              .order('id', { ascending: false })
              .range(from, to);
            if (startDate) q = q.gte('created_at', startDate);
            if (endDate) q = q.lt('created_at', endDate);
            const { data, error } = await q;
            return { data: (data as any[] | null) ?? null, error };
          },
        });
        if (isStaleOrderFetch(loaded) || !isLatestOrderSearch(seq, requestSeq.current)) return;
        const ords = loaded.orders as any[];
        const items = Object.values(loaded.itemsByOrderId).flat();
        await loadLookups(ords, items);
        const byOrder = loaded.itemsByOrderId;
        items.forEach((it: any) => { if (it.product_name) productNamesSet.add(it.product_name); });
        if (!isLatestOrderSearch(seq, requestSeq.current)) return;
        paginationRef.current = {
          nextPage: 1,
          startDate,
          endDate,
          pageSize: MOD_PAGE,
          mode: "moderator",
          moderatorOr: orParts.join(','),
        };
        setOrders(applyStatusOverrides(formatBatch(ords, byOrder)));
        setAvailableProducts(Array.from(productNamesSet).sort((a, b) => a.localeCompare(b, 'ar')));
        setHasMorePages(loaded.hasMore);
        setLoading(false);
        return;
      }

      // على الموبايل: صفحة أولى أصغر ولا نحمّل الباقي إلا عند طلب المستخدم "تحميل المزيد"
      const mobileNow = typeof window !== 'undefined' && window.innerWidth < 768;
      const ORDERS_PAGE = mobileNow ? 30 : 100;
      let oPage = 0;
      let accumulated: Order[] = [];

      const fetchPage = async (page: number) => {
        let q = supabase
          .from('orders')
          .select(`${ORDER_COLS}, customers (name, phone, phone2, governorate), order_offer_instances (offer_name, quantity)`)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(page * ORDERS_PAGE, (page + 1) * ORDERS_PAGE - 1);
        if (startDate) q = q.gte('created_at', startDate);
        if (endDate) q = q.lt('created_at', endDate);
        const { data, error } = await q;
        if (error) throw error;
        const ords = (data || []) as any[];
        if (ords.length === 0) return ords;
        const ids = ords.map((o) => o.id);
        const [itemsData] = await Promise.all([
          fetchOrderItemsForOrderIds(ids),
          loadLookups(ords, []),
        ]);
        await loadLookups([], itemsData);
        const byOrder = groupOrderItemsByOrderId(ids, itemsData);
        ords.forEach((o: any) => { o.order_items = byOrder[o.id] || []; });
        return ords;
      };


      const firstBatch = await fetchPage(oPage);
      const firstItems = firstBatch.flatMap((o: any) =>
        ((o.order_items as any[]) || []).map((it) => ({ ...it, order_id: o.id }))
      );
      await loadLookups(firstBatch, firstItems);
      const itemsByOrder1: Record<string, any[]> = {};
      firstBatch.forEach((o: any) => { itemsByOrder1[o.id] = (o.order_items as any[]) || []; });
      accumulated = formatBatch(firstBatch, itemsByOrder1);
      firstItems.forEach((it: any) => { if (it.product_name) productNamesSet.add(it.product_name); });
      if (!isLatestOrderSearch(seq, requestSeq.current)) return;
      setOrders(applyStatusOverrides(accumulated));
      setAvailableProducts(Array.from(productNamesSet).sort((a, b) => a.localeCompare(b, 'ar')));
      setLoading(false);

      // خزّن حالة الترقيم لاستخدام "تحميل المزيد" لاحقًا
      paginationRef.current = {
        nextPage: 1,
        startDate,
        endDate,
        pageSize: ORDERS_PAGE,
        mode: "date",
      };
      const morePossible = firstBatch.length === ORDERS_PAGE;
      setHasMorePages(morePossible);
      // Stop after the first page on every viewport. Background-prefetching
      // the rest of the month (plus order_items) was saturating REST during
      // hub navigation. «تحميل المزيد» already pages the remainder.


    } catch (error) {
      if (searchSignal.aborted || isAbortedOrderSearchError(error)) return;
      console.error('Error fetching orders:', error);
      if (isLatestOrderSearch(seq, requestSeq.current)) {
        toast.error('حدث خطأ أثناء جلب الطلبات');
      }
    } finally {
      if (isLatestOrderSearch(seq, requestSeq.current)) {
        setLoading(false);
        // Always release the search UI lock on the latest completed fetch
        // so a later non-search refresh cannot leave the controls stuck.
        setSearchBusy(false);
      }
    }
  };
  fetchOrdersRef.current = fetchOrders;

  // تحميل صفحة إضافية عند الضغط على "تحميل المزيد" (يستخدم على الموبايل بشكل أساسي)
  // يحمّل كل الطلبات المتبقية ضمن نطاق التاريخ الحالي (مثلاً كل طلبات الشهر) دفعة واحدة عبر التصفح الداخلي.
  const loadMoreOrders = async () => {
    if (loadingMore || !hasMorePages) return;
    const epoch = requestSeq.current;
    setLoadingMore(true);
    try {
      if (!isLatestOrderSearch(epoch, requestSeq.current)) return;
      const { nextPage, startDate, endDate, pageSize, mode, leftoverIds, moderatorOr } = paginationRef.current;
      const ORDER_COLS = [
        'id','order_number','customer_id','status','payment_method','payment_status',
        'collection_status','subtotal','discount','delivery_fee','total','notes',
        'delivery_address','created_at','delivered_at','created_by','moderator',
        'shipping_company','source','fulfillment_type','source_warehouse_id','route_id',
        'update_status_marker','update_status_updated_at',
        'collection_method','courier_cash_due','collection_updated_at',
        'vodafone_cash_amount','instapay_amount','free_amount','shipping_bill_no','extra_charge',
        'zodex_shipment_id','zodex_sent_at',
      ].join(',');
      const selectWithRel = `${ORDER_COLS}, customers (name, phone, phone2, governorate), order_offer_instances (offer_name, quantity)`;
      let ords: any[] = [];
      if (mode === "product") {
        const pageIds = (leftoverIds || []).slice(0, pageSize);
        if (pageIds.length === 0) {
          setHasMorePages(false);
          return;
        }
        const { data, error } = await supabase.from('orders').select(selectWithRel).in('id', pageIds);
        if (error) throw error;
        ords = ((data || []) as any[]).slice().sort((a, b) => {
          const dt = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          if (dt !== 0) return dt;
          return String(b.id).localeCompare(String(a.id));
        });
        paginationRef.current.leftoverIds = (leftoverIds || []).slice(pageSize);
      } else {
        let q = supabase
          .from('orders')
          .select(selectWithRel)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(nextPage * pageSize, (nextPage + 1) * pageSize - 1);
        if (mode === "moderator") {
          if (!moderatorOr) {
            setHasMorePages(false);
            return;
          }
          q = q.or(moderatorOr);
        }
        if (startDate) q = q.gte('created_at', startDate);
        if (endDate) q = q.lt('created_at', endDate);
        const { data, error } = await q;
        if (error) throw error;
        ords = (data || []) as any[];
      }
      if (ords.length === 0) {
        setHasMorePages(false);
        return;
      }
      const ids = ords.map((o) => o.id);
      const newWarehouses = Array.from(new Set(ords.map((o: any) => o.source_warehouse_id).filter(Boolean)));
      const newRoutes = Array.from(new Set(ords.map((o: any) => o.route_id).filter(Boolean)));
      const newCreators = Array.from(new Set(ords.map((o: any) => o.created_by).filter(Boolean)));
      const [itemsData, profs, whs, rts] = await Promise.all([
        fetchOrderItemsForOrderIds(ids),
        newCreators.length
          ? supabase.from('profile_directory').select('id, full_name').in('id', newCreators)
          : Promise.resolve({ data: [] as any[] }),
        newWarehouses.length
          ? supabase.from('warehouses').select('id, name').in('id', newWarehouses)
          : Promise.resolve({ data: [] as any[] }),
        newRoutes.length
          ? supabase.from('delivery_routes').select('id, name').in('id', newRoutes)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const byOrder = groupOrderItemsByOrderId(ids, itemsData);
      ords.forEach((o: any) => { o.order_items = byOrder[o.id] || []; });
      const flatItems = ords.flatMap((o: any) => (o.order_items as any[]).map((it) => ({ ...it, order_id: o.id })));
      const newProducts = Array.from(new Set(flatItems.map((it: any) => it.product_id).filter(Boolean)));
      const prods = newProducts.length
        ? await supabase.from('products').select('id, unit').in('id', newProducts)
        : { data: [] as any[] };
      const profMap: Record<string,string> = {}; (profs.data || []).forEach((p:any)=>{profMap[p.id]=p.full_name;});
      const prodMap: Record<string,string> = {}; (prods.data || []).forEach((p:any)=>{prodMap[p.id]=p.unit;});
      const whMap: Record<string,string> = {}; (whs.data || []).forEach((w:any)=>{whMap[w.id]=w.name;});
      const rtMap: Record<string,string> = {}; (rts.data || []).forEach((r:any)=>{rtMap[r.id]=r.name;});
      const appended: Order[] = ords.map((o:any) => ({
        id: o.id,
        order_number: o.order_number,
        customer_id: o.customer_id,
        customer_name: o.customers?.name || '',
        customer_phone: o.customers?.phone || '',
        customer_phone2: o.customers?.phone2 || null,
        status: o.status,
        payment_method: o.payment_method,
        payment_status: o.payment_status,
        collection_status: o.collection_status,
        subtotal: Number(o.subtotal) || 0,
        discount: Number(o.discount) || 0,
        delivery_fee: Number(o.delivery_fee) || 0,
        extra_charge: Number(o.extra_charge) || 0,
        total: Number(o.total) || 0,
        notes: o.notes,
        delivery_address: o.delivery_address,
        created_at: o.created_at,
        delivered_at: o.delivered_at,
        created_by: o.created_by,
        moderator_name: (o.created_by && profMap[o.created_by]) || o.moderator || '',
        governorate: o.customers?.governorate || null,
        shipping_company: o.shipping_company,
        source: o.source,
        fulfillment_type: o.fulfillment_type,
        source_warehouse_id: o.source_warehouse_id,
        source_warehouse_name: (o.source_warehouse_id && whMap[o.source_warehouse_id]) || null,
        route_id: o.route_id,
        route_name: (o.route_id && rtMap[o.route_id]) || null,
        items: (o.order_items || []).map((it: any) => ({
          id: it.id,
          product_id: it.product_id,
          product_name: it.product_name,
          quantity: Number(it.quantity) || 0,
          unit_price: Number(it.unit_price) || 0,
          total_price: Number(it.total_price) || 0,
          unit: (it.product_id && prodMap[it.product_id]) || undefined,
          offer_name: it.offer_name || null,
        })),
        offer_instances: (o.order_offer_instances || []).map((entry: any) => ({
          offer_name: entry.offer_name,
          quantity: Number(entry.quantity) || 1,
        })),
        update_status_marker: o.update_status_marker,
        update_status_updated_at: o.update_status_updated_at,
        collection_method: o.collection_method,
        courier_cash_due: o.courier_cash_due,
        vodafone_cash_amount: o.vodafone_cash_amount,
        instapay_amount: o.instapay_amount,
        free_amount: o.free_amount,
        collection_updated_at: o.collection_updated_at,
        shipping_bill_no: o.shipping_bill_no,
        zodex_shipment_id: o.zodex_shipment_id ?? null,
        zodex_sent_at: o.zodex_sent_at ?? null,
      }));
      if (!isLatestOrderSearch(epoch, requestSeq.current)) return;
      setOrders((prev) => [...prev, ...appended]);
      if (mode === "product") {
        setHasMorePages((paginationRef.current.leftoverIds || []).length > 0);
      } else {
        paginationRef.current.nextPage = nextPage + 1;
        setHasMorePages(ords.length === pageSize);
      }
    } catch (e) {
      console.error('loadMoreOrders error', e);
      toast.error('تعذّر تحميل المزيد من الطلبات');
    } finally {
      setLoadingMore(false);
    }
  };


  // نورا تشوف أوردرات هاجر في شاشة "مراجعة أوردرات هاجر" فقط — تُخفى تمامًا من صفحة الطلبات
  const isNouraAccount =
    findModeratorByName(profile?.full_name)?.slug === 'noura' ||
    (user?.email || '').toLowerCase().startsWith('noura');

  // الفلاتر النشطة حاليًا — تُعرض للمستخدمة مع زر "مسح الفلاتر" حتى لا تختفي
  // النتائج بسبب فلتر منسي (حالة / مخزن / مسوقة / شهر ...).
  const activeFilterLabels: string[] = [];
  if (filterStatus !== "all") activeFilterLabels.push(
    filterStatus === "pending" ? "الحالة: قيد الانتظار" : filterStatus === "delivered" ? "الحالة: تم التوصيل" : filterStatus === "cancelled" ? "الحالة: مرتجع" : `الحالة: ${filterStatus}`,
  );
  if (filterWarehouseChip !== "all") activeFilterLabels.push(filterWarehouseChip === "main" ? "المخزن الرئيسي" : "مخزن العجوزة");
  if (filterMonth !== "all") activeFilterLabels.push(`الشهر: ${filterMonth}`);
  if (filteredToCurrentMonth) activeFilterLabels.push(`الشهر الحالي: ${currentCairoMonthLabel(now)}`);
  else if (effectiveYear !== "all") activeFilterLabels.push(`السنة: ${effectiveYear}`);
  if (yearGroup !== "all") activeFilterLabels.push(yearGroup === "2026" ? "سنة 2026" : "قبل 2026");
  if (filterProduct !== "all") activeFilterLabels.push(`المنتج: ${filterProduct}`);
  if (filterModerator !== "all") activeFilterLabels.push(`المسوقة: ${filterModerator}`);
  if (filterGovernorate !== "all") activeFilterLabels.push("المحافظة");
  if (filterFulfillment !== "all") activeFilterLabels.push("مصدر التنفيذ");
  if (filterRoute !== "all") activeFilterLabels.push("خط التوصيل");
  if (filterCollectionMethod !== "all") activeFilterLabels.push("طريقة التحصيل");
  if (activePeriod) activeFilterLabels.push("فترة زمنية");

  const clearAllFilters = () => {
    setFilterStatus("all");
    setFilterWarehouseChip("all");
    setFilterMonth("all");
    setFilterYear(ALL_YEARS_VALUE);
    setYearPin("implicit");
    setFilterProduct("all");
    setFilterModerator("all");
    setFilterGovernorate("all");
    setFilterFulfillment("all");
    setFilterRoute("all");
    setFilterCollectionMethod("all");
    setYearGroup("all");
    clearDashboardFilter();
  };


  // الأوردرات المرئية لهذا الحساب (قبل الفلاتر) — تُستخدم أيضًا في التحليلات
  const visibleOrders = useMemo(
    () => {
      if (reviewModeratorGroup) {
        // شاشة مراجعة: أوردرات المسوقة المحددة فقط
        return orders.filter((o) => matchesModeratorGroup(o.moderator_name || (o as any).moderator, reviewModeratorGroup));
      }
      return isNouraAccount
        ? orders.filter((o) => !matchesModeratorGroup(o.moderator_name || (o as any).moderator, 'هاجر'))
        : orders;
    },
    [orders, isNouraAccount, reviewModeratorGroup],
  );

  const filteredOrders = useMemo(() => visibleOrders.filter((order) => {
    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "pending"
        ? (order.status === "pending" || order.status === "processing")
        : order.status === filterStatus);
    const qRaw = toAsciiDigits(appliedSearch.trim());
    const q = qRaw.toLowerCase();
    const qNorm = normalizeArabic(qRaw);
    const normalizedPhoneQuery = q.replace(/[^\d]/g, "");
    const normalizedOrderPhone = (order.customer_phone || "").replace(/[^\d]/g, "");
    const normalizedOrderPhone2 = (order.customer_phone2 || "").replace(/[^\d]/g, "");
    const nameNorm = normalizeArabic(order.customer_name || "");
    const govNorm = normalizeArabic(order.governorate || "");
    const addrNorm = normalizeArabic(order.delivery_address || "");
    const routeName = (order.route_name || "").toLowerCase();
    const routeNameNorm = normalizeArabic(order.route_name || "");
    const billNo = (order.shipping_bill_no || "").toLowerCase();
    const matchesSearch =
      !q ||
      order.order_number.toLowerCase().includes(q) ||
      (billNo && billNo.includes(q)) ||
      (qNorm && nameNorm.includes(qNorm)) ||
      (qNorm && govNorm.includes(qNorm)) ||
      (qNorm && addrNorm.includes(qNorm)) ||
      routeName.includes(q) ||
      (qNorm && routeNameNorm.includes(qNorm)) ||
      (normalizedPhoneQuery.length > 0 && (
        normalizedOrderPhone.includes(normalizedPhoneQuery) ||
        normalizedOrderPhone2.includes(normalizedPhoneQuery)
      ));
    // Use Cairo calendar for year/month classification so orders after
    // midnight Cairo (still previous UTC day) are bucketed correctly.
    const cairoYMD = toCairoDateString(order.created_at); // YYYY-MM-DD
    const year = parseInt(cairoYMD.slice(0, 4), 10);
    const month = parseInt(cairoYMD.slice(5, 7), 10);
    // عند وجود بحث نتجاهل الشهر والسنة والفترة حتى لو كانت محددة،
    // فتظهر النتائج من كل الشهور والسنوات. قيود صلاحية الحساب تبقى كما هي.
    const searchActive = q.length > 0;
    const matchesDateScope = orderMatchesListDateScope({
      hasSearch: searchActive,
      filterMonth,
      effectiveYear,
      yearGroup,
      orderYear: year,
      orderMonth: month,
      orderYMD: cairoYMD,
      activePeriod,
    });
    const matchesProduct = orderMatchesProductFilter(
      order.items,
      filterProduct,
      catalogIdsForProductFilter,
    );
    const matchesModerator =
      filterModerator === "all" ||
      (() => {
        const mod = findModeratorByName(filterModerator);
        if (!mod) return order.moderator_name === filterModerator;
        return isOrderForModerator(mod, order.moderator_name, order.moderator_name);
      })();
    // مطابقة المحافظة بالمعرّف الموحد وليس بالنص الحرفي (تدعم كل صيغ الكتابة القديمة)
    const matchesGovernorate =
      filterGovernorate === "all" ||
      (filterGovernorate.startsWith("raw:")
        ? (order.governorate || "").trim() === filterGovernorate.slice(4)
        : governorateId(order.governorate) === filterGovernorate);
    // مصدر التنفيذ: تصنيف موحّد يجمع نوع التنفيذ والمخزن أو شركة الشحن
    const fulfillmentKey = (() => {
      const ft = order.fulfillment_type;
      const wn = order.source_warehouse_name || '';
      const isMain = wn.includes('الرئيسي');
      const isAgouza = wn.includes('العجوزة');
      if (ft === 'pickup' && isMain) return 'pickup_main';
      if (ft === 'delivery' && isMain) return 'delivery_main';
      if (ft === 'pickup' && isAgouza) return 'pickup_agouza';
      if (ft === 'delivery' && isAgouza) return 'delivery_agouza';
      if (order.shipping_company && order.shipping_company !== 'مندوب خاص') return 'shipping_company';
      return '';
    })();
    const matchesFulfillment =
      filterFulfillment === "all" || fulfillmentKey === filterFulfillment;
    const matchesRoute =
      filterRoute === "all" || order.route_id === filterRoute;
    const matchesCollectionMethod =
      filterCollectionMethod === "all" ||
      (filterCollectionMethod === "unset" ? !order.collection_method : order.collection_method === filterCollectionMethod);
    // مشرف المخزن الرئيسي (هادى) يشوف فقط طلبات المخزن الرئيسي (استلام أو توصيل)
    const matchesWarehouseScope =
      !isWarehouseSupervisor || fulfillmentKey === 'pickup_main' || fulfillmentKey === 'delivery_main';
    // إخفاء أوردرات ما قبل تاريخ بداية تشغيل المخزن الرئيسي (2026-06-18)
    // عن مسؤول/مشرف المخزن والمدير التنفيذي — إلا عند اختيار فلتر زمني صريح
    // (سنة / شهر / فترة أو تبويب سنة) فحينها تظهر كل أوردرات المدى المطلوب.
    const explicitDateFilter =
      effectiveYear !== "all" ||
      filterMonth !== "all" ||
      !!activePeriod ||
      yearGroup !== "all";
    const matchesOperationalStart =
      searchActive ||
      isGeneralManager ||
      explicitDateFilter ||
      (!isWarehouseSupervisor && !isExecutiveManager) ||
      new Date(order.created_at) >= new Date('2026-06-18T00:00:00+02:00');

    // Dashboard "today" card deep-link filter: /orders?today=1&channel=main|agouza|unclassified
    // Uses Cairo timezone (same classification as useTodayOrdersBreakdown) so totals match the card exactly.
    let matchesDashboardToday = true;
    let matchesDashboardChannel = true;
    if (todayParam) {
      const todayCairo = toCairoDateString(new Date().toISOString());
      matchesDashboardToday = toCairoDateString(order.created_at) === todayCairo;
    }
    if (channelParam && channelParam !== 'shipping') {
      const sc = (order.shipping_company || '').trim();
      let ch: 'main' | 'agouza' | 'unclassified';
      if (order.source_warehouse_id === MAIN_WAREHOUSE_ID) ch = 'main';
      else if (order.source_warehouse_id === AGOUZA_WAREHOUSE_ID) ch = 'agouza';
      else ch = 'unclassified';
      matchesDashboardChannel = ch === channelParam;
    }
    // Dashboard "Top products" deep-link: /orders?range=1d|3d|7d|30d&product_id=... or product_name=...
    let matchesRange3d = true;
    let matchesProductParam = true;
    const rangeDaysMap: Record<string, number> = { '1d': 1, '3d': 3, '7d': 7, '30d': 30 };
    if (rangeParam && rangeDaysMap[rangeParam]) {
      const nDays = rangeDaysMap[rangeParam];
      const todayStart = cairoTodayStartUTC(new Date());
      const rangeStart = new Date(todayStart.getTime() - (nDays - 1) * 24 * 60 * 60 * 1000);
      const rangeEnd = new Date(todayStart.getTime() + 26 * 60 * 60 * 1000);
      const created = new Date(order.created_at);
      matchesRange3d = created >= rangeStart && created < rangeEnd;
    }

    if (productIdParam || productNameParam) {
      const items = (order as any).order_items || [];
      matchesProductParam = items.some((it: any) =>
        productIdParam ? it.product_id === productIdParam : it.product_name === productNameParam,
      );
    }
    const matchesWarehouseChip =
      filterWarehouseChip === "all" ||
      (filterWarehouseChip === "main" && order.source_warehouse_id === MAIN_WAREHOUSE_ID) ||
      (filterWarehouseChip === "agouza" && order.source_warehouse_id === AGOUZA_WAREHOUSE_ID);
    // أثناء البحث نتجاهل كل فلاتر الصفحة (الحالة/المخزن/المحافظة/مصدر التنفيذ/خط التوصيل/التحصيل)
    // حتى لا يختفي الطلب المطابق لمجرد أن فلترًا كان مفعّلًا قبل البحث.
    // تبقى قيود الصلاحيات (نطاق مشرف المخزن) كما هي.
    // فلتر «محتاج مراجعة تسليم»: بيتجاهل الشهر/السنة/المنتج/… (المراجعات ممكن تكون من أي تاريخ) ويفضل حالة الطلب وشريحة المخزن شغالين.
    const matchesDeliveryReview = !reviewFilterOn || pendingReviews.byOrder.has(order.id);
    const baseMatchNoStatus = reviewFilterOn
      ? matchesDeliveryReview && matchesSearch && matchesWarehouseScope
      : searchActive
      ? matchesSearch && matchesDateScope && matchesWarehouseScope
      : matchesSearch && matchesDateScope && matchesProduct && matchesModerator && matchesGovernorate && matchesFulfillment && matchesRoute && matchesCollectionMethod && matchesWarehouseScope && matchesOperationalStart && matchesDashboardToday && matchesDashboardChannel && matchesRange3d && matchesProductParam;
    const baseMatch = searchActive && !reviewFilterOn
      ? baseMatchNoStatus
      : matchesStatus && baseMatchNoStatus;
    const matchesCocgo = !cocgoOnly || !!cocgoBadges[order.id];
    (order as any).__matchesBaseNoChip = baseMatch;
    const chipBypass = searchActive && !reviewFilterOn;
    (order as any).__matchesBaseNoStatus = baseMatchNoStatus && (chipBypass || matchesWarehouseChip);
    return baseMatch && matchesCocgo && (chipBypass || matchesWarehouseChip);
  }), [cocgoOnly, cocgoBadges, visibleOrders, isNouraAccount, filterStatus, filterWarehouseChip, appliedSearch, yearGroup, filterMonth, filterYear, effectiveYear, filterProduct, catalogIdsForProductFilter, filterModerator, filterGovernorate, activePeriod, filterFulfillment, filterRoute, filterCollectionMethod, isWarehouseSupervisor, isGeneralManager, isExecutiveManager, todayParam, channelParam, rangeParam, productIdParam, productNameParam, reviewFilterOn, pendingReviews.byOrder]);

  // Counts per warehouse chip that honor ALL other filters (including current status).
  const warehouseChipCounts = useMemo(() => {
    let all = 0, main = 0, agouza = 0;
    for (const o of orders) {
      if (!(o as any).__matchesBaseNoChip) continue;
      all++;
      if (o.source_warehouse_id === MAIN_WAREHOUSE_ID) main++;
      else if (o.source_warehouse_id === AGOUZA_WAREHOUSE_ID) agouza++;
    }
    return { all, main, agouza };
  }, [orders, filteredOrders]);

  // Status-tab counts from the SAME loaded rows as the heading — not a second RPC.
  const statusChipCounts = useMemo(() => {
    let all = 0, pending = 0, delivered = 0, cancelled = 0;
    for (const o of orders) {
      if (!(o as any).__matchesBaseNoStatus) continue;
      all++;
      if (o.status === "pending" || o.status === "processing") pending++;
      else if (o.status === "delivered") delivered++;
      else if (o.status === "cancelled") cancelled++;
    }
    return { all, pending, delivered, cancelled };
  }, [orders, filteredOrders]);

  // إجمالي المطلوب من المندوب كاش على الأوردرات الظاهرة حالياً بعد الفلاتر.
  const totalCourierCashDue = useMemo(
    () =>
      filteredOrders.reduce(
        (sum, o) => sum + (o.collection_method === 'cash_courier' ? Number(o.courier_cash_due || o.total || 0) : 0),
        0
      ),
    [filteredOrders]
  );

  // Detect duplicate orders by customer phone — only flag orders placed on the
  // same phone within a short window (24 hours). Repeat customers ordering
  // again after that are legitimate re-orders, not duplicates.
  const duplicatePhoneOrderIds = useMemo(() => {
    const DUP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h
    const groups = new Map<string, { id: string; created_at: string }[]>();
    for (const o of orders) {
      const norm = (o.customer_phone || "").replace(/[^\d]/g, "");
      if (norm.length < 6) continue;
      const arr = groups.get(norm) || [];
      arr.push({ id: o.id, created_at: o.created_at });
      groups.set(norm, arr);
    }
    const dups = new Set<string>();
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      arr.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      for (let i = 1; i < arr.length; i++) {
        const prev = new Date(arr[i - 1].created_at).getTime();
        const curr = new Date(arr[i].created_at).getTime();
        if (curr - prev <= DUP_WINDOW_MS) dups.add(arr[i].id);
      }
    }
    return dups;
  }, [orders]);

  // One-time popup alert for م. آلاء حامد (مديرة المبيعات) when she opens the app
  // and there are duplicate-phone orders to review.
  const [showDupAlert, setShowDupAlert] = useState(false);
  const [dupAlertOrders, setDupAlertOrders] = useState<Order[]>([]);
  // نحتفظ بأرقام الطلبات التي تمت مراجعتها بشكل دائم (localStorage) حتى لا
  // يتكرر التنبيه بعد الضغط على "فهمت، سأراجع الطلبات" — ولا حتى بعد إعادة
  // فتح المتصفح. يظهر التنبيه فقط لو ظهرت طلبات مكررة جديدة لم تُراجَع بعد.
  const DUP_ACK_KEY = 'dup-alert-ack-ids';
  const readDupAck = (): Set<string> => {
    try {
      const raw = localStorage.getItem(DUP_ACK_KEY);
      return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  };
  useEffect(() => {
    if (!user?.id || user.id !== SALES_MANAGER_ID) return;
    if (orders.length === 0) return;
    if (showDupAlert) return;
    const acked = readDupAck();
    const dups = orders.filter((o) => duplicatePhoneOrderIds.has(o.id) && !acked.has(o.id));
    if (dups.length === 0) return;
    setDupAlertOrders(dups.slice(0, 10));
    setShowDupAlert(true);
  }, [user?.id, orders, duplicatePhoneOrderIds, showDupAlert]);

  const acknowledgeDupAlert = () => {
    try {
      const acked = readDupAck();
      orders.forEach((o) => { if (duplicatePhoneOrderIds.has(o.id)) acked.add(o.id); });
      localStorage.setItem(DUP_ACK_KEY, JSON.stringify(Array.from(acked).slice(-2000)));
    } catch { /* ignore storage errors */ }
    setShowDupAlert(false);
  };

  // قائمة المحافظات الموحدة الموجودة فعليًا في الطلبات (بالمعرّف + الاسم المعتمد)
  const availableGovernorates = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of orders) {
      const raw = (o.governorate || "").trim();
      if (!raw) continue;
      const id = governorateId(raw);
      if (id) map.set(id, governorateLabel(raw));
      else map.set(`raw:${raw}`, raw);
    }
    return Array.from(map, ([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label, 'ar'));
  }, [orders]);

  const availableYears = Array.from(
    new Set([
      parseInt(toCairoDateString(now.toISOString()).slice(0, 4), 10),
      ...orders.map((o) => parseInt(toCairoDateString(o.created_at).slice(0, 4), 10)),
    ])
  ).sort((a, b) => b - a);

  const monthNames = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];

  const loadedYearCounts = useMemo(
    () => yearCountsFromOrders(orders, (createdAt) => parseInt(toCairoDateString(createdAt).slice(0, 4), 10)),
    [orders],
  );
  const [remoteYearCounts, setRemoteYearCounts] = useState(EMPTY_YEAR_COUNTS);
  const [yearCountsRemoteOk, setYearCountsRemoteOk] = useState(false);
  const [yearCountsLoading, setYearCountsLoading] = useState(true);
  useEffect(() => {
    // Skip the expensive global count queries for sales moderators / shipping rep —
    // their RLS forces per-row evaluation across all ~12k orders and the year-tab
    // UI is not shown to them anyway, which used to time out and leave the page
    // stuck loading (so May orders never appeared for the girls).
    if (isSalesModerator || isPrivateDeliveryRep || isShippingCompany) {
      setYearCountsLoading(false);
      setYearCountsRemoteOk(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const cutoff = cairoYearStartUTC(2026).toISOString();
        // Planned counts use the planner estimate (cheap) instead of an exact
        // full-table COUNT. Year tabs may be off by a small amount vs exact.
        const [allRes, y2026Res, preRes] = await withTimeout(
          Promise.all([
            supabase.from('orders').select('id', { count: 'planned', head: true }),
            supabase.from('orders').select('id', { count: 'planned', head: true }).gte('created_at', cutoff),
            supabase.from('orders').select('id', { count: 'planned', head: true }).lt('created_at', cutoff),
          ]),
          4_000,
          'order-year-counts',
        );
        if (cancelled) return;
        const resolved = resolveYearGroupCounts({
          remote: {
            all: { count: allRes.count ?? null, error: allRes.error },
            y2026: { count: y2026Res.count ?? null, error: y2026Res.error },
            pre2026: { count: preRes.count ?? null, error: preRes.error },
          },
          loaded: loadedYearCounts,
        });
        setRemoteYearCounts(resolved.counts);
        setYearCountsRemoteOk(resolved.usedRemote);
        if (!resolved.usedRemote) {
          console.error('order year-tab counts unavailable', allRes.error || y2026Res.error || preRes.error);
        }
      } catch (error) {
        console.error('order year-tab counts failed', error);
        if (!cancelled) setYearCountsRemoteOk(false);
      } finally {
        if (!cancelled) setYearCountsLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // loadedYearCounts is a fallback only — do not re-hit HEAD counts when the list pages in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSalesModerator, isPrivateDeliveryRep, isShippingCompany]);

  const counts = yearCountsRemoteOk ? remoteYearCounts : loadedYearCounts;
  const formatYearCount = (n: number) => {
    if (yearCountsLoading && !yearCountsRemoteOk && orders.length === 0) return "…";
    return n.toLocaleString();
  };

  // Load this private-delivery-rep's edit-request status (pending / approved)
  useEffect(() => {
    if (!isPrivateDeliveryRep || !user) return;
    (async () => {
      const { data } = await supabase
        .from('order_edit_requests')
        .select('order_id, status')
        .eq('requested_by', user.id);
      const approved = new Set<string>();
      const pending = new Set<string>();
      (data || []).forEach((r: any) => {
        if (r.status === 'approved') approved.add(r.order_id);
        else if (r.status === 'pending') pending.add(r.order_id);
      });
      setApprovedEditOrderIds(approved);
      setPendingEditOrderIds(pending);
    })();

    const ch = supabase
      .channel('edit-requests-rep')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_edit_requests', filter: `requested_by=eq.${user.id}` }, (payload: any) => {
        const row = payload.new || payload.old;
        if (!row) return;
        setApprovedEditOrderIds(prev => {
          const n = new Set(prev);
          if (payload.new?.status === 'approved') n.add(payload.new.order_id);
          else n.delete(row.order_id);
          return n;
        });
        setPendingEditOrderIds(prev => {
          const n = new Set(prev);
          if (payload.new?.status === 'pending') n.add(payload.new.order_id);
          else n.delete(row.order_id);
          return n;
        });
        if (payload.new?.status === 'approved') {
          toast.success('تمت الموافقة على طلب تعديلك');
        } else if (payload.new?.status === 'rejected') {
          toast.error('تم رفض طلب التعديل من مدير المبيعات');
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [isPrivateDeliveryRep, user?.id]);

  const requestEditPermission = async (order: Order) => {
    if (!user) return;
    try {
      const { error } = await supabase.from('order_edit_requests').insert({
        order_id: order.id,
        requested_by: user.id,
        status: 'pending',
      });
      if (error) throw error;
      await supabase.from('notifications').insert({
        title: '🔑 طلب إذن تعديل طلب من كيمو',
        description: `يطلب المندوب الخاص الإذن بتعديل الطلب ${order.order_number} (العميل: ${order.customer_name}). الرجاء الموافقة أو الرفض.`,
        type: 'edit_request',
        order_id: order.id,
        target_user_id: SALES_MANAGER_ID,
      });
      setPendingEditOrderIds(prev => new Set(prev).add(order.id));
      toast.success('تم إرسال طلب التعديل لمدير المبيعات');
    } catch (e: any) {
      console.error(e);
      toast.error('تعذّر إرسال طلب التعديل');
    }
  };

  // Whether the current user may edit this order's items right now
  const canEditThisOrder = (order: Order): boolean => {
    // After delivery/cancel: only GM or Executive Manager can edit
    if (order.status === 'delivered' || order.status === 'cancelled') {
      return isGeneralManager || isExecutiveManager;
    }
    if (isPrivateDeliveryRep) return approvedEditOrderIds.has(order.id);
    if (!canEditOrderItems) return false;
    if (isSalesModerator && order.collection_status === 'collected') return false;
    // Sales moderators can only edit orders they created themselves.
    // (e.g. Manal can review Nora & Aya's orders but cannot modify them.)
    if (isSalesModerator && user?.id && order.created_by && order.created_by !== user.id) return false;
    return true;
  };

  // تعديل بيانات العميل (الاسم/الهاتف/العنوان) مسموح دائمًا — حتى بعد التسليم أو المرتجع —
  // لأن الفريق يحتاج تصحيح بيانات التواصل في أي وقت. القفل بعد التسليم يخص المنتجات فقط.
  const canEditCustomerFor = (order: Order): boolean => {
    if (canManageOrders) return true;
    if (isSalesModerator && user?.id && (!order.created_by || order.created_by === user.id)) return true;
    return false;
  };


  // نافذة اختيار طريقة التحصيل قبل تأكيد التسليم (لا تمس منطق التسليم/المخزون/المالية).
  const [pendingDeliveryOrderId, setPendingDeliveryOrderId] = useState<string | null>(null);
  const [pendingDeliveryMethod, setPendingDeliveryMethod] = useState<CollectionMethod>('cash_courier');

  // تحديث طريقة التحصيل + إعادة حساب المبلغ المطلوب من المندوب.
  // لا يمس أي منطق للمخزون أو التسليم أو الحركات المالية.
  // نافذة توزيع "التحصيل المختلط" — تُفتح عند اختيار طريقة mixed_payment.
  const [mixedDlgOrderId, setMixedDlgOrderId] = useState<string | null>(null);
  const [mixedDlgOrderSnap, setMixedDlgOrderSnap] = useState<Order | null>(null);
  const [mixedCash, setMixedCash] = useState<string>('');
  const [mixedVod, setMixedVod] = useState<string>('');
  const [mixedInsta, setMixedInsta] = useState<string>('');
  const [mixedBank, setMixedBank] = useState<string>('');
  const [mixedOther, setMixedOther] = useState<string>('');
  const [mixedFree, setMixedFree] = useState<string>('');
  const [mixedDeposit, setMixedDeposit] = useState<string>('');
  const [mixedRef, setMixedRef] = useState<string>('');
  const [mixedNote, setMixedNote] = useState<string>('');
  const [mixedCashManual, setMixedCashManual] = useState(false);
  // إذا فُتحت النافذة أثناء تدفق تأكيد التسليم، نتابع التحويل إلى delivered بعد الحفظ.
  const [deliverAfterMixedSave, setDeliverAfterMixedSave] = useState<boolean>(false);

  // قائمة الطلبات لا تحمّل deposit_amount وbank_transfer_amount وother_amount وtransfer_reference،
  // ففتح النافذة من كارت الطلب كان يعرض العربون 0 ثم يحفظه 0 ويمسحه. لذلك نجلب القيم المحفوظة من قاعدة البيانات عند كل فتح.
  const [mixedStoredLoading, setMixedStoredLoading] = useState(false);
  const [mixedStoredReady, setMixedStoredReady] = useState(false);
  const [mixedStoredDepositMethod, setMixedStoredDepositMethod] = useState<string | null>(null);
  const mixedOpenSeqRef = useRef(0);

  const fillMixedDialog = (t: Order) => {
    setMixedCash(String(t.courier_cash_due ?? 0));
    setMixedVod(String(t.vodafone_cash_amount ?? 0));
    setMixedInsta(String(t.instapay_amount ?? 0));
    setMixedBank(String((t as any).bank_transfer_amount ?? 0));
    setMixedOther(String((t as any).other_amount ?? 0));
    setMixedFree(String(t.free_amount ?? 0));
    setMixedDeposit(String((t as any).deposit_amount ?? 0));
    setMixedStoredDepositMethod(((t as any).deposit_method as string | null | undefined) ?? null);
    setMixedRef(String(t.transfer_reference ?? ''));
    setMixedNote('');
    setMixedCashManual(false);
    setMixedDlgOrderSnap(t);
    setMixedDlgOrderId(t.id);
  };

  const openMixedDialog = (orderId: string) => {
    const t = orders.find((o) => o.id === orderId);
    if (!t) return;
    const seq = ++mixedOpenSeqRef.current;
    setMixedStoredLoading(true);
    setMixedStoredReady(false);
    fillMixedDialog(t);
    void (async () => {
      const { data, error } = await (supabase as any)
        .from('orders')
        .select('id, total, discount, collection_method, courier_cash_due, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount, free_amount, deposit_amount, deposit_method, transfer_reference')
        .eq('id', orderId)
        .maybeSingle();
      if (seq !== mixedOpenSeqRef.current) return;
      if (error || !data) {
        setMixedStoredLoading(false);
        toast.error('تعذّر تحميل العربون وبيانات التحصيل المحفوظة لهذا الطلب، لذلك لن يتم حفظ التوزيع. اقفل النافذة وافتحها مرة أخرى.');
        return;
      }
      const merged = { ...t, ...data } as Order;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? ({ ...o, ...data } as Order) : o)));
      fillMixedDialog(merged);
      setMixedStoredLoading(false);
      setMixedStoredReady(true);
    })();
  };



  // Auto-open mixed collection dialog when navigated with ?mixed=<orderId>
  useEffect(() => {
    if (!mixedParam) return;
    const clearParam = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('mixed');
      setSearchParams(next, { replace: true });
    };
    const found = orders.find((o) => o.id === mixedParam);
    if (found) {
      openMixedDialog(mixedParam);
      clearParam();
      return;
    }
    // الطلب قد يكون خارج نطاق الشهر الحالي المُحمَّل — نجلبه مباشرةً بالمعرّف.
    if (loading) return;
    (async () => {
      const { data } = await (supabase as any)
        .from('orders')
        .select('*')
        .eq('id', mixedParam)
        .maybeSingle();
      if (data) {
        setOrders((prev) => (prev.some((o) => o.id === data.id) ? prev : [{ ...data, items: [] } as any, ...prev]));
        // openMixedDialog سيُستدعى في الدورة التالية بعد دخول الطلب في القائمة.
      } else {
        clearParam();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixedParam, orders.length, loading]);



  const changeMixedField = (field: 'vod' | 'insta' | 'bank' | 'other' | 'free' | 'deposit' | 'ref' | 'note', value: string) => {
    const fields = { vod: mixedVod, insta: mixedInsta, bank: mixedBank, other: mixedOther, free: mixedFree, deposit: mixedDeposit };
    if (field === 'ref') setMixedRef(value);
    else if (field === 'note') setMixedNote(value);
    else {
      const setters = { vod: setMixedVod, insta: setMixedInsta, bank: setMixedBank, other: setMixedOther, free: setMixedFree, deposit: setMixedDeposit };
      fields[field] = value;
      setters[field](value);
    }
    if (!mixedCashManual) {
      const target = orders.find((order) => order.id === mixedDlgOrderId) ?? mixedDlgOrderSnap;
      if (target) {
        const others = Object.values(fields).reduce((sum, v) => sum + (Number(v) || 0), 0);
        setMixedCash(String(Math.round((Number(target.total || 0) - others) * 100) / 100));
      }
    }
  };

  const saveMixedBreakdown = async () => {
    const id = mixedDlgOrderId;
    if (!id) return;
    const target = orders.find((o) => o.id === id) ?? mixedDlgOrderSnap;
    if (!target) return;
    const cash = Number(mixedCash) || 0;
    const vod = Number(mixedVod) || 0;
    const insta = Number(mixedInsta) || 0;
    const bank = Number(mixedBank) || 0;
    const other = Number(mixedOther) || 0;
    const free = Number(mixedFree) || 0;
    const deposit = Number(mixedDeposit) || 0;
    const sum = cash + vod + insta + bank + other + free + deposit;
    const totalVal = Number(target.total || 0);
    if (Math.abs(sum - totalVal) > 0.01) {
      toast.error(`مجموع مبالغ التحصيل (${sum.toFixed(2)}) لا يساوي قيمة الأوردر (${totalVal.toFixed(2)}).`);
      return;
    }
    if ([cash, vod, insta, bank, other, free, deposit].some((v) => v < 0)) {
      toast.error('لا يمكن إدخال مبالغ سالبة.');
      return;
    }
    if (!mixedStoredReady) {
      toast.error('لم يتم تحميل العربون المحفوظ لهذا الطلب بعد، لذلك لم يتم حفظ التوزيع.');
      return;
    }
    const nowIso = new Date().toISOString();
    try {
      const { error } = await supabase.from('orders').update({
        collection_method: 'mixed_payment',
        courier_cash_due: cash,
        vodafone_cash_amount: vod,
        instapay_amount: insta,
        bank_transfer_amount: bank,
        other_amount: other,
        free_amount: free,
        deposit_amount: deposit,
        transfer_reference: mixedRef || null,
        collection_note: mixedNote || null,
        collection_updated_at: nowIso,
        collection_updated_by: user?.id ?? null,
      } as any).eq('id', id);
      if (error) throw error;
      // Audit — سجل تاريخي منفصل لكل تعديل (INSERT وليس UPDATE).
      await supabase.from('order_payment_breakdown_audit' as any).insert({
        order_id: id,
        old_collection_method: target.collection_method ?? null,
        new_collection_method: 'mixed_payment',
        old_cash_amount: target.courier_cash_due ?? 0,
        new_cash_amount: cash,
        old_vodafone_cash_amount: target.vodafone_cash_amount ?? 0,
        new_vodafone_cash_amount: vod,
        old_instapay_amount: target.instapay_amount ?? 0,
        new_instapay_amount: insta,
        old_bank_transfer_amount: target.bank_transfer_amount ?? 0,
        new_bank_transfer_amount: bank,
        old_other_amount: target.other_amount ?? 0,
        new_other_amount: other,
        old_free_amount: target.free_amount ?? 0,
        new_free_amount: free,
        old_deposit_amount: (target as any).deposit_amount ?? 0,
        new_deposit_amount: deposit,
        transfer_reference: mixedRef || null,
        note: mixedNote || null,
        changed_by: user?.id ?? null,
      } as any);
      setOrders((prev) => prev.map((o) => o.id === id ? { ...o,
        collection_method: 'mixed_payment',
        courier_cash_due: cash,
        vodafone_cash_amount: vod,
        instapay_amount: insta,
        bank_transfer_amount: bank,
        other_amount: other,
        free_amount: free,
        deposit_amount: deposit,
        transfer_reference: mixedRef || null,
        collection_updated_at: nowIso,
      } as any : o));
      setMixedDlgOrderId(null);
      setMixedDlgOrderSnap(null);

      toast.success('تم حفظ توزيع التحصيل المختلط ✅');
      // إن كانت النافذة فُتحت أثناء تدفق التسليم، تابع الآن.
      if (deliverAfterMixedSave) {
        setDeliverAfterMixedSave(false);
        await handleStatusChange(id, 'delivered');
      }
    } catch (e: any) {
      console.error('saveMixedBreakdown failed', e);
      toast.error(e?.message || 'تعذّر حفظ التوزيع');
    }
  };

  // تحديث طريقة التحصيل + إعادة حساب المبلغ المطلوب من المندوب.
  // لا يمس أي منطق للمخزون أو التسليم أو الحركات المالية.
  const updateCollectionMethod = async (orderId: string, method: CollectionMethod) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    // For mixed payment, open the breakdown dialog instead of saving directly.
    if (method === 'mixed_payment') { openMixedDialog(orderId); return; }
    const totalVal = Number(target.total || 0);
    const due = method === 'cash_courier' ? totalVal : 0;
    const vod = method === 'vodafone_cash' ? totalVal : 0;
    const insta = method === 'instapay' ? totalVal : 0;
    const bank = method === 'bank_transfer' ? totalVal : 0;
    const other = method === 'other' ? totalVal : 0;
    const free = method === 'none' ? totalVal : 0;
    const nowIso = new Date().toISOString();
    // تحديث تفاؤلي
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, collection_method: method, courier_cash_due: due,
              vodafone_cash_amount: vod, instapay_amount: insta,
              bank_transfer_amount: bank, other_amount: other, free_amount: free,
              collection_updated_at: nowIso }
          : o
      )
    );
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          collection_method: method,
          courier_cash_due: due,
          vodafone_cash_amount: vod,
          instapay_amount: insta,
          bank_transfer_amount: bank,
          other_amount: other,
          free_amount: free,
          collection_updated_at: nowIso,
          collection_updated_by: user?.id ?? null,
        } as any)
        .eq('id', orderId);
      if (error) throw error;
      toast.success(`تم حفظ طريقة التحصيل: ${getCollectionMethodMeta(method).label}`);
    } catch (e) {
      console.error('updateCollectionMethod failed', e);
      toast.error('تعذّر حفظ طريقة التحصيل');
    }
  };



  // يحدّث "علامة التحديث" لكل أوردر بشكل مستقل (عرض فقط، لا يمس المخزون/المالية).
  // يُستدعى فقط بعد نجاح العملية الأصلية.
  const markOrderUpdate = async (orderId: string, marker: UpdateStatusMarker) => {
    const nowIso = new Date().toISOString();
    // تحديث تفاؤلي فوري في الواجهة.
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, update_status_marker: marker, update_status_updated_at: nowIso }
          : o
      )
    );
    try {
      await supabase
        .from('orders')
        .update({
          update_status_marker: marker,
          update_status_updated_at: nowIso,
          update_status_updated_by: user?.id ?? null,
        } as any)
        .eq('id', orderId);
    } catch (e) {
      // best-effort — لا نفشل العملية الأصلية بسبب علامة العرض.
      console.warn('markOrderUpdate failed', e);
    }
  };


  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    try {
      // M4-B: detect Agouza-only orders BEFORE updating to drive reservation lifecycle.
      // Non-Agouza orders keep the exact previous behaviour.
      const targetOrder = orders.find((o) => o.id === orderId);
      const isAgouza = targetOrder?.source_warehouse_id === AGOUZA_WAREHOUSE_ID;
      const prevStatus = targetOrder?.status as OrderStatus | undefined;

      // إلزامية اختيار طريقة التحصيل قبل تأكيد التسليم — فقط لأدوار التحصيل.
      // الأدوار التسويقية/الموديريتور تحدّث الحالة فقط بدون فتح شاشة التحصيل،
      // ولا تُنشئ أو تعدّل أي بيانات تحصيل (breakdown / cash_due).
      // منع الأدوار غير المصرح لها من تحديث الحالة إلى "تم التسليم للعميل".
      // (مسؤول المخزن/المحاسبة/الخزنة) — دورهم بعد التسليم فقط: ضبط التحصيل.
      if (newStatus === 'delivered' && !canMarkDelivered) {
        toast.error('تحديث حالة التسليم من صلاحيات التسويق فقط. يمكنك ضبط التحصيل بعد التسليم.');
        return;
      }

      // إلزامية اختيار طريقة التحصيل قبل تأكيد التسليم — فقط لأدوار التحصيل.
      // الأدوار التسويقية/الموديريتور تحدّث الحالة فقط بدون فتح شاشة التحصيل،
      // ولا تُنشئ أو تعدّل أي بيانات تحصيل (breakdown / cash_due).
      if (newStatus === 'delivered' && !targetOrder?.collection_method && canSetCollectionMethod) {
        setPendingDeliveryMethod('cash_courier');
        setPendingDeliveryOrderId(orderId);
        return;
      }


      // Shortage does not skip deduction. The delivery trigger posts one
      // sales_dispatch through _dispatch_order_stock_core.
      let agouzaShortageOverride = false;
      if (isAgouza && newStatus === 'delivered') {
        const resv = agouzaResvMap[orderId] ?? 'none';
        if (resv !== 'active' && resv !== 'committed') {
          const ok = window.confirm(
            'تنبيه: هذا الأوردر لا يوجد له حجز نشط في مخزن العجوزة (عجز مخزون).\n\n' +
            'هل تريد تأكيد التسليم رغم العجز؟\n' +
            'سيتم خصم الكمية مرة واحدة من بطاقة المخزون المربوطة إذا كان الرصيد كافياً. العجز لا يمنع الخصم ولا يخصم الأوردر مرتين. إذا لم توجد بطاقة مربوطة يُسجَّل البند كفشل خصم.'
          );
          if (!ok) return;
          agouzaShortageOverride = true;
        }
      }

      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (error) throw error;


      // Stock deduction is the delivery trigger only. Release still frees a hold.
      if (isAgouza) {
        if (newStatus === 'delivered' && prevStatus !== 'delivered') {
          if (agouzaShortageOverride) {
            try {
              await (supabase as any).from('agouza_override_audit_log').insert({
                order_id: orderId,
                action: 'deliver_without_reservation',
                reason: 'shortage_override_by_user',
              });
            } catch (e) { /* audit best-effort */ }
            toast.warning('تم تأكيد التسليم رغم العجز. الخصم يتم من البطاقة المربوطة إذا كان الرصيد كافياً.');
          }
        } else if (newStatus === 'cancelled' && prevStatus !== 'cancelled') {
          await releaseAgouzaForOrder(orderId, 'order_cancelled');
          setAgouzaResvMap((m) => ({ ...m, [orderId]: 'released' }));
          toast.success('تم إلغاء الأوردر وفك الحجز من مخزن العجوزة.');
        }
      }


      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          let delivered_at = order.delivered_at;
          if (newStatus === 'delivered' && !delivered_at) delivered_at = new Date().toISOString();
          else if (newStatus !== 'delivered' && order.status === 'delivered') delivered_at = null;
          return { ...order, status: newStatus, delivered_at };
        })
      );
      // Persist the change so any background pagination batch that arrives
      // afterwards does not overwrite it with the stale value from the server snapshot.
      const deliveredAtForOverride =
        newStatus === 'delivered' ? new Date().toISOString() : null;
      statusOverridesRef.current.set(orderId, { status: newStatus, delivered_at: deliveredAtForOverride });
      toast.success(`تم تحديث حالة الطلب إلى "${statusLabels[newStatus]}"`);
      // علامة "حالة التحديث": delivered/cancelled يقابلان أزرار التسليم/الإلغاء.
      if (newStatus === 'delivered') void markOrderUpdate(orderId, 'delivered');
      else if (newStatus === 'cancelled') void markOrderUpdate(orderId, 'cancelled');
    } catch (error) {
      console.error('Error updating order status:', error);
      toast.error('حدث خطأ أثناء تحديث الحالة');
    }
  };


  const applyCollectionUpdate = async (
    orderId: string,
    value: string,
    mismatch?: { orderNumber: string; deliveredTotal: number; currentTotal: number }
  ) => {
    const { error } = await supabase
      .from('orders')
      .update({ collection_status: value } as any)
      .eq('id', orderId);
    if (error) throw error;
    setOrders(orders.map(o => o.id === orderId ? { ...o, collection_status: value } : o));

    if (mismatch) {
      const diff = mismatch.currentTotal - mismatch.deliveredTotal;
      const diffLabel = `${diff > 0 ? '+' : ''}${diff.toFixed(2)}`;
      const title = '⚠️ اختلاف في قيمة التحصيل — تنبيه للمحاسب';
      const description = `الطلب ${mismatch.orderNumber}: قيمة التسليم ${mismatch.deliveredTotal.toFixed(2)} ج.م — قيمة التحصيل ${mismatch.currentTotal.toFixed(2)} ج.م — الفرق ${diffLabel} ج.م`;
      toast.warning(title, { description, duration: 10000 });
      await supabase.from('notifications').insert({
        title,
        description,
        type: 'collection_mismatch',
        order_id: orderId,
      });
    } else {
      toast.success(value === 'collected' ? 'تم تحديث حالة التحصيل: تم التحصيل' : 'تم تحديث حالة التحصيل: لم يتم التحصيل');
    }
    // زر "كاش" = تم التحصيل نقداً → علامة cash.
    if (value === 'collected') void markOrderUpdate(orderId, 'cash');
  };

  const handleCollectionChange = async (orderId: string, value: string) => {
    try {
      // عند التحويل إلى "تم التحصيل" قارن قيمة التسليم بقيمة التحصيل الحالية أولاً
      if (value === 'collected') {
        const { data: orderRow } = await supabase
          .from('orders')
          .select('order_number, total, total_at_delivery')
          .eq('id', orderId)
          .maybeSingle<any>();

        const currentTotal = Number(orderRow?.total ?? 0);
        const deliveredTotal = orderRow?.total_at_delivery != null ? Number(orderRow.total_at_delivery) : null;

        if (deliveredTotal != null && Math.abs(currentTotal - deliveredTotal) > 0.001) {
          setCollectionMismatch({
            orderId,
            orderNumber: orderRow?.order_number ?? '',
            deliveredTotal,
            currentTotal,
          });
          return; // انتظر تأكيد المستخدم من داخل التنبيه
        }
      }

      await applyCollectionUpdate(orderId, value);
    } catch (e) {
      console.error(e);
      toast.error('تعذّر تحديث حالة التحصيل');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      // M4-B: free any Agouza hold before delete (Agouza-only; no-op otherwise).
      const target = orders.find((o) => o.id === orderId);
      if (target?.source_warehouse_id === AGOUZA_WAREHOUSE_ID) {
        await releaseAgouzaForOrder(orderId, 'order_deleted');
      }
      const { error: itemsErr } = await supabase.from('order_items').delete().eq('order_id', orderId);
      if (itemsErr) throw itemsErr;
      const { data: deleted, error } = await supabase.from('orders').delete().eq('id', orderId).select('id');
      if (error) throw error;
      if (!deleted || deleted.length === 0) {
        toast.error('ليس لديك صلاحية حذف هذا الطلب — تواصل مع المدير');
        return;
      }
      setOrders(orders.filter(o => o.id !== orderId));
      toast.success('تم حذف الطلب بنجاح');
    } catch (e) {
      console.error(e);
      toast.error('تعذّر حذف الطلب');
    }
  };


  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case "pending":
        return <ShoppingCart className="w-4 h-4" />;
      case "processing":
        return <ShoppingCart className="w-4 h-4" />;
      case "shipped":
        return <Truck className="w-4 h-4" />;
      case "delivered":
        return <CheckCircle className="w-4 h-4" />;
      case "cancelled":
        return <XCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  if (loading && orders.length === 0) {
    return (
      <DashboardLayout>
        <ModeratorOwnKgCounter />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <ModeratorOwnKgCounter />
      <DiscrepancyBanner />
      {isMobile ? (
        <div className="mb-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setShowAnalytics((v) => !v)}
          >
            {showAnalytics ? 'إخفاء لوحة التحليلات' : 'عرض لوحة التحليلات'}
          </Button>
          {showAnalytics && (
            <div className="mt-3">
              <Suspense fallback={<AnalyticsFallback />}>
                <OrdersAnalytics orders={visibleOrders} />
              </Suspense>
            </div>
          )}
        </div>
      ) : (
        <Suspense fallback={<AnalyticsFallback />}>
          <OrdersAnalytics orders={visibleOrders} />
        </Suspense>
      )}

      <Tabs value={yearGroup} onValueChange={(v) => setYearGroup(v as YearGroup)} className="mb-4">
        <TabsList className="grid w-full max-w-xl grid-cols-3">
          <TabsTrigger value="all">الكل ({formatYearCount(counts.all)})</TabsTrigger>
          <TabsTrigger value="2026">مبيعات 2026 ({formatYearCount(counts["2026"])})</TabsTrigger>
          <TabsTrigger value="pre2026">2025 وما قبله ({formatYearCount(counts.pre2026)})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* cocgo: مبالغ التوصيل وسجل أسعار الشحن بقوا في درج «المندوب الخاص» (زر الشريط) — طلبات المرتجع فضلت هنا لأنها محتاجة قرار */}
      <CocgoReturnRequestsPanel />

      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 flex-wrap">
            <ShoppingCart className="w-5 h-5 text-primary" />
            قائمة الطلبات ({filteredOrders.length})
            {restrictToCurrentMonth && !reviewFilterOn && (
              <Badge variant="outline" className="text-xs font-normal">
                {currentMonthSearchBadge(monthNames[now.getMonth()])}
              </Badge>
            )}
            {(todayParam || channelParam || rangeParam || productIdParam || productNameParam) && (
              <Badge variant="secondary" className="text-xs font-normal gap-1 bg-primary/10 text-primary border-primary/30">
                فلتر نشط:
                {todayParam ? ' طلبات اليوم' : ''}
                {rangeParam === '1d' ? ' آخر يوم' : rangeParam === '3d' ? ' آخر 3 أيام' : rangeParam === '7d' ? ' آخر 7 أيام' : rangeParam === '30d' ? ' آخر 30 يوم' : ''}
                {channelParam === 'main' ? ' — المخزن الرئيسي' : channelParam === 'agouza' ? ' — مخزن العجوزة' : channelParam === 'unclassified' ? ' — غير مصنف' : ''}
                {(productIdParam || productNameParam) ? ` — المنتج: ${productNameParam || (orders.find(o => (o as any).order_items?.some((it: any) => it.product_id === productIdParam)) as any)?.order_items?.find((it: any) => it.product_id === productIdParam)?.product_name || productIdParam}` : ''}
                <button
                  type="button"
                  onClick={clearDashboardFilter}
                  className="mr-1 rounded-full hover:bg-primary/20 px-1"
                  aria-label="إزالة الفلتر"
                >
                  ✕
                </button>
              </Badge>
            )}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1">
              <Input
                placeholder="ابحث برقم الطلب / رقم الموبايل / اسم العميل / المحافظة"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); triggerSearchNow(); } }}
                className="w-72 input-modern"
              />
              <Button size="sm" variant="outline" onClick={triggerSearchNow} title="بحث">
                <Search className="w-4 h-4" />
                <span className="mr-1">بحث</span>
              </Button>
              {draftSearch && (
                <Button size="sm" variant="ghost" onClick={clearSearch} title="مسح">
                  <XCircle className="w-4 h-4" />
                </Button>
              )}
              {searchBusy && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                  <span className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-primary" />
                  جارٍ البحث...
                </span>
              )}
              {!searchBusy && isIncompleteOrderSearch(draftSearch) && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {ORDER_SEARCH_MIN_CHARS_HINT}
                </span>
              )}
            </div>
            {appliedSearch && (
              <div className="flex items-center gap-2 text-xs bg-muted/60 border rounded-md px-3 py-1.5">
                <span>نتائج البحث من كل الشهور والسنوات — الفلاتر متجاهلة مؤقتًا</span>
                {searchTruncated && (
                  <span>تم عرض أول 1000 نتيجة فقط. ضيّق البحث لرؤية الباقي.</span>
                )}
                <Button size="sm" variant="ghost" className="h-6 px-2" onClick={clearSearch}>
                  إلغاء البحث
                </Button>
              </div>
            )}
            {activeFilterLabels.length > 0 && (
              <div className="flex items-center gap-2 text-xs bg-amber-500/10 border border-amber-500/30 rounded-md px-3 py-1.5 flex-wrap">
                <span>فلاتر نشطة: {activeFilterLabels.join(' • ')}</span>
                <Button size="sm" variant="ghost" className="h-6 px-2" onClick={clearAllFilters}>
                  مسح الفلاتر
                </Button>
              </div>
            )}
            <Select value={filterMonth} onValueChange={setFilterMonth}>
              <SelectTrigger className="w-36 input-modern">
                <SelectValue placeholder="الشهر" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الشهور</SelectItem>
                {monthNames.map((name, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={effectiveYear} onValueChange={handleYearChange}>
              <SelectTrigger className="w-32 input-modern">
                <SelectValue placeholder="السنة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل السنوات</SelectItem>
                {availableYears.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44 input-modern">
                <SelectValue placeholder="فلترة حسب الحالة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الحالات</SelectItem>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterProduct} onValueChange={setFilterProduct}>
              <SelectTrigger className="w-48 input-modern">
                <SelectValue placeholder="فلترة حسب المنتج" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع المنتجات</SelectItem>
                {productFilterOptions.map((name) => (
                  <SelectItem key={name} value={name}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterGovernorate} onValueChange={setFilterGovernorate}>
              <SelectTrigger className="w-44 input-modern">
                <SelectValue placeholder="فلترة حسب المحافظة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع المحافظات</SelectItem>
                {availableGovernorates.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* فلتر الفترة الزمنية — حسب تاريخ تسجيل الأوردر */}
            <Select value={periodPreset} onValueChange={(v) => setPeriodPreset(v as PeriodPreset)}>
              <SelectTrigger className="w-40 input-modern">
                <SelectValue placeholder="الفترة الزمنية" />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {periodPreset === "custom" && (
              <div className="flex items-center gap-1">
                <Input type="date" className="w-36 input-modern" value={periodFrom} onChange={(e) => setPeriodFrom(e.target.value)} />
                <span className="text-xs text-muted-foreground">إلى</span>
                <Input type="date" className="w-36 input-modern" value={periodTo} onChange={(e) => setPeriodTo(e.target.value)} />
              </div>
            )}
            {activePeriod && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                <span className="text-primary font-semibold">{formatPeriodLabel(activePeriod)}</span>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => { setPeriodPreset("none"); setPeriodFrom(""); setPeriodTo(""); }}
                >
                  ✕
                </button>
              </div>
            )}
            <Select value={filterRoute} onValueChange={setFilterRoute}>
              <SelectTrigger className="w-48 input-modern">
                <SelectValue placeholder="فلترة حسب خط السير" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع خطوط السير</SelectItem>
                {availableRoutes.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
                      {r.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterFulfillment} onValueChange={setFilterFulfillment}>
              <SelectTrigger className="w-56 input-modern">
                <SelectValue placeholder="فلترة حسب مصدر التنفيذ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل مصادر التنفيذ</SelectItem>
                {fulfillmentOptions.map((f) => (
                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* أزرار سريعة لطلبات المخزن الرئيسي: استلام / توصيل */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
              <span className="px-2 text-xs text-muted-foreground">المخزن الرئيسي:</span>
              <Button
                type="button"
                size="sm"
                variant={filterFulfillment === 'pickup_main' ? 'default' : 'ghost'}
                className="h-8 text-xs"
                onClick={() =>
                  setFilterFulfillment(filterFulfillment === 'pickup_main' ? 'all' : 'pickup_main')
                }
              >
                استلام من المخزن
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filterFulfillment === 'delivery_main' ? 'default' : 'ghost'}
                className="h-8 text-xs"
                onClick={() =>
                  setFilterFulfillment(filterFulfillment === 'delivery_main' ? 'all' : 'delivery_main')
                }
              >
                توصيل من المخزن
              </Button>
            </div>

            <Select value={filterCollectionMethod} onValueChange={setFilterCollectionMethod}>
              <SelectTrigger className="w-52 input-modern">
                <SelectValue placeholder="فلترة حسب طريقة التحصيل" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل طرق التحصيل</SelectItem>
                <SelectItem value="unset">لم يحدد التحصيل</SelectItem>
                {(Object.keys(collectionMethodMeta) as CollectionMethod[]).map((k) => (
                  <SelectItem key={k} value={k}>{getCollectionMethodMeta(k).label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm">
              <span className="text-emerald-800 font-semibold">إجمالي المطلوب من المندوب كاش:</span>
              <span className="text-emerald-900 font-bold">{totalCourierCashDue.toLocaleString()} ج</span>
            </div>
            {!isPrivateDeliveryRep && (
              <Select value={filterModerator} onValueChange={setFilterModerator}>
                <SelectTrigger className="w-40 input-modern">
                  <SelectValue placeholder="فلترة حسب المسوقة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع المسوقات</SelectItem>
                  {FILTER_MARKETERS.map((m) => (
                    <SelectItem key={m.slug} value={m.canonicalModerator}>{m.displayName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {canExportExcel && (
              <Button variant="outline" className="gap-2" onClick={async () => {
                const { exportOrdersSheetStyle } = await import("@/utils/exportOrdersSheet");
                await exportOrdersSheetStyle(filteredOrders as any);
              }}>
                <FileDown className="w-4 h-4" /> Excel
              </Button>
            )}
            <Button variant="outline" className="gap-2" onClick={() => exportOrdersToCSV(filteredOrders)}>
              <FileDown className="w-4 h-4" /> CSV
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => exportOrdersToPDF(filteredOrders)}>
              <FileText className="w-4 h-4" /> PDF
            </Button>
            {((isSalesModerator || canExportExcel) && user?.id) && (
              <Button
                variant="default"
                className="gap-2 bg-primary/90 hover:bg-primary text-white"
                onClick={() => setModDailyReportOpen(true)}
              >
                <FileDown className="w-4 h-4" /> {isSalesModerator ? "تقرير طلباتي" : "ملخص طلبات المسوقات"}
              </Button>
            )}

            <CocgoCourierDrawer
              cocgoOrdersCount={Object.keys(cocgoBadges).length}
              cocgoOnly={cocgoOnly}
              onShowCocgoOrders={setCocgoOnly}
            />
            {canBulkSendZodex && (
              <Button
                onClick={() => setZodexBulkOpen(true)}
                className="gap-2 bg-[#662D8C] hover:bg-[#A4288A] text-white shadow-md"
              >
                <Truck className="w-4 h-4" />
                إرسال لزودكس (API)
              </Button>
            )}
            {canQuickDeliver && (
              <Button
                onClick={() => setQuickDeliveryOpen(true)}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
              >
                <Zap className="w-4 h-4" />
                تسليم سريع
              </Button>
            )}
            {!isSocialMediaManager && (
              <Button asChild className="gap-2">
                <Link to="/orders/new">
                  <Plus className="w-4 h-4" />
                  طلب جديد
                </Link>
              </Button>
            )}

          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-2">
            <Button
              variant={filterWarehouseChip === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterWarehouseChip("all")}
            >
              كل المخازن
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {warehouseChipCounts.all}
              </span>
            </Button>
            <Button
              variant={filterWarehouseChip === "main" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterWarehouseChip("main")}
              className={filterWarehouseChip === "main" ? "bg-primary" : ""}
            >
              المخزن الرئيسي
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {warehouseChipCounts.main}
              </span>
            </Button>
            <Button
              variant={filterWarehouseChip === "agouza" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterWarehouseChip("agouza")}
              className={filterWarehouseChip === "agouza" ? "bg-primary" : ""}
            >
              مخزن العجوزة
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {warehouseChipCounts.agouza}
              </span>
            </Button>
          </div>
          {canSeeDeliveryReviews && (
            <div className="mb-3 space-y-1" data-testid="delivery-review-filter">
              <div className="inline-flex rounded-lg border overflow-hidden" role="group" aria-label="فلتر مراجعة التسليم">
                <button
                  type="button"
                  onClick={() => setReviewFilter(false)}
                  aria-pressed={!reviewFilterOn}
                  className="px-3 py-1.5 text-sm font-semibold"
                  style={!reviewFilterOn ? { background: "#662D8C", color: "#fff" } : { background: "transparent", color: "#662D8C" }}
                >
                  كل الطلبات
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter(true)}
                  aria-pressed={reviewFilterOn}
                  className="px-3 py-1.5 text-sm font-semibold border-r flex items-center gap-2"
                  style={reviewFilterOn ? { background: "#F37346", color: "#fff" } : { background: "transparent", color: "#A4288A" }}
                >
                  محتاج مراجعة تسليم
                  <span className="inline-flex items-center justify-center rounded-full px-2 text-xs font-bold min-w-[1.5rem]"
                    style={reviewFilterOn ? { background: "rgba(255,255,255,.25)" } : { background: "#F37346", color: "#fff" }}
                    data-testid="delivery-review-count">
                    {pendingReviews.loaded ? pendingReviews.orderCount : "…"}
                  </span>
                </button>
              </div>
              {reviewFilterOn && (
                <p className="text-xs text-muted-foreground">
                  بيعرض الأوردرات اللي مستنية تأكيد استلامها من أي شهر. فلاتر الشهر والسنة والمنتج مش بتأثّر هنا. بعد التأكيد الأوردر بيختفي من القائمة.
                  {pendingReviews.unlinkedCount > 0 && ` فيه ${pendingReviews.unlinkedCount} مراجعة مش مربوطة بأوردر — بتظهر في تبويب زودكس بس.`}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2 mb-4">
            <Button
              variant={filterStatus === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("all")}
            >
              الكل
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {statusChipCounts.all}
              </span>
            </Button>
            <Button
              variant={filterStatus === "pending" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("pending")}
            >
              قيد الانتظار
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {statusChipCounts.pending}
              </span>
            </Button>
            <Button
              variant={filterStatus === "delivered" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("delivered")}
            >
              تم التوصيل
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {statusChipCounts.delivered}
              </span>
            </Button>
            <Button
              variant={filterStatus === "cancelled" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("cancelled")}
            >
              مرتجع
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {statusChipCounts.cancelled}
              </span>
            </Button>
            <Button
              variant={cocgoOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setCocgoOnly((v) => !v)}
              style={cocgoOnly ? { background: "#662D8C" } : { borderColor: "#A4288A", color: "#662D8C" }}
            >
              طلبات المندوب الخاص
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-background/20 px-2 text-xs font-semibold min-w-[1.5rem]">
                {Object.keys(cocgoBadges).length}
              </span>
            </Button>
          </div>

          {loading && orders.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
              <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-primary" />
              جارٍ التحديث...
            </div>
          )}

          {/* Card view (unified for all screens) */}
          <div className="space-y-3">

            {filteredOrders.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground border border-dashed rounded-lg">
                <div className="text-4xl mb-2">📦</div>
                <div className="font-medium text-foreground mb-1">لا توجد طلبات مطابقة</div>
                <div className="text-sm">
                  {appliedSearch
                    ? `لا يوجد طلب مطابق لـ «${appliedSearch}» ضمن الطلبات المتاحة لحسابك.`
                    : (() => {
                        const wh = filterWarehouseChip === "main" ? "المخزن الرئيسي"
                          : filterWarehouseChip === "agouza" ? "مخزن العجوزة"
                          : "كل المخازن";
                        const st = filterStatus === "pending" ? "قيد الانتظار"
                          : filterStatus === "delivered" ? "تم التوصيل"
                          : filterStatus === "cancelled" ? "المرتجعة"
                          : "بكل الحالات";
                        return `لا يوجد أوردرات في ${wh} ${st} حالياً.`;
                      })()}
                </div>

                {(filterWarehouseChip !== "all" || filterStatus !== "all") && (
                  <div className="mt-3 flex gap-2 justify-center">
                    {filterWarehouseChip !== "all" && (
                      <Button size="sm" variant="outline" onClick={() => setFilterWarehouseChip("all")}>
                        عرض كل المخازن
                      </Button>
                    )}
                    {filterStatus !== "all" && (
                      <Button size="sm" variant="outline" onClick={() => setFilterStatus("all")}>
                        عرض كل الحالات
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              filteredOrders.map((order) => {
                // عرض مختصر فقط: تجميع كميات نفس الصنف (بدون أي دمج للأسعار أو البيانات)
                const itemLines = summarizeOrderItems(order.items as any).map((it) => {
                  const cleaned = it.product_name
                    .replace(/\s*\(عرض\)\s*/g, ' ')
                    .replace(/(^|\s)نعام(?=\s|$)/g, '$1')
                    .replace(/\s+/g, ' ').trim();
                  return `${formatItemQty(it.quantity, it.unit || undefined)} ${cleaned || it.product_name}`;
                });

                const isExpanded = expandedItems.has(order.id);
                const hasMore = itemLines.length > 1;
                const shownLines = isExpanded || !hasMore ? itemLines : [itemLines[0]];
                const cardPalette = [
                  "bg-blue-50 dark:bg-blue-950/30 border-r-4 border-r-blue-500",
                  "bg-emerald-50 dark:bg-emerald-950/30 border-r-4 border-r-emerald-500",
                  "bg-amber-50 dark:bg-amber-950/30 border-r-4 border-r-amber-500",
                  "bg-purple-50 dark:bg-purple-950/30 border-r-4 border-r-purple-500",
                  "bg-pink-50 dark:bg-pink-950/30 border-r-4 border-r-pink-500",
                  "bg-cyan-50 dark:bg-cyan-950/30 border-r-4 border-r-cyan-500",
                  "bg-orange-50 dark:bg-orange-950/30 border-r-4 border-r-orange-500",
                  "bg-teal-50 dark:bg-teal-950/30 border-r-4 border-r-teal-500",
                ];
                let hash = 0;
                for (let i = 0; i < order.id.length; i++) hash = (hash * 31 + order.id.charCodeAt(i)) >>> 0;
                const cardColor = cardPalette[hash % cardPalette.length];
                const isDuplicatePhone = duplicatePhoneOrderIds.has(order.id);
                return (
                  <div
                    key={order.id}
                    className={
                      isDuplicatePhone
                        ? "min-w-0 max-w-full rounded-lg border-2 border-red-500 bg-red-50 dark:bg-red-950/40 ring-2 ring-red-400/60 p-2.5 sm:p-3 space-y-2 shadow-md"
                        : `min-w-0 max-w-full rounded-lg border p-2.5 sm:p-3 space-y-2 ${cardColor}`
                    }
                  >
                    {/* السطر 1: رقم الأوردر (يمين) + إجمالي الأوردر (يسار) — ظاهران دائمًا بدون سحب أفقي */}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Checkbox
                              checked={reviewedIds.has(order.id)}
                              onCheckedChange={(v) => toggleReviewed(order.id, v === true)}
                              aria-label="تمت المراجعة"
                            />
                        <button
                              type="button"
                              onClick={() => openMixedDialog(order.id)}
                              className="font-mono font-semibold text-[11px] sm:text-xs text-primary hover:underline truncate"
                              title="ضبط التحصيل"
                            >
                              {order.order_number}
                            </button>
                        {canViewOrderHistory && (
                              <OrderHistoryChevron open={historyOpenIds.has(order.id)} onToggle={() => toggleHistory(order.id)} />
                            )}
                      </div>
                      <div className="shrink-0 flex flex-col items-end rounded-md bg-background/70 dark:bg-background/40 border border-primary/20 px-2 py-0.5">
                        <span className="font-extrabold text-primary text-base sm:text-lg leading-tight whitespace-nowrap">
                          {order.total.toLocaleString("en-US")} ج.م
                        </span>
                        {orderHasOffer(order) && (
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap" dir="rtl">
                            {formatOfferTotalsLine(order.subtotal, order.delivery_fee)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* السطر 1ب: شارات الحالة والمندوب والبوليصة — تلتف داخل عرض الشاشة */}
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {isDuplicatePhone && (
                              <Badge className="bg-red-600 hover:bg-red-600 text-white text-[10px] gap-1">
                                <AlertCircle className="w-3 h-3" /> مكرر
                              </Badge>
                            )}
                      <Badge className={`${statusColors[order.status]} flex items-center gap-1 text-[11px] py-0.5`}>
                              {getStatusIcon(order.status)}
                              {statusLabels[order.status]}
                            </Badge>
                      <CocgoOrderBadges b={cocgoBadges[order.id]} />
                      {order.shipping_bill_no && (
                              <span
                                className="font-mono text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-300 truncate"
                                title="رقم بوليصة مخزن العجوزة"
                              >
                                {order.shipping_bill_no}
                              </span>
                            )}
                      {canEditShippingBill && shouldOfferManualWaybill(order) && (
                              <button
                                type="button"
                                onClick={() => setBillOrder(order)}
                                className="text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded border border-primary/40 text-primary hover:bg-primary/10 whitespace-nowrap"
                                title={order.shipping_bill_no ? "تعديل رقم بوليصة زودكس" : "إضافة رقم بوليصة زودكس يدويًا"}
                              >
                                {order.shipping_bill_no ? "تعديل البوليصة" : "+ بوليصة"}
                              </button>
                            )}
                      {user?.id === ALAA_USER_ID && isCairoOrGiza(order.governorate) && (
                              <button
                                type="button"
                                onClick={() => setManualBillOrder(order)}
                                className="text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded border border-primary/40 text-primary hover:bg-primary/10 whitespace-nowrap"
                                title={order.shipping_bill_no ? "تعديل البوليصة" : "إدخال بوليصة"}
                              >
                                {order.shipping_bill_no ? "تعديل البوليصة" : "إدخال بوليصة"}
                              </button>
                            )}
                    </div>

                    {/* السطر 2: اسم العميل + الهاتف + المسؤولة */}
                    <div className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 ${isDuplicatePhone ? "bg-red-100 dark:bg-red-900/40 border border-red-300" : "bg-primary/10 border border-primary/20"}`}>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => openMixedDialog(order.id)}
                          className={`block font-bold text-sm sm:text-base truncate hover:underline text-right w-full ${isDuplicatePhone ? "text-red-700 dark:text-red-200" : "text-primary"}`}
                          title="ضبط التحصيل"
                        >
                          {order.customer_name}
                        </button>
                        {order.customer_phone && (
                          <div className="text-right space-y-0.5">
                            <PhoneWithCopy phone={order.customer_phone} className="text-[11px] text-muted-foreground" />
                            {order.customer_phone2 && order.customer_phone2 !== order.customer_phone && (
                              <PhoneWithCopy phone={order.customer_phone2} className="text-[11px] text-muted-foreground" />
                            )}
                          </div>
                        )}
                        {canEditCustomerFor(order) && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setEditCustomerOrder(order); }}
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary"
                            title="تعديل بيانات العميل"
                          >
                            <Pencil className="w-3 h-3" /> تعديل بيانات العميل
                          </button>
                        )}
                      </div>
                      {canReassignOwner ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setReassignOrder(order); }}
                          title="اضغط لتغيير المسؤولة عن الأوردر"
                          className="shrink-0"
                        >
                          <Badge variant="secondary" className="text-[10px] cursor-pointer bg-orange-500 hover:bg-orange-600 text-white border-orange-600">
                            {order.moderator_name}
                          </Badge>
                        </button>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] shrink-0">{order.moderator_name}</Badge>
                      )}
                    </div>

                    {/* السطر 3: المنتجات (ملخّص) */}
                    <div className="text-xs sm:text-sm text-foreground/90 break-words">
                      {itemLines.length === 0 ? '-' : (
                        <ul className="space-y-0.5 list-disc pr-4">
                          {shownLines.map((l, i) => <li key={i}>{l}</li>)}
                        </ul>
                      )}
                      {hasMore && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-1.5 mt-0.5 text-[11px] gap-1 text-primary hover:text-primary"
                          onClick={() => toggleExpanded(order.id)}
                        >
                          {isExpanded ? <><ChevronUp className="w-3 h-3" /> إخفاء</> : <><ChevronDown className="w-3 h-3" /> عرض كل المنتجات ({itemLines.length})</>}
                        </Button>
                      )}
                    </div>

                    {(() => {
                      const offers = (order.offer_instances || []).length > 0
                        ? (order.offer_instances || []).map((entry) => `${entry.offer_name}${entry.quantity > 1 ? ` × ${entry.quantity}` : ''}`)
                        : Array.from(new Set(order.items.map((it) => it.offer_name).filter(Boolean) as string[]));
                      return offers.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {offers.map((name) => (
                            <Badge key={name} className="bg-orange-500 hover:bg-orange-500 text-white text-[10px] py-0">{name}</Badge>
                          ))}
                        </div>
                      ) : null;
                    })()}

                    <WebsiteFreeShipWarning
                      show={orderNeedsFreeShipWarning({
                        source: order.source,
                        governorate: order.governorate,
                        fulfillment_type: order.fulfillment_type,
                        items: order.items,
                        offer_instances: order.offer_instances,
                      })}
                    />

                    {order.notes && (
                      <CollapsibleNotes text={order.notes} testId={"order-notes-" + order.id} className="text-[11px] bg-muted/50 border rounded px-2 py-1" />
                    )}

                    {/* السطر 4: التوصيل + التاريخ */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        {order.governorate && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" /> {order.governorate}
                          </span>
                        )}
                        {order.source && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] py-0 font-normal bg-primary/10 text-primary border-primary/20"
                            title="مصدر العميل"
                          >
                            📞 {order.source}
                          </Badge>
                        )}
                        {(order.source_warehouse_name || order.shipping_company) && (() => {
                          const wn = order.source_warehouse_name || '';
                          const ch = wn.includes('الرئيسي') ? 'main' : wn.includes('العجوزة') ? 'agouza' : null;
                          const label = `${order.fulfillment_type === 'pickup' ? 'استلام: ' : order.fulfillment_type === 'delivery' ? 'توصيل: ' : ''}${order.source_warehouse_name || order.shipping_company}`;
                          if (ch) {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const next = new URLSearchParams(searchParams);
                                  if (channelParam === ch) next.delete('channel'); else next.set('channel', ch);
                                  setSearchParams(next);
                                }}
                                title={channelParam === ch ? 'إزالة فلتر المخزن' : 'عرض أوردرات هذا المخزن فقط'}
                              >
                                <Badge
                                  variant={channelParam === ch ? 'default' : 'outline'}
                                  className="text-[10px] py-0 font-normal cursor-pointer hover:bg-primary/10"
                                >
                                  {label}
                                </Badge>
                              </button>
                            );
                          }
                          return (
                            <Badge variant="outline" className="text-[10px] py-0 font-normal">{label}</Badge>
                          );
                        })()}
                      </div>
                      <span className="shrink-0 flex items-center gap-1">
                        <span>{formatDate(order.created_at)}</span>
                        <span className="text-muted-foreground text-[11px]" dir="ltr">
                          {new Date(order.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                    </div>

                    {/* شريط الأزرار */}
                    {(() => {
                      const isDetailsShown = expandedDetails.has(order.id);
                      const statusOptions = Object.entries(statusLabels).filter(
                        ([value]) =>
                          value === order.status ||
                          value === 'pending' ||
                          value === 'cancelled' ||
                          (value === 'delivered' && canMarkDelivered)
                      );
                      return (
                        <>
                          {/* الصف الأساسي: تحديث الحالة + تفاصيل */}
                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            {!isSalesModerator ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button size="sm" variant="default" className="gap-1 h-9 w-full">
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    تحديث الحالة
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="min-w-[180px]">
                                  <DropdownMenuLabel>اختر الحالة الجديدة</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  {statusOptions.map(([value, label]) => (
                                    <DropdownMenuItem
                                      key={value}
                                      disabled={value === order.status}
                                      onSelect={() => {
                                        if (value === 'cancelled') {
                                          if (!window.confirm('هل أنت متأكد من تحديث حالة هذا الأوردر إلى "مرتجع / ملغي"؟')) return;
                                        }
                                        handleStatusChange(order.id, value as OrderStatus);
                                      }}
                                    >
                                      {value === 'pending' && isPrivateDeliveryRep ? 'مؤجل' : label}
                                      {value === order.status && ' ✓'}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : (
                              <div />
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 h-9 w-full"
                              onClick={() => toggleDetails(order.id)}
                            >
                              {isDetailsShown ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              تفاصيل
                            </Button>
                          </div>

                          {/* الصف الثانوي: فتح + طباعة + ضبط التحصيل */}
                          <div className={`grid ${canSetCollectionMethod ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 h-8 w-full text-xs"
                              onClick={() => setSelectedOrder(order)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              فتح
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 h-8 w-full text-xs"
                              onClick={() => handlePrintOrder(order)}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              طباعة
                            </Button>
                            {canSetCollectionMethod && (
                              <Button
                                size="sm"
                                className="gap-1 h-8 w-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={() => openMixedDialog(order.id)}
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                ضبط التحصيل
                              </Button>
                            )}
                          </div>


                          {/* التفاصيل الموسّعة */}
                          {isDetailsShown && (
                            <div className="mt-2 pt-2 border-t space-y-2">
                              <div className="flex items-center gap-2 text-xs flex-wrap">
                                <Badge variant="outline" className="text-xs">{paymentLabels[order.payment_method] || order.payment_method}</Badge>
                                <Badge className={`text-xs ${order.payment_status === 'paid' ? 'bg-success text-success-foreground' : order.payment_status === 'failed' ? 'bg-destructive text-destructive-foreground' : 'bg-warning text-warning-foreground'}`}>
                                  {paymentStatusLabels[order.payment_status] || order.payment_status}
                                </Badge>
                                <span className="text-muted-foreground">
                                  {new Date(order.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <Badge className={`text-xs ${order.collection_status === 'collected' ? 'bg-success text-success-foreground' : 'bg-warning text-warning-foreground'}`}>
                                  {order.collection_status === 'collected' ? 'تم التحصيل' : 'لم يتم التحصيل'}
                                </Badge>
                              </div>

                              <div className="flex flex-col gap-1 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="text-muted-foreground shrink-0">حالة التحديث:</span>
                                  {order.update_status_marker ? (
                                    <Badge
                                      className={`text-[11px] border ${getUpdateMarkerMeta(order.update_status_marker).className}`}
                                    >
                                      {getUpdateMarkerMeta(order.update_status_marker).label}
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-[11px] text-muted-foreground border-muted">
                                      لم يتم التحديث
                                    </Badge>
                                  )}
                                </div>
                                {order.update_status_updated_at && (
                                  <div className="text-[11px] text-muted-foreground">
                                    تم التغيير: {formatDateTime(order.update_status_updated_at)}
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-col gap-1 text-xs">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-muted-foreground shrink-0">طريقة التحصيل:</span>
                                  {order.collection_method ? (
                                    <Badge className={`text-[11px] border ${getCollectionMethodMeta(order.collection_method).className}`}>
                                      {getCollectionMethodMeta(order.collection_method).short}
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-[11px] text-muted-foreground border-muted">
                                      لم يحدد التحصيل
                                    </Badge>
                                  )}
                                  {order.collection_method === 'cash_courier' && (
                                    <span className="text-emerald-700 font-bold">
                                      مطلوب: {Number(order.courier_cash_due || order.total).toLocaleString()} ج
                                    </span>
                                  )}
                                  {order.collection_method === 'mixed_payment' && (
                                    <span className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px]">
                                      <span className="text-emerald-700 font-bold">نقدي: {Number(order.courier_cash_due || 0).toLocaleString()}</span>
                                      {Number(order.vodafone_cash_amount || 0) > 0 && <span className="text-rose-700">📱 فودافون: {Number(order.vodafone_cash_amount).toLocaleString()}</span>}
                                      {Number(order.instapay_amount || 0) > 0 && <span className="text-indigo-700">💳 إنستاباي: {Number(order.instapay_amount).toLocaleString()}</span>}
                                      {Number(order.bank_transfer_amount || 0) > 0 && <span className="text-blue-700">🏦 بنكي: {Number(order.bank_transfer_amount).toLocaleString()}</span>}
                                      {Number(order.other_amount || 0) > 0 && <span className="text-zinc-700">💠 أخرى: {Number(order.other_amount).toLocaleString()}</span>}
                                      {Number(order.free_amount || 0) > 0 && <span className="text-slate-600">🎁 مجاني: {Number(order.free_amount).toLocaleString()}</span>}
                                    </span>
                                  )}
                                </div>
                                {canSetCollectionMethod && (
                                  <Select
                                    value={order.collection_method ?? '__unset__'}
                                    onValueChange={(v) => updateCollectionMethod(order.id, v as CollectionMethod)}
                                  >
                                    <SelectTrigger className="w-full h-8 text-xs"><SelectValue placeholder="تغيير طريقة التحصيل" /></SelectTrigger>
                                    <SelectContent>
                                      {(Object.keys(collectionMethodMeta) as CollectionMethod[]).map((k) => (
                                        <SelectItem key={k} value={k}>{getCollectionMethodMeta(k).label}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </div>

                              {isAccountant && (
                                <Select value={order.collection_status} onValueChange={(v) => handleCollectionChange(order.id, v)}>
                                  <SelectTrigger className="w-full h-9 text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="collected">تم التحصيل</SelectItem>
                                    <SelectItem value="not_collected">لم يتم التحصيل</SelectItem>
                                  </SelectContent>
                                </Select>
                              )}

                              {isPrivateDeliveryRep && order.delivery_address && (
                                <div className="text-xs bg-primary/5 border border-primary/20 rounded px-2 py-1 break-words">
                                  <span className="font-semibold text-primary">العنوان: </span>
                                  {order.delivery_address}
                                </div>
                              )}

                              {order.source_warehouse_id === AGOUZA_WAREHOUSE_ID && (() => {
                                const resv = agouzaResvMap[order.id] ?? 'none';
                                const isShortage = resv === 'none' && order.status !== 'delivered' && order.status !== 'cancelled';
                                let label = 'حجز عجوزة • محجوز';
                                let cls = 'border-purple-400 text-purple-700 bg-purple-50';
                                if (resv === 'committed') { label = 'حجز عجوزة • تم الخصم'; cls = 'border-emerald-400 text-emerald-700 bg-emerald-50'; }
                                else if (resv === 'released') { label = 'حجز عجوزة • تم فك الحجز'; cls = 'border-slate-400 text-slate-700 bg-slate-50'; }
                                else if (resv === 'active') { label = 'حجز عجوزة • محجوز'; cls = 'border-purple-400 text-purple-700 bg-purple-50'; }
                                else if (isShortage) { label = '⚠ عجز مخزون العجوزة'; cls = 'border-red-500 text-red-700 bg-red-50 font-semibold'; }
                                else { label = 'حجز عجوزة • —'; cls = 'border-slate-300 text-slate-600 bg-slate-50'; }
                                return (
                                  <div className="text-[11px]">
                                    <Badge variant="outline" className={`text-[10px] ${cls}`}>{label}</Badge>
                                  </div>
                                );
                              })()}

                              {/* إجراءات إضافية */}
                              <div className="flex items-center flex-wrap gap-1 pt-1 border-t">
                                {isPrivateDeliveryRep && order.status !== 'delivered' && order.status !== 'cancelled' && !approvedEditOrderIds.has(order.id) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    disabled={pendingEditOrderIds.has(order.id)}
                                    onClick={() => requestEditPermission(order)}
                                    title={pendingEditOrderIds.has(order.id) ? 'بانتظار موافقة مدير المبيعات' : 'طلب إذن تعديل من مدير المبيعات'}
                                  >
                                    <KeyRound className={`w-4 h-4 ${pendingEditOrderIds.has(order.id) ? 'text-warning' : 'text-primary'}`} />
                                  </Button>
                                )}
                                {canEditThisOrder(order) && (
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingOrder(order)} title="تعديل الطلب">
                                    <Pencil className="w-4 h-4" />
                                  </Button>
                                )}
                                {canEditThisOrder(order) && (
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditAddressOrder(order)} title="تعديل العنوان ومخزن الاستلام">
                                    <MapPin className="w-4 h-4 text-primary" />
                                  </Button>
                                )}
                                {canEditThisOrder(order) && (
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAddOfferOrder(order)} title="إضافة بوكس / عرض">
                                    <PackagePlus className="w-4 h-4 text-primary" />
                                  </Button>
                                )}
                                {order.status !== 'delivered' && order.status !== 'cancelled' && order.items.length > 0 && !isPrivateDeliveryRep && (
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSwapOfferOrder(order)} title="استبدال العرض">
                                    <PackageOpen className="w-4 h-4 text-primary" />
                                  </Button>
                                )}
                                {canReassignOwner && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 gap-1 text-xs text-purple-700 hover:text-purple-800 hover:bg-purple-50"
                                    onClick={() => setReassignOrder(order)}
                                    title="نقل الأوردر لمسوقة أخرى"
                                  >
                                    <UserCog className="w-4 h-4" />
                                    تغيير المسؤولة
                                  </Button>
                                )}
                                {canDeleteOrders && (
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>حذف الطلب {order.order_number}؟</AlertDialogTitle>
                                        <AlertDialogDescription>سيتم حذف الطلب وجميع أصنافه نهائيًا. لا يمكن التراجع عن هذا الإجراء.</AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDeleteOrder(order.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">حذف</AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                    {pendingReviews.byOrder.get(order.id) && (
                      <ZodexDeliveryReviewPanel
                        reviews={pendingReviews.byOrder.get(order.id)!}
                        orderStatus={order.status}
                        collectionStatus={order.collection_status}
                        canConfirm={canConfirmDeliveryReviews}
                        onConfirmed={() => { void handleDeliveryReviewConfirmed(order.id); }}
                      />
                    )}
                    {canViewOrderHistory && historyOpenIds.has(order.id) && (
                      <OrderHistoryPanel
                        orderId={order.id}
                        orderNumber={order.order_number}
                        createdAt={order.created_at}
                        createdByName={order.moderator_name || null}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>



          {/* Desktop table stays CSS-hidden. On mobile it is not mounted at all. */}
          {!isMobile && (
          <div className="hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-green-100 hover:bg-green-100 dark:bg-green-800/40 dark:hover:bg-green-800/40 [&_th]:text-green-900 dark:[&_th]:text-green-100 [&_th]:font-semibold">
                <TableHead className="text-right w-10">مراجعة</TableHead>
                <TableHead className="text-right">رقم الطلب</TableHead>
                <TableHead className="text-right">العميل</TableHead>
                <TableHead className="text-right">رقم الهاتف</TableHead>
                <TableHead className="text-right">الموديريتور</TableHead>
                <TableHead className="text-right">المنتجات</TableHead>
                <TableHead className="text-right">العرض</TableHead>
                <TableHead className="text-right">الإجمالي</TableHead>
                <TableHead className="text-right">طريقة الدفع</TableHead>
                <TableHead className="text-right">حالة الدفع</TableHead>
                <TableHead className="text-right">الحالة</TableHead>
                <TableHead className="text-right">التحصيل</TableHead>
                <TableHead className="text-right">طريقة التحصيل</TableHead>
                <TableHead className="text-right">التاريخ</TableHead>
                <TableHead className="text-right">التوقيت</TableHead>
                <TableHead className="text-right">تاريخ التسليم</TableHead>
                <TableHead className="text-right">مدة التسليم</TableHead>
                {isPrivateDeliveryRep && <TableHead className="text-right">العنوان</TableHead>}
                <TableHead className="text-right">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isPrivateDeliveryRep ? 18 : 17} className="text-center py-8 text-muted-foreground">
                    لا توجد طلبات
                  </TableCell>
                </TableRow>

              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.id} className="table-row-hover">
                    <TableCell className="w-10">
                      <Checkbox
                        checked={reviewedIds.has(order.id)}
                        onCheckedChange={(v) => toggleReviewed(order.id, v === true)}
                        aria-label="تمت المراجعة"
                      />
                    </TableCell>
                    <TableCell className="font-mono font-semibold">
                      <button
                        type="button"
                        onClick={() => openMixedDialog(order.id)}
                        className="text-primary hover:underline focus:outline-none"
                        title="ضبط التحصيل"
                      >
                        {order.order_number}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openMixedDialog(order.id)}
                          className="text-right hover:underline focus:outline-none"
                          title="ضبط التحصيل"
                        >
                          {order.customer_name}
                        </button>
                        {canEditCustomerFor(order) && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setEditCustomerOrder(order); }}
                            className="text-muted-foreground hover:text-primary p-0.5"
                            title="تعديل بيانات العميل"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        {canEditThisOrder(order) && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setEditAddressOrder(order); }}
                            className="text-muted-foreground hover:text-primary p-0.5"
                            title="تعديل طريقة التسليم والعنوان"
                          >
                            <MapPin className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="font-mono text-sm" dir="ltr">
                      {order.customer_phone ? (
                        <div className="space-y-1">
                          <PhoneWithCopy phone={order.customer_phone} className="text-sm" />
                          {order.customer_phone2 && order.customer_phone2 !== order.customer_phone && (
                            <PhoneWithCopy phone={order.customer_phone2} className="text-xs text-muted-foreground" />
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {canReassignOwner ? (
                        <button type="button" onClick={(e) => { e.stopPropagation(); setReassignOrder(order); }} title="اضغط لتغيير المسؤولة عن الأوردر">
                          <Badge className="cursor-pointer bg-orange-500 hover:bg-orange-600 text-white border-orange-600">{order.moderator_name}</Badge>
                        </button>
                      ) : (
                        <Badge variant="secondary">{order.moderator_name}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <span className="text-sm whitespace-normal break-words">
                        {order.items.length === 0
                          ? '-'
                          : summarizeOrderItems(order.items as any)
                              .map((it) => {
                                const cleaned = it.product_name
                                  .replace(/\s*\(عرض\)\s*/g, ' ')
                                  .replace(/(^|\s)نعام(?=\s|$)/g, '$1')
                                  .replace(/\s+/g, ' ')
                                  .trim();
                                const cleanName = cleaned || it.product_name;
                                return `${formatItemQty(it.quantity, it.unit || undefined)} ${cleanName}`;
                              })

                              .join(' + ')}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[160px]">
                      {(() => {
                        const offers = (order.offer_instances || []).length > 0
                          ? (order.offer_instances || []).map((entry) => `${entry.offer_name}${entry.quantity > 1 ? ` × ${entry.quantity}` : ''}`)
                          : Array.from(
                              new Set(
                                order.items
                                  .map((it) =>
                                    it.offer_name ||
                                    (/(عرض)/.test(it.product_name) ? 'عرض' : null)
                                  )
                                  .filter(Boolean) as string[]
                              )
                            );
                        return offers.length === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {offers.map((name) => (
                              <Badge key={name} variant="secondary" className="text-xs">
                                {name}
                              </Badge>
                            ))}
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="font-bold">
                      <div className="flex flex-col items-end text-right">
                        <span>{order.total.toLocaleString("en-US")} ج.م</span>
                        {orderHasOffer(order) && (
                          <span className="text-[10px] font-normal text-muted-foreground whitespace-nowrap" dir="rtl">
                            {formatOfferTotalsLine(order.subtotal, order.delivery_fee)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {paymentLabels[order.payment_method] || order.payment_method}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          order.payment_status === "paid"
                            ? "bg-success text-success-foreground"
                            : order.payment_status === "failed"
                            ? "bg-destructive text-destructive-foreground"
                            : "bg-warning text-warning-foreground"
                        }
                      >
                        {paymentStatusLabels[order.payment_status] || order.payment_status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1.5">
                        {isSalesModerator ? (
                          <Badge className={`${statusColors[order.status]} flex items-center gap-1 w-fit`}>
                            {getStatusIcon(order.status)}
                            {statusLabels[order.status]}
                          </Badge>
                        ) : (
                          <Select
                            value={order.status}
                            onValueChange={(value: OrderStatus) =>
                              handleStatusChange(order.id, value)
                            }
                          >
                            <SelectTrigger className="w-36">
                              <Badge className={`${statusColors[order.status]} flex items-center gap-1`}>
                                {getStatusIcon(order.status)}
                                {statusLabels[order.status]}
                              </Badge>
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(statusLabels)
                                .filter(([value]) => value === order.status || value === 'pending' || value === 'cancelled' || (value === 'delivered' && canMarkDelivered))
                                .map(([value, label]) => (
                                  <SelectItem key={value} value={value}>
                                    {value === 'pending' && isPrivateDeliveryRep ? 'مؤجل' : label}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        )}
                        <CocgoOrderBadges b={cocgoBadges[order.id]} />
                        {/* حالة التحديث — علامة آخر زر تحديث تم استخدامه (عرض فقط). */}
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-muted-foreground">آخر تحديث:</span>
                          {order.update_status_marker ? (
                            <Badge
                              className={`text-[10px] border px-1.5 py-0 ${getUpdateMarkerMeta(order.update_status_marker).className}`}
                              title={order.update_status_updated_at ? new Date(order.update_status_updated_at).toLocaleString('ar-EG') : undefined}
                            >
                              {getUpdateMarkerMeta(order.update_status_marker).label}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground border-muted px-1.5 py-0">
                              لم يتم التحديث
                            </Badge>
                          )}
                        </div>
                        {order.update_status_updated_at && (
                          <div className="text-[10px] text-muted-foreground">
                            تم التغيير: {formatDateTime(order.update_status_updated_at)}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {isAccountant ? (
                        <Select
                          value={order.collection_status}
                          onValueChange={(v) => handleCollectionChange(order.id, v)}
                        >
                          <SelectTrigger className="w-36">
                            <Badge
                              className={
                                order.collection_status === 'collected'
                                  ? 'bg-success text-success-foreground'
                                  : 'bg-warning text-warning-foreground'
                              }
                            >
                              {order.collection_status === 'collected' ? 'تم التحصيل' : 'لم يتم التحصيل'}
                            </Badge>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="collected">تم التحصيل</SelectItem>
                            <SelectItem value="not_collected">لم يتم التحصيل</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge
                          className={
                            order.collection_status === 'collected'
                              ? 'bg-success text-success-foreground'
                              : 'bg-warning text-warning-foreground'
                          }
                        >
                          {order.collection_status === 'collected' ? 'تم التحصيل' : 'لم يتم التحصيل'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 min-w-[170px]">
                        {canSetCollectionMethod ? (
                          <Select
                            value={order.collection_method ?? '__unset__'}
                            onValueChange={(v) => updateCollectionMethod(order.id, v as CollectionMethod)}
                          >
                            <SelectTrigger className="w-full h-8 px-2">
                              {order.collection_method ? (
                                <Badge className={`text-[11px] border ${getCollectionMethodMeta(order.collection_method).className}`}>
                                  {getCollectionMethodMeta(order.collection_method).short}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[11px] text-muted-foreground border-muted">
                                  لم يحدد التحصيل
                                </Badge>
                              )}
                            </SelectTrigger>
                            <SelectContent>
                              {(Object.keys(collectionMethodMeta) as CollectionMethod[]).map((k) => (
                                <SelectItem key={k} value={k}>{getCollectionMethodMeta(k).label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          order.collection_method ? (
                            <Badge className={`text-[11px] border ${getCollectionMethodMeta(order.collection_method).className}`}>
                              {getCollectionMethodMeta(order.collection_method).short}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[11px] text-muted-foreground border-muted">
                              يحتاج مراجعة تحصيل
                            </Badge>
                          )
                        )}
                        {canSetCollectionMethod && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 w-full text-[11px] gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            onClick={() => openMixedDialog(order.id)}
                            title="فتح شاشة ضبط التحصيل (فودافون كاش / إنستا / كاش)"
                          >
                            <Wallet className="w-3 h-3" />
                            ضبط التحصيل
                          </Button>
                        )}
                        <span className="text-[11px] text-muted-foreground">
                          {order.collection_method === 'cash_courier'
                            ? <>مطلوب: <span className="font-bold text-emerald-700">{Number(order.courier_cash_due || order.total).toLocaleString()} ج</span></>
                            : order.collection_method === 'mixed_payment'
                              ? <span className="flex flex-col leading-tight">
                                  <span className="font-bold text-emerald-700">نقدي: {Number(order.courier_cash_due || 0).toLocaleString()}</span>
                                  {Number(order.vodafone_cash_amount || 0) > 0 && <span className="text-rose-700">📱 {Number(order.vodafone_cash_amount).toLocaleString()}</span>}
                                  {Number(order.instapay_amount || 0) > 0 && <span className="text-indigo-700">💳 {Number(order.instapay_amount).toLocaleString()}</span>}
                                  {Number(order.bank_transfer_amount || 0) > 0 && <span className="text-blue-700">🏦 {Number(order.bank_transfer_amount).toLocaleString()}</span>}
                                  {Number(order.other_amount || 0) > 0 && <span className="text-zinc-700">💠 {Number(order.other_amount).toLocaleString()}</span>}
                                  {Number(order.free_amount || 0) > 0 && <span className="text-slate-600">🎁 {Number(order.free_amount).toLocaleString()}</span>}
                                </span>
                              : order.collection_method
                                ? <>مطلوب من المندوب: <span className="font-bold">0 ج</span></>
                                : <span className="italic">لم يحدد التحصيل</span>}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-muted-foreground">
                      {formatDate(order.created_at)}
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono">
                      {new Date(order.created_at).toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {order.delivered_at
                        ? formatDate(order.delivered_at)
                        : '-'}
                    </TableCell>
                    <TableCell>
                      {order.delivered_at ? (
                        <Badge variant="secondary">
                          {Math.max(
                            0,
                            Math.ceil(
                              (new Date(order.delivered_at).getTime() - new Date(order.created_at).getTime()) /
                                (1000 * 60 * 60 * 24)
                            )
                          )}{' '}
                          يوم
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    {isPrivateDeliveryRep && (
                      <TableCell className="max-w-[240px]">
                        <div className="text-xs whitespace-normal break-words">
                          {order.governorate && (
                            <div className="flex items-center gap-1 text-muted-foreground mb-1">
                              <MapPin className="w-3 h-3" /> {order.governorate}
                            </div>
                          )}
                          <span>{order.delivery_address || '-'}</span>
                        </div>
                      </TableCell>
                    )}
                    <TableCell>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          asChild
                        >
                          <Link to={`/orders/${order.id}`}>
                            <Eye className="w-4 h-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handlePrintOrder(order)}
                          title="طباعة الطلب"
                        >
                          <Printer className="w-4 h-4 text-primary" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openMixedDialog(order.id)}
                          title="تعديل / ضبط تحصيل الأوردر"
                        >
                          <Wallet className="w-4 h-4 text-emerald-600" />
                        </Button>
                        {isPrivateDeliveryRep &&
                          order.status !== 'delivered' &&
                          order.status !== 'cancelled' &&
                          !approvedEditOrderIds.has(order.id) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={pendingEditOrderIds.has(order.id)}
                              onClick={() => requestEditPermission(order)}
                              title={pendingEditOrderIds.has(order.id) ? 'بانتظار موافقة مدير المبيعات' : 'طلب إذن تعديل من مدير المبيعات'}
                            >
                              <KeyRound className={`w-4 h-4 ${pendingEditOrderIds.has(order.id) ? 'text-warning' : 'text-primary'}`} />
                            </Button>
                          )}
                        {canEditThisOrder(order) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditingOrder(order)}
                            title="تعديل الطلب"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        )}
                        {canEditThisOrder(order) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditAddressOrder(order)}
                            title="تعديل طريقة التسليم والعنوان"
                          >
                            <MapPin className="w-4 h-4 text-primary" />
                          </Button>
                        )}
                        {canEditThisOrder(order) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setAddOfferOrder(order)}
                            title="إضافة بوكس / عرض"
                          >
                            <PackagePlus className="w-4 h-4 text-primary" />
                          </Button>
                        )}
                        {order.status !== 'delivered' && order.status !== 'cancelled' &&
                          order.items.length > 0 && !isPrivateDeliveryRep && (

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSwapOfferOrder(order)}
                              title="استبدال العرض"
                            >
                              <PackageOpen className="w-4 h-4 text-primary" />
                            </Button>
                          )}
                        {canDeleteOrders && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>حذف الطلب {order.order_number}؟</AlertDialogTitle>
                                <AlertDialogDescription>
                                  سيتم حذف الطلب وجميع أصنافه نهائيًا. لا يمكن التراجع عن هذا الإجراء.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteOrder(order.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                  حذف
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
          )}
          {hasMorePages && !appliedSearch && (
            <div className="flex justify-center py-3">
              <Button
                variant="outline"
                onClick={loadMoreOrders}
                disabled={loadingMore}
              >
                {loadingMore ? 'جارٍ التحميل...' : 'تحميل المزيد من الطلبات'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>


      {/* Order Details Dialog */}
      <Dialog
        open={!!selectedOrder}
        onOpenChange={() => setSelectedOrder(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col overflow-hidden p-0 gap-0">
          <DialogHeader className="px-6 pt-6 pb-3 border-b shrink-0">
            <DialogTitle>تفاصيل الطلب {selectedOrder?.order_number}</DialogTitle>
            {selectedOrder?.shipping_bill_no ? (
              <p className="text-sm text-muted-foreground">رقم البوليصة: <span className="font-mono text-foreground" dir="ltr">{selectedOrder.shipping_bill_no}</span></p>
            ) : null}
          </DialogHeader>
          {selectedOrder && (
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">العميل</p>
                  <div className="flex items-center gap-1 flex-wrap">
                    <p className="font-semibold">{selectedOrder.customer_name}</p>
                    {canEditCustomerFor(selectedOrder) && (
                      <button
                        type="button"
                        onClick={() => setEditCustomerOrder(selectedOrder)}
                        className="text-muted-foreground hover:text-primary p-0.5"
                        title="تعديل بيانات العميل"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {selectedOrder.customer_phone && (
                    <div className="space-y-1">
                      <PhoneWithCopy phone={selectedOrder.customer_phone} className="text-xs text-primary" />
                      {selectedOrder.customer_phone2 && selectedOrder.customer_phone2 !== selectedOrder.customer_phone && (
                        <PhoneWithCopy phone={selectedOrder.customer_phone2} className="text-xs text-muted-foreground" />
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">التاريخ</p>
                  <p className="font-semibold">{formatDate(selectedOrder.created_at)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">الحالة</p>
                  <Badge className={`${statusColors[selectedOrder.status]} flex items-center gap-1 text-xs w-fit`}>
                    {getStatusIcon(selectedOrder.status)}
                    {statusLabels[selectedOrder.status]}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">طريقة الدفع</p>
                  <p className="font-semibold text-sm">{paymentLabels[selectedOrder.payment_method] || selectedOrder.payment_method}</p>
                </div>
                <div className="col-span-2">
                  <div className="flex items-center gap-1">
                    <p className="text-sm text-muted-foreground">المحافظة / عنوان التوصيل</p>
                    {canEditThisOrder(selectedOrder) && (
                      <button
                        type="button"
                        onClick={() => setEditAddressOrder(selectedOrder)}
                        className="text-muted-foreground hover:text-primary p-0.5"
                        title="تعديل طريقة التسليم والعنوان"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="font-semibold text-sm">
                    {selectedOrder.governorate ? `${selectedOrder.governorate} — ` : ''}
                    {selectedOrder.delivery_address || 'غير محدد'}
                  </p>
                </div>
                {selectedOrder.notes && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">ملاحظات</p>
                    <p className="text-sm bg-muted/50 border rounded p-2">{selectedOrder.notes}</p>
                  </div>
                )}
              </div>


              <div>
                <p className="text-sm text-muted-foreground mb-3">المنتجات</p>
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="text-right">المنتج</TableHead>
                        <TableHead className="text-center">الكمية</TableHead>
                        <TableHead className="text-center">الوحدة</TableHead>
                        <TableHead className="text-center">سعر الوحدة</TableHead>
                        <TableHead className="text-left">الإجمالي</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedOrder.items.map((item) => {
                        const qty = Number(item.quantity) || 0;
                        const lineTotal = Number(item.total_price) || 0;
                        const rawUnit = Number(item.unit_price) || 0;
                        const unit = rawUnit > 0
                          ? rawUnit
                          : (qty > 0 && lineTotal > 0 ? lineTotal / qty : 0);
                        const noPrice = unit === 0 && lineTotal === 0;
                        const isGift = (item as any).is_gift === true;
                        const unitLabel = (item as any).is_half_kg ? 'كجم' : ((item as any).unit || 'قطعة');
                        return (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium text-right">
                              {item.product_name}
                              {(item as any).is_half_kg && (
                                <span className="mr-2 text-[10px] px-2 py-0.5 rounded bg-secondary text-secondary-foreground">نصف كيلو</span>
                              )}
                              {isGift && (
                                <span className="mr-2 text-[10px] px-2 py-0.5 rounded bg-pink-100 text-pink-700 border border-pink-200">🎁 هدية</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">{qty.toLocaleString()}</TableCell>
                            <TableCell className="text-center text-xs text-muted-foreground">{unitLabel}</TableCell>
                            <TableCell className="text-center">
                              {noPrice
                                ? <span className="text-muted-foreground text-xs">غير محسوب</span>
                                : `${unit.toLocaleString(undefined,{maximumFractionDigits:2})} ج.م`}
                            </TableCell>
                            <TableCell className="text-left font-bold">
                              {noPrice
                                ? <span className="text-muted-foreground text-xs">—</span>
                                : `${lineTotal.toLocaleString()} ج.م`}
                            </TableCell>
                          </TableRow>
                        );
                      })}

                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    إجمالي المنتجات
                    <span
                      title="قيمة المنتجات فقط (subtotal) — كما في عمود «قيمة الاوردر بدون شحن» في ملف Excel."
                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-muted text-[10px] cursor-help"
                    >؟</span>
                  </span>
                  <span>{selectedOrder.subtotal.toLocaleString()} ج.م</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">رسوم التوصيل</span>
                  <span>{selectedOrder.delivery_fee.toLocaleString()} ج.م</span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>الخصم</span>
                    <span>- {selectedOrder.discount.toLocaleString()} ج.م</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-lg font-semibold">إجمالي الأوردر</span>
                  <span className="text-2xl font-bold text-primary">
                    {selectedOrder.total.toLocaleString()} ج.م
                  </span>
                </div>
                {(() => {
                  const diff = Number(selectedOrder.total) - (Number(selectedOrder.subtotal) + Number(selectedOrder.delivery_fee) - Number(selectedOrder.discount||0));
                  if (Math.abs(diff) > 0.01) {
                    return (
                      <div className="text-[11px] text-amber-600 bg-amber-50 border border-amber-200 rounded p-2">
                        ملاحظة: يوجد فرق قدره {diff.toLocaleString()} ج.م بين مجموع (منتجات + شحن − خصم) وإجمالي الأوردر المُخزَّن.
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* تفاصيل التحصيل */}
              {selectedOrder.collection_method && (
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold">تفاصيل التحصيل</p>
                    <Badge className={`text-[11px] border ${getCollectionMethodMeta(selectedOrder.collection_method).className}`}>
                      {getCollectionMethodMeta(selectedOrder.collection_method).label}
                    </Badge>
                  </div>
                  <div className="rounded-lg bg-muted/40 border p-3 space-y-1.5 text-sm">
                    {Number(selectedOrder.courier_cash_due || 0) > 0 && (
                      <div className="flex justify-between"><span>نقدي مع المندوب</span><span className="font-semibold">{Number(selectedOrder.courier_cash_due).toLocaleString()} ج.م</span></div>
                    )}
                    {Number(selectedOrder.vodafone_cash_amount || 0) > 0 && (
                      <div className="flex justify-between"><span>📱 فودافون كاش</span><span className="font-semibold">{Number(selectedOrder.vodafone_cash_amount).toLocaleString()} ج.م</span></div>
                    )}
                    {Number((selectedOrder as any).instapay_amount || 0) > 0 && (
                      <div className="flex justify-between"><span>إنستاباي</span><span className="font-semibold">{Number((selectedOrder as any).instapay_amount).toLocaleString()} ج.م</span></div>
                    )}
                    {Number((selectedOrder as any).bank_transfer_amount || 0) > 0 && (
                      <div className="flex justify-between"><span>تحويل بنكي</span><span className="font-semibold">{Number((selectedOrder as any).bank_transfer_amount).toLocaleString()} ج.م</span></div>
                    )}
                    {Number((selectedOrder as any).other_amount || 0) > 0 && (
                      <div className="flex justify-between"><span>أخرى</span><span className="font-semibold">{Number((selectedOrder as any).other_amount).toLocaleString()} ج.م</span></div>
                    )}
                    {Number((selectedOrder as any).free_amount || 0) > 0 && (
                      <div className="flex justify-between text-pink-600"><span>مجاني</span><span className="font-semibold">{Number((selectedOrder as any).free_amount).toLocaleString()} ج.م</span></div>
                    )}
                    {(selectedOrder as any).transfer_reference && (
                      <div className="flex justify-between border-t pt-1.5 text-xs"><span className="text-muted-foreground">رقم المرجع</span><span>{(selectedOrder as any).transfer_reference}</span></div>
                    )}
                    {(selectedOrder as any).collection_note && (
                      <div className="border-t pt-1.5 text-xs text-muted-foreground">📝 {(selectedOrder as any).collection_note}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {selectedOrder && (
            <div className="border-t px-6 py-3 flex items-center justify-between gap-2 shrink-0 bg-background">
              {canSetCollectionMethod ? (
                <Button
                  variant="default"
                  onClick={() => { const id = selectedOrder.id; setSelectedOrder(null); openMixedDialog(id); }}
                  className="gap-2"
                >
                  <Wallet className="w-4 h-4" />
                  ضبط التحصيل
                </Button>
              ) : <span />}
              <Button variant="outline" onClick={() => setSelectedOrder(null)}>إغلاق</Button>
            </div>
          )}

        </DialogContent>
      </Dialog>


      {/* توزيع مبالغ التحصيل المختلط */}
      <Dialog
        open={!!mixedDlgOrderId}
        onOpenChange={(open) => { if (!open) { setMixedDlgOrderId(null); setMixedDlgOrderSnap(null); } }}
      >

        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle>🧩 توزيع التحصيل المختلط</DialogTitle>
          </DialogHeader>
          {(() => {
            const t = orders.find((o) => o.id === mixedDlgOrderId) ?? mixedDlgOrderSnap;
            if (!t) return null;


            const cash = Number(mixedCash) || 0;
            const vod = Number(mixedVod) || 0;
            const insta = Number(mixedInsta) || 0;
            const bank = Number(mixedBank) || 0;
            const other = Number(mixedOther) || 0;
            const free = Number(mixedFree) || 0;
            const deposit = Number(mixedDeposit) || 0;
            const sum = cash + vod + insta + bank + other + free + deposit;

            const totalVal = Number(t.total || 0);
            const diff = totalVal - sum;
            const hasNegative = [cash, vod, insta, bank, other, free, deposit].some((v) => v < 0);
            const ok = !hasNegative && Math.abs(diff) <= 0.01;
            return (
              <div className="space-y-3">
                <div className="rounded-md border bg-muted/40 p-3 text-sm flex justify-between">
                  <span className="text-muted-foreground">إجمالي قيمة الأوردر</span>
                  <span className="font-bold">{totalVal.toLocaleString()} ج</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">💵 كاش مع المندوب</label>
                    <Input type="number" min={0} step="0.01" value={mixedCash} onChange={(e) => { setMixedCashManual(true); setMixedCash(e.target.value); }} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">📱 Vodafone Cash</label>
                    <Input type="number" min={0} step="0.01" value={mixedVod} onChange={(e) => changeMixedField('vod', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">💳 InstaPay</label>
                    <Input type="number" min={0} step="0.01" value={mixedInsta} onChange={(e) => changeMixedField('insta', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">🏦 تحويل بنكي</label>
                    <Input type="number" min={0} step="0.01" value={mixedBank} onChange={(e) => changeMixedField('bank', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">💠 أخرى</label>
                    <Input type="number" min={0} step="0.01" value={mixedOther} onChange={(e) => changeMixedField('other', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">🎁 مجاني / معفى</label>
                    <Input type="number" min={0} step="0.01" value={mixedFree} onChange={(e) => changeMixedField('free', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-amber-700 font-semibold block mb-1">🪙 عربون محوّل مقدماً</label>
                    <Input type="number" min={0} step="0.01" value={mixedDeposit} onChange={(e) => changeMixedField('deposit', e.target.value)} placeholder="0" className="border-amber-300 focus-visible:ring-amber-400" disabled={mixedStoredLoading} />
                    {mixedStoredLoading && (
                      <p className="text-xs text-muted-foreground mt-1" data-testid="mixed-stored-loading">جاري تحميل العربون وبيانات التحصيل المحفوظة…</p>
                    )}
                    {!mixedStoredLoading && !mixedStoredReady && (
                      <p role="alert" className="text-xs text-destructive mt-1" data-testid="mixed-stored-load-error">تعذّر تحميل العربون المحفوظ، لذلك الحفظ متوقف. اقفل النافذة وافتحها مرة أخرى.</p>
                    )}
                    {mixedStoredReady && Number(mixedDeposit) > 0 && mixedStoredDepositMethod && (
                      <p className="text-xs text-amber-700 mt-1" data-testid="mixed-stored-deposit-method">
                        طريقة دفع العربون المسجّلة: {({ vodafone_cash: 'فودافون كاش', instapay: 'إنستاباي', bank_transfer: 'تحويل بنكي', cash_office: 'نقدي في الشركة', other: 'أخرى' } as Record<string, string>)[mixedStoredDepositMethod] ?? mixedStoredDepositMethod}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-muted-foreground block mb-1">🔖 رقم مرجع التحويل (اختياري)</label>
                  <Input value={mixedRef} onChange={(e) => changeMixedField('ref', e.target.value)} placeholder="رقم عملية / رقم مرجع البنك" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">ملاحظات التحصيل</label>
                  <Input value={mixedNote} onChange={(e) => changeMixedField('note', e.target.value)} placeholder="اختياري" />
                </div>
                <div className={`rounded-md border p-3 text-sm flex justify-between ${ok ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'}`}>
                  <span>المجموع: <b>{sum.toLocaleString()}</b> ج</span>
                  <span>{ok ? '✓ مطابق' : `فرق: ${diff.toLocaleString()} ج`}</span>
                </div>
                {!ok && (
                  <p role="alert" className="text-sm text-destructive" data-testid="mixed-distribution-disabled-reason">
                    {cash < 0 && !mixedCashManual
                      ? 'لا يمكن حفظ التوزيع: مجموع باقي الخانات أكبر من إجمالي الطلب بمقدار ' + Math.abs(cash).toLocaleString() + ' ج. قلّل العربون أو أحد المبالغ الأخرى.'
                      : hasNegative
                        ? 'لا يمكن حفظ التوزيع: لا يمكن إدخال مبالغ سالبة. عدّل المبالغ السالبة.'
                        : 'لا يمكن حفظ التوزيع: مجموع مبالغ التحصيل ' + (diff > 0 ? 'أقل من' : 'أكبر من') + ' إجمالي الطلب بمقدار ' +
                          (Math.round(Math.abs(diff) * 100) / 100).toLocaleString() + ' ج. ' +
                          (mixedCashManual
                            ? 'عدّلت الكاش مع المندوب يدوياً؛ عدّله أو عدّل باقي الخانات ليساوي المجموع إجمالي الطلب.'
                            : 'عدّل العربون أو أحد مبالغ التحصيل أو الكاش مع المندوب ليساوي المجموع إجمالي الطلب.')}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setMixedDlgOrderId(null)}>إلغاء</Button>
                  <Button onClick={saveMixedBreakdown} disabled={!ok || !mixedStoredReady}>حفظ التوزيع</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>


      {/* اختيار طريقة التحصيل قبل تأكيد التسليم — لا يمس منطق التسليم/المخزون/المالية */}
      <AlertDialog
        open={!!pendingDeliveryOrderId}
        onOpenChange={(open) => { if (!open) setPendingDeliveryOrderId(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>طريقة التحصيل</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-right">
                <p className="text-sm">اختر طريقة التحصيل قبل تأكيد التسليم:</p>
                <div className="grid gap-2">
                  {(Object.keys(collectionMethodMeta) as CollectionMethod[]).map((k) => (
                    <label
                      key={k}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 cursor-pointer transition ${pendingDeliveryMethod === k ? 'border-primary bg-primary/5' : 'border-muted hover:bg-muted/40'}`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="pendingDeliveryMethod"
                          checked={pendingDeliveryMethod === k}
                          onChange={() => setPendingDeliveryMethod(k)}
                        />
                        <span className="text-sm">{getCollectionMethodMeta(k).label}</span>
                      </span>
                      <Badge className={`text-[11px] border ${getCollectionMethodMeta(k).className}`}>
                        {getCollectionMethodMeta(k).short}
                      </Badge>
                    </label>
                  ))}
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const id = pendingDeliveryOrderId;
                const method = pendingDeliveryMethod;
                setPendingDeliveryOrderId(null);
                if (!id) return;
                // للتحصيل المختلط: افتح نافذة توزيع المبالغ أولًا، ولا تُغيّر الحالة حتى الحفظ.
                if (method === 'mixed_payment') {
                  setDeliverAfterMixedSave(true);
                  openMixedDialog(id);
                  return;
                }
                await updateCollectionMethod(id, method);
                await handleStatusChange(id, 'delivered');
              }}
            >
              حفظ ومتابعة التسليم
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!collectionMismatch} onOpenChange={(open) => { if (!open) setCollectionMismatch(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive flex items-center gap-2">
              ⚠️ اختلاف في قيمة التحصيل
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-right">
                <p>
                  تم اكتشاف فرق بين قيمة الأوردر وقت التسليم وقيمته الحالية عند التحصيل
                  للطلب رقم <span className="font-bold">{collectionMismatch?.orderNumber}</span>.
                </p>
                {collectionMismatch && (() => {
                  const diff = collectionMismatch.currentTotal - collectionMismatch.deliveredTotal;
                  return (
                    <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">قيمة التسليم:</span>
                        <span className="font-semibold">{collectionMismatch.deliveredTotal.toFixed(2)} ج.م</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">قيمة التحصيل الحالية:</span>
                        <span className="font-semibold">{collectionMismatch.currentTotal.toFixed(2)} ج.م</span>
                      </div>
                      <div className="flex justify-between border-t pt-2">
                        <span className="text-muted-foreground">الفرق:</span>
                        <span className={`font-bold ${diff > 0 ? 'text-success' : 'text-destructive'}`}>
                          {diff > 0 ? '+' : ''}{diff.toFixed(2)} ج.م
                        </span>
                      </div>
                    </div>
                  );
                })()}
                <p className="text-xs text-muted-foreground">
                  سيتم إرسال تنبيه للمحاسب بهذا الفرق عند المتابعة.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!collectionMismatch) return;
                const m = collectionMismatch;
                setCollectionMismatch(null);
                try {
                  await applyCollectionUpdate(m.orderId, 'collected', {
                    orderNumber: m.orderNumber,
                    deliveredTotal: m.deliveredTotal,
                    currentTotal: m.currentTotal,
                  });
                } catch (e) {
                  console.error(e);
                  toast.error('تعذّر تحديث حالة التحصيل');
                }
              }}
            >
              متابعة وتأكيد التحصيل
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {editingOrder && (
        <EditOrderItemsDialog
          open={!!editingOrder}
          onOpenChange={(o) => !o && setEditingOrder(null)}
          orderId={editingOrder.id}
          initialItems={editingOrder.items.map((it) => ({
            id: it.id,
            product_id: it.product_id,
            product_name: it.product_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
            offer_name: it.offer_name ?? null,
            is_half_kg: !!(it as any).is_half_kg,
            is_gift: !!(it as any).is_gift,
          }))}
          initialDiscount={editingOrder.discount}
          initialDeliveryFee={editingOrder.delivery_fee}
          initialExtraCharge={Number(editingOrder.extra_charge || 0)}
          onDepositSaved={() => { void refreshSingleOrder(editingOrder.id); }}
          onSaved={() => {
            const savedId = editingOrder.id;
            setEditingOrder(null);
            void refreshSingleOrder(savedId);
          }}
        />
      )}

      {editAddressOrder && (
        <EditAddressWarehouseDialog
          open={!!editAddressOrder}
          onOpenChange={(o) => !o && setEditAddressOrder(null)}
          orderId={editAddressOrder.id}
          initialAddress={editAddressOrder.delivery_address}
          initialWarehouseId={editAddressOrder.source_warehouse_id}
          initialFulfillmentType={editAddressOrder.fulfillment_type}
          initialShippingCompany={editAddressOrder.shipping_company}
          onSaved={(next) => {
            setOrders((prev) => prev.map((o) => o.id === editAddressOrder.id ? { ...o, ...next } : o));
            setEditAddressOrder(null);
          }}
        />
      )}

      {editCustomerOrder && (
        <EditCustomerInfoDialog
          open={!!editCustomerOrder}
          onOpenChange={(o) => !o && setEditCustomerOrder(null)}
          orderId={editCustomerOrder.id}
          customerId={editCustomerOrder.customer_id}
          initialName={editCustomerOrder.customer_name}
          initialPhone={editCustomerOrder.customer_phone}
          initialAddress={editCustomerOrder.delivery_address}
          onSaved={(next) => {
            const patch: any = { ...next };
            if (patch.governorate === undefined) delete patch.governorate;
            setOrders((prev) => prev.map((o) => o.id === editCustomerOrder.id ? { ...o, ...patch } : o));
            setSelectedOrder((prev: any) => (prev && prev.id === editCustomerOrder.id ? { ...prev, ...patch } : prev));
            setEditCustomerOrder(null);
          }}
        />
      )}

      {manualBillOrder && (
        <ManualWaybillDialog
          open={!!manualBillOrder}
          onOpenChange={(o) => !o && setManualBillOrder(null)}
          order={{
            id: manualBillOrder.id,
            order_number: manualBillOrder.order_number,
            shipping_bill_no: manualBillOrder.shipping_bill_no,
          }}
          onSaved={(next) => {
            setOrders((prev) => prev.map((o) => o.id === manualBillOrder.id ? { ...o, shipping_bill_no: next } : o));
            setSelectedOrder((prev) => prev && prev.id === manualBillOrder.id ? { ...prev, shipping_bill_no: next } : prev);
            setManualBillOrder((prev) => prev ? { ...prev, shipping_bill_no: next } : prev);
          }}
        />
      )}

      {billOrder && (
        <RelinkBillDialog
          open={!!billOrder}
          onOpenChange={(o) => !o && setBillOrder(null)}
          order={{
            id: billOrder.id,
            order_number: billOrder.order_number,
            shipping_bill_no: (billOrder as any).shipping_bill_no,
          }}
          onLinked={() => {
            setBillOrder(null);
            fetchOrders();
          }}
        />
      )}

      {swapOfferOrder && (
        <SwapOfferDialog
          open={!!swapOfferOrder}
          onOpenChange={(o) => !o && setSwapOfferOrder(null)}
          orderId={swapOfferOrder.id}
          currentItems={swapOfferOrder.items.map((it) => ({
            id: it.id,
            product_id: it.product_id,
            product_name: it.product_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
            total_price: it.total_price,
            offer_name: it.offer_name ?? null,
          }))}
          onSaved={() => {
            setSwapOfferOrder(null);
            fetchOrders();
          }}
        />
      )}
      {addOfferOrder && (
        <AddOfferDialog
          open={!!addOfferOrder}
          onOpenChange={(o) => !o && setAddOfferOrder(null)}
          orderId={addOfferOrder.id}
          onSaved={() => {
            setAddOfferOrder(null);
            fetchOrders();
          }}
        />
      )}



      {/* Per-moderator quick access — only for the private delivery rep here
          (filtered to "مندوب خاص"). The general view was moved to /sales-targets. */}
      {!isSalesModerator && isPrivateDeliveryRep && (
        <ModeratorQuickAccessCards privateDeliveryOnly />
      )}

      {/* Popup alert for م. آلاء حامد عند فتح التطبيق إذا كان هناك طلبات بأرقام مكررة */}
      <Dialog open={showDupAlert} onOpenChange={(v) => { if (!v) acknowledgeDupAlert(); }}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              تنبيه: طلبات بأرقام هواتف مكررة
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              تم رصد {dupAlertOrders.length} طلب لعملاء سبق تسجيل طلب لهم بنفس رقم الهاتف.
              برجاء المراجعة لتجنب التكرار.
            </p>
            <div className="max-h-64 overflow-auto space-y-2">
              {dupAlertOrders.map((o) => (
                <div key={o.id} className="border border-red-300 bg-red-50 dark:bg-red-950/40 rounded-md p-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs">{o.order_number}</span>
                    <span className="font-bold text-red-700 dark:text-red-200">{o.customer_name}</span>
                  </div>
                  {o.customer_phone && (
                    <div className="text-xs font-mono text-muted-foreground" dir="ltr">{o.customer_phone}</div>
                  )}
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={acknowledgeDupAlert}>
              فهمت، سأراجع الطلبات
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {canQuickDeliver && (
      <QuickDeliveryDialog
        open={quickDeliveryOpen}
        onOpenChange={setQuickDeliveryOpen}
        orders={orders as any}
        statusLabels={statusLabels}
        canMarkDelivered={canQuickDeliver}
        onUpdateStatus={async (id, status) => {
          await handleStatusChange(id, status);
        }}
      />
      )}

      {(isSalesModerator || canExportExcel) && user?.id && modDailyReportOpen && (
        <Suspense fallback={null}>
          <ModeratorDailyReportDialog
            open={modDailyReportOpen}
            onOpenChange={setModDailyReportOpen}
            orders={orders as any}
            userId={user.id}
            moderatorName={profile?.full_name || "المسوقة"}
            canViewAll={!isSalesModerator && canExportExcel}
          />
        </Suspense>
      )}



      {canBulkSendZodex && zodexBulkOpen && (
        <Suspense fallback={null}>
          <ZodexBulkSendDialog
            open={zodexBulkOpen}
            onOpenChange={setZodexBulkOpen}
            orders={filteredOrders as any}
            onSent={() => { fetchOrders(); }}
          />
        </Suspense>
      )}

      {reassignOrder && (
        <ReassignOwnerDialog
          open={!!reassignOrder}
          onOpenChange={(v) => { if (!v) setReassignOrder(null); }}
          orderId={reassignOrder.id}
          orderNumber={reassignOrder.order_number}
          currentOwnerId={reassignOrder.created_by}
          currentOwnerName={reassignOrder.moderator_name}
          onDone={() => { setReassignOrder(null); fetchOrders(); }}
        />
      )}
    </DashboardLayout>
  );
};

export default Orders;
