import { describe, it, expect } from "vitest";
import {
  compareAmount, confirmationPatch, decideDeliveryConfirmation, itemsSummary, reviewNotification,
} from "../../../supabase/functions/_shared/zodexDeliveryConfirm";
import {
  assertSafeOrderPatch, decideStatusAction, DEFAULT_SETTINGS, parseSettings, type OrderSnap,
} from "../../../supabase/functions/_shared/zodexApiAutoStatus";

const NOW = "2026-12-14T20:00:00.000Z";
const base = { order_total: 1500, order_delivery_fee: 0, api_code: 5, shipping_fee_allowances: [120] };

describe("delivery confirmation — amount", () => {
  it("exact COD → auto_confirm", () => {
    const r = decideDeliveryConfirmation({ ...base, snapshot: { cod: 1500, cod_first: 1500 } });
    expect(r).toEqual({ verdict: "auto_confirm", reasons: [], delivered_amount: 1500, amount_match: "exact" });
  });
  it("COD = total + allowed Zodex shipping fee (order without delivery fee) → auto_confirm", () => {
    expect(decideDeliveryConfirmation({ ...base, snapshot: { cod: 1620 } }).verdict).toBe("auto_confirm");
  });
  it("strict mode (no allowances) → the +120 goes to review", () => {
    const r = decideDeliveryConfirmation({ ...base, shipping_fee_allowances: [], snapshot: { cod: 1620 } });
    expect(r.verdict).toBe("review"); expect(r.reasons).toEqual(["amount_differs"]);
  });
  it("fee allowance is NOT used when the order already has a delivery fee", () => {
    expect(compareAmount(1500, 1620, 120, [120])).toBeNull();
  });
  it("different COD → review amount_differs", () => {
    const r = decideDeliveryConfirmation({ ...base, snapshot: { cod: 1010 } });
    expect(r.verdict).toBe("review"); expect(r.reasons).toContain("amount_differs"); expect(r.delivered_amount).toBe(1010);
  });
  it("COD 0 / missing snapshot → review amount_unknown (never auto)", () => {
    expect(decideDeliveryConfirmation({ ...base, snapshot: { cod: 0 } }).reasons).toEqual(["amount_unknown"]);
    expect(decideDeliveryConfirmation({ ...base, snapshot: null }).reasons).toEqual(["amount_unknown"]);
  });
  it("missing order total → review", () => {
    expect(decideDeliveryConfirmation({ ...base, order_total: null, snapshot: { cod: 1500 } }).reasons).toEqual(["order_total_missing"]);
    expect(decideDeliveryConfirmation({ ...base, order_total: -10, snapshot: { cod: 1500 } }).reasons).toEqual(["order_total_missing"]);
  });
  it("zero remaining COD (total 0 or fully prepaid) + Zodex COD 0 → exact match", () => {
    const zeroTotal = decideDeliveryConfirmation({ ...base, order_total: 0, snapshot: { cod: 0 } });
    expect(zeroTotal).toEqual({ verdict: "auto_confirm", reasons: [], delivered_amount: 0, amount_match: "exact" });
    const fullyPrepaid = decideDeliveryConfirmation({ ...base, order_total: 500, order_prepaid: 500, snapshot: { cod: 0 } });
    expect(fullyPrepaid.verdict).toBe("auto_confirm");
    expect(fullyPrepaid.amount_match).toBe("exact");
    expect(fullyPrepaid.delivered_amount).toBe(0);
  });
  it("partial prepaid: expected COD = total − prepaid → exact match", () => {
    const r = decideDeliveryConfirmation({ ...base, order_total: 500, order_prepaid: 200, snapshot: { cod: 300 } });
    expect(r).toEqual({ verdict: "auto_confirm", reasons: [], delivered_amount: 300, amount_match: "exact" });
  });
  it("prepaid greater than total → review amount_differs", () => {
    const r = decideDeliveryConfirmation({ ...base, order_total: 500, order_prepaid: 600, snapshot: { cod: 0 } });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("amount_differs");
  });
});

