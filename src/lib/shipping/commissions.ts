/** Zodex courier commission: delivery fee 120 = 100 courier / 20 company, with overrides. */

export const DEFAULT_DELIVERY_FEE = 120;
export const DEFAULT_COURIER_SHARE = 100;
export const DEFAULT_COMPANY_SHARE = 20;

export type CommissionOutcome =
  | "delivery"
  | "exchange"
  | "partial"
  | "returns"
  | "refused"
  | "returned_shipping_paid"
  | "pickup";

export const COMMISSION_OUTCOMES: { id: CommissionOutcome; name: string; statuses: number[] }[] = [
  { id: "delivery", name: "تسليم", statuses: [5] },
  { id: "exchange", name: "استبدال", statuses: [17, 22] },
  { id: "partial", name: "جزئي", statuses: [18, 21] },
  { id: "returns", name: "مرتجع", statuses: [7, 8, 14, 24, 28, 31] },
  { id: "refused", name: "رفض", statuses: [25] },
  { id: "returned_shipping_paid", name: "مرتجع والشحن مدفوع", statuses: [20] },
  { id: "pickup", name: "بيك أب", statuses: [2, 32] },
];

export const DEFAULT_OUTCOME_SHARES: Record<CommissionOutcome, { courier: number; company: number }> = {
  delivery: { courier: DEFAULT_COURIER_SHARE, company: DEFAULT_COMPANY_SHARE },
  exchange: { courier: DEFAULT_COURIER_SHARE, company: DEFAULT_COMPANY_SHARE },
  partial: { courier: DEFAULT_COURIER_SHARE, company: DEFAULT_COMPANY_SHARE },
  returns: { courier: 0, company: 0 },
  refused: { courier: 0, company: 0 },
  returned_shipping_paid: { courier: 0, company: DEFAULT_DELIVERY_FEE },
  pickup: { courier: 0, company: 0 },
};

export function outcomeForStatus(statusCode: number): CommissionOutcome | null {
  return COMMISSION_OUTCOMES.find((o) => o.statuses.includes(statusCode))?.id ?? null;
}

export type CommissionInput = {
  statusCode: number;
  courierOverride?: number | null;
  companyOverride?: number | null;
  workAreaCourier?: number | null;
  workAreaCompany?: number | null;
  ruleCourier?: number | null;
  ruleCompany?: number | null;
};

export type CommissionSplit = {
  outcome: CommissionOutcome | null;
  courier: number;
  company: number;
  fee: number;
  source: "courier_override" | "work_area" | "status_rule" | "default";
};

/** Per-courier override wins, then work-area row, then status rule, then the 100/20 default. */
export function resolveCommission(input: CommissionInput): CommissionSplit {
  const outcome = outcomeForStatus(input.statusCode);
  const fallback = outcome ? DEFAULT_OUTCOME_SHARES[outcome] : { courier: 0, company: 0 };
  if (input.courierOverride != null || input.companyOverride != null) {
    const courier = input.courierOverride ?? fallback.courier;
    const company = input.companyOverride ?? fallback.company;
    return { outcome, courier, company, fee: courier + company, source: "courier_override" };
  }
  if (input.workAreaCourier != null || input.workAreaCompany != null) {
    const courier = input.workAreaCourier ?? fallback.courier;
    const company = input.workAreaCompany ?? fallback.company;
    return { outcome, courier, company, fee: courier + company, source: "work_area" };
  }
  if (input.ruleCourier != null || input.ruleCompany != null) {
    const courier = input.ruleCourier ?? fallback.courier;
    const company = input.ruleCompany ?? fallback.company;
    return { outcome, courier, company, fee: courier + company, source: "status_rule" };
  }
  return { outcome, courier: fallback.courier, company: fallback.company, fee: fallback.courier + fallback.company, source: "default" };
}

export function sheetTotals(rows: { cod?: number | null }[]): { count: number; cod: number } {
  return {
    count: rows.length,
    cod: rows.reduce((sum, row) => sum + (Number(row.cod) || 0), 0),
  };
}

export function successRate(delivered: number, attempted: number): number {
  if (attempted <= 0) return 0;
  return Math.round((delivered / attempted) * 1000) / 10;
}

export function turnoverRate(delivered: number, assigned: number): number {
  if (assigned <= 0) return 0;
  return Math.round((delivered / assigned) * 1000) / 10;
}
