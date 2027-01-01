import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { AI_REPORTS_PATH, AI_REPORTS_ROLES } from "@/config/aiReports";
import { WEBSITE_ORDERS_PATH, WEBSITE_ORDERS_ROLES } from "@/config/websiteOrders";
import { B2B_QUOTES_PATH, B2B_QUOTES_VIEW_ROLES } from "@/config/b2bQuotes";
import { WEBSITE_PRODUCTS_PATH, WEBSITE_PRODUCTS_ROLES } from "@/config/websiteProducts";
import {
  COSTS_AND_MARGINS_PATH,
  COSTS_AND_MARGINS_ROLES,
  type CostsAndMarginsTabId,
} from "@/config/costsAndMargins";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTransition from "@/components/layout/PageTransition";
import RoleLanding from "@/components/RoleLanding";
import ViewOnlySection from "@/components/ViewOnlySection";
import {
  LEGACY_WAREHOUSE_STOCK_HUB_REDIRECTS,
  warehouseHubTabPath,
  ZODEX_REVIEW_ALLOWED_ROLES,
} from "@/lib/warehouseHubPaths";
import { CALLER_LOOKUP_ROLES } from "@/constants/callerLookup";
import { RISING_BONUS_TABLE_ROLES } from "@/lib/risingBonusTableAccess";
import { findHrSidebarGroup, hrGroupAllowedRoles } from "@/config/hrSidebarGroups";

// Wrap lazy() so that when a dynamically-imported chunk is missing (e.g. after a
// new deploy invalidated old chunk hashes), we force a single hard reload instead
// of crashing the whole app / closing the sidebar.
import { CHAT_MANAGEMENT_SHIFTS_PATH, CHAT_MANAGEMENT_SETTINGS_PATH, CHAT_MANAGEMENT_VIEW_ROLES, CHAT_SHIFTS_VIEW_ROLES, CHAT_INBOX_PATH, CHAT_INBOX_ROLES, CHAT_SUPERVISOR_PATH, CHAT_SUPERVISOR_ROLES, CHAT_PHONE_REVIEW_PATH, CHAT_PHONE_REVIEW_ROLES, CHAT_KPIS_PATH, CHAT_KPIS_ROLES, CHAT_AD_SPEND_PATH, CHAT_AD_SPEND_ROLES, CHAT_CALLS_PATH, CHAT_CALLS_ROLES } from "@/config/chatManagement";
const lazy = lazyWithRetry;

// All page components are lazy-loaded to dramatically reduce initial bundle size.
// Each route's JS chunk is only fetched when the user navigates to it.
const Index = lazy(() => import("@/pages/Index"));
const CocgoApp = lazy(() => import("@/pages/cocgo/CocgoApp"));
const ChatManagementShifts = lazy(() => import("@/pages/ChatManagementShifts"));
const ChatInbox = lazy(() => import("@/pages/ChatInbox"));
const ChatSupervisor = lazy(() => import("@/pages/ChatSupervisor"));
const ChatPhoneReview = lazy(() => import("@/pages/ChatPhoneReview"));
const ChatKpis = lazy(() => import("@/pages/ChatKpis"));
const ChatAdSpend = lazy(() => import("@/pages/ChatAdSpend"));
const ChatCalls = lazy(() => import("@/pages/ChatCalls"));
const AiReports = lazy(() => import("@/pages/AiReports"));
const Products = lazy(() => import("@/pages/Products"));
const CostsAndMargins = lazy(() => import("@/pages/CostsAndMargins"));

