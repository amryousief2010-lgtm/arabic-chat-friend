import { describe, expect, it } from "vitest";
import { canRecordDeposit, depositEditable, remainingAfterPrepaid, validateDeposit } from "./deposit";

describe("deposit (عربون)", () => {
  it("roles match the orders UPDATE policies", () => {
    expect(canRecordDeposit({ isSalesManager: true })).toBe(true);
    expect(canRecordDeposit({ isAccountant: true })).toBe(true);
    expect(canRecordDeposit({ isWarehouseSupervisor: true })).toBe(true);
    expect(canRecordDeposit({ isSalesModerator: true, userId: "u1", createdBy: "u1" })).toBe(true);
    expect(canRecordDeposit({ isSalesModerator: true, userId: "u1", createdBy: "u2" })).toBe(false);
    expect(canRecordDeposit({})).toBe(false);
  });
  it("only before delivery and not on mixed-payment / collected orders", () => {
    expect(depositEditable({ status: "pending" })).toBe(true);
    expect(depositEditable({ status: "delivered" })).toBe(false);
    expect(depositEditable({ status: "cancelled" })).toBe(false);
    expect(depositEditable({ status: "pending", collection_method: "mixed_payment" })).toBe(false);
    expect(depositEditable({ status: "pending", collection_status: "collected" })).toBe(false);
  });
  it("validates amount, method and note", () => {
    expect(validateDeposit({ amount: "", total: 1000, method: "instapay" })).toMatch(/اكتب/);
    expect(validateDeposit({ amount: "-5", total: 1000, method: "instapay" })).toMatch(/غير صحيح/);
    expect(validateDeposit({ amount: "1200", total: 1000, method: "instapay" })).toMatch(/أكبر/);
    expect(validateDeposit({ amount: "300", total: 1000, method: "" })).toMatch(/طريقة/);
    expect(validateDeposit({ amount: "300", total: 1000, method: "other" })).toMatch(/ملاحظة/);
    expect(validateDeposit({ amount: "300", total: 1000, method: "other", note: "شيك" })).toBeNull();
    expect(validateDeposit({ amount: "300", total: 1000, method: "vodafone_cash" })).toBeNull();
  });
  it("remaining = total − all prepaid parts (same as cocgo_expected_amount)", () => {
    expect(remainingAfterPrepaid({ total: 1760, deposit_amount: 300 })).toBe(1460);
    expect(remainingAfterPrepaid({ total: 1000, deposit_amount: 300, instapay_amount: 200, vodafone_cash_amount: 100, bank_transfer_amount: 50 })).toBe(350);
    expect(remainingAfterPrepaid({ total: 500, deposit_amount: 900 })).toBe(0);
    expect(remainingAfterPrepaid({ total: 500, payment_status: "paid" })).toBe(0);
  });
});
