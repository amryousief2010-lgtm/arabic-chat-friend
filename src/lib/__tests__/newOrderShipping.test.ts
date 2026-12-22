import { describe, it, expect } from "vitest";
import { persistedNewOrderDeliveryFee, persistedOfferDeliveryFee } from "@/lib/offerBoxOrder";
import { computeOrderTotals } from "@/lib/orderTotals";

// Same formula as NewOrder: subtotal - discount + extra + shipping.
const newOrderTotal = (subtotal: number, discount: number, extra: number, fee: number) =>
  subtotal - discount + extra + fee;

describe("new order shipping (regular vs offer)", () => {
  it("regular order: default shipping is 0, nothing is added silently", () => {
    expect(persistedNewOrderDeliveryFee(false, 0, 0)).toBe(0);
    expect(newOrderTotal(1530, 0, 0, persistedNewOrderDeliveryFee(false, 0, 0))).toBe(1530);
  });

  it("regular order: typed shipping is stored and added to the total", () => {
    const fee = persistedNewOrderDeliveryFee(false, 120, 0);
    expect(fee).toBe(120);
    expect(newOrderTotal(1530, 0, 0, fee)).toBe(1650);
  });

  it("regular order: extra charge and shipping are both added once", () => {
    const fee = persistedNewOrderDeliveryFee(false, 120, 0);
    expect(newOrderTotal(1530, 30, 50, fee)).toBe(1670);
  });

  it("regular order: negative or invalid shipping is stored as 0", () => {
    expect(persistedNewOrderDeliveryFee(false, -10, 0)).toBe(0);
    expect(persistedNewOrderDeliveryFee(false, Number.NaN, 0)).toBe(0);
  });

  it("offer order: bundled shipping rules are unchanged", () => {
    for (const [typed, included] of [[0, 120], [120, 120], [150, 120], [0, 0], [80, 0]] as const) {
      expect(persistedNewOrderDeliveryFee(true, typed, included)).toBe(
        persistedOfferDeliveryFee(typed, included),
      );
    }
    expect(persistedNewOrderDeliveryFee(true, 0, 120)).toBe(120);
  });
});

describe("computeOrderTotals with extra charge", () => {
  const items = [{ product_id: "p1", product_name: "كبدة", quantity: 1, unit_price: 1530 }];

  it("adds extra_charge to the total", () => {
    const t = computeOrderTotals(items, { discount: 0, extraDeliveryFee: 0, shippingEdited: true, extraCharge: 120 });
    expect(t.total).toBe(1650);
  });

  it("adds shipping and extra_charge together", () => {
    const t = computeOrderTotals(items, { discount: 30, extraDeliveryFee: 100, shippingEdited: true, extraCharge: 120 });
    expect(t.total).toBe(1720);
  });

  it("without extraCharge the total is unchanged", () => {
    const t = computeOrderTotals(items, { discount: 0, extraDeliveryFee: 50, shippingEdited: true });
    expect(t.total).toBe(1580);
  });
});
