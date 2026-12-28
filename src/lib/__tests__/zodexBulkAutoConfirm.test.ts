import { describe, it, expect } from "vitest";
import {
  applyBulkSentCod, confirmationPatch, decideDeliveryConfirmation, itemsFingerprint, prepaidAmount,
  type BulkSentCod, type ShipmentSnapshot,
} from "../../../supabase/functions/_shared/zodexDeliveryConfirm";

const NOW = "2026-12-21T20:00:00.000Z";
const items = [
  { product_name: "كبدة بلدي", quantity: 2, is_gift: false },
  { product_name: "سجق", quantity: 1, is_gift: false },
];
const sent: BulkSentCod = {
  sent_cod: 1500, order_total_at_send: 1500, prepaid_at_send: 0,
  items_fingerprint: itemsFingerprint(items), product_desc: "كبدة بلدي × 2، سجق × 1",
};

function run(o: {
  code: number; total: number | null; prepaid?: number; itemsNow?: typeof items; sent?: BulkSentCod | null; snap?: ShipmentSnapshot | null;
}) {
  const snap = o.snap ?? null;
  const base = decideDeliveryConfirmation({ order_total: o.total, order_prepaid: o.prepaid ?? 0, order_delivery_fee: 0, api_code: o.code, snapshot: snap, shipping_fee_allowances: [120] });
  return applyBulkSentCod(base, {
    order_total: o.total, prepaid_now: o.prepaid ?? 0, items_fingerprint_now: itemsFingerprint(o.itemsNow ?? items),
    sent: o.sent === undefined ? sent : o.sent, has_zodex_cod: !!snap && snap.cod != null && Number.isFinite(Number(snap.cod)) && Number(snap.cod) >= 0,
  });
}

describe("addBulkShipments deliveries — sent COD auto-confirm (option 1)", () => {
  it("1) bulk order + code 5 + matching COD → auto_confirmed + collected", () => {
    const r = run({ code: 5, total: 1500 });
    expect(r.verdict).toBe("auto_confirm");
    expect(r.reasons).toEqual([]);
    expect(r.delivered_amount).toBe(1500);
    const p = confirmationPatch(r, NOW);
    expect(p.delivery_confirmation).toBe("auto_confirmed");
    expect(p.collection_status).toBe("collected");
  });

  it("2) bulk order + code 5 + total edited after send → review amount_differs", () => {
    const r = run({ code: 5, total: 1700 });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("amount_differs");
    expect(confirmationPatch(r, NOW).delivery_confirmation).toBe("pending_review");
    expect(confirmationPatch(r, NOW).collection_status).toBeUndefined();
  });

  it("2b) bulk order + code 5 + items/quantities edited after send (same total) → review", () => {
    const r = run({ code: 5, total: 1500, itemsNow: [{ product_name: "كبدة بلدي", quantity: 1, is_gift: false }, { product_name: "سجق", quantity: 2, is_gift: false }] });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("items_changed_after_send");
  });

  it("3) bulk order + code 18 / 21 → always review even when COD matches", () => {
    for (const [code, reason] of [[18, "partial_delivery"], [21, "partial_return"]] as const) {
      const r = run({ code, total: 1500 });
      expect(r.verdict).toBe("review");
      expect(r.reasons).toContain(reason);
    }
  });

  it("4) non-API order with no COD snapshot + code 5 → unchanged amount_unknown review", () => {
    const r = run({ code: 5, total: 1500, sent: null });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toEqual(["amount_unknown"]);
  });

  it("5) deposit/prepaid: expected COD = total − prepaid (apples-to-apples)", () => {
    // sent price 1000 for total 1500 with 500 deposit, unchanged → match
    const dep: BulkSentCod = { ...sent, sent_cod: 1000, order_total_at_send: 1500, prepaid_at_send: 500 };
    expect(run({ code: 5, total: 1500, prepaid: 500, sent: dep }).verdict).toBe("auto_confirm");
    // deposit recorded after send → courier collects a different amount than coc expects → review
    const after = run({ code: 5, total: 1500, prepaid: 500, sent });
    expect(after.verdict).toBe("review");
    expect(after.reasons).toContain("amount_differs");
    // prepaid helper matches zodexPayload definition
    expect(prepaidAmount({ deposit_amount: 300, instapay_amount: 200, other_amount: 50 })).toBe(550);
  });

  it("real Zodex COD snapshot (scrape) keeps existing rules for bulk waybills", () => {
    const ok = run({ code: 5, total: 1500, snap: { cod: 1500 } });
    expect(ok.verdict).toBe("auto_confirm");
    const diff = run({ code: 5, total: 1500, snap: { cod: 1300 } });
    expect(diff.verdict).toBe("review");
    expect(diff.reasons).toContain("amount_differs");
  });

  it("bulk order with missing total → review", () => {
    const r = run({ code: 5, total: null });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("order_total_missing");
  });

  it("zero remaining COD: expected 0 and sentCod 0 → exact match, not order_total_missing", () => {
    const zeroTotal: BulkSentCod = { ...sent, sent_cod: 0, order_total_at_send: 0, prepaid_at_send: 0 };
    const r0 = run({ code: 5, total: 0, sent: zeroTotal });
    expect(r0.verdict).toBe("auto_confirm");
    expect(r0.reasons).toEqual([]);
    expect(r0.amount_match).toBe("exact");
    expect(r0.delivered_amount).toBe(0);
    expect(r0.reasons).not.toContain("order_total_missing");

    const fullyPrepaid: BulkSentCod = { ...sent, sent_cod: 0, order_total_at_send: 500, prepaid_at_send: 500 };
    const rPay = run({ code: 5, total: 500, prepaid: 500, sent: fullyPrepaid });
    expect(rPay.verdict).toBe("auto_confirm");
    expect(rPay.amount_match).toBe("exact");
  });

  it("partial prepaid: total 500, prepaid 200, sentCod 300 → exact match", () => {
    const dep: BulkSentCod = { ...sent, sent_cod: 300, order_total_at_send: 500, prepaid_at_send: 200 };
    const r = run({ code: 5, total: 500, prepaid: 200, sent: dep });
    expect(r.verdict).toBe("auto_confirm");
    expect(r.amount_match).toBe("exact");
    expect(r.delivered_amount).toBe(300);
  });

  it("COD mismatch (expected 300, sentCod 0) → flagged for review", () => {
    const dep: BulkSentCod = { ...sent, sent_cod: 0, order_total_at_send: 500, prepaid_at_send: 200 };
    const r = run({ code: 5, total: 500, prepaid: 200, sent: dep });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("amount_differs");
  });

  it("prepaid greater than total → review", () => {
    const over: BulkSentCod = { ...sent, sent_cod: 0, order_total_at_send: 500, prepaid_at_send: 600 };
    const r = run({ code: 5, total: 500, prepaid: 600, sent: over });
    expect(r.verdict).toBe("review");
    expect(r.reasons).toContain("amount_differs");
  });

  it("items fingerprint is order-independent and groups duplicates", () => {
    expect(itemsFingerprint([items[1], items[0]])).toBe(itemsFingerprint(items));
    expect(itemsFingerprint([{ product_name: "سجق", quantity: 1 }, { product_name: "سجق", quantity: 2 }])).toBe("سجق × 3");
  });
});
