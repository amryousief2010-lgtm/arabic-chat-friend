import { describe, it, expect } from "vitest";
import {
  WEBSITE_FREE_SHIP_WARNING, inboxNeedsFreeShipWarning, orderNeedsFreeShipWarning, isFreeShipBoxName,
} from "@/lib/websiteFreeShipWarning";

describe("website free-shipping box warning", () => {
  it("uses the exact approved text", () => {
    expect(WEBSITE_FREE_SHIP_WARNING).toBe("الشحن مش مجاني للمنطقة دي — حدد مصاريف الشحن مع العميل. (مركز زفتي وقراه شحنهم مجاني)");
  });

  it("inbox: class-516 box outside Cairo/Giza warns (by woo id or name)", () => {
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGH", items: [{ woo_product_id: 16137, name: "بوكس 6 كيلو" }] })).toBe(true);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGDK", items: [{ woo_product_id: 999, name: "عرض ١٠كيلو" }] })).toBe(true);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGBA", items: [{ woo_product_id: 16201, name: "لانش بوكس للأولاد – 4 كيلو" }] })).toBe(true);
  });

  it("inbox: Cairo/Giza never warn, including codes and spellings", () => {
    for (const g of ["EGC", "EGGZ", "القاهرة", "القاهره", "الجيزة", "الجيزه"]) {
      expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: g, items: [{ woo_product_id: 16137 }] })).toBe(false);
    }
  });

  it("inbox: the governorate chosen in the assign form wins", () => {
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGH", items: [{ woo_product_id: 16137 }] }, "القاهرة")).toBe(false);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGC", items: [{ woo_product_id: 16137 }] }, "الغربية")).toBe(true);
  });

  it("inbox: other boxes, registrations and unknown governorate", () => {
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGH", items: [{ woo_product_id: 16133, name: "بوكس 4 كيلو" }] })).toBe(false);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGH", items: [{ woo_product_id: 16144, name: "بوكس نعام العاصمة المتنوع – 4 كيلو" }] })).toBe(true);
    expect(inboxNeedsFreeShipWarning({ kind: "registration", governorate: "EGGH", items: [{ woo_product_id: 16137 }] })).toBe(false);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: null, items: [{ woo_product_id: 16137 }] })).toBe(true);
  });

  it("order card: website orders only", () => {
    const base = { governorate: "الغربية", fulfillment_type: "delivery", items: [{ offer_name: "بوكس 1500" }] };
    expect(orderNeedsFreeShipWarning({ ...base, source: "ويب سايت" })).toBe(true);
    expect(orderNeedsFreeShipWarning({ ...base, source: "إعلان" })).toBe(false);
    expect(orderNeedsFreeShipWarning({ ...base, source: "إعلان", woo_order_id: 16500 })).toBe(true);
    expect(orderNeedsFreeShipWarning({ ...base, source: "ويب سايت", governorate: "الجيزة" })).toBe(false);
    expect(orderNeedsFreeShipWarning({ ...base, source: "ويب سايت", fulfillment_type: "pickup" })).toBe(false);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "دمياط", items: [], offer_instances: [{ offer_name: "لانش بوكس 1330" }] })).toBe(true);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "دمياط", items: [{ offer_name: "عرض 4 كيلو" }] })).toBe(false);
  });

  it("class 513 boxes (الاقتصادي 1160 / المتنوع 1305) follow the same rule", () => {
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGH", items: [{ woo_product_id: 16145, name: "x" }] })).toBe(true);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGDK", items: [{ woo_product_id: 0, name: "بوكس نعام العاصمة الاقتصادي والسريع – 4 كيلو" }] })).toBe(true);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGC", items: [{ woo_product_id: 16145 }] })).toBe(false);
    expect(inboxNeedsFreeShipWarning({ kind: "order", governorate: "EGGZ", items: [{ woo_product_id: 16144 }] })).toBe(false);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "الشرقية", items: [{ offer_name: "عرض 1160" }] })).toBe(true);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "الدقهلية", offer_instances: [{ offer_name: "عرض 1305" }], items: [] })).toBe(true);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "القاهرة", items: [{ offer_name: "عرض 1305" }] })).toBe(false);
    expect(orderNeedsFreeShipWarning({ source: "إعلان", governorate: "الشرقية", items: [{ offer_name: "عرض 1160" }] })).toBe(false);
    expect(orderNeedsFreeShipWarning({ source: "ويب سايت", governorate: "الشرقية", fulfillment_type: "pickup", items: [{ offer_name: "عرض 1160" }] })).toBe(false);
    expect(isFreeShipBoxName("البوكس المتنوع 1290")).toBe(false);
  });

  it("name matching", () => {
    expect(isFreeShipBoxName("عرض 10 كيلو")).toBe(true);
    expect(isFreeShipBoxName("عرض الرقاب")).toBe(true);
    expect(isFreeShipBoxName("عرض ٤كيلو بالرقاب")).toBe(false);
    expect(isFreeShipBoxName(null)).toBe(false);
  });
});
