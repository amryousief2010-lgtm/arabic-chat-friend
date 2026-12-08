import { describe, expect, it } from "vitest";
import { prepaidSummary } from "./prepaid";

describe("prepaidSummary (cocgo card)", () => {
  it("no prepaid → remaining = expected", () => {
    expect(prepaidSummary({ order_total: 1500, expected_amount: 1500, payment_status: "pending" })).toMatchObject({ total: 1500, prepaid: 0, remaining: 1500, hasPrepaid: false });
  });
  it("deposit shown and remaining from the server", () => {
    const s = prepaidSummary({ order_total: 1760, expected_amount: 1460, payment_status: "pending", deposit_amount: 300, remaining_due: 1460 });
    expect(s).toMatchObject({ total: 1760, prepaid: 300, remaining: 1460, hasPrepaid: true });
    expect(s.parts).toEqual([{ label: "عربون", amount: 300 }]);
  });
  it("several prepaid parts add up", () => {
    const s = prepaidSummary({ order_total: 1000, expected_amount: 350, payment_status: "pending", deposit_amount: 300, instapay_amount: 200, vodafone_cash_amount: 100, bank_transfer_amount: 50 });
    expect(s.prepaid).toBe(650);
    expect(s.parts.map((p) => p.label)).toEqual(["عربون", "إنستاباي", "فودافون كاش", "تحويل بنكي"]);
  });
  it("paid in full → prepaid = total, remaining 0", () => {
    expect(prepaidSummary({ order_total: 900, expected_amount: 0, payment_status: "paid" })).toMatchObject({ prepaid: 900, remaining: 0, hasPrepaid: true });
  });
});
