import { describe, expect, it } from "vitest";
import {
  COMPLAINT_STATUSES, COMPLAINT_TYPES, MERCHANT_CATEGORIES, MERCHANT_PRODUCTS_215,
  REQUEST_STATUSES, REQUEST_TRANSPORTS, REQUEST_TYPES, TASK_STATUSES, TASK_TYPES,
  ZODEX_REPORTS, ageBucket, courierDebtRows, deliveryReturnRows, pickupByDay, rate, shipmentAgeRows,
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
  it("ages courier debt from each safe date and keeps a branch scope", () => {
    const now = new Date("2026-12-31T00:00:00Z");
    const rows = courierDebtRows([
      { display_name: "قريب", kind: "courier", branch_name: "فرع المهندسين", imported_balance: 10, created_at: "2026-12-30T00:00:00Z" },
      { display_name: "قديم", kind: "courier", branch_name: "مصر", imported_balance: 20, created_at: "2026-12-01T00:00:00Z" },
      { display_name: "مدير", kind: "manager", branch_name: "فرع المهندسين", imported_balance: 5, created_at: "2026-12-01T00:00:00Z" },
    ], now);
    expect(rows).toEqual([
      { المندوب: "قريب", الرصيد: 10, العمر: "يوم 1" },
      { المندوب: "قديم", الرصيد: 20, العمر: "أكثر من أسبوعين" },
    ]);
    expect(courierDebtRows([
      { display_name: "قريب", kind: "courier", branch_name: "فرع المهندسين ", imported_balance: 10, created_at: "2026-12-30T00:00:00Z" },
      { display_name: "قديم", kind: "courier", branch_name: "مصر", imported_balance: 20, created_at: "2026-12-01T00:00:00Z" },
    ], now, "فرع المهندسين")).toHaveLength(1);
  });
  it("computes delivery and return rates by governorate", () => {
    const rows = deliveryReturnRows(ships, (id) => (id === "g1" ? "الجيزة" : "القاهرة"));
    expect(rows.find((r) => r.المحافظة === "الجيزة")?.["نسبة التسليم"]).toBe(rate(1, 2));
  });
  it("keeps the unused module catalogs at Zodex counts", () => {
    expect(TASK_TYPES).toHaveLength(14);
    expect(TASK_STATUSES).toHaveLength(9);
    expect(REQUEST_TYPES).toHaveLength(8);
    expect(REQUEST_STATUSES).toHaveLength(8);
    expect(REQUEST_TRANSPORTS).toHaveLength(4);
    expect(COMPLAINT_TYPES).toHaveLength(4);
    expect(COMPLAINT_STATUSES).toHaveLength(6);
  });
  it("uses the portal labels and codes, including the onhlold spelling", () => {
    expect(TASK_TYPES[0]).toMatchObject({ label: "استفسار", code: "1" });
    expect(TASK_TYPES[11].label).toBe("مكافاء");
    expect(TASK_STATUSES[1]).toMatchObject({ label: "جارى التنفيذ", code: "onhold" });
    expect(REQUEST_TYPES[5]).toMatchObject({ label: "تحديد ميعاد لشحنة", code: "تأجيل شحنة" });
    expect(REQUEST_TRANSPORTS.map((t) => t.code)).toEqual(["motorcycle", "minivan", "pickup_car", "truck"]);
    expect(COMPLAINT_STATUSES[1].code).toBe("onhlold");
  });
  it("seeds the 11 stock categories and 24 sender-215 products with blank SKUs", () => {
    expect(MERCHANT_CATEGORIES).toHaveLength(11);
    expect(MERCHANT_CATEGORIES.map((c) => c.id)).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25]);
    expect(MERCHANT_PRODUCTS_215).toHaveLength(24);
    expect(MERCHANT_PRODUCTS_215.every((p) => p.sku === "")).toBe(true);
    expect(MERCHANT_PRODUCTS_215.find((p) => p.id === 156)).toMatchObject({ name: "كباب", price: 190, stock: 24, shelf: "1" });
    expect(MERCHANT_PRODUCTS_215.find((p) => p.id === 131)).toMatchObject({ name: "لحم نعام مشفي", stock: 13 });
  });
});