describe("delivery confirmation — item signals", () => {
  it("API 18 تسليم جزئي → review even when amount matches", () => {
    const r = decideDeliveryConfirmation({ ...base, api_code: 18, snapshot: { cod: 1500 } });
    expect(r.verdict).toBe("review"); expect(r.reasons).toEqual(["partial_delivery"]);
  });
  it("API 21 مرتجع جزئي → review", () => {
    expect(decideDeliveryConfirmation({ ...base, api_code: 21, snapshot: { cod: 1500 } }).reasons).toEqual(["partial_return"]);
  });
  it("COD changed on Zodex after first seen → review", () => {
    const r = decideDeliveryConfirmation({ ...base, snapshot: { cod: 1500, cod_first: 1800 } });
    expect(r.reasons).toEqual(["cod_changed_by_zodex"]);
  });
  it("replacement / partial service or task type → review", () => {
    expect(decideDeliveryConfirmation({ ...base, snapshot: { cod: 1500, service_type: "استبدال" } }).reasons)
      .toEqual(["replacement_or_partial_service"]);
    expect(decideDeliveryConfirmation({ ...base, snapshot: { cod: 1500, task_type: "توصيل" } }).verdict).toBe("auto_confirm");
  });
});

describe("delivery confirmation — patch / notification", () => {
  it("auto_confirm patch = confirmed receipt", () => {
    const p = confirmationPatch(decideDeliveryConfirmation({ ...base, snapshot: { cod: 1500 } }), NOW);
    expect(p).toEqual({ total_at_delivery: 1500, collection_status: "collected", collected_at: NOW, delivery_confirmation: "auto_confirmed" });
    expect(() => assertSafeOrderPatch({ status: "delivered", ...p })).not.toThrow();
  });
  it("review patch never confirms receipt", () => {
    const p = confirmationPatch(decideDeliveryConfirmation({ ...base, snapshot: { cod: 900 } }), NOW);
    expect(p).toEqual({ total_at_delivery: 900, delivery_confirmation: "pending_review" });
    expect(p).not.toHaveProperty("collection_status");
  });
  it("notification carries bill, customer, moderator, amounts, items", () => {
    const n = reviewNotification({
      bill_no: "ZX1", order_number: "ORD-1", customer_name: "عميل", moderator_name: "سها", original_amount: 1500, delivered_amount: 1010,
      original_items: itemsSummary([{ product_name: "استيك", quantity: 2 }, { offer_name: "بوكس 1500", quantity: 1, is_gift: true }]),
      delivered_items: null, reasons: ["amount_differs"],
    });
    expect(n.title).toContain("ZX1");
    for (const s of ["ORD-1", "عميل", "سها", "1500", "1010", "2 × استيك", "بوكس 1500 (هدية)", "غير متاحة من زودكس", "المبلغ المحصّل مختلف"]) {
      expect(n.description).toContain(s);
    }
  });
});

describe("auto status — partial codes and settings", () => {
  const ON = { ...DEFAULT_SETTINGS, enabled: true, dry_run: false, apply_returns: true, apply_delivered: true };
  const order: OrderSnap = { id: "o", order_number: "ORD", status: "shipped", in_closed_invoice: false, linked_at: null };
  const ctx = { nowIso: NOW, stamp: "x" };
  it("18/21 stay review_status unless the confirmation step + partial switch are on", () => {
    expect(decideStatusAction(order, { code: 18, status_ar: "تسليم جزئي" }, ON, ctx).skip).toBe("review_status");
    expect(decideStatusAction(order, { code: 18, status_ar: "تسليم جزئي" }, { ...ON, review_partial_codes: true }, ctx).skip).toBe("review_status");
    const d = decideStatusAction(order, { code: 21, status_ar: "مرتجع جزئي" }, { ...ON, review_partial_codes: true, apply_delivery_confirmation: true }, ctx);
    expect(d.action).toBe("mark_delivered");
  });
  it("partial code never touches an already-final order", () => {
    const d = decideStatusAction({ ...order, status: "delivered" }, { code: 18, status_ar: "" }, { ...ON, review_partial_codes: true, apply_delivery_confirmation: true }, ctx);
    expect(d.action).toBe("none");
  });
  it("parseSettings reads the new switches safely", () => {
    expect(parseSettings(null).apply_delivery_confirmation).toBe(false);
    const s = parseSettings({ apply_delivery_confirmation: true, review_partial_codes: true, shipping_fee_allowances: ["120", -1, "x", 110] });
    expect(s.apply_delivery_confirmation).toBe(true); expect(s.review_partial_codes).toBe(true);
    expect(s.shipping_fee_allowances).toEqual([120, 110]);
  });
  it("order patch whitelist still rejects other columns", () => {
    expect(() => assertSafeOrderPatch({ shipping_bill_no: "ZX" })).toThrow();
  });
});
