import { describe, expect, it } from "vitest";
import { mapExcelRows, ZODEX_EXCEL_COLUMNS } from "../shipping/excelImport";

describe("Zodex excel import mapping", () => {
  it("keeps the template column order", () => {
    expect(ZODEX_EXCEL_COLUMNS[0]).toBe("رقم البوليصة");
    expect(ZODEX_EXCEL_COLUMNS).toContain("مبلغ التحصيل");
  });

  it("accepts a valid template row and rejects a missing phone", () => {
    const [ok, bad] = mapExcelRows([
      { "رقم البوليصة": "zx900099001", "اسم المستلم": "منى", "موبايل 1": "01000000000", العنوان: "المهندسين", "مبلغ التحصيل": "120" },
      { "رقم البوليصة": "ZX900099002", "اسم المستلم": "منى", العنوان: "المهندسين", "مبلغ التحصيل": "120" },
    ]);
    expect(ok.errors).toEqual([]);
    expect(ok.waybill).toBe("ZX900099001");
    expect(bad.errors).toContain("موبايل 1 مطلوب");
  });
});
