import { describe, expect, it } from "vitest";
import type { CocgoOrder } from "./api";
import { matchesSearch, searchText } from "./ordersView";

/** Real data shapes (checked read-only on prod): customers.phone is always 01XXXXXXXXX (Latin digits, no spaces), names are plain Arabic. */
const mk = (p: Partial<CocgoOrder>): CocgoOrder => ({
  assignment_id: "a", order_number: "ORD-20261214-123456", status: "assigned", customer_name: "محمد أحمد علي", customer_first_name: "محمد",
  customer_phone: "01099934583", customer_phone2: null, area: "طنطا", area_key: "طنطا", area_governorate: "الغربية", governorate: "الغربية",
  order_date: "2026-12-14T10:00:00+00:00", postponed_until: null, fee_status: "pending_courier", ...p,
} as CocgoOrder);

describe("cocgo search — phone in any format", () => {
  const o = mk({});
  it.each([
    "01099934583", "1099934583", "+201099934583", "00201099934583", "201099934583", "4583", "999", "010 999 345", "010-9993-4583", "+20 109 993 4583",
    "(010) 99934583", "٠١٠٩٩٩٣٤٥٨٣", "٤٥٨٣", "۰۱۰۹۹۹۳۴۵۸۳", "\u202a01099934583\u202c", "\u200e+20 109 993 4583\u200f", "01099934583 ", "\u00a001099934583",
  ])("matches %j", (q) => { expect(matchesSearch(o, q)).toBe(true); });
  it.each(["01099934584", "4584", "+201099934584", "0100000"])("does not match %j", (q) => { expect(matchesSearch(o, q)).toBe(false); });
  it("matches the second phone too", () => { expect(matchesSearch(mk({ customer_phone2: "01122334455" }), "2233")).toBe(true); });
});

describe("cocgo search — name", () => {
  it.each([
    "محمد", "احمد", "أحمد", "إحمد", "محمد احمد", "احمد محمد", "محمد علي", "علي احمد", "محمدأحمد", "  محمد   أحمد ", "محمد \u200f", "\u200fمحمد",
    "طنطا محمد", "ORD-20261214-123456", "123456",
  ])("matches %j", (q) => { expect(matchesSearch(mk({}), q)).toBe(true); });
  it("alef / yaa / taa-marbuta / waw-hamza / yaa-hamza normalisation", () => {
    expect(matchesSearch(mk({ customer_name: "آلاء حامد" }), "الاء")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "إيمان" }), "ايمان")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "مصطفى" }), "مصطفي")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "فاطمة" }), "فاطمه")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "رؤوف" }), "رووف")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "هيئة" }), "هيية")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "عبد الله" }), "عبدالله")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "عبدالله" }), "عبد الله")).toBe(true);
    expect(matchesSearch(mk({ customer_name: "مُحَمَّد" }), "محمد")).toBe(true);
  });
  it("does not match other customers", () => {
    expect(matchesSearch(mk({}), "خالد")).toBe(false);
    expect(matchesSearch(mk({}), "محمد خالد")).toBe(false);
  });
  it("empty query matches everything", () => { expect(matchesSearch(mk({}), "")).toBe(true); expect(matchesSearch(mk({}), " \u200f ")).toBe(true); });
});

describe("searchText", () => {
  it("strips bidi / zero-width marks and converts digits", () => {
    expect(searchText("\u202aمحمد\u202c ٠١")).toBe("محمد 01");
  });
});
