import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, AppRole } from '@/hooks/useAuth';
import { MARKETING_ONLY_EXTRA_PREFIXES } from '@/config/sidebarOverrides';
import { B2B_QUOTES_PATH } from '@/config/b2bQuotes';
import { CALLER_LOOKUP_PATH } from '@/constants/callerLookup';
import { toast } from 'sonner';
import ForcePasswordChange from '@/components/ForcePasswordChange';
import { mustChangePassword } from '@/lib/mustChangePassword';
import { cmGateAllows, isChatManagementPath, isCmKpiViewerPath } from '@/config/chatManagement';
import { useCmFeatureGate } from '@/hooks/useCmFeatureGate';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

// Routes a sales_moderator is permitted to visit. Anything else gets
// hard-redirected to her own orders log with a clear toast.
const MODERATOR_ALLOWED_PREFIXES = [
  '/orders',
  '/chat-management/inbox', // صندوق رسائل المودريتور
  '/chat-management/shifts', // جدول الشيفتات والإجازات (قراءة فقط)
  CALLER_LOOKUP_PATH,
  '/hagar-orders-review',
  '/my-delivery-summary',
  '/chick-orders',
  B2B_QUOTES_PATH, // طلبات عروض الأسعار – الفنادق والمطاعم (المُسندة إليها فقط بحكم RLS)
  '/sales-targets',
  '/notifications',
  '/permissions',
  '/private-delivery-pricing',
  '/org-chart',
  '/warehouse-stock', // keep for moderator المتاح + slug routes; hub is `/modules/warehouses`
  '/auth',
  '/install',
];

const PRIVATE_REP_ALLOWED_PREFIXES = [
  '/orders',
  '/private-delivery-pricing',
  '/delivery-routes',
  '/private-courier',
  '/notifications',
  '/permissions',
  '/auth',
  '/install',
];

const SOCIAL_MEDIA_ALLOWED_PREFIXES = [
  '/orders',
  '/social-media',
  '/notifications',
  '/permissions',
  // إدارة المحادثات: عرض فقط (الشيفتات والإعدادات)
  '/chat-management',
  '/auth',
  '/install',
];

// Marketing Sales Manager (when it's the ONLY role, e.g. Mohamed Sayed):
// view-only marketing/reports scope. No orders create/edit, no warehouses,
// no treasury, no operational actions. Extra allowed prefixes come from
// @/config/sidebarOverrides so cross-section moves stay reachable.
const MARKETING_ONLY_ALLOWED_PREFIXES = [
  '/social-media',
  '/reports',
  '/notifications',
  '/internal-messages',
  '/permissions',
  '/org-chart',
  '/auth',
  '/install',
  ...MARKETING_ONLY_EXTRA_PREFIXES,
];

const isPathAllowedForModerator = (pathname: string) =>
  MODERATOR_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

const isPathAllowedForPrivateRep = (pathname: string) =>
  PRIVATE_REP_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

const isPathAllowedForSocialMedia = (pathname: string) =>
  SOCIAL_MEDIA_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

