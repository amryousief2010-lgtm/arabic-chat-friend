import { describe, expect, it } from "vitest";
import { applyHistoryTiming, computePerformance, inCairoRange, periodRange } from "@/lib/shipping/performanceDashboard";

describe("shipping performance dashboard", () => {
  it("counts orders created inside the Cairo month", () => {
    const range = periodRange("month", new Date("2026-12-30T12:00:00Z"));
    expect(range.from).toBe("2026-12-01");
    expect(inCairoRange("2026-11-30T21:30:00Z", range)).toBe(false);
    expect(inCairoRange("2026-12-01T00:30:00+02:00", range)).toBe(true);
  });

  it("derives delivery and return rates from shipment status", () => {
    const metrics = computePerformance([
      { waybill: "A", status_code: 5, cod: 10, created_at: "2026-12-02T10:00:00Z", courier_id: null, branch_id: null, sender_name: "A", failure_reason_id: null },
      { waybill: "B", status_code: 7, cod: 10, created_at: "2026-12-03T10:00:00Z", courier_id: null, branch_id: null, sender_name: "A", failure_reason_id: null },
      { waybill: "C", status_code: 1, cod: 10, created_at: "2026-12-04T10:00:00Z", courier_id: null, branch_id: null, sender_name: "A", failure_reason_id: 2 },
    ]);
    expect(metrics.orders).toBe(3);
    expect(metrics.delivered).toBe(1);
    expect(metrics.returned).toBe(1);
    expect(metrics.cancelled).toBe(1);
    expect(metrics.avgDeliveryHours).toBe(0);
  });

  it("computes delivery hours from real production status history timestamps", () => {
    const rows = [
      { waybill: "ZX804113439", status_code: 5, cod: 0, created_at: "2026-12-24T20:08:19Z", courier_id: null, branch_id: null, sender_name: null, failure_reason_id: null },
      { waybill: "ZX804113593", status_code: 14, cod: 0, created_at: "2026-12-29T01:25:34Z", courier_id: null, branch_id: null, sender_name: null, failure_reason_id: null },
    ];
    const ids = new Map([["ZX804113439", "ship-delivered"], ["ZX804113593", "ship-returned"]]);
    const metrics = applyHistoryTiming(computePerformance(rows), rows, [
      { shipment_id: "ship-delivered", to_code: 5, created_at: "2026-12-30T08:07:09.891216Z" },
      { shipment_id: "ship-returned", to_code: 14, created_at: "2026-12-30T08:07:17.118788Z" },
    ], ids);
    expect(metrics.deliverySlaBase).toBe(1);
    expect(metrics.avgDeliveryHours).toBe(132);
    expect(metrics.returnSlaBase).toBe(1);
    expect(metrics.avgReturnHours).toBe(30.7);
    expect(metrics.deliveryOnTime).toBe(0);
  });
});
