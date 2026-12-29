import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPANY_SHARE, DEFAULT_COURIER_SHARE, DEFAULT_DELIVERY_FEE,
  outcomeForStatus, resolveCommission, sheetTotals, successRate, turnoverRate,
} from "../shipping/commissions";
import {
  courierCanTransition, courierNextStatuses, SEED_COURIERS, STAFF_ROLE_MAP, whatsappLink,
} from "../shipping/courierFlow";
import { isShippingCourierOnly, shippingCan } from "../shipping/permissions";

describe("courier commissions", () => {
  it("splits the 120 delivery fee into 100 courier and 20 company", () => {
    expect(DEFAULT_DELIVERY_FEE).toBe(DEFAULT_COURIER_SHARE + DEFAULT_COMPANY_SHARE);
    const split = resolveCommission({ statusCode: 5 });
    expect(split).toMatchObject({ courier: 100, company: 20, fee: 120, source: "default" });
  });
  it("lets a per-courier override beat the default", () => {
    const split = resolveCommission({ statusCode: 5, courierOverride: 90, companyOverride: 30 });
    expect(split).toMatchObject({ courier: 90, company: 30, source: "courier_override" });
  });
  it("maps delivered, partial, and refuse-and-pay statuses", () => {
    expect(outcomeForStatus(5)).toBe("delivery");
    expect(outcomeForStatus(18)).toBe("partial");
    expect(outcomeForStatus(20)).toBe("returned_shipping_paid");
    expect(resolveCommission({ statusCode: 20 }).company).toBe(120);
  });
});

describe("courier dispatch and mobile rules", () => {
  it("blocks the courier from self-setting out for delivery or warehouse receive", () => {
    expect(courierCanTransition(3, 4)).toBe(false);
    expect(courierCanTransition(4, 3)).toBe(false);
    expect(courierCanTransition(4, 5)).toBe(true);
    expect(courierCanTransition(4, 13)).toBe(true);
    expect(courierNextStatuses(4, [3, 5, 6, 13])).toEqual([5, 6, 13]);
  });
  it("seeds the 22 Zodex couriers including external companies", () => {
    expect(SEED_COURIERS).toHaveLength(22);
    expect(SEED_COURIERS.filter((c) => c.type === "external_company").map((c) => c.name)).toEqual([
      "وان اكسبريس", "ايجل الصعيد", "دهب للشحن",
    ]);
  });
  it("totals a dispatch sheet and builds a WhatsApp link", () => {
    expect(sheetTotals([{ cod: 100 }, { cod: 50 }])).toEqual({ count: 2, cod: 150 });
    expect(whatsappLink("01001234567")).toBe("https://wa.me/201001234567");
  });
  it("computes light KPI rates", () => {
    expect(successRate(9, 10)).toBe(90);
    expect(turnoverRate(9, 17)).toBe(52.9);
  });
});

describe("staff role mapping and courier permissions", () => {
  it("maps Zodex staff types onto COC roles", () => {
    expect(STAFF_ROLE_MAP.map((r) => r.zodex)).toEqual([
      "متابعة", "Operations Manager", "حسابات", "Admin", "Help Desk", "مندوب توصيل",
    ]);
    expect(STAFF_ROLE_MAP.find((r) => r.zodex === "حسابات")?.coc).toBe("accountant");
  });
  it("keeps courier scoped to own shipments and blocks member delete", () => {
    expect(shippingCan(["shipping_courier"], "own_shipments_only")).toBe(true);
    expect(shippingCan(["shipping_courier"], "view_all_shipments")).toBe(false);
    expect(shippingCan(["shipping_courier"], "dispatch_shipments")).toBe(false);
    expect(shippingCan(["shipping_ops_manager"], "add_member")).toBe(true);
    expect(shippingCan(["shipping_clerk"], "delete_member")).toBe(false);
    expect(shippingCan(["accountant"], "view_courier_kpis")).toBe(true);
    expect(shippingCan(["accountant"], "change_status")).toBe(false);
    expect(isShippingCourierOnly(["shipping_courier"])).toBe(true);
  });
});
