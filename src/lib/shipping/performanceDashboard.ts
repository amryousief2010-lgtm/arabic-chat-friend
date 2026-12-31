export type DashboardShipment = {
  waybill: string;
  status_code: number;
  cod: number | null;
  created_at: string;
  courier_id: string | null;
  branch_id: string | null;
  sender_name: string | null;
  failure_reason_id: number | null;
};

export type DashboardScope = "client" | "courier" | "branch" | "company";

export type PeriodKey = "today" | "week" | "month" | "year" | "custom";

const RETURNED = new Set([7, 8, 14, 20, 21, 22, 24, 25, 28, 31]);
const ARRIVED = new Set([4, 5, 6, 7, 8, 13, 14, 17, 18, 19, 20, 21, 22, 24, 25, 27, 28, 31]);

export function cairoYmd(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function periodRange(period: PeriodKey, now: Date, customFrom?: string, customTo?: string): { from: string; to: string } {
  const today = cairoYmd(now);
  if (period === "custom" && customFrom && customTo) return { from: customFrom, to: customTo };
  if (period === "today") return { from: today, to: today };
  if (period === "week") {
    const start = new Date(`${today}T12:00:00Z`);
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: cairoYmd(start), to: today };
  }
  if (period === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export function previousRange(range: { from: string; to: string }): { from: string; to: string } {
  const from = new Date(`${range.from}T12:00:00Z`);
  const to = new Date(`${range.to}T12:00:00Z`);
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  const prevTo = new Date(from);
  prevTo.setUTCDate(prevTo.getUTCDate() - 1);
  const prevFrom = new Date(prevTo);
  prevFrom.setUTCDate(prevFrom.getUTCDate() - (days - 1));
  return { from: prevFrom.toISOString().slice(0, 10), to: prevTo.toISOString().slice(0, 10) };
}

export function inCairoRange(iso: string, range: { from: string; to: string }): boolean {
  const day = cairoYmd(iso);
  return day >= range.from && day <= range.to;
}

export function scopeShipments(
  rows: DashboardShipment[],
  scope: DashboardScope,
  scopeId: string,
): DashboardShipment[] {
  if (scope === "company" || !scopeId) return rows;
  if (scope === "client") return rows.filter((row) => (row.sender_name || "") === scopeId);
  if (scope === "courier") return rows.filter((row) => row.courier_id === scopeId);
  return rows.filter((row) => row.branch_id === scopeId);
}

function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export type PerformanceMetrics = {
  orders: number;
  delivered: number;
  returned: number;
  arrived: number;
  exchanges: number;
  partial: number;
  cancelled: number;
  refusedUnpaid: number;
  returnedPaid: number;
  deliveryRate: number;
  arrivalRate: number;
  returnRate: number;
  exchangeRate: number;
  partialRate: number;
  cancelRate: number;
  refusedRate: number;
  returnedPaidRate: number;
  day1: number;
  day2: number;
  day3: number;
  avgDeliveryHours: number;
  avgReturnHours: number;
  deliveryOnTime: number;
  deliverySlaBase: number;
  returnOnTime: number;
  returnSlaBase: number;
};

export function computePerformance(rows: DashboardShipment[]): PerformanceMetrics {
  const orders = rows.length;
  const delivered = rows.filter((row) => row.status_code === 5).length;
  const returned = rows.filter((row) => RETURNED.has(row.status_code)).length;
  const arrived = rows.filter((row) => ARRIVED.has(row.status_code)).length;
  const exchanges = rows.filter((row) => row.status_code === 17 || row.status_code === 22).length;
  const partial = rows.filter((row) => row.status_code === 18).length;
  const cancelled = rows.filter((row) => row.failure_reason_id === 2).length;
  const refusedUnpaid = rows.filter((row) => row.status_code === 25).length;
  const returnedPaid = rows.filter((row) => row.status_code === 20).length;
  return {
    orders,
    delivered,
    returned,
    arrived,
    exchanges,
    partial,
    cancelled,
    refusedUnpaid,
    returnedPaid,
    deliveryRate: pct(delivered, orders),
    arrivalRate: pct(arrived, orders),
    returnRate: pct(returned, orders),
    exchangeRate: pct(exchanges, orders),
    partialRate: pct(partial, orders),
    cancelRate: pct(cancelled, orders),
    refusedRate: pct(refusedUnpaid, orders),
    returnedPaidRate: pct(returnedPaid, orders),
    // Status history is the only source for elapsed delivery/return time.
    // When that table has no rows these stay 0.
    day1: 0,
    day2: 0,
    day3: 0,
    avgDeliveryHours: 0,
    avgReturnHours: 0,
    deliveryOnTime: 0,
    deliverySlaBase: 0,
    returnOnTime: 0,
    returnSlaBase: 0,
  };
}

export function applyHistoryTiming(
  metrics: PerformanceMetrics,
  rows: DashboardShipment[],
  history: { shipment_id: string; to_code: number; created_at: string }[],
  shipmentIds: Map<string, string>,
): PerformanceMetrics {
  if (!history.length) return metrics;
  const created = new Map(rows.map((row) => [shipmentIds.get(row.waybill) || "", row.created_at]));
  const deliveredAt = new Map<string, string>();
  const returnedAt = new Map<string, string>();
  for (const event of history) {
    if (event.to_code === 5 && !deliveredAt.has(event.shipment_id)) deliveredAt.set(event.shipment_id, event.created_at);
    if (RETURNED.has(event.to_code) && !returnedAt.has(event.shipment_id)) returnedAt.set(event.shipment_id, event.created_at);
  }
  const hours = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 36e5;
  const deliveryHours: number[] = [];
  let day1 = 0;
  let day2 = 0;
  let day3 = 0;
  let deliveryOnTime = 0;
  for (const [id, at] of deliveredAt) {
    const start = created.get(id);
    if (!start) continue;
    const h = hours(start, at);
    if (h < 0) continue;
    deliveryHours.push(h);
    const days = h / 24;
    if (days <= 1) day1 += 1;
    else if (days <= 2) day2 += 1;
    else if (days <= 3) day3 += 1;
    if (days <= 3) deliveryOnTime += 1;
  }
  const returnHours: number[] = [];
  let returnOnTime = 0;
  for (const [id, at] of returnedAt) {
    const start = created.get(id);
    if (!start) continue;
    const h = hours(start, at);
    if (h < 0) continue;
    returnHours.push(h);
    if (h / 24 <= 3) returnOnTime += 1;
  }
  const avg = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0);
  return {
    ...metrics,
    day1,
    day2,
    day3,
    avgDeliveryHours: avg(deliveryHours),
    avgReturnHours: avg(returnHours),
    deliveryOnTime,
    deliverySlaBase: deliveryHours.length,
    returnOnTime,
    returnSlaBase: returnHours.length,
  };
}