const isPathAllowedForMarketingOnly = (pathname: string) =>
  MARKETING_ONLY_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { user, role, roles, loading } = useAuth();
  const location = useLocation();
  const effectiveRoles = roles ?? (role ? [role] : []);
  // بوابة «إدارة المحادثات»: في وضع general_manager_only لا يدخل القسم إلا المدير العام (رابط مباشر ⇒ /unauthorized).
  const isCmPath = isChatManagementPath(location.pathname);
  const { mode: cmMode, loading: cmGateLoading, allowed: cmAllowed, kpiViewer: cmKpiViewer } = useCmFeatureGate(isCmPath && !!user);
  const isCmGateDenied = isCmPath && !cmGateLoading && !(cmAllowed ?? cmGateAllows(effectiveRoles, cmMode))
    && !(cmKpiViewer && isCmKpiViewerPath(location.pathname));

  // Users whose ONLY role is marketing_sales_manager get a strict read-only
  // marketing scope. Users who also hold sales_manager (or any other role)
  // are unaffected.
  const isMarketingOnly =
    effectiveRoles.length > 0 &&
    effectiveRoles.every((r) => r === 'marketing_sales_manager');

  // Sales moderators land on the org chart first, then navigate from there.
  const moderatorTarget =
    role === 'sales_moderator' ? '/orders' :
    role === 'private_delivery_rep' ? '/orders' :
    role === 'social_media_manager' ? '/social-media/daily' :
    isMarketingOnly ? '/social-media/marketing-dashboard' : '/';

  const isShippingClerkOnly =
    effectiveRoles.length > 0 && effectiveRoles.every((r) => r === 'shipping_clerk');
  const clerkPathAllowed = ['/shipping', '/quick-guide', '/org-chart', '/internal-messages', '/mandatory-messages', '/unauthorized']
    .some((prefix) => location.pathname === prefix || location.pathname.startsWith(prefix + '/'));

  const isModeratorBlocked =
    (role === 'sales_moderator' && !isPathAllowedForModerator(location.pathname)) ||
    (role === 'private_delivery_rep' && !isPathAllowedForPrivateRep(location.pathname)) ||
    (role === 'social_media_manager' && !isPathAllowedForSocialMedia(location.pathname)) ||
    (isMarketingOnly && !isPathAllowedForMarketingOnly(location.pathname)) ||
    (isShippingClerkOnly && !clerkPathAllowed);
  // 2) Standard role check — pass if ANY of the user's roles is allowed.
  const isRoleDenied = !!(allowedRoles && !(effectiveRoles.some((r) => allowedRoles.includes(r))));
  const isDenied = isCmGateDenied || isModeratorBlocked || isRoleDenied;

  useEffect(() => {
    if (!loading && user && isDenied && !mustChangePassword(user)) {
      // Silent redirect for private delivery rep and for moderators landing on root —
      // these are expected automatic landings, not real permission errors.
      const isSilentLanding =
        (role === 'private_delivery_rep') ||
        (role === 'social_media_manager') ||
        isMarketingOnly ||
        (role === 'sales_moderator' && (location.pathname === '/' || location.pathname.startsWith('/dashboard')));
      if (isCmGateDenied) {
        toast.error('🚫 قسم «إدارة المحادثات» متاح للمدير العام فقط حالياً', { duration: 6000 });
        return;
      }
      if (isSilentLanding) return;
      const isDashboardAttempt =
        location.pathname === '/' || location.pathname.startsWith('/dashboard');
      toast.error('🚫 لا تملكين صلاحية الدخول لهذه الصفحة', {
        description: role === 'sales_moderator'
          ? `${isDashboardAttempt ? 'لوحة التحكم العمومية مخصّصة للإدارة فقط. ' : 'هذه الصفحة غير متاحة لكِ. '}تم تحويلكِ تلقائياً إلى سجل طلباتكِ: ${moderatorTarget}`
          : 'تم تحويلك للصفحة الرئيسية.',
        duration: 6000,
      });
    }
  }, [loading, user, isDenied, isCmGateDenied, location.pathname, role, moderatorTarget]);

  if (loading || (user && isCmPath && cmGateLoading)) {
    return (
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
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // First login with a temporary password: block the whole app until she
  // picks her own password (user_metadata.must_change_password).
  if (mustChangePassword(user)) {
    return <ForcePasswordChange />;
  }

  if (isCmGateDenied) {
    return <Navigate to="/unauthorized" state={{ from: location.pathname }} replace />;
  }

  if (isDenied) {
    if (role === 'sales_moderator' || role === 'private_delivery_rep' || role === 'social_media_manager' || isMarketingOnly) {
      return <Navigate to={moderatorTarget} replace />;
    }
    if (isShippingClerkOnly) {
      return <Navigate to="/shipping" replace />;
    }
    return <Navigate to="/unauthorized" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