const OrderStatusAudit = lazy(() => import("@/pages/OrderStatusAudit"));
const SendMessage = lazy(() => import("@/pages/SendMessage"));
const FinancialReports = lazy(() => import("@/pages/FinancialReports"));
const DepartmentMonthlyBudget = lazy(() => import("@/pages/modules/DepartmentMonthlyBudget"));
const DepartmentsStatus = lazy(() => import("@/pages/modules/DepartmentsStatus"));
const InternalPricesSettings = lazy(() => import("@/pages/modules/InternalPricesSettings"));
const Orders = lazy(() => import("@/pages/Orders"));
const Customers = lazy(() => import("@/pages/Customers"));
const CallerLookup = lazy(() => import("@/pages/CallerLookup"));
const Reports = lazy(() => import("@/pages/Reports"));
const WhatsAppCampaigns = lazy(() => import("@/pages/WhatsAppCampaigns"));
const DailyPerformanceAnalysis = lazy(() => import("@/pages/sales/DailyPerformanceAnalysis"));
const Settings = lazy(() => import("@/pages/Settings"));
const Employees = lazy(() => import("@/pages/Employees"));
const NewOrder = lazy(() => import("@/pages/NewOrder"));
const WarehouseStockView = lazy(() => import("@/pages/WarehouseStockView"));
const MainWarehouseGuide = lazy(() => import("@/pages/MainWarehouseGuide"));
const CustomerWarehouseView = lazy(() => import("@/pages/CustomerWarehouseView"));
const ModeratorWarehouseStock = lazy(() => import("@/pages/ModeratorWarehouseStock"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const DuplicateOrderApprovals = lazy(() => import("@/pages/DuplicateOrderApprovals"));
const WebsiteOrders = lazy(() => import("@/pages/WebsiteOrders"));
const B2BQuoteRequests = lazy(() => import("@/pages/B2BQuoteRequests"));
const WebsiteProducts = lazy(() => import("@/pages/WebsiteProducts"));
const OrderDetails = lazy(() => import("@/pages/OrderDetails"));
const Install = lazy(() => import("@/pages/Install"));
const Auth = lazy(() => import("@/pages/Auth"));
const OAuthConsent = lazy(() => import("@/pages/OAuthConsent"));
const Trust = lazy(() => import("@/pages/Trust"));
const TeamPerformance = lazy(() => import("@/pages/TeamPerformance"));
const SalesTargets = lazy(() => import("@/pages/SalesTargets"));
const BonusSchedule = lazy(() => import("@/pages/BonusSchedule"));
const BonusPreview = import.meta.env.DEV ? lazy(() => import("@/pages/dev/BonusPreview")) : null;
const HagarOrdersReview = lazy(() => import("@/pages/HagarOrdersReview"));
const MyDeliverySummary = lazy(() => import("@/pages/MyDeliverySummary"));
const OfferBoxes = lazy(() => import("@/pages/OfferBoxes"));
const Permissions = lazy(() => import("@/pages/Permissions"));
const LowStock = lazy(() => import("@/pages/LowStock"));
const OrgChart = lazy(() => import("@/pages/OrgChart"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const Unauthorized = lazy(() => import("@/pages/Unauthorized"));
const ImportSalesData = lazy(() => import("@/pages/ImportSalesData"));
const RebuildMayOrders = lazy(() => import("@/pages/RebuildMayOrders"));
const ExcelComparison = lazy(() => import("@/pages/ExcelComparison"));
const OfferBoxPricingAudit = lazy(() => import("@/pages/OfferBoxPricingAudit"));
const ModeratorPerformance = lazy(() => import("@/pages/ModeratorPerformance"));
const MarketingManagerAccountReport = lazy(() => import("@/pages/reports/MarketingManagerAccountReport"));
const ModeratorOrdersLog = lazy(() => import("@/pages/ModeratorOrdersLog"));
const Farm = lazy(() => import("@/pages/modules/Farm"));
const Hatchery = lazy(() => import("@/pages/modules/Hatchery"));
const HatcheryLab = lazy(() => import("@/pages/modules/HatcheryLab"));
const HatcheryPayments = lazy(() => import("@/pages/HatcheryPayments"));
const HatcheryImport = lazy(() => import("@/pages/hatchery/HatcheryImport"));
const HatchBatchesImport = lazy(() => import("@/pages/hatchery/HatchBatchesImport"));
const HatchBatchesReview = lazy(() => import("@/pages/hatchery/HatchBatchesReview"));
const HatcheryCustomerStatements = lazy(() => import("@/pages/hatchery/HatcheryCustomerStatements"));
const HatcheryOperationalStatement = lazy(() => import("@/pages/hatchery/HatcheryOperationalStatement"));
const HatchBatchEditAudit = lazy(() => import("@/pages/hatchery/HatchBatchEditAudit"));
const HatchTestData = lazy(() => import("@/pages/hatchery/HatchTestData"));
const LabCustomerReconciliation = lazy(() => import("@/pages/hatchery/LabCustomerReconciliation"));
const FarmEggWaste = lazy(() => import("@/pages/FarmEggWaste"));
const FarmHatcheryDashboard = lazy(() => import("@/pages/modules/FarmHatcheryDashboard"));
const Brooding = lazy(() => import("@/pages/modules/Brooding"));
const Slaughterhouse = lazy(() => import("@/pages/modules/Slaughterhouse"));
const SlaughterPermit = lazy(() => import("@/pages/modules/SlaughterPermit"));
const SlaughterTransfersLog = lazy(() => import("@/pages/slaughterhouse/TransfersLog"));
const ButchersPayroll = lazy(() => import("@/pages/slaughterhouse/ButchersPayroll"));
const SlaughterhouseFeedStore = lazy(() => import("@/pages/slaughterhouse/SlaughterhouseFeedStore"));
const SlaughterProductMapping = lazy(() => import("@/pages/slaughterhouse/ProductMapping"));
const SlaughterLiveBatchCosts = lazy(() => import("@/pages/slaughterhouse/LiveBatchCosts"));
const SlaughterOstrichFeedLog = lazy(() => import("@/pages/slaughterhouse/OstrichFeedLog"));
const MeatFactory = lazy(() => import("@/pages/modules/MeatFactory"));
const MeatFactoryOps = lazy(() => import("@/pages/modules/MeatFactoryOps"));
const FeedFactory = lazy(() => import("@/pages/modules/FeedFactory"));
const HumanResources = lazy(() => import("@/pages/modules/HumanResources"));
const HRDashboard = lazy(() => import("@/pages/hr/HRDashboard"));
const HREmployees = lazy(() => import("@/pages/hr/HREmployees"));
const HRWorkLocations = lazy(() => import("@/pages/hr/HRWorkLocations"));
const HREmployeeAdvancesReport = lazy(() => import("@/pages/hr/HREmployeeAdvancesReport"));
const HRDeductions = lazy(() => import("@/pages/hr/HRDeductions"));
const HRWorkforceAnalysis = lazy(() => import("@/pages/hr/HRWorkforceAnalysis"));
const HRPayDay1Report = lazy(() => import("@/pages/hr/HRPayDay1Report"));
const HREmployeeProfile = lazy(() => import("@/pages/hr/HREmployeeProfile"));
const HRPayDayBoard = lazy(() => import("@/pages/hr/HRPayDayBoard"));
const HRSidebarGroupHub = lazy(() => import("@/pages/hr/HRSidebarGroupHub"));
const OrgChartRoute = lazy(() => import("@/pages/OrgChartRoute"));
const Warehouses = lazy(() => import("@/pages/modules/Warehouses"));
const WarehouseManagementHub = lazy(() => import("@/pages/modules/WarehouseManagementHub"));
const WarehousesByLocation = lazy(() => import("@/pages/modules/WarehousesByLocation"));
const WarehouseOperationalDates = lazy(() => import("@/pages/modules/WarehouseOperationalDates"));
const WarehouseOpeningBalance = lazy(() => import("@/pages/modules/WarehouseOpeningBalance"));
const WarehouseMovementsLog = lazy(() => import("@/pages/modules/WarehouseMovementsLog"));
const WarehousePendingTransfers = lazy(() => import("@/pages/modules/WarehousePendingTransfers"));
const WarehouseMergeCandidates = lazy(() => import("@/pages/modules/WarehouseMergeCandidates"));
const WarehouseStocktaking = lazy(() => import("@/pages/modules/WarehouseStocktaking"));
const WarehouseReports = lazy(() => import("@/pages/modules/WarehouseReports"));
const AgouzaStockSupplyReport = lazy(() => import("@/pages/modules/AgouzaStockSupplyReport"));
const WarehouseDailyReport = lazy(() => import("@/pages/modules/WarehouseDailyReport"));
const InventoryReconciliation = lazy(() => import("@/pages/modules/InventoryReconciliation"));
const OutletSalesStatements = lazy(() => import("@/pages/modules/OutletSalesStatements"));
const UntransferredProduction = lazy(() => import("@/pages/modules/UntransferredProduction"));
const SlaughterMeatReceiptsFollowUp = lazy(() => import("@/pages/modules/SlaughterMeatReceiptsFollowUp"));
const UnreceivedSlaughterOutputs = lazy(() => import("@/pages/modules/UnreceivedSlaughterOutputs"));
const WarehouseAdjustmentsLog = lazy(() => import("@/pages/modules/WarehouseAdjustmentsLog"));
const RecipeDetail = lazy(() => import("@/pages/modules/feed/RecipeDetail"));
const BatchTracking = lazy(() => import("@/pages/modules/feed/BatchTracking"));
const FeedDashboard = lazy(() => import("@/pages/modules/feed/FeedDashboard"));
const FeedRecipes = lazy(() => import("@/pages/modules/feed/Recipes"));
const ManagerReview = lazy(() => import("@/pages/ManagerReview"));
const InventoryEngine = lazy(() => import("@/pages/InventoryEngine"));
const BomApproval = lazy(() => import("@/pages/BomApproval"));
const MeatFactoryBatches = lazy(() => import("@/pages/MeatFactoryBatches"));
const FeedFactoryBatches = lazy(() => import("@/pages/FeedFactoryBatches"));
const MeatBatchNew = lazy(() => import("@/pages/MeatBatchNew"));
const FeedBatchNew = lazy(() => import("@/pages/FeedBatchNew"));
const MeatBatchDetail = lazy(() => import("@/pages/MeatBatchDetail"));
const FeedBatchDetail = lazy(() => import("@/pages/FeedBatchDetail"));
const MeatFactoryDashboard = lazy(() => import("@/pages/factory/MeatFactoryDashboard"));
const FeedFactoryDashboard = lazy(() => import("@/pages/factory/FeedFactoryDashboard"));
const FeedWarehouses = lazy(() => import("@/pages/feed/FeedWarehouses"));
const FeedSalesReturns = lazy(() => import("@/pages/feed/FeedSalesReturns"));
const FeedMonthlyReport = lazy(() => import("@/pages/feed/FeedMonthlyReport"));
const FeedInternalAccounts = lazy(() => import("@/pages/feed/FeedInternalAccounts"));
const FeedOpeningBalances = lazy(() => import("@/pages/feed/FeedOpeningBalances"));
const FeedHistoricalReference = lazy(() => import("@/pages/feed/FeedHistoricalReference"));
const FeedFactoryLVDashboard = lazy(() => import("@/pages/feed/FeedFactoryLVDashboard"));

const MeatProductionWarehouses = lazy(() => import("@/pages/meat/MeatProductionWarehouses"));
const MeatWarehouses = lazy(() => import("@/pages/meat/MeatWarehouses"));
const ManufacturingInvoices = lazy(() => import("@/pages/meat/ManufacturingInvoices"));
const ManufacturingInvoiceDetail = lazy(() => import("@/pages/meat/ManufacturingInvoiceDetail"));
const CarryoverDough = lazy(() => import("@/pages/meat/CarryoverDough"));
const MeatPurchaseInvoices = lazy(() => import("@/pages/meat/MeatPurchaseInvoices"));
const MeatFactoryOverviewDashboard = lazy(() => import("@/pages/meat/MeatFactoryOverviewDashboard"));
const MeatRecipes = lazy(() => import("@/pages/meat/MeatRecipes"));
const MeatRawInventory = lazy(() => import("@/pages/meat/MeatRawInventory"));
const MeatPackagingInventory = lazy(() => import("@/pages/meat/MeatPackagingInventory"));
const MeatFactoryInventory = lazy(() => import("@/pages/meat/MeatFactoryInventory"));
const UnifiedMeatInventory = lazy(() => import("@/pages/meat/UnifiedMeatInventory"));
const MeatFactoryReports = lazy(() => import("@/pages/meat/MeatFactoryReports"));
const FactoryProfitReport = lazy(() => import("@/pages/factory/FactoryProfitReport"));
const FactoryOverview = lazy(() => import("@/pages/factory/FactoryOverview"));
const FactoryReports = lazy(() => import("@/pages/factory/FactoryReports"));
const FeedOrders = lazy(() => import("@/pages/modules/feed/Orders"));
const FeedIssues = lazy(() => import("@/pages/modules/feed/Issues"));
const WarehouseDashboard = lazy(() => import("@/pages/modules/warehouse/WarehouseDashboard"));
const WarehouseDetail = lazy(() => import("@/pages/modules/warehouse/WarehouseDetail"));
const InventoryImport = lazy(() => import("@/pages/modules/warehouse/InventoryImport"));
const ZodexReview = lazy(() => import("@/pages/modules/warehouse/ZodexReview"));
const ShippingModule = lazy(() => import("@/pages/shipping/ShippingModule"));
const MegaOrdersReview = lazy(() => import("@/pages/orders/MegaOrdersReview"));
const MegaOrderDiscrepancies = lazy(() => import("@/pages/orders/MegaOrderDiscrepancies"));

const Debug = lazy(() => import("@/pages/Debug"));
const PwaDiagnostics = lazy(() => import("@/pages/PwaDiagnostics"));
const WaOnboard = lazy(() => import("@/pages/admin/WaOnboard"));
const ExecutiveDashboards = lazy(() => import("@/pages/ExecutiveDashboards"));
const ExecutiveDashboard = lazy(() => import("@/pages/ExecutiveDashboard"));
const ApprovalsCenter = lazy(() => import("@/pages/ApprovalsCenter"));
const OperationsGuide = lazy(() => import("@/pages/OperationsGuide"));
const CustomerWeightReport = lazy(() => import("@/pages/CustomerWeightReport"));
const ManufacturingQueue = lazy(() => import("@/pages/ManufacturingQueue"));
const StockReplenishmentLog = lazy(() => import("@/pages/StockReplenishmentLog"));
const OrderHalfKgReport = lazy(() => import("@/pages/OrderHalfKgReport"));
const CateringDashboard = lazy(() => import("@/pages/catering/CateringDashboard"));
const CateringCustomers = lazy(() => import("@/pages/catering/CateringCustomers"));
const CateringSuppliers = lazy(() => import("@/pages/catering/CateringSuppliers"));
const CateringRawMaterials = lazy(() => import("@/pages/catering/CateringRawMaterials"));
const CateringProducts = lazy(() => import("@/pages/catering/CateringProducts"));
const CateringOrders = lazy(() => import("@/pages/catering/CateringOrders"));
const NewCateringOrder = lazy(() => import("@/pages/catering/NewCateringOrder"));
const CateringKitchen = lazy(() => import("@/pages/catering/CateringKitchen"));
const CateringPurchases = lazy(() => import("@/pages/catering/CateringPurchases"));
const CateringInvoices = lazy(() => import("@/pages/catering/CateringInvoices"));
const PrivateDeliveryPricing = lazy(() => import("@/pages/PrivateDeliveryPricing"));
const FarmShipmentsLog = lazy(() => import("@/pages/FarmShipmentsLog"));
const FarmProductionImport = lazy(() => import("@/pages/FarmProductionImport"));
const QuickGuide = lazy(() => import("@/pages/QuickGuide"));
const CorrectionRequests = lazy(() => import("@/pages/CorrectionRequests"));
const CorrectionAuditLog = lazy(() => import("@/pages/CorrectionAuditLog"));
const UpdatesLog = lazy(() => import("@/pages/UpdatesLog"));
const ImportWizard = lazy(() => import("@/pages/modules/shared/ImportWizard"));
const DataQualityTasks = lazy(() => import("@/pages/modules/shared/DataQualityTasks"));
const PackagingMaterials = lazy(() => import("@/pages/modules/shared/PackagingMaterials"));
const StockSnapshotReview = lazy(() => import("@/pages/modules/shared/StockSnapshotReview"));
const StockReconciliation = lazy(() => import("@/pages/StockReconciliation"));
const PrivateDeliveryCollection = lazy(() => import("@/pages/PrivateDeliveryCollection"));
const DeliveryRoutes = lazy(() => import("@/pages/DeliveryRoutes"));
const ChickOrders = lazy(() => import("@/pages/ChickOrders"));
const MainWarehouseActivity = lazy(() => import("@/pages/MainWarehouseActivity"));
const LabTreasury = lazy(() => import("@/pages/LabTreasury"));
const MyLabCollections = lazy(() => import("@/pages/MyLabCollections"));
const SlaughterhouseCustody = lazy(() => import("@/pages/SlaughterhouseCustody"));
const MainTreasury = lazy(() => import("@/pages/MainTreasury"));

const LabHistoricalReceivables = lazy(() => import("@/pages/lab-treasury/HistoricalReceivables"));
const LabExternalReceivables = lazy(() => import("@/pages/lab-treasury/ExternalReceivables"));
const LabCustomerDebts = lazy(() => import("@/pages/lab-treasury/LabCustomerDebts"));
const LabCustomerStatement = lazy(() => import("@/pages/lab-treasury/LabCustomerStatement"));
const LabCustomerBalances = lazy(() => import("@/pages/lab-treasury/LabCustomerBalances"));
const PCDashboard = lazy(() => import("@/pages/private-courier/Dashboard"));
const PCPlanning = lazy(() => import("@/pages/private-courier/Planning"));
const PCRoutesPage = lazy(() => import("@/pages/private-courier/Routes"));
const PCMyDeliveries = lazy(() => import("@/pages/private-courier/MyDeliveries"));
const PCHandovers = lazy(() => import("@/pages/private-courier/Handovers"));
const PCCollections = lazy(() => import("@/pages/private-courier/Collections"));
const AiOperationsAssistant = lazy(() => import("@/pages/AiOperationsAssistant"));
const InternalMessages = lazy(() => import("@/pages/internal-messages/InternalMessages"));
const InternalMessageDetails = lazy(() => import("@/pages/internal-messages/MessageDetails"));
const MandatoryMessages = lazy(() => import("@/pages/internal-messages/MandatoryMessages"));
const SocialMediaDailyReport = lazy(() => import("@/pages/social-media/SocialMediaDailyReport"));
const SocialMediaWeeklyReport = lazy(() => import("@/pages/social-media/SocialMediaWeeklyReport"));
const SocialMediaMyReports = lazy(() => import("@/pages/social-media/SocialMediaMyReports"));
const SocialMediaReportsReview = lazy(() => import("@/pages/social-media/SocialMediaReportsReview"));
const SocialMediaDashboard = lazy(() => import("@/pages/social-media/SocialMediaDashboard"));
const SocialMediaExport = lazy(() => import("@/pages/social-media/SocialMediaExport"));
const SocialMediaMarketingDashboard = lazy(() => import("@/pages/social-media/SocialMediaMarketingDashboard"));
const SocialMediaExpenses = lazy(() => import("@/pages/social-media/SocialMediaExpenses"));

const RedirectWithQuery = ({ to }: { to: string }) => {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search, hash: location.hash }} replace />;
};

const RedirectToCostsTab = ({ tab }: { tab: CostsAndMarginsTabId }) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set("tab", tab);
  return (
    <Navigate
      to={{ pathname: COSTS_AND_MARGINS_PATH, search: `?${params.toString()}`, hash: location.hash }}
      replace
    />
  );
};

const RouteFallback = () => (
  <div className="min-h-screen bg-background flex" data-testid="post-login-skeleton" aria-busy="true">
    <aside className="hidden md:flex w-64 flex-col gap-3 bg-sidebar p-4">
      <div className="h-12 animate-pulse rounded bg-muted" />
      <div className="h-8 animate-pulse rounded bg-muted" />
      <div className="h-8 animate-pulse rounded bg-muted" />
      <div className="h-8 animate-pulse rounded bg-muted" />
    </aside>
    <main className="flex-1 space-y-3 p-6">
      <div className="h-8 w-56 animate-pulse rounded bg-muted" />
      <div className="h-28 animate-pulse rounded bg-muted" />
      <div className="h-28 animate-pulse rounded bg-muted" />
    </main>
  </div>
);

const AnimatePresence = lazyWithRetry(() =>
  import("framer-motion").then((mod) => ({ default: mod.AnimatePresence })),
);

const MOTION_WAIT_MS = 2000;

function MarkPresenceReady({ readyRef }: { readyRef: { current: boolean } }) {
  useEffect(() => {
    readyRef.current = true;
  }, [readyRef]);
  return null;
}

function RoutePresence({ routes }: { routes: ReactNode }) {
  const readyRef = useRef(false);
  const [skipPresence, setSkipPresence] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!readyRef.current) setSkipPresence(true);
    }, MOTION_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // If the motion chunk hangs, keep the already-mounted routes. Swapping them
  // into AnimatePresence later would remount the page and replay the entrance.
  if (skipPresence) {
    return (
      <>
        {routes}
        <Suspense fallback={null}>
          <AnimatePresence>{null}</AnimatePresence>
        </Suspense>
      </>
    );
  }

  return (
    <Suspense fallback={routes}>
      <MarkPresenceReady readyRef={readyRef} />
      <AnimatePresence mode="wait">{routes}</AnimatePresence>
    </Suspense>
  );
}

