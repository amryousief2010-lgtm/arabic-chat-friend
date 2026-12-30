import { describe, expect, it } from "vitest";
import {
  ACCOUNTANT_REVIEW_FLAGS, cashReport, collectionLine, FIN_OP_TYPES, PAYMENT_METHODS,
  isExpenseOp, paymentMethodForType, safeSourceKey, supplyLine, supplyReportTotals,
} from "../shipping/accounts";

describe("shipping accounts phase 3", () => {
  it("has 38 Zodex operation types and 5 payment methods", () => {
    expect(FIN_OP_TYPES).toHaveLength(38);
    expect(PAYMENT_METHODS).toHaveLength(5);
    expect(paymentMethodForType("تحويل بنكي")).toBe("تحويل بنكي");
    expect(paymentMethodForType("تكلفة التوصيل")).toBeNull();
  });
  it("collects COD minus the phase-2 courier commission", () => {
    expect(collectionLine(26560, 100, 2150)).toMatchObject({ netToCompany: 26460, margin: 2050 });
  });
  it("records return cost only after تقفيل المرتجع and keeps delivery separate from cash", () => {
    expect(supplyLine({ cod: 660, shipping: 120, statusCode: 5, returnFee: 65 }).returnCost).toBe(0);
    expect(supplyLine({ cod: 660, shipping: 120, statusCode: 8, returnFee: 65 })).toMatchObject({ returnCost: 65, net: 475, cashReceived: false });
  });
  it("uses row sums for supply 1242 instead of the gross header", () => {
    const totals = supplyReportTotals([{ cod: 189180, shipping: 13052 }]);
    expect(totals.headerGross).toBe(189180);
    expect(totals.net).toBe(176128);
  });
  it("computes cash-report margin and net profit", () => {
    const report = cashReport({
      shipping: 1548528, returns: 46015, exchange: 6969, overweight: 39417, extra: 55458, other: 191405,
      commissions: 143075, expenses: 1172066,
    });
    expect(report.revenue).toBe(1887792);
    expect(report.netProfit).toBe(1887792 - 1172066);
  });
  it("keeps the accountant review flags visible", () => {
    expect(ACCOUNTANT_REVIEW_FLAGS.map((f) => f.flag)).toEqual([
      "fin_ops_blank_source_2074",
      "cash_report_vs_supply_reports_12156",
      "courier_commission_88472_vs_unpaid_0",
      "expenses_blank_source_10",
    ]);
    expect(ACCOUNTANT_REVIEW_FLAGS.map((f) => f.count)).toEqual([2074, 12156, 88472, 10]);
  });
  it("keys a safe with no membership code by name and type", () => {
    expect(safeSourceKey("manager", null, "Help Desk")).toBe("manager:name:Help Desk");
    expect(safeSourceKey("manager", "215", "نعام العاصمة")).toBe("manager:215");
  });
  it("treats unlisted expense names as expenses", () => {
    expect(isExpenseOp("مصروفات - مواد و خامات / Material", "expenses")).toBe(true);
    expect(isExpenseOp("مصروفات ‏- ‏مرتبات‏")).toBe(true);
    expect(isExpenseOp("تكلفة التوصيل", "fin_ops_from_215")).toBe(false);
  });
});
