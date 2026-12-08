import { describe, expect, it, vi } from "vitest";
import type { CocgoOrder } from "./api";
import { confirmThenDeliver, countFeeBlockedOnRoad, deliverAllowed, deliveryGate, isCourierEnteredFee } from "./deliveryGate";

const mk = (p: Partial<CocgoOrder>) => ({ status: "out_for_delivery", fee_status: "pending_courier", fee_is_box: false, delivery_fee: 120, return_status: null, ...p } as CocgoOrder);

describe("deliveryGate", () => {
  it("pending_courier with a recorded fee → one-tap confirm", () => {
    expect(deliveryGate(mk({}))).toEqual({ blocked: true, kind: "confirm", fee: 120, oneStep: true });
  });
  it("box shipping counts as a recorded fee even if delivery_fee is 0", () => {
    expect(deliveryGate(mk({ fee_is_box: true, delivery_fee: 0 }))).toMatchObject({ blocked: true, kind: "confirm" });
  });
  it("no fee recorded + approved area price → one-press at the registered price (t752u)", () => {
    expect(deliveryGate(mk({ delivery_fee: 0, suggested_fee: 90, suggested_source: "approved" }))).toEqual({ blocked: true, kind: "enter", price: 90 });
    expect(deliveryGate(mk({ fee_status: "rejected", delivery_fee: 0, suggested_fee: 90, suggested_source: "approved" }))).toEqual({ blocked: true, kind: "enter", price: 90 });
  });
  it("no fee recorded and NO current area price (suggestion only / none) → courier sets the area price inline (t755u)", () => {
    expect(deliveryGate(mk({ delivery_fee: 0 }))).toEqual({ blocked: true, kind: "set_price" });
    expect(deliveryGate(mk({ delivery_fee: 0, suggested_fee: 120, suggested_source: "cocgo" }))).toEqual({ blocked: true, kind: "set_price" });
    expect(deliveryGate(mk({ delivery_fee: 0, suggested_fee: 130, suggested_source: "legacy" }))).toEqual({ blocked: true, kind: "set_price" });
    expect(deliveryGate(mk({ fee_status: "rejected", delivery_fee: 0 }))).toEqual({ blocked: true, kind: "set_price" });
  });
  it("old proposal on a regular order (no recorded shipping) → courier resolves it, no sales wait (t755u)", () => {
    expect(deliveryGate(mk({ fee_status: "proposed", delivery_fee: 0 }))).toEqual({ blocked: true, kind: "set_price" });
    expect(deliveryGate(mk({ fee_status: "proposed", delivery_fee: 0, suggested_fee: 90, suggested_source: "approved" }))).toEqual({ blocked: true, kind: "enter", price: 90 });
  });
  it("proposed with a recorded fee, and box_higher_proposed → still waiting for sales", () => {
    expect(deliveryGate(mk({ fee_status: "proposed", delivery_fee: 120 }))).toEqual({ blocked: true, kind: "waiting_sales" });
    expect(deliveryGate(mk({ fee_status: "proposed", fee_is_box: true, delivery_fee: 0 }))).toEqual({ blocked: true, kind: "waiting_sales" });
  });
  it("box orders never use the area-price path (box shipping is registered; higher fee needs sales)", () => {
    expect(deliveryGate(mk({ fee_is_box: true, delivery_fee: 120, suggested_fee: 90, suggested_source: "approved" }))).toMatchObject({ kind: "confirm", fee: 120 });
    expect(deliveryGate(mk({ fee_is_box: true, delivery_fee: 0, suggested_fee: 90, suggested_source: "approved" }))).toMatchObject({ kind: "confirm" });
    expect(deliveryGate(mk({ fee_status: "box_higher_proposed", fee_is_box: true }))).toEqual({ blocked: true, kind: "waiting_sales" });
  });
  it("rejected with a recorded fee → one-press confirm of the recorded fee", () => {
    expect(deliveryGate(mk({ fee_status: "rejected" }))).toEqual({ blocked: true, kind: "confirm", fee: 120, oneStep: true });
  });
  it("proposed with recorded fee / box_higher_proposed → waiting for sales", () => {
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

describe("one-step fee confirm + deliver (t739u)", () => {
  it("deliver stays enabled only for pending_courier with a recorded fee", () => {
    expect(deliverAllowed(deliveryGate(mk({})))).toBe(true);
    expect(deliverAllowed(deliveryGate(mk({ fee_is_box: true, delivery_fee: 0 })))).toBe(true);
    expect(deliverAllowed(deliveryGate(mk({ delivery_fee: 0 })))).toBe(true);             // no area price → courier sets it inline (t755u)
    expect(deliverAllowed(deliveryGate(mk({ delivery_fee: 0, suggested_fee: 90, suggested_source: "approved" })))).toBe(true); // registered area price (t752u)
    expect(deliverAllowed(deliveryGate(mk({ fee_status: "proposed" })))).toBe(false);     // recorded fee + proposal → waiting sales
    expect(deliverAllowed(deliveryGate(mk({ fee_status: "rejected" })))).toBe(true);      // confirm recorded fee in one press
    expect(deliverAllowed(deliveryGate(mk({ fee_status: "confirmed" })))).toBe(true);
  });
  it("calls confirm then deliver in order", async () => {
    const calls: string[] = [];
    const r = await confirmThenDeliver(true, async () => { calls.push("confirm"); }, async () => { calls.push("deliver"); });
    expect(calls).toEqual(["confirm", "deliver"]);
    expect(r.confirmed).toBe(true);
  });
  it("confirm failure → deliver never called", async () => {
    const deliver = vi.fn();
    await expect(confirmThenDeliver(true, async () => { throw new Error("x"); }, deliver)).rejects.toThrow("x");
    expect(deliver).not.toHaveBeenCalled();
  });
  it("deliver failure after confirm is flagged feeConfirmed", async () => {
    const err = await confirmThenDeliver(true, async () => {}, async () => { throw new Error("mismatch"); }).catch((e) => e);
    expect(err.feeConfirmed).toBe(true);
  });
  it("needConfirm=false skips confirm", async () => {
    const confirm = vi.fn();
    await confirmThenDeliver(false, confirm, async () => {});
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("courier-entered fee (t752u)", () => {
  it("detects a courier-entered confirmed fee", () => {
    expect(isCourierEnteredFee(mk({ fee_status: "confirmed", delivery_fee: 0, fee_proposed: 80 }))).toBe(true);
    expect(isCourierEnteredFee(mk({ fee_status: "confirmed", delivery_fee: 120, fee_proposed: null }))).toBe(false);
    expect(isCourierEnteredFee(mk({ fee_status: "confirmed", delivery_fee: 0, fee_proposed: null }))).toBe(false);
  });
});
