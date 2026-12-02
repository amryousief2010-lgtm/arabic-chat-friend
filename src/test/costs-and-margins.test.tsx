import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { moduleSections } from "@/components/layout/SidebarMenuSections";
import { MARKETING_ONLY_EXTRA_PREFIXES } from "@/config/sidebarOverrides";
import ProtectedRoute from "@/components/ProtectedRoute";
import {
  BOX_COSTS_ROLES,
  COSTS_AND_MARGINS_LABEL,
  COSTS_AND_MARGINS_PATH,
  COSTS_AND_MARGINS_ROLES,
  COSTS_AND_MARGINS_TABS,
  MEAT_COST_VARIANCE_ROLES,
  PRODUCT_COSTS_ROLES,
  costsAndMarginsHref,
  redirectLegacyCostsPath,
  resolveCostsAndMarginsTab,
  visibleCostsAndMarginsTabs,
} from "@/config/costsAndMargins";

let currentRoles: string[] = [];
vi.mock("@/hooks/useAuth", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/hooks/useAuth");
  return {
    ...actual,
    useAuth: () => ({
      user: { id: "u" },
      role: currentRoles[0],
      roles: currentRoles,
      loading: false,
    }),
  };
});
vi.mock("@/hooks/useCmFeatureGate", () => ({
  useCmFeatureGate: () => ({ mode: "roles", loading: false, allowed: null }),
  setCmGateModeCache: vi.fn(),
  resetCmGateCache: vi.fn(),
  loadCmGateMode: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock("@/components/layout/DashboardLayout", () => ({
  default: ({ children }: { children: any }) => <div data-testid="layout">{children}</div>,
}));
vi.mock("@/components/layout/Header", () => ({
  default: ({ title, subtitle }: { title: string; subtitle?: string }) => (
    <header>
      <h1>{title}</h1>
      {subtitle ? <p>{subtitle}</p> : null}
    </header>
  ),
}));


vi.mock("@/pages/ProductCosts", () => ({
  default: ({ embedded }: { embedded?: boolean }) => (
    <div data-testid="products-page">{embedded ? "embedded-products" : "products"}</div>
  ),
}));
vi.mock("@/pages/BoxCosts", () => ({
  default: ({ embedded }: { embedded?: boolean }) => (
    <div data-testid="boxes-page">{embedded ? "embedded-boxes" : "boxes"}</div>
  ),
}));
vi.mock("@/pages/MeatCostVariance", () => ({
  default: ({ embedded }: { embedded?: boolean }) => (
    <div data-testid="variance-page">{embedded ? "embedded-variance" : "variance"}</div>
  ),
}));

const sales = moduleSections.find((s) => s.id === "sales")!;
const costItem = sales.items.find((i) => i.path === COSTS_AND_MARGINS_PATH);

describe("costs and margins — sidebar", () => {
  it("merges the three cost pages into one sidebar item with the standard Arabic label", () => {
    expect(costItem).toBeTruthy();
    expect(costItem!.label).toBe("التكاليف وهوامش الربح");
    expect(costItem!.label).toBe(COSTS_AND_MARGINS_LABEL);
    expect(costItem!.roles).toEqual(COSTS_AND_MARGINS_ROLES);

    const salesPaths = sales.items.map((i) => i.path);
    expect(salesPaths.filter((p) => p === COSTS_AND_MARGINS_PATH)).toHaveLength(1);
    expect(salesPaths).not.toContain("/product-costs");
    expect(salesPaths).not.toContain("/box-costs");
    expect(salesPaths).not.toContain("/meat-cost-variance");

    const allPaths = moduleSections.flatMap((s) => s.items.map((i) => i.path));
    expect(allPaths.filter((p) => p === "/product-costs" || p === "/box-costs" || p === "/meat-cost-variance")).toEqual([]);
  });

  it("shows the sales section and the merged item to any role that could open an original page", () => {
    expect(sales.roles).toContain("meat_factory_manager");
    for (const role of COSTS_AND_MARGINS_ROLES) {
      expect(sales.roles).toContain(role);
      expect(costItem!.roles).toContain(role);
    }
  });

  it("does not add the merged page to the marketing-only allowlist (same as the old cost routes)", () => {
    expect(MARKETING_ONLY_EXTRA_PREFIXES).not.toContain(COSTS_AND_MARGINS_PATH);
    expect(MARKETING_ONLY_EXTRA_PREFIXES).not.toContain("/product-costs");
    expect(MARKETING_ONLY_EXTRA_PREFIXES).not.toContain("/box-costs");
    expect(MARKETING_ONLY_EXTRA_PREFIXES).not.toContain("/meat-cost-variance");
  });
});

describe("costs and margins — tab permissions", () => {
  it("keeps the original role lists on each inner tab", () => {
    expect([...COSTS_AND_MARGINS_TABS.products.roles]).toEqual([...PRODUCT_COSTS_ROLES]);
    expect([...COSTS_AND_MARGINS_TABS.boxes.roles]).toEqual([...BOX_COSTS_ROLES]);
    expect([...COSTS_AND_MARGINS_TABS.variance.roles]).toEqual([...MEAT_COST_VARIANCE_ROLES]);
    expect(COSTS_AND_MARGINS_TABS.products.label).toBe("تكاليف المنتجات");
    expect(COSTS_AND_MARGINS_TABS.boxes.label).toBe("البوكسات");
    expect(COSTS_AND_MARGINS_TABS.variance.label).toBe("فروقات الصنف التام");
  });

  it("unions tab roles without adding extras", () => {
    const union = new Set([...PRODUCT_COSTS_ROLES, ...BOX_COSTS_ROLES, ...MEAT_COST_VARIANCE_ROLES]);
    expect(new Set(COSTS_AND_MARGINS_ROLES)).toEqual(union);
  });

  it("shows only the tabs a role could originally open", () => {
    expect(visibleCostsAndMarginsTabs(["general_manager"])).toEqual(["products", "boxes", "variance"]);
    expect(visibleCostsAndMarginsTabs(["accountant"])).toEqual(["products", "boxes", "variance"]);
    expect(visibleCostsAndMarginsTabs(["sales_manager"])).toEqual(["boxes"]);
    expect(visibleCostsAndMarginsTabs(["marketing_sales_manager"])).toEqual(["boxes"]);
    expect(visibleCostsAndMarginsTabs(["meat_factory_manager"])).toEqual(["boxes", "variance"]);
    expect(visibleCostsAndMarginsTabs(["sales_moderator"])).toEqual([]);
    expect(visibleCostsAndMarginsTabs(["quality_manager"])).toEqual([]);
  });

  it("falls back to the first allowed tab when the requested tab is missing or forbidden", () => {
    expect(resolveCostsAndMarginsTab("products", ["general_manager"])).toBe("products");
    expect(resolveCostsAndMarginsTab("products", ["sales_manager"])).toBe("boxes");
    expect(resolveCostsAndMarginsTab(null, ["meat_factory_manager"])).toBe("boxes");
    expect(resolveCostsAndMarginsTab("variance", ["meat_factory_manager"])).toBe("variance");
    expect(resolveCostsAndMarginsTab("unknown", ["accountant"])).toBe("products");
    expect(resolveCostsAndMarginsTab("boxes", ["sales_moderator"])).toBeNull();
  });
});

describe("costs and margins — legacy redirects", () => {
  it("maps old routes to the merged page with the matching tab and keeps extra query params", () => {
    expect(redirectLegacyCostsPath("/product-costs")).toBe("/costs-and-margins?tab=products");
    expect(redirectLegacyCostsPath("/box-costs")).toBe("/costs-and-margins?tab=boxes");
    expect(redirectLegacyCostsPath("/meat-cost-variance", "?product=%D9%83%D8%A8%D8%AF%D8%A9")).toBe(
      "/costs-and-margins?product=%D9%83%D8%A8%D8%AF%D8%A9&tab=variance",
    );
    expect(redirectLegacyCostsPath("/orders")).toBeNull();
  });

  it("builds hrefs with optional product filter", () => {
    expect(costsAndMarginsHref("products")).toBe("/costs-and-margins?tab=products");
    expect(costsAndMarginsHref("variance", { product: "كبدة" })).toBe(
      "/costs-and-margins?tab=variance&product=%D9%83%D8%A8%D8%AF%D8%A9",
    );
  });
});

describe("costs and margins — route access and page tabs", () => {
  beforeEach(() => cleanup());

  const renderRoute = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path={COSTS_AND_MARGINS_PATH}
            element={
              <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
                <div data-testid="hub">hub</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/product-costs"
            element={
              <ProtectedRoute allowedRoles={COSTS_AND_MARGINS_ROLES}>
                <div data-testid="legacy">legacy</div>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<div data-testid="redirected">x</div>} />
        </Routes>
      </MemoryRouter>,
    );

  it("lets original page roles into the merged route and keeps others out", () => {
    currentRoles = ["sales_manager"];
    renderRoute(COSTS_AND_MARGINS_PATH);
    expect(screen.getByTestId("hub")).toBeInTheDocument();
    cleanup();

    currentRoles = ["meat_factory_manager"];
    renderRoute("/product-costs");
    expect(screen.getByTestId("legacy")).toBeInTheDocument();
    cleanup();

    currentRoles = ["sales_moderator"];
    renderRoute(COSTS_AND_MARGINS_PATH);
    expect(screen.getByTestId("redirected")).toBeInTheDocument();
    cleanup();

    currentRoles = ["marketing_sales_manager"];
    renderRoute(COSTS_AND_MARGINS_PATH);
    expect(screen.getByTestId("redirected")).toBeInTheDocument();
  });

  it("renders only allowed inner tabs and the matching embedded page", async () => {
    const { default: CostsAndMargins } = await import("@/pages/CostsAndMargins");

    currentRoles = ["general_manager"];
    render(
      <MemoryRouter initialEntries={["/costs-and-margins?tab=products"]}>
        <CostsAndMargins />
      </MemoryRouter>,
    );
    expect(screen.getByText("التكاليف وهوامش الربح")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "تكاليف المنتجات" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "البوكسات" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "فروقات الصنف التام" })).toBeInTheDocument();
    expect(screen.getByTestId("products-page")).toHaveTextContent("embedded-products");
    cleanup();

    currentRoles = ["sales_manager"];
    render(
      <MemoryRouter initialEntries={["/costs-and-margins?tab=products"]}>
        <CostsAndMargins />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("tab", { name: "تكاليف المنتجات" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "البوكسات" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "فروقات الصنف التام" })).not.toBeInTheDocument();
    expect(screen.getByTestId("boxes-page")).toHaveTextContent("embedded-boxes");
  });
});
