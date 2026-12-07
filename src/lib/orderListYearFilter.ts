/**
 * Orders-list year pinning.
 *
 * Operational filters (warehouse, status, fulfillment, …) query the current
 * Africa/Cairo month unless the user set a period, a month, a year, or a
 * year-group tab. An explicit year without a month still spans that year.
 *
 * A product filter is not a date-scoping operational filter: it searches every
 * year unless the user explicitly picks a year or a month. Combined with
 * warehouse/status/… and no explicit date, it uses the whole pinned year
 * rather than only the current month, so the month dropdown («كل الشهور»)
 * and the year dropdown stay truthful.
 *
 * Default unfiltered view keeps year = "all" so the existing current-month
 * prefetch can stay fast. Period presets and year-group tabs keep owning their
 * own date window. Cairo and Asia/Riyadh share the same civil month.
 *
 * A non-empty search ignores that date window. Results come from every month
 * and year even when a month, a year, a year-group tab, or a period is
 * selected. Clearing the search restores the date window.
 */

import {
  cairoMonthStartUTC,
  cairoWallClockToUTC,
  cairoYearStartUTC,
  currentCairoYearMonth,
} from "@/lib/cairoDate";

export const ALL_YEARS_VALUE = "all";

export type OrderListYearPin = "implicit" | "explicit";

export type OrderListOperationalFilterInputs = {
  status?: string;
  warehouseChip?: string;
  month?: string;
  fulfillment?: string;
  route?: string;
  governorate?: string;
  product?: string;
  collectionMethod?: string;
  moderator?: string;
};

function isActiveFilter(value?: string): boolean {
  return !!value && value !== ALL_YEARS_VALUE;
}

/** Current calendar year in the app timezone (Africa/Cairo; same civil year as Asia/Riyadh). */
export function currentAppCalendarYear(now: Date = new Date()): number {
  return currentCairoYearMonth(now).year;
}

export function hasOrderListOperationalFilters(
  filters: OrderListOperationalFilterInputs,
): boolean {
  // Product is intentionally omitted: it must not pin the year or the
  // current month on its own. See implicitOperationalFilterUsesCurrentMonth.
  return (
    isActiveFilter(filters.status) ||
    isActiveFilter(filters.warehouseChip) ||
    isActiveFilter(filters.month) ||
    isActiveFilter(filters.fulfillment) ||
    isActiveFilter(filters.route) ||
    isActiveFilter(filters.governorate) ||
    isActiveFilter(filters.collectionMethod) ||
    isActiveFilter(filters.moderator)
  );
}

export function resolveEffectiveOrderListYear(args: {
  filterYear: string;
  yearPin: OrderListYearPin;
  operationalFiltersActive: boolean;
  yearGroup?: string;
  hasExplicitPeriod?: boolean;
  now?: Date;
}): string {
  if (args.yearPin === "explicit") return args.filterYear;
  if (args.hasExplicitPeriod) return ALL_YEARS_VALUE;
  if (args.yearGroup && args.yearGroup !== ALL_YEARS_VALUE) return ALL_YEARS_VALUE;
  if (args.operationalFiltersActive) {
    return String(currentAppCalendarYear(args.now));
  }
  return args.filterYear || ALL_YEARS_VALUE;
}

const MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

/** Warehouse, status, and the other list filters with no date choice of their own.
 *  A product filter never triggers this implicit current-month clamp. */
export function implicitOperationalFilterUsesCurrentMonth(args: {
  operationalFiltersActive: boolean;
  yearPin: OrderListYearPin;
  hasExplicitPeriod?: boolean;
  hasSearch?: boolean;
  filterMonth: string;
  yearGroup?: string;
  product?: string;
}): boolean {
  if (isActiveFilter(args.product)) return false;
  return (
    args.operationalFiltersActive &&
    args.yearPin !== "explicit" &&
    !args.hasExplicitPeriod &&
    !args.hasSearch &&
    args.filterMonth === ALL_YEARS_VALUE &&
    (!args.yearGroup || args.yearGroup === ALL_YEARS_VALUE)
  );
}

export function currentCairoMonthLabel(now: Date = new Date()): string {
  const { year, monthIndex0 } = currentCairoYearMonth(now);
  return `${MONTHS_AR[monthIndex0]} ${year}`;
}

/** Default current-month badge. Standard Arabic: typing a search spans every month and year. */
export function currentMonthSearchBadge(monthName: string): string {
  return `عرض طلبات ${monthName} فقط. عند الكتابة في البحث تُعرض النتائج من كل الشهور والسنوات.`;
}

/**
 * Client-side month / year / year-group / period check.
 * A search term matches every date, including rows outside the selected month.
 */
