import { describe, expect, it } from "vitest";
import {
  buildTrackingView, currentCairoMonthRange, filterTrackingRows, groupTrackingRows,
  last30CairoDaysRange, listPriceValue, previousCairoMonthRange,
  sheetOrderValue, trackingGroup,
} from "../zodexOrderTracking";

const base = {
  bill_no: "ZX1",
  created_at: "2026-12-10T10:00:00Z",
  items: [{ name: "لحم صافي", qty: 1, list_price: 500, unit_price: 390 }],
  discount: 20,
  coceg_total: 390,
};

describe("zodex order tracking colours and groups", () => {
  it("warehouse / pickup is white", () => {
    const v = buildTrackingView({ ...base, status_id: 1 });
    expect(v.group).toBe("warehouse");
    expect(v.row_bg).toBe("#FFFFFF");
  });
  it("in delivery is orange full row", () => {
    const v = buildTrackingView({ ...base, status_id: 4 });
    expect(v.group).toBe("in_delivery");
    expect(v.row_bg).toBe("#F79646");
  });
  it("delivered and not settled is yellow", () => {
    const v = buildTrackingView({ ...base, status_id: 5, coceg_status: "delivered" });
    expect(v.group).toBe("delivered_unsettled");
    expect(v.row_bg).toBe("#FFF2CC");
  });
  it("cancelled goes to the cancelled list with red", () => {
    const { active, cancelled } = groupTrackingRows([
      { ...base, bill_no: "ZXA", status_id: 4 },
      { ...base, bill_no: "ZXB", status_id: 14, coceg_status: "cancelled" },
    ]);
    expect(active.map((r) => r.bill_no)).toEqual(["ZXA"]);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0].row_bg).toBe("#F4CCCC");
  });
  it("settled rows group by settlement number with a distinct colour", () => {
    const { active } = groupTrackingRows([
      { ...base, bill_no: "ZX1", status_id: 5, settlement_no: "1241" },
      { ...base, bill_no: "ZX2", status_id: 5, settlement_no: "1242" },
    ]);
    expect(active.every((r) => r.group === "settled")).toBe(true);
    expect(active[0].row_bg).not.toBe(active[1].row_bg);
  });
  it("sheet value is list price minus discount and flags coceg difference", () => {
    expect(listPriceValue(base.items)).toBe(500);
    expect(sheetOrderValue(500, 20)).toBe(480);
    const v = buildTrackingView({ ...base, status_id: 3 });
    expect(v.sheet_value).toBe(480);
    expect(v.value_differs).toBe(true);
  });
  it("COD cell is cyan when COD is 0 or the order was prepaid by transfer", () => {
    expect(buildTrackingView({ ...base, snapshot_cod: 0, status_id: 5 }).cyan_cod).toBe(true);
    expect(buildTrackingView({ ...base, snapshot_cod: 400, instapay_amount: 400, status_id: 5 }).cyan_cod).toBe(true);
    expect(buildTrackingView({ ...base, snapshot_cod: 400, status_id: 5 }).cyan_cod).toBe(false);
  });
  it("filters by waybill / phone / name", () => {
    const rows = groupTrackingRows([
      { ...base, bill_no: "ZX8041", customer_name: "منى", phone: "01000000001", status_id: 3 },
    ]).active;
    expect(filterTrackingRows(rows, { q: "8041" })).toHaveLength(1);
    expect(filterTrackingRows(rows, { q: "منى" })).toHaveLength(1);
    expect(trackingGroup({ ...base, status_id: 3 })).toBe("warehouse");
  });
  it("date shortcuts cover last 30 Cairo days and the previous month", () => {
    const now = new Date("2026-12-29T10:00:00Z");
    expect(currentCairoMonthRange(now)).toEqual({ from: "2026-12-01", to: "2026-12-29" });
    expect(last30CairoDaysRange(now)).toEqual({ from: "2026-11-30", to: "2026-12-29" });
    expect(previousCairoMonthRange(now)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });
});
