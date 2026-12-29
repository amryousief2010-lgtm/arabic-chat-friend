import type { AppRole } from "@/hooks/useAuth";

// Per-role default landing page after login (or after hitting "/").
// User-specified mapping:
//  - moderator → org chart
//  - general/executive/marketing/financial/operations → main dashboard
//  - others → the most relevant module they own
export const ROLE_LANDING: Record<AppRole, string> = {
  sales_moderator: "/orders",
  general_manager: "/",
  executive_manager: "/",
  marketing_sales_manager: "/social-media/marketing-dashboard",
  financial_manager: "/",
  production_manager: "/",
  sales_manager: "/",
  accountant: "/reports",
  warehouse_supervisor: "/modules/warehouses",
  quality_manager: "/",
  shipping_company: "/orders",
  farm_manager: "/modules/farm",
  hatchery_manager: "/modules/hatchery",
  brooding_manager: "/modules/brooding",
  slaughterhouse_manager: "/modules/slaughterhouse",
  meat_factory_manager: "/modules/meat-factory",
  feed_factory_manager: "/modules/feed-factory",
  hr_manager: "/modules/hr",
  private_delivery_rep: "/orders",
  // Dedicated stock view: this role is also allowed on the hub
  // `/modules/warehouses`, but landing on the scoped Agouza page is intentional.
  agouza_warehouse_keeper: "/warehouse-stock/agouza",
  brooding_dashboard_viewer: "/modules/brooding",
  lab_treasury_keeper: "/lab-treasury",
  lab_external_collector: "/my-lab-collections",
  lab_treasury_approver: "/lab-treasury",
  slaughterhouse_custody_keeper: "/slaughterhouse-custody",
  social_media_manager: "/social-media/dashboard",
  marketing_sales_viewer: "/social-media/marketing-dashboard",
  lab_treasury_viewer: "/lab-treasury",
  // cocgo external courier: standalone portal, never the dashboard
  cocgo_courier: "/go",
  shipping_clerk: "/shipping",
  shipping_courier: "/shipping/courier",
  shipping_ops_manager: "/shipping",
  shipping_helpdesk: "/shipping",
};

export const getLandingForRole = (role?: AppRole | null): string =>
  (role && ROLE_LANDING[role]) || "/";

/**
 * Landing for the main coc app. The cocgo courier landing ("/go") is never used as an automatic
 * redirect target here: a courier session sitting in the MAIN app's storage (for example left by
 * an old cocgo login from before cocgo got its own storage key) made coceg.net bounce to the
 * cocgo login. Courier-only sessions get a notice instead (see CourierSessionNotice).
 */
export const getLandingForCurrentWindow = (role?: AppRole | null): string => {
  const target = getLandingForRole(role);
  return target === "/go" ? "/" : target;
};

/** True when the signed-in main-app session belongs to a cocgo courier account and nothing else. */
export const isCourierOnlySession = (
  role?: AppRole | null,
  roles?: readonly AppRole[] | null,
): boolean => {
  if (roles && roles.length > 0) return roles.every((r) => r === "cocgo_courier");
  return role === "cocgo_courier";
};
