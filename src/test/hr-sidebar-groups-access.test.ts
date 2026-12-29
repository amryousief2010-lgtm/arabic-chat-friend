import { describe, expect, it } from "vitest";
import { moduleSections } from "@/components/layout/SidebarMenuSections";
import {
  HR_NAV_PAGES,
  HR_SIDEBAR_GROUPS,
  hrGroupVisibleForRoles,
  hrReachablePathsForRoles,
  hrVisibleTiles,
} from "@/config/hrSidebarGroups";
import type { AppRole } from "@/hooks/useAuth";

/** Frozen snapshot of the HR sidebar items on main before grouping. */
const OLD_HR_NAV_ITEMS: { path: string; roles: string[] }[] = [
  { path: "/hr", roles: ["general_manager", "executive_manager", "hr_manager"] },
  { path: "/hr/employees", roles: ["general_manager", "executive_manager", "accountant"] },
  { path: "/hr/work-locations", roles: ["general_manager", "executive_manager", "hr_manager"] },
  {
    path: "/hr/advances-report",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
  },
  {
    path: "/hr/deductions",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
  },
  {
    path: "/hr/payday-report",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
  },
  { path: "/modules/hr", roles: ["general_manager", "executive_manager", "hr_manager"] },
  { path: "/employees", roles: ["general_manager"] },
];

const ALL_ROLES: string[] = [
  "general_manager",
  "executive_manager",
  "sales_manager",
  "sales_moderator",
  "accountant",
  "warehouse_supervisor",
  "farm_manager",
  "hatchery_manager",
  "brooding_manager",
  "slaughterhouse_manager",
  "meat_factory_manager",
  "feed_factory_manager",
  "hr_manager",
  "production_manager",
  "marketing_sales_manager",
  "financial_manager",
  "quality_manager",
  "shipping_company",
  "private_delivery_rep",
  "agouza_warehouse_keeper",
  "brooding_dashboard_viewer",
  "lab_treasury_keeper",
  "lab_external_collector",
  "lab_treasury_approver",
  "slaughterhouse_custody_keeper",
  "social_media_manager",
  "marketing_sales_viewer",
  "lab_treasury_viewer",
  "cocgo_courier",
  "cost_accountant",
  "main_treasury_accountant",
  "main_treasury_approver",
];

const sorted = (paths: Iterable<string>) => [...paths].sort();

function oldReachable(role: string): string[] {
  return OLD_HR_NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => item.path);
}

function newReachable(role: string): string[] {
  return hrReachablePathsForRoles([role]);
}

describe("HR sidebar groups keep the same per-role reachable routes", () => {
  it("assigns every previous HR sidebar item to exactly one group", () => {
    const groupedPaths = HR_SIDEBAR_GROUPS.flatMap((group) => group.pages.map((page) => page.path));
    expect(sorted(groupedPaths)).toEqual(sorted(OLD_HR_NAV_ITEMS.map((item) => item.path)));
    expect(new Set(groupedPaths).size).toBe(groupedPaths.length);
    expect(HR_NAV_PAGES).toHaveLength(OLD_HR_NAV_ITEMS.length);
  });

  it("keeps each destination page's original role list", () => {
    for (const oldItem of OLD_HR_NAV_ITEMS) {
      const page = HR_NAV_PAGES.find((p) => p.path === oldItem.path);
      expect(page, oldItem.path).toBeTruthy();
      expect(sorted(page!.roles)).toEqual(sorted(oldItem.roles));
    }
  });

  it("shows exactly the three approved HR sidebar groups", () => {
    const hr = moduleSections.find((section) => section.id === "hr");
    expect(hr).toBeTruthy();
    expect(hr!.items.map((item) => item.label)).toEqual([
      "شؤون الموظفين",
      "السلف والخصومات والقبض",
      "الحسابات والصلاحيات",
    ]);
    expect(hr!.items.map((item) => item.path)).toEqual(HR_SIDEBAR_GROUPS.map((group) => group.path));
  });

  it.each(ALL_ROLES)("role %s reaches the same HR routes from the old and new nav", (role) => {
    expect(sorted(newReachable(role))).toEqual(sorted(oldReachable(role)));
  });

  it.each(ALL_ROLES)("role %s sees a group only when it has at least one visible tile", (role) => {
    for (const group of HR_SIDEBAR_GROUPS) {
      const tiles = hrVisibleTiles(group, [role]);
      expect(hrGroupVisibleForRoles(group, [role])).toBe(tiles.length > 0);
      const sidebarItem = moduleSections
        .find((section) => section.id === "hr")!
        .items.find((item) => item.path === group.path)!;
      const sidebarWouldShow = (sidebarItem.roles as readonly string[]).includes(role);
      expect(sidebarWouldShow).toBe(tiles.length > 0);
    }
  });

  it("does not grant HR destinations to roles that previously had none", () => {
    const previouslyBlocked = ALL_ROLES.filter((role) => oldReachable(role).length === 0);
    expect(previouslyBlocked.length).toBeGreaterThan(0);
    for (const role of previouslyBlocked) {
      expect(newReachable(role)).toEqual([]);
    }
  });
});

// Keep AppRole referenced so the role union stays aligned with auth.
const _roleCheck: AppRole = "hr_manager";
void _roleCheck;
