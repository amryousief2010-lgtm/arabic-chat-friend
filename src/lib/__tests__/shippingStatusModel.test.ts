import { describe, expect, it } from "vitest";
import {
  canTransition, childWaybill, FAILURE_REASONS, returnCostAllowed,
  SERVICE_TYPES, SHIPPING_STATUSES,
} from "../shipping/statusModel";
import { shippingCan } from "../shipping/permissions";

describe("shipping status model", () => {
  it("has all 38 Zodex statuses plus unknown", () => {
    expect(SHIPPING_STATUSES.filter((s) => s.code !== 0)).toHaveLength(38);
    expect(SHIPPING_STATUSES.find((s) => s.code === 0)?.nameAr).toBe("بدون حالة");
    expect(new Set(SHIPPING_STATUSES.map((s) => s.code)).size).toBe(SHIPPING_STATUSES.length);
  });
  it("locks successful delivery and allows warehouse receive from pickup", () => {
    expect(canTransition(5, 4)).toBe(false);
    expect(canTransition(1, 3)).toBe(true);
    expect(canTransition(3, 4)).toBe(true);
    expect(canTransition(4, 5)).toBe(true);
    expect(canTransition(4, 13)).toBe(true);
    expect(canTransition(7, 8)).toBe(true);
  });
  it("has 12 failure reasons and 6 service types", () => {
    expect(FAILURE_REASONS).toHaveLength(12);
    expect(SERVICE_TYPES).toHaveLength(6);
  });
  it("suffixes partial return R and exchange P", () => {
    expect(childWaybill("ZX804113278", "partial_return")).toBe("ZX804113278R");
    expect(childWaybill("ZX804113278", "exchange")).toBe("ZX804113278P");
  });
  it("allows return cost only after تقفيل المرتجع", () => {
    expect(returnCostAllowed(8)).toBe(true);
    expect(returnCostAllowed(7)).toBe(false);
  });
});

describe("shipping clerk permissions", () => {
  it("clerk can operate but cannot delete shipments or notes", () => {
    expect(shippingCan(["shipping_clerk"], "change_status")).toBe(true);
    expect(shippingCan(["shipping_clerk"], "delete_shipment")).toBe(false);
    expect(shippingCan(["shipping_clerk"], "delete_note")).toBe(false);
    expect(shippingCan(["shipping_clerk"], "edit_note")).toBe(false);
  });
  it("scoped فقط flags override the default", () => {
    expect(shippingCan(["shipping_clerk"], "branch_shipments_only", { branch_shipments_only: true })).toBe(true);
    expect(shippingCan(["sales_moderator"], "view_all_shipments")).toBe(false);
  });
});
