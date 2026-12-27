import { describe, expect, it } from "vitest";
import { isHotlinePullIntent } from "./hotlinePullIntent";

describe("isHotlinePullIntent", () => {
  it("matches Arabic pull commands", () => {
    expect(isHotlinePullIntent("اسحب المكالمات")).toBe(true);
    expect(isHotlinePullIntent("سحب مكالمات الخط الساخن")).toBe(true);
    expect(isHotlinePullIntent("سحب تسجيلات المكالمات")).toBe(true);
    expect(isHotlinePullIntent("جلب المكالمات")).toBe(true);
    expect(isHotlinePullIntent("نزل المكالمات")).toBe(true);
    expect(isHotlinePullIntent("من فضلك اسحب تسجيلات الخط الساخن")).toBe(true);
  });

  it("does not match read-only analytics questions", () => {
    expect(isHotlinePullIntent("كم مكالمة فائتة")).toBe(false);
    expect(isHotlinePullIntent("تقرير المكالمات")).toBe(false);
    expect(isHotlinePullIntent("كام مكالمة النهارده؟")).toBe(false);
    expect(isHotlinePullIntent("حلل المكالمات")).toBe(false);
    expect(isHotlinePullIntent("مبيعات امبارح كانت كام؟")).toBe(false);
  });
});
