import { describe, expect, it } from "vitest";
import type { CocgoOrder } from "./api";
import { countFeeBlockedOnRoad, deliveryGate } from "./deliveryGate";

const mk = (p: Partial<CocgoOrder>) => ({ status: "out_for_delivery", fee_status: "pending_courier", fee_is_box: false, delivery_fee: 120, return_status: null, ...p } as CocgoOrder);

describe("deliveryGate", () => {
  it("pending_courier with a recorded fee → one-tap confirm", () => {
    expect(deliveryGate(mk({}))).toEqual({ blocked: true, kind: "confirm", fee: 120 });
  });
  it("box shipping counts as a recorded fee even if delivery_fee is 0", () => {
    expect(deliveryGate(mk({ fee_is_box: true, delivery_fee: 0 }))).toMatchObject({ blocked: true, kind: "confirm" });
  });
  it("no fee recorded and not a box → must propose", () => {
    expect(deliveryGate(mk({ delivery_fee: 0 }))).toEqual({ blocked: true, kind: "propose" });
    expect(deliveryGate(mk({ fee_status: "rejected", delivery_fee: 0 }))).toEqual({ blocked: true, kind: "propose" });
  });
  it("proposed / box_higher_proposed → waiting for sales", () => {
    expect(deliveryGate(mk({ fee_status: "proposed" }))).toEqual({ blocked: true, kind: "waiting_sales" });
    expect(deliveryGate(mk({ fee_status: "box_higher_proposed" }))).toEqual({ blocked: true, kind: "waiting_sales" });
  });
  it("confirmed / accepted / customer_* / not_required → not blocked", () => {
    for (const s of ["confirmed", "accepted", "customer_agreed", "customer_refused", "not_required"] as const)
      expect(deliveryGate(mk({ fee_status: s }))).toEqual({ blocked: false });
  });
  it("countFeeBlockedOnRoad ignores assigned orders, return-pending and unblocked ones", () => {
    const rows = [mk({}), mk({ delivery_fee: 0 }), mk({ status: "assigned" }), mk({ return_status: "pending_sales" }), mk({ fee_status: "confirmed" }), mk({ status: "postponed" })];
    expect(countFeeBlockedOnRoad(rows)).toBe(3);
  });
});
