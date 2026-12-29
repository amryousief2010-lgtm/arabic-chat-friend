import { describe, expect, it } from "vitest";
import {
  COMPLAINT_STATUSES, COMPLAINT_TYPES, REQUEST_TYPES, TASK_STATUSES, TASK_TYPES,
  ZODEX_REPORTS, ageBucket, deliveryReturnRows, pickupByDay, rate, shipmentAgeRows,
} from "../shipping/reports";

const ships = [
  { waybill: "ZX1", status_code: 5, cod: 100, created_at: "2026-12-01T00:00:00Z", governorate_id: "g1" },
  { waybill: "ZX2", status_code: 4, cod: 200, created_at: "2026-12-20T00:00:00Z", governorate_id: "g1" },
  { waybill: "ZX3", status_code: 8, cod: 50, created_at: "2026-12-02T00:00:00Z", governorate_id: "g2" },
];

describe("shipping reports phase 4", () => {
  it("lists all 14 Zodex reports", () => {
    expect(ZODEX_REPORTS).toHaveLength(14);
    expect(new Set(ZODEX_REPORTS.map((r) => r.id)).size).toBe(14);
  });
  it("buckets shipment ages and monthly pickups", () => {
    expect(ageBucket(1)).toBe("يوم 1");
    expect(ageBucket(20)).toBe("أكثر من أسبوعين");
    const ages = shipmentAgeRows(ships, new Date("2026-12-29T00:00:00Z"));
    expect(ages.reduce((n, r) => n + Number(r.العدد), 0)).toBe(1);
    expect(pickupByDay(ships, "2026-12")).toHaveLength(3);
  });
  it("computes delivery and return rates by governorate", () => {
    const rows = deliveryReturnRows(ships, (id) => (id === "g1" ? "الجيزة" : "القاهرة"));
    expect(rows.find((r) => r.المحافظة === "الجيزة")?.["نسبة التسليم"]).toBe(rate(1, 2));
  });
  it("keeps the unused module catalogs at Zodex counts", () => {
    expect(TASK_TYPES).toHaveLength(14);
    expect(TASK_STATUSES).toHaveLength(9);
    expect(REQUEST_TYPES).toHaveLength(8);
    expect(COMPLAINT_TYPES).toHaveLength(4);
    expect(COMPLAINT_STATUSES).toHaveLength(6);
  });
});