const AnimatedRoutes = () => {
  const location = useLocation();

  const routes = (
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location} key={location.pathname}>
          {/* cocgo: external courier portal, standalone mobile layout (own login, RPC-only data) */}
          <Route path="/go/*" element={<CocgoApp />} />
          <Route path="/auth" element={
            <PageTransition><Auth /></PageTransition>
          } />
          <Route path="/.lovable/oauth/consent" element={
            <PageTransition><OAuthConsent /></PageTransition>
          } />
          <Route path="/trust" element={
            <PageTransition><Trust /></PageTransition>
          } />
          {BonusPreview && (
            <Route path="/dev/bonus-preview" element={
              <PageTransition><BonusPreview /></PageTransition>
            } />
          )}
          <Route path={CHAT_MANAGEMENT_SHIFTS_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_SHIFTS_VIEW_ROLES}>
              <PageTransition><ChatManagementShifts tab="shifts" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_MANAGEMENT_SETTINGS_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_MANAGEMENT_VIEW_ROLES}>
              <PageTransition><ChatManagementShifts tab="settings" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_INBOX_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_INBOX_ROLES}>
              <PageTransition><ChatInbox /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_SUPERVISOR_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_SUPERVISOR_ROLES}>
              <PageTransition><ChatSupervisor /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_PHONE_REVIEW_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_PHONE_REVIEW_ROLES}>
              <PageTransition><ChatPhoneReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_KPIS_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_KPIS_ROLES}>
              <PageTransition><ChatKpis /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_AD_SPEND_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_AD_SPEND_ROLES}>
              <PageTransition><ChatAdSpend /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={CHAT_CALLS_PATH} element={
            <ProtectedRoute allowedRoles={CHAT_CALLS_ROLES}>
              <PageTransition><ChatCalls /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={AI_REPORTS_PATH} element={
            <ProtectedRoute allowedRoles={AI_REPORTS_ROLES}>
              <PageTransition><AiReports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/debug" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><Debug /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/admin/wa-onboard" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><WaOnboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/pwa-diagnostics" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><PwaDiagnostics /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports/marketing-manager-account" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager']}>
              <PageTransition><MarketingManagerAccountReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/farm" element={<RedirectWithQuery to="/modules/farm" />} />
          <Route path="/hatchery" element={<RedirectWithQuery to="/modules/hatchery" />} />
          <Route path="/" element={<RoleLanding />} />
          <Route path="/quick-guide" element={
            <ProtectedRoute><PageTransition><QuickGuide /></PageTransition></ProtectedRoute>
          } />
          <Route path="/products" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'warehouse_supervisor', 'marketing_sales_manager', 'quality_manager', 'marketing_sales_viewer']}>
              <PageTransition><Products /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/orders" element={
            <ProtectedRoute>
              <PageTransition><Orders /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/chick-orders" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'accountant', 'financial_manager', 'marketing_sales_viewer']}>
              <PageTransition><ChickOrders /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/orders/new" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><NewOrder /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={WEBSITE_ORDERS_PATH} element={
            <ProtectedRoute allowedRoles={WEBSITE_ORDERS_ROLES}>
              <PageTransition><WebsiteOrders /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={B2B_QUOTES_PATH} element={
            <ProtectedRoute allowedRoles={B2B_QUOTES_VIEW_ROLES}>
              <PageTransition><B2BQuoteRequests /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={WEBSITE_PRODUCTS_PATH} element={
            <ProtectedRoute allowedRoles={WEBSITE_PRODUCTS_ROLES}>
              <PageTransition><WebsiteProducts /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/duplicate-order-approvals" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager']}>
              <PageTransition><DuplicateOrderApprovals /></PageTransition>
            </ProtectedRoute>
          } />
          {/*
            Legacy stock wrappers — keep mounted (do not delete):
            - sales_moderator is allowlisted on `/warehouse-stock` (not the hub)
            - agouza_warehouse_keeper lands on `/warehouse-stock/agouza`
            - moderator slug pages live under `/warehouse-stock/moderator/:slug`
            Non-landing scopes (main / hyper healthy / carrefour) redirect to hub tabs.
          */}
          <Route path="/warehouse-stock" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'warehouse_supervisor', 'marketing_sales_viewer']}>
              <PageTransition><WarehouseStockView /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/warehouse-stock/agouza" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'marketing_sales_viewer', 'meat_factory_manager']}>
              <PageTransition><WarehouseStockView scope="agouza" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-delivery-collection" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor']}>
              <PageTransition><PrivateDeliveryCollection /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/delivery-routes" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'private_delivery_rep']}>
              <PageTransition><DeliveryRoutes /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','sales_manager','marketing_sales_manager','accountant','warehouse_supervisor','private_delivery_rep', 'marketing_sales_viewer']}>
              <PageTransition><PCDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier/planning" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','sales_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><PCPlanning /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier/routes" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','sales_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><PCRoutesPage /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier/my-deliveries" element={
            <ProtectedRoute allowedRoles={['private_delivery_rep','general_manager','executive_manager']}>
              <PageTransition><PCMyDeliveries /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier/handovers" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor','sales_manager']}>
              <PageTransition><PCHandovers /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-courier/collections" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','sales_manager','accountant']}>
              <PageTransition><PCCollections /></PageTransition>
            </ProtectedRoute>
          } />
          {LEGACY_WAREHOUSE_STOCK_HUB_REDIRECTS.map(({ from, tab }) => (
            <Route key={from} path={from} element={<Navigate to={warehouseHubTabPath(tab)} replace />} />
          ))}
          {/* Kept: any-auth guide vs role-restricted `/modules/warehouses/main-guide`. */}
          <Route path="/warehouse-stock/main/guide" element={
            <ProtectedRoute>
              <PageTransition><MainWarehouseGuide /></PageTransition>
            </ProtectedRoute>
          } />

          <Route path="/warehouse-stock/moderator/:slug" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'warehouse_supervisor', 'marketing_sales_viewer']}>
              <PageTransition><ModeratorWarehouseStock /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/orders/moderator/:slug" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'private_delivery_rep', 'marketing_sales_viewer']}>
              <PageTransition><ModeratorOrdersLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/orders/:id" element={
            <ProtectedRoute>
              <PageTransition><OrderDetails /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/caller-lookup" element={
            <ProtectedRoute allowedRoles={CALLER_LOOKUP_ROLES}>
              <PageTransition><CallerLookup /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/customers" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><Customers /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/notifications" element={
            <ProtectedRoute>
              <PageTransition><Notifications /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/internal-messages" element={
            <ProtectedRoute>
              <PageTransition><InternalMessages /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/internal-messages/:id" element={
            <ProtectedRoute>
              <PageTransition><InternalMessageDetails /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/mandatory-messages" element={
            <ProtectedRoute>
              <PageTransition><MandatoryMessages /></PageTransition>
            </ProtectedRoute>
          } />


          <Route path="/social-media/daily" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager','social_media_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaDailyReport /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/weekly" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager','social_media_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaWeeklyReport /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/my-reports" element={
            <ProtectedRoute allowedRoles={['social_media_manager','general_manager','executive_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaMyReports /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/review" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaReportsReview /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager','social_media_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaDashboard /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/export" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaExport /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/marketing-dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaMarketingDashboard /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/social-media/expenses" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','marketing_sales_manager', 'marketing_sales_viewer']}>
              <ViewOnlySection section="marketing"><PageTransition><SocialMediaExpenses /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />





          <Route path="/ai-operations-assistant" element={
            <ProtectedRoute allowedRoles={[
              'general_manager','executive_manager',
              'sales_manager','marketing_sales_manager','sales_moderator',
              'hatchery_manager','farm_manager','production_manager',
              'accountant','financial_manager','private_delivery_rep'
            , 'marketing_sales_viewer']}>
              <PageTransition><AiOperationsAssistant /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'financial_manager', 'quality_manager', 'marketing_sales_viewer']}>
              <PageTransition><Reports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/marketing/whatsapp-campaigns" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><WhatsAppCampaigns /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/sales/daily-performance-analysis" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'financial_manager', 'accountant', 'marketing_sales_viewer']}>
              <PageTransition><DailyPerformanceAnalysis /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports/excel-comparison" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'financial_manager', 'marketing_sales_viewer']}>
              <PageTransition><ExcelComparison /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports/offer-box-pricing-audit" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'financial_manager']}>
              <PageTransition><OfferBoxPricingAudit /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports/customer-weight" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'financial_manager', 'warehouse_supervisor', 'marketing_sales_viewer']}>
              <PageTransition><CustomerWeightReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/employees" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><Employees /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/org-chart" element={
            <ProtectedRoute>
              <PageTransition><OrgChartRoute /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/org-chart/legacy" element={
            <ProtectedRoute>
              <PageTransition><OrgChart /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><Settings /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/team-performance" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><TeamPerformance /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/my-delivery-summary" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'sales_moderator']}>
              <PageTransition><MyDeliverySummary /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hagar-orders-review" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_moderator']}>
              <PageTransition><HagarOrdersReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/sales-targets" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><SalesTargets /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/bonus-schedule" element={
            <ProtectedRoute allowedRoles={[...RISING_BONUS_TABLE_ROLES]}>
              <PageTransition><BonusSchedule /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/offer-boxes" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><OfferBoxes /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/permissions" element={
            <ProtectedRoute>
              <PageTransition><Permissions /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/low-stock" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'warehouse_supervisor', 'marketing_sales_manager', 'production_manager', 'quality_manager', 'sales_moderator', 'marketing_sales_viewer']}>
              <PageTransition><LowStock /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/manager-review" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'feed_factory_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><ManagerReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/inventory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'meat_factory_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'quality_manager']}>
              <PageTransition><InventoryEngine /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/stock-reconciliation" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor']}>
              <PageTransition><StockReconciliation /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/bom-approval" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'meat_factory_manager', 'feed_factory_manager', 'quality_manager']}>
              <PageTransition><BomApproval /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/batches" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><MeatFactoryBatches /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/batches/new" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager']}>
              <PageTransition><MeatBatchNew /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/batches/new" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager']}>
              <PageTransition><FeedBatchNew /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/batches" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedFactoryBatches /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/batches/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><MeatBatchDetail /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/batches/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedBatchDetail /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager']}>
              <PageTransition><MeatFactoryDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FeedFactoryDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/warehouses" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><FeedWarehouses /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/sales-returns" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FeedSalesReturns /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/monthly-report" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><FeedMonthlyReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/internal-accounts" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager', 'brooding_manager', 'slaughterhouse_manager', 'production_manager']}>
              <PageTransition><FeedInternalAccounts /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/opening-balances" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FeedOpeningBalances /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/historical-reference" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FeedHistoricalReference /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/feed-factory/lv-dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FeedFactoryLVDashboard /></PageTransition>
            </ProtectedRoute>
          } />

          <Route path="/meat-factory/warehouses" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><MeatProductionWarehouses /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/factory-warehouses" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'financial_manager', 'warehouse_supervisor', 'accountant']}>
              <PageTransition><MeatWarehouses /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/manufacturing" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager']}>
              <PageTransition><ManufacturingInvoices /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/manufacturing/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'accountant', 'financial_manager']}>
              <PageTransition><ManufacturingInvoiceDetail /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/carryover-dough" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><CarryoverDough /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/purchase-invoices" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><MeatPurchaseInvoices /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/overview-dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><MeatFactoryOverviewDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/recipes" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager']}>
              <PageTransition><MeatRecipes /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/inventory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><MeatFactoryInventory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/unified-inventory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><UnifiedMeatInventory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/raw-inventory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><MeatRawInventory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/packaging-inventory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><MeatPackagingInventory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/reports" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager', 'accountant', 'financial_manager', 'warehouse_supervisor']}>
              <PageTransition><MeatFactoryReports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/meat-factory/profit" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'financial_manager']}>
              <PageTransition><FactoryProfitReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/factories/overview" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager']}>
              <PageTransition><FactoryOverview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/factories/reports" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager', 'quality_manager']}>
              <PageTransition><FactoryReports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/manufacturing-queue" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'warehouse_supervisor', 'production_manager', 'quality_manager']}>
              <PageTransition><ManufacturingQueue /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/stock-replenishment-log" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'warehouse_supervisor', 'production_manager', 'accountant']}>
              <PageTransition><StockReplenishmentLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/reports/order-half-kg" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'warehouse_supervisor', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><OrderHalfKgReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path={COSTS_AND_MARGINS_PATH} element={
            <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
              <PageTransition><CostsAndMargins /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/product-costs" element={
            <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
              <RedirectToCostsTab tab="products" />
            </ProtectedRoute>
          } />
          <Route path="/box-costs" element={
            <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
              <RedirectToCostsTab tab="boxes" />
            </ProtectedRoute>
          } />
          <Route path="/meat-cost-variance" element={
            <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
              <RedirectToCostsTab tab="variance" />
            </ProtectedRoute>
          } />

          <Route path="/order-status-audit" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'financial_manager', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><OrderStatusAudit /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/send-message" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'financial_manager', 'accountant']}>
              <PageTransition><SendMessage /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/financial-reports" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'sales_manager']}>
              <PageTransition><FinancialReports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/department-monthly-budget" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager']}>
              <PageTransition><DepartmentMonthlyBudget /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/departments-status" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager']}>
              <PageTransition><DepartmentsStatus /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/internal-prices-settings" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'financial_manager', 'slaughterhouse_manager', 'production_manager']}>
              <PageTransition><InternalPricesSettings /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/install" element={
            <PageTransition><Install /></PageTransition>
          } />
          <Route path="/import-sales" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><ImportSalesData /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/rebuild-may-orders" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><RebuildMayOrders /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/moderator-performance" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'marketing_sales_viewer']}>
              <PageTransition><ModeratorPerformance /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/farm" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'farm_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><Farm /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/hatchery" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><Hatchery /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/hatchery-lab" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'production_manager', 'quality_manager', 'accountant']}>
              <PageTransition><HatcheryLab /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'lab_treasury_viewer', 'lab_external_collector']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabTreasury /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury/historical-receivables" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'lab_external_collector', 'slaughterhouse_manager', 'slaughterhouse_custody_keeper', 'lab_treasury_viewer']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabHistoricalReceivables /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury/external-receivables" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'accountant', 'financial_manager', 'slaughterhouse_manager', 'slaughterhouse_custody_keeper', 'lab_treasury_viewer']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabExternalReceivables /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury/customer-debts" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'lab_treasury_viewer']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabCustomerDebts /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury/customer-statement" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_viewer']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabCustomerStatement /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/lab-treasury/customer-balances" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_viewer']}>
              <ViewOnlySection section="lab-treasury"><PageTransition><LabCustomerBalances /></PageTransition></ViewOnlySection>
            </ProtectedRoute>
          } />
          <Route path="/my-lab-collections" element={
            <ProtectedRoute allowedRoles={['lab_external_collector', 'general_manager', 'executive_manager', 'lab_treasury_approver']}>
              <PageTransition><MyLabCollections /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/payments" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'production_manager', 'farm_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HatcheryPayments /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/import" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager']}>
              <PageTransition><HatcheryImport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/import-batches" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager']}>
              <PageTransition><HatchBatchesImport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/import-batches/review" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager']}>
              <PageTransition><HatchBatchesReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/customer-statements" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager', 'accountant']}>
              <PageTransition><HatcheryCustomerStatements /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/operational-statement" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager', 'accountant', 'financial_manager', 'lab_treasury_keeper', 'lab_treasury_approver', 'lab_treasury_viewer']}>
              <PageTransition><HatcheryOperationalStatement /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/edit-audit" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager']}>
              <PageTransition><HatchBatchEditAudit /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/test-data" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager']}>
              <PageTransition><HatchTestData /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hatchery/customer-reconciliation" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hatchery_manager', 'farm_manager', 'production_manager']}>
              <PageTransition><LabCustomerReconciliation /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/farm-hatchery-dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'farm_manager', 'hatchery_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FarmHatcheryDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/farm-shipments-log" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'farm_manager', 'hatchery_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FarmShipmentsLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/farm-egg-waste" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'farm_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FarmEggWaste /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/farm-production-import" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><FarmProductionImport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/brooding" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'brooding_manager', 'brooding_dashboard_viewer']}>
              <PageTransition><Brooding /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><Slaughterhouse /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/permit" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><SlaughterPermit /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/transfers" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'quality_manager', 'warehouse_supervisor', 'meat_factory_manager']}>
              <PageTransition><SlaughterTransfersLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/product-mapping" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'accountant', 'financial_manager']}>
              <PageTransition><SlaughterProductMapping /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/payroll" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager']}>
              <PageTransition><ButchersPayroll /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/feed-store" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'warehouse_supervisor', 'feed_factory_manager', 'production_manager']}>
              <PageTransition><SlaughterhouseFeedStore /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/live-batch-costs" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'production_manager', 'accountant', 'financial_manager']}>
              <PageTransition><SlaughterLiveBatchCosts /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/slaughterhouse/ostrich-feed-log" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'warehouse_supervisor', 'feed_factory_manager', 'production_manager', 'accountant', 'financial_manager']}>
              <PageTransition><SlaughterOstrichFeedLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/meat-factory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><MeatFactory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/meat-factory/operations" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager']}>
              <PageTransition><MeatFactoryOps /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedFactory /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/recipes" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedRecipes /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/orders" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><FeedOrders /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/issues" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager', 'warehouse_supervisor']}>
              <PageTransition><FeedIssues /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/hr" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager']}>
              <PageTransition><HumanResources /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/staff-affairs" element={
            <ProtectedRoute allowedRoles={hrGroupAllowedRoles(findHrSidebarGroup("staff-affairs"))}>
              <PageTransition><HRSidebarGroupHub groupId="staff-affairs" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/advances-deductions-payday" element={
            <ProtectedRoute allowedRoles={hrGroupAllowedRoles(findHrSidebarGroup("advances-deductions-payday"))}>
              <PageTransition><HRSidebarGroupHub groupId="advances-deductions-payday" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/accounts-permissions" element={
            <ProtectedRoute allowedRoles={hrGroupAllowedRoles(findHrSidebarGroup("accounts-permissions"))}>
              <PageTransition><HRSidebarGroupHub groupId="accounts-permissions" /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager']}>
              <PageTransition><HRDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/employees" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant']}>
              <PageTransition><HREmployees /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/employees/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'hr_manager']}>
              <PageTransition><HREmployeeProfile /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/payday" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HRPayDayBoard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/work-locations" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager']}>
              <PageTransition><HRWorkLocations /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/advances-report" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HREmployeeAdvancesReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/deductions" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HRDeductions /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/workforce-analysis" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HRWorkforceAnalysis /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/hr/payday-report" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'hr_manager', 'accountant', 'financial_manager']}>
              <PageTransition><HRPayDay1Report /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'production_manager', 'quality_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager', 'accountant', 'financial_manager', 'marketing_sales_viewer']}>
              <PageTransition><Warehouses /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/management-hub" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'production_manager', 'quality_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager', 'accountant', 'financial_manager', 'marketing_sales_viewer']}>
              <PageTransition><WarehouseManagementHub /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/by-location" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'production_manager', 'agouza_warehouse_keeper', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager']}>
              <PageTransition><WarehousesByLocation /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/operational-dates" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager']}>
              <PageTransition><WarehouseOperationalDates /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/opening-balance" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor']}>
              <PageTransition><WarehouseOpeningBalance /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/movements-log" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'accountant', 'financial_manager']}>
              <PageTransition><WarehouseMovementsLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/pending-transfers" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'meat_factory_manager']}>
              <PageTransition><WarehousePendingTransfers /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/merge-candidates" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor']}>
              <PageTransition><WarehouseMergeCandidates /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/stocktaking" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper']}>
              <PageTransition><WarehouseStocktaking /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/reports" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><WarehouseReports /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/agouza-supply" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'accountant', 'financial_manager', 'production_manager', 'meat_factory_manager']}>
              <PageTransition><AgouzaStockSupplyReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/reconciliation" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager', 'agouza_warehouse_keeper']}>
              <PageTransition><InventoryReconciliation /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/outlet-statements" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'accountant', 'financial_manager']}>
              <PageTransition><OutletSalesStatements /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/receipts-follow-up" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'warehouse_supervisor', 'production_manager']}>
              <PageTransition><SlaughterMeatReceiptsFollowUp /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/untransferred-production" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'meat_factory_manager', 'production_manager', 'warehouse_supervisor', 'accountant']}>
              <PageTransition><UntransferredProduction /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/unreceived-slaughter" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'slaughterhouse_manager', 'meat_factory_manager', 'warehouse_supervisor', 'production_manager']}>
              <PageTransition><UnreceivedSlaughterOutputs /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/daily-report" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><WarehouseDailyReport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/adjustments-log" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'accountant', 'financial_manager']}>
              <PageTransition><WarehouseAdjustmentsLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/main-guide" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper']}>
              <PageTransition><MainWarehouseGuide /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper', 'production_manager', 'quality_manager', 'sales_manager', 'sales_moderator', 'marketing_sales_manager', 'meat_factory_manager', 'feed_factory_manager', 'slaughterhouse_manager', 'accountant', 'financial_manager', 'marketing_sales_viewer']}>
              <PageTransition><WarehouseDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/import" element={
            <ProtectedRoute allowedRoles={['general_manager']}>
              <PageTransition><InventoryImport /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/shipping/*" element={
            <ProtectedRoute allowedRoles={['shipping_clerk', 'shipping_courier', 'shipping_ops_manager', 'shipping_helpdesk', 'accountant', 'general_manager', 'executive_manager', 'warehouse_supervisor', 'agouza_warehouse_keeper']}>
              <PageTransition><ShippingModule /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/zodex-review" element={
            <ProtectedRoute allowedRoles={[...ZODEX_REVIEW_ALLOWED_ROLES]}>
              <PageTransition><ZodexReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/warehouses/zodex-missing" element={<Navigate to="/modules/warehouses/zodex-review" replace />} />
          <Route path="/modules/warehouses/zodex-incomplete" element={<Navigate to="/modules/warehouses/zodex-review" replace />} />

          <Route path="/orders/mega-review" element={
            <ProtectedRoute>
              <PageTransition><MegaOrdersReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/orders/mega-discrepancies" element={
            <ProtectedRoute>
              <PageTransition><MegaOrderDiscrepancies /></PageTransition>
            </ProtectedRoute>
          } />

          <Route path="/modules/warehouses/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'warehouse_supervisor', 'production_manager', 'quality_manager', 'sales_moderator', 'agouza_warehouse_keeper']}>
              <PageTransition><WarehouseDetail /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/recipes/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><RecipeDetail /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/feed-factory/batches/:id" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'feed_factory_manager', 'production_manager', 'quality_manager']}>
              <PageTransition><BatchTracking /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/executive-dashboards" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'marketing_sales_manager', 'financial_manager', 'accountant', 'marketing_sales_viewer']}>
              <PageTransition><ExecutiveDashboards /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/executive-dashboard" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager']}>
              <PageTransition><ExecutiveDashboard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/approvals-center" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager']}>
              <PageTransition><ApprovalsCenter /></PageTransition>
            </ProtectedRoute>
          } />

          <Route path="/operations-guide" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','hatchery_manager','farm_manager','meat_factory_manager','production_manager']}>
              <PageTransition><OperationsGuide /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/private-delivery-pricing" element={
            <ProtectedRoute allowedRoles={['general_manager', 'executive_manager', 'sales_manager', 'accountant', 'marketing_sales_manager', 'private_delivery_rep', 'sales_moderator', 'marketing_sales_viewer']}>
              <PageTransition><PrivateDeliveryPricing /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/correction-requests" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','slaughterhouse_manager','farm_manager','hatchery_manager','brooding_manager','meat_factory_manager','feed_factory_manager','warehouse_supervisor','production_manager','quality_manager']}>
              <PageTransition><CorrectionRequests /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/correction-audit" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager']}>
              <PageTransition><CorrectionAuditLog /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/updates-log" element={
            <ProtectedRoute><PageTransition><UpdatesLog /></PageTransition></ProtectedRoute>
          } />
          <Route path="/modules/import-wizard" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor','meat_factory_manager','feed_factory_manager']}>
              <PageTransition><ImportWizard /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/data-quality" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor','meat_factory_manager','feed_factory_manager','quality_manager','accountant','production_manager']}>
              <PageTransition><DataQualityTasks /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/packaging" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor','meat_factory_manager','feed_factory_manager','production_manager','accountant']}>
              <PageTransition><PackagingMaterials /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/modules/stock-snapshots" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor']}>
              <PageTransition><StockSnapshotReview /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/main-warehouse-activity" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','warehouse_supervisor']}>
              <PageTransition><MainWarehouseActivity /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/slaughterhouse-custody" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','slaughterhouse_manager','lab_treasury_approver','slaughterhouse_custody_keeper']}>
              <PageTransition><SlaughterhouseCustody /></PageTransition>
            </ProtectedRoute>
          } />
          <Route path="/main-treasury" element={
            <ProtectedRoute allowedRoles={['general_manager','executive_manager','financial_manager','main_treasury_accountant' as any,'main_treasury_approver' as any]}>
              <PageTransition><MainTreasury /></PageTransition>
            </ProtectedRoute>
          } />



          <Route path="/unauthorized" element={
            <PageTransition><Unauthorized /></PageTransition>
          } />
          <Route path="*" element={
            <PageTransition><NotFound /></PageTransition>
          } />
        </Routes>
      </Suspense>
  );

  return <RoutePresence routes={routes} />;
};

export default AnimatedRoutes;
