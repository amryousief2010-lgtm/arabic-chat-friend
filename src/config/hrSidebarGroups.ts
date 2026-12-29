import type { LucideIcon } from "lucide-react";
import {
  KeyRound,
  LayoutDashboard,
  Network,
  Receipt,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { AppRole } from "@/hooks/useAuth";

export interface HrNavPage {
  icon: LucideIcon;
  label: string;
  path: string;
  roles: AppRole[];
  description: string;
}

export type HrSidebarGroupId = "staff-affairs" | "advances-deductions-payday" | "accounts-permissions";

export interface HrSidebarGroup {
  id: HrSidebarGroupId;
  icon: LucideIcon;
  label: string;
  path: string;
  description: string;
  pages: HrNavPage[];
}

/**
 * Canonical HR destination pages. Paths, labels, and per-role lists match the
 * previous flat sidebar items so access stays identical after grouping.
 */
export const HR_NAV_PAGES: HrNavPage[] = [
  {
    icon: LayoutDashboard,
    label: "لوحة شؤون الموظفين",
    path: "/hr",
    roles: ["general_manager", "executive_manager", "hr_manager"],
    description: "متابعة الموظفين وأماكن العمل والوصول السريع",
  },
  {
    icon: UsersRound,
    label: "بيانات الموظفين",
    path: "/hr/employees",
    roles: ["general_manager", "executive_manager", "accountant"],
    description: "عرض وتعديل بيانات كل موظف",
  },
  {
    icon: Network,
    label: "أماكن العمل والأقسام",
    path: "/hr/work-locations",
    roles: ["general_manager", "executive_manager", "hr_manager"],
    description: "إدارة الأقسام وأماكن عمل الموظفين",
  },
  {
    icon: Receipt,
    label: "تقرير سلف الموظفين",
    path: "/hr/advances-report",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
    description: "سلف الموظفين وحركاتها",
  },
  {
    icon: Receipt,
    label: "خصومات الموظفين",
    path: "/hr/deductions",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
    description: "خصومات الموظفين المعتمدة",
  },
  {
    icon: Wallet,
    label: "تقرير قبض موظفي يوم 1",
    path: "/hr/payday-report",
    roles: ["general_manager", "executive_manager", "hr_manager", "accountant", "financial_manager"],
    description: "قبض موظفي يوم 1",
  },
  {
    icon: KeyRound,
    label: "حسابات دخول الموظفين",
    path: "/modules/hr",
    roles: ["general_manager", "executive_manager", "hr_manager"],
    description: "حسابات الدخول وكلمات السر والإيميل",
  },
  {
    icon: Users,
    label: "إدارة المستخدمين والصلاحيات",
    path: "/employees",
    roles: ["general_manager"],
    description: "المستخدمون وأدوارهم وصلاحياتهم",
  },
];

const pageByPath = (path: string): HrNavPage => {
  const page = HR_NAV_PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`Unknown HR nav path: ${path}`);
  return page;
};

export const HR_SIDEBAR_GROUPS: HrSidebarGroup[] = [
  {
    id: "staff-affairs",
    icon: UsersRound,
    label: "شؤون الموظفين",
    path: "/hr/staff-affairs",
    description: "لوحة شؤون الموظفين وبياناتهم وأماكن العمل والأقسام",
    pages: [pageByPath("/hr"), pageByPath("/hr/employees"), pageByPath("/hr/work-locations")],
  },
  {
    id: "advances-deductions-payday",
    icon: Wallet,
    label: "السلف والخصومات والقبض",
    path: "/hr/advances-deductions-payday",
    description: "تقارير السلف والخصومات وقبض يوم 1",
    pages: [
      pageByPath("/hr/advances-report"),
      pageByPath("/hr/deductions"),
      pageByPath("/hr/payday-report"),
    ],
  },
  {
    id: "accounts-permissions",
    icon: KeyRound,
    label: "الحسابات والصلاحيات",
    path: "/hr/accounts-permissions",
    description: "حسابات دخول الموظفين وإدارة المستخدمين والصلاحيات",
    pages: [pageByPath("/modules/hr"), pageByPath("/employees")],
  },
];

export const HR_SECTION_ROLES: AppRole[] = [
  "general_manager",
  "executive_manager",
  "hr_manager",
  "accountant",
  "financial_manager",
];

export function hrPageVisibleForRoles(page: HrNavPage, userRoles: readonly string[]): boolean {
  return userRoles.some((role) => (page.roles as readonly string[]).includes(role));
}

export function hrGroupVisibleForRoles(group: HrSidebarGroup, userRoles: readonly string[]): boolean {
  return group.pages.some((page) => hrPageVisibleForRoles(page, userRoles));
}

export function hrGroupAllowedRoles(group: HrSidebarGroup): AppRole[] {
  return Array.from(new Set(group.pages.flatMap((page) => page.roles)));
}

export function hrVisibleTiles(group: HrSidebarGroup, userRoles: readonly string[]): HrNavPage[] {
  return group.pages.filter((page) => hrPageVisibleForRoles(page, userRoles));
}

/** Destination HR routes reachable from the grouped sidebar for the given roles. */
export function hrReachablePathsForRoles(userRoles: readonly string[]): string[] {
  return HR_SIDEBAR_GROUPS.flatMap((group) =>
    hrGroupVisibleForRoles(group, userRoles)
      ? hrVisibleTiles(group, userRoles).map((page) => page.path)
      : [],
  );
}

export function findHrSidebarGroup(id: HrSidebarGroupId): HrSidebarGroup {
  const group = HR_SIDEBAR_GROUPS.find((g) => g.id === id);
  if (!group) throw new Error(`Unknown HR sidebar group: ${id}`);
  return group;
}

export function hrGroupForPath(pathname: string): HrSidebarGroup | undefined {
  return HR_SIDEBAR_GROUPS.find((group) => {
    if (group.path === pathname) return true;
    return group.pages.some(
      (page) =>
        pathname === page.path ||
        (page.path === "/hr/employees" && pathname.startsWith("/hr/employees/")),
    );
  });
}

export function sidebarHrItemIsActive(itemPath: string, pathname: string): boolean {
  if (itemPath === pathname) return true;
  const group = HR_SIDEBAR_GROUPS.find((g) => g.path === itemPath);
  if (!group) return false;
  return hrGroupForPath(pathname)?.id === group.id;
}

export function isHrNavPath(pathname: string): boolean {
  return (
    pathname === "/employees" ||
    pathname === "/modules/hr" ||
    pathname === "/hr" ||
    pathname.startsWith("/hr/")
  );
}
