import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { getLandingForCurrentWindow, isCourierOnlySession } from "@/constants/roleLandings";
import CourierSessionNotice from "@/components/CourierSessionNotice";
import PageTransition from "@/components/layout/PageTransition";
import ForcePasswordChange from "@/components/ForcePasswordChange";
import { mustChangePassword } from "@/lib/mustChangePassword";

const Index = lazy(() => import("@/pages/Index"));

/**
 * Smart landing for "/". Instead of mounting the manager dashboard and then
 * letting ProtectedRoute reject restricted roles (which would briefly flash a
 * permission toast), we look up the per-role landing target up-front and
 * redirect silently. Only roles whose landing IS "/" actually mount Index.
 */
const RoleLanding = () => {
  const { user, role, roles, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (mustChangePassword(user)) {
    return <ForcePasswordChange />;
  }

  if (isCourierOnlySession(role, roles)) {
    return <CourierSessionNotice />;
  }

  const target = getLandingForCurrentWindow(role);
  if (target !== "/") {
    return <Navigate to={target} replace />;
  }

  return (
    <PageTransition>
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary" />
          </div>
        }
      >
        <Index />
      </Suspense>
    </PageTransition>
  );
};

export default RoleLanding;
