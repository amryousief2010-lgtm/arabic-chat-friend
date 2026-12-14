import { describe, expect, it } from "vitest";
import type { CocgoItem, CocgoOrder } from "./api";
import { aggregateLoad, lineQuantityText, loadSummaryText } from "./loadSummary";

const it_ = (p: Partial<CocgoItem>): CocgoItem => ({ name: "لحم قطع", qty: 1, unit: "كيلو", kg: 1, ...p });
const mk = (id: string, items: CocgoItem[], p: Partial<CocgoOrder> = {}): CocgoOrder => ({
  assignment_id: id, order_number: "ORD-" + id, items, offers: [], order_total: 500, expected_amount: 500, remaining_due: 500, payment_status: "pending", ...p,
} as CocgoOrder);

describe("aggregateLoad («تجميعة التحميل»)", () => {
  it("sums quantity and kg per product across orders (Amr's example: 6 كجم لحمة، 10 كجم كفتة)", () => {
    const s = aggregateLoad([
      mk("1", [it_({ name: "لحم قطع", qty: 2, kg: 2 }), it_({ name: "كفتة", qty: 4, unit: "علبة", kg: 2 })]),
      mk("2", [it_({ name: "لحم قطع", qty: 4, kg: 4 })]),
      mk("3", [it_({ name: "كفتة", qty: 16, unit: "علبة", kg: 8 })]),
      mk("4", [it_({ name: "كفتة ", qty: 0, unit: "علبة", kg: 0 })]), // qty 0 ignored
    ]);
    expect(s.orderCount).toBe(4);
    const meat = s.lines.find((l) => l.name === "لحم قطع")!;
    const kofta = s.lines.find((l) => l.name === "كفتة")!;
    expect(meat).toMatchObject({ qty: 6, kg: 6, qtyNoKg: 0, orders: 2 });
    expect(kofta).toMatchObject({ qty: 20, kg: 10, qtyNoKg: 0, orders: 2 });
    expect(s.knownKg).toBe(16);
    expect(s.missingWeight).toEqual([]);
    expect(lineQuantityText(meat)).toBe("6 كجم");
    expect(lineQuantityText(kofta)).toBe("20 علبة — 10 كجم");
  });

  it("never invents a weight: missing kg → «الوزن غير محدد» and listed in missingWeight", () => {
    const s = aggregateLoad([mk("1", [it_({ name: "بيض", qty: 2, unit: "كرتونة", kg: null })]), mk("2", [it_({ name: "بيض", qty: 1, unit: "كرتونة", kg: undefined })])]);
    const egg = s.lines[0];
    expect(egg).toMatchObject({ name: "بيض", qty: 3, kg: null, qtyNoKg: 3 });
    expect(s.knownKg).toBe(0);
    expect(s.missingWeight).toEqual(["بيض"]);
    expect(lineQuantityText(egg)).toBe("3 كرتونة — الوزن غير محدد");
  });

  it("partial weights show known kg + the quantity without weight", () => {
    const s = aggregateLoad([mk("1", [it_({ name: "برجر", qty: 2, unit: "علبة", kg: 1 })]), mk("2", [it_({ name: "برجر", qty: 1, unit: "علبة", kg: null })])]);
    expect(lineQuantityText(s.lines[0])).toBe("3 علبة — 1 كجم + 1 علبة وزنها غير محدد");
    expect(s.missingWeight).toEqual(["برجر"]);
  });

  it("offer components are counted as products; the offer itself is info only; «فرق توصيل» and units kept apart", () => {
    const s = aggregateLoad([
      mk("1", [
        it_({ name: "لحم قطع", qty: 1, kg: 1, offer: "بوكس العيلة" }), it_({ name: "كفتة", qty: 2, unit: "علبة", kg: 1, offer: "بوكس العيلة" }),
        it_({ name: "فرق توصيل مندوب خاص", qty: 1, unit: null, kg: null, is_diff: true }),
        it_({ name: "كبدة", qty: 1, unit: "علبة", kg: 0.5, is_gift: true }),
      ], { offers: [{ name: "بوكس العيلة", qty: 1 }] }),
      mk("2", [it_({ name: "لحم قطع", qty: 1, kg: 1, offer: "بوكس العيلة" }), it_({ name: "لحم قطع", qty: 1, unit: "علبة", kg: 0.5 })], { offers: [{ name: "بوكس العيلة", qty: 1 }] }),
    ]);
    expect(s.lines.some((l) => l.name.includes("فرق توصيل"))).toBe(false);
    expect(s.offers).toEqual([{ name: "بوكس العيلة", qty: 2 }]);
    expect(s.lines.filter((l) => l.name === "لحم قطع")).toHaveLength(2); // كيلو vs علبة = separate lines
    expect(s.lines.find((l) => l.name === "كبدة")!.giftQty).toBe(1);
    expect(s.knownKg).toBe(4);
  });

  it("toCollect = remaining_due after prepaid; plain text uses Latin numerals", () => {
    const s = aggregateLoad([mk("1", [it_({ qty: 1.5, kg: 1.5 })], { remaining_due: 1200 }), mk("2", [it_({ name: "بيض", qty: 1, unit: "كرتونة", kg: null })], { remaining_due: 350.5 })]);
    expect(s.toCollect).toBe(1550.5);
    const txt = loadSummaryText("العاشر من رمضان (الشرقية)", s);
    expect(txt).toContain("تجميعة التحميل — العاشر من رمضان (الشرقية)");
    expect(txt).toContain("2 طلبات");
    expect(txt).toContain("• لحم قطع: 1.5 كجم");
    expect(txt).toContain("• بيض: 1 كرتونة — الوزن غير محدد");
    expect(txt).toContain("المطلوب تحصيله: 1,550.5 ج.م");
    expect(txt).not.toMatch(/[\u0660-\u0669]/);
  });
});
