import { describe, expect, it } from "vitest";
import { cairoDay, formatKgQty, productTextFromItems } from "@/lib/shipping/display";

describe("shipping display", () => {
  it("keeps fractional kilograms", () => {
    expect(formatKgQty(0.25)).toBe("0.25");
    expect(formatKgQty(0.5)).toBe("0.5");
    expect(formatKgQty(1.5)).toBe("1.5");
    expect(productTextFromItems([
      { quantity: 0.25, product_name: "لحم نعام مدخن" },
      { quantity: 0.5, product_name: "هوت دوج نعام" },
    ])).toContain("0.25");
  });

  it("shows the Cairo calendar day for a UTC evening timestamp", () => {
    expect(cairoDay("2026-12-29T22:30:00Z")).toBe("2026-12-30");
  });
});
