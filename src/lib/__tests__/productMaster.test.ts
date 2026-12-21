import { describe, expect, it } from "vitest";
import { isCompanyBarcode, internalCodeError, marginLevel, marginPercent } from "@/lib/productMaster";

describe("unified product master rules", () => {
  it("margin is a percent of the selling price", () => {
    expect(marginPercent(100, 80)).toBeCloseTo(20);
    expect(marginPercent(390, 237.11)).toBeCloseTo(39.2, 1);
    expect(marginPercent(0, 50)).toBeNull();
    expect(marginPercent(100, 0)).toBeNull();
  });
  it("flags low and loss margins against the minimum", () => {
    expect(marginLevel(100, 80, 15)).toBe("ok");
    expect(marginLevel(100, 90, 15)).toBe("low");
    expect(marginLevel(100, 100, 15)).toBe("loss");
    expect(marginLevel(100, null, 15)).toBe("unknown");
  });
  it("company barcode is 13 digits starting 622400320", () => {
    expect(isCompanyBarcode("6224003208001")).toBe(true);
    expect(isCompanyBarcode(" 6224003208001 ")).toBe(true);
    expect(isCompanyBarcode("622400320800")).toBe(false);
    expect(isCompanyBarcode("6221234567890")).toBe(false);
  });
  it("internal code may not take the company barcode prefix", () => {
    expect(internalCodeError("EGG-30")).toBeNull();
    expect(internalCodeError("6224003208001")).not.toBeNull();
    expect(internalCodeError("")).toBeNull();
  });
});
