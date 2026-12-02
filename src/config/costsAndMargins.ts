import type { AppRole } from "@/hooks/useAuth";

/** الصفحة الموحّدة لتكاليف المنتجات والبوكسات وفروقات الصنف التام. */
export const COSTS_AND_MARGINS_PATH = "/costs-and-margins";
export const COSTS_AND_MARGINS_LABEL = "التكاليف وهوامش الربح";

export const PRODUCT_COSTS_ROLES: AppRole[] = [
  "general_manager",
  "executive_manager",
  "accountant",
  "financial_manager",
];

export const BOX_COSTS_ROLES: AppRole[] = [
  "general_manager",
  "executive_manager",
  "accountant",
  "financial_manager",
  "sales_manager",
  "marketing_sales_manager",
  "meat_factory_manager",
];

export const MEAT_COST_VARIANCE_ROLES: AppRole[] = [
  "general_manager",
  "executive_manager",
  "accountant",
  "financial_manager",
  "meat_factory_manager",
];

/** اتحاد أدوار التبويبات الداخلية — يظهر عنصر السايدبار إن ظهر أي تبويب. */
export const COSTS_AND_MARGINS_ROLES: AppRole[] = [
  "general_manager",
  "executive_manager",
  "accountant",
  "financial_manager",
  "sales_manager",
  "marketing_sales_manager",
  "meat_factory_manager",
];

export const COSTS_AND_MARGINS_TAB_IDS = ["products", "boxes", "variance"] as const;
export type CostsAndMarginsTabId = (typeof COSTS_AND_MARGINS_TAB_IDS)[number];

export const COSTS_AND_MARGINS_TABS: Record<
  CostsAndMarginsTabId,
  { id: CostsAndMarginsTabId; label: string; roles: readonly AppRole[]; legacyPath: string }
> = {
  products: {
    id: "products",
    label: "تكاليف المنتجات",
    roles: PRODUCT_COSTS_ROLES,
    legacyPath: "/product-costs",
  },
  boxes: {
    id: "boxes",
    label: "البوكسات",
    roles: BOX_COSTS_ROLES,
    legacyPath: "/box-costs",
  },
  variance: {
    id: "variance",
    label: "فروقات الصنف التام",
    roles: MEAT_COST_VARIANCE_ROLES,
    legacyPath: "/meat-cost-variance",
  },
};

export const LEGACY_COSTS_PATH_TO_TAB: Record<string, CostsAndMarginsTabId> = {
  "/product-costs": "products",
  "/box-costs": "boxes",
  "/meat-cost-variance": "variance",
};

export const hasCostsRole = (
  userRoles: readonly string[] | null | undefined,
  allowed: readonly string[],
): boolean => !!userRoles?.some((r) => allowed.includes(r));

export const visibleCostsAndMarginsTabs = (
  userRoles: readonly string[] | null | undefined,
): CostsAndMarginsTabId[] =>
  COSTS_AND_MARGINS_TAB_IDS.filter((id) => hasCostsRole(userRoles, COSTS_AND_MARGINS_TABS[id].roles));

/** التبويب المطلوب إن كان مسموحاً، وإلا أول تبويب ظاهر. */
export const resolveCostsAndMarginsTab = (
  requested: string | null | undefined,
  userRoles: readonly string[] | null | undefined,
): CostsAndMarginsTabId | null => {
  const visible = visibleCostsAndMarginsTabs(userRoles);
  if (visible.length === 0) return null;
  if (requested && (visible as string[]).includes(requested)) {
    return requested as CostsAndMarginsTabId;
  }
  return visible[0];
};

export const costsAndMarginsHref = (
  tab: CostsAndMarginsTabId,
  extra?: Record<string, string | undefined | null>,
): string => {
  const params = new URLSearchParams();
  params.set("tab", tab);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) params.set(key, value);
    }
  }
  return `${COSTS_AND_MARGINS_PATH}?${params.toString()}`;
};

/** يحول مساراً قديماً إلى الصفحة الموحّدة مع التبويب المناسب، مع الإبقاء على باقي الاستعلام. */
export const redirectLegacyCostsPath = (pathname: string, search = ""): string | null => {
  const tab = LEGACY_COSTS_PATH_TO_TAB[pathname];
  if (!tab) return null;
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set("tab", tab);
  return `${COSTS_AND_MARGINS_PATH}?${params.toString()}`;
};