export function orderMatchesListDateScope(args: {
  hasSearch: boolean;
  filterMonth: string;
  effectiveYear: string;
  yearGroup: string;
  orderYear: number;
  orderMonth: number;
  orderYMD: string;
  activePeriod?: { fromYMD: string; toYMD: string } | null;
}): boolean {
  if (args.hasSearch) return true;
  const matchesYearGroup =
    args.yearGroup === ALL_YEARS_VALUE ||
    (args.yearGroup === "2026" && args.orderYear >= 2026) ||
    (args.yearGroup === "pre2026" && args.orderYear < 2026);
  const matchesMonth =
    args.filterMonth === ALL_YEARS_VALUE || String(args.orderMonth) === args.filterMonth;
  const matchesYear =
    args.effectiveYear === ALL_YEARS_VALUE || String(args.orderYear) === args.effectiveYear;
  const period = args.activePeriod;
  const matchesPeriod =
    !period || (args.orderYMD >= period.fromYMD && args.orderYMD <= period.toYMD);
  return matchesYearGroup && matchesMonth && matchesYear && matchesPeriod;
}

export function shouldRestrictOrdersToCurrentMonth(args: {
  hasSearch: boolean;
  hasPeriod: boolean;
  filterMonth: string;
  effectiveYear: string;
  yearPin: OrderListYearPin;
  yearGroup: string;
  isShippingCompany: boolean;
  product?: string;
}): boolean {
  if (isActiveFilter(args.product)) return false;
  return (
    !args.hasSearch &&
    !args.hasPeriod &&
    args.filterMonth === ALL_YEARS_VALUE &&
    args.effectiveYear === ALL_YEARS_VALUE &&
    args.yearPin !== "explicit" &&
    args.yearGroup === ALL_YEARS_VALUE &&
    !args.isShippingCompany
  );
}

export function resolveOrderListDateBounds(args: {
  activePeriod?: { fromYMD: string; toYMD: string } | null;
  effectiveYear: string;
  filterMonth: string;
  yearGroup: string;
  restrictToCurrentMonth: boolean;
  /** Warehouse/status/… with no explicit month, year, or period. */
  scopeImplicitYearToCurrentMonth?: boolean;
  /** Search spans every month and year, even when a date filter is selected. */
  hasSearch?: boolean;
  now?: Date;
}): { startDate: string | null; endDate: string | null } {
  if (args.hasSearch) return { startDate: null, endDate: null };
  const now = args.now ?? new Date();
  let startDate: string | null = null;
  let endDate: string | null = null;

  if (args.activePeriod) {
    const [fy, fm, fd] = args.activePeriod.fromYMD.split("-").map(Number);
    const [ty, tm, td] = args.activePeriod.toYMD.split("-").map(Number);
    startDate = cairoWallClockToUTC(fy, fm - 1, fd, 0, 0, 0).toISOString();
    endDate = new Date(
      cairoWallClockToUTC(ty, tm - 1, td, 0, 0, 0).getTime() + 26 * 60 * 60 * 1000,
    ).toISOString();
    return { startDate, endDate };
  }

  if (args.effectiveYear !== ALL_YEARS_VALUE) {
    const y = Number(args.effectiveYear);
    if (args.filterMonth !== ALL_YEARS_VALUE) {
      const m = Number(args.filterMonth);
      startDate = cairoMonthStartUTC(y, m - 1).toISOString();
      endDate = cairoMonthStartUTC(y, m).toISOString();
    } else if (args.scopeImplicitYearToCurrentMonth) {
      const { year, monthIndex0 } = currentCairoYearMonth(now);
      startDate = cairoMonthStartUTC(year, monthIndex0).toISOString();
      endDate = cairoMonthStartUTC(year, monthIndex0 + 1).toISOString();
    } else {
      startDate = cairoYearStartUTC(y).toISOString();
      endDate = cairoYearStartUTC(y + 1).toISOString();
    }
    return { startDate, endDate };
  }

  if (args.yearGroup === "2026") {
    return { startDate: cairoYearStartUTC(2026).toISOString(), endDate: null };
  }
  if (args.yearGroup === "pre2026") {
    return { startDate: null, endDate: cairoYearStartUTC(2026).toISOString() };
  }
  if (args.restrictToCurrentMonth) {
    const { year, monthIndex0 } = currentCairoYearMonth(now);
    return {
      startDate: cairoMonthStartUTC(year, monthIndex0).toISOString(),
      endDate: cairoMonthStartUTC(year, monthIndex0 + 1).toISOString(),
    };
  }

  return { startDate, endDate };
}
