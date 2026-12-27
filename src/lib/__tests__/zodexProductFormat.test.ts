import { describe, it, expect } from "vitest";
import {
  buildOrderShipment, cardItemLines, cardOfferLabels, formatCardQty, cleanCardName, joinWithin, PRODUCT_NAME_MAX,
  type OrderSnap, type SectorSnap, type OrderItemSnap,
} from "../../../supabase/functions/_shared/zodexPayload";

const sectors = new Map<number, SectorSnap>([[100, { sector_id: 100, is_active: true }]]);
const base = (over: Partial<OrderSnap> = {}): OrderSnap => ({
  id: "11111111-1111-1111-1111-111111111111", order_number: "ORD-TEST", status: "pending",
  shipping_company: null, fulfillment_type: "delivery", shipping_bill_no: null,
  source_warehouse_id: "a970d469-37df-40e1-b99f-a49195a3778e", source_warehouse_name: "مخزن فرع العجوزة",
  subtotal: 1380, discount: 0, delivery_fee: 120, extra_charge: 0, total: 1500,
  deposit_amount: 0, vodafone_cash_amount: 0, instapay_amount: 0, bank_transfer_amount: 0, other_amount: 0,
  notes: null, delivery_address: "عنوان تجريبي",
  customer_name: "عميل تجريبي", customer_phone: "01012345678", customer_phone2: null, customer_address: null,
  customer_governorate: "الجيزة", customer_city: "الهرم",
  zodex_sector_id: 100, zodex_sector_confirmed: true, zodex_sector_basis: "الجيزه|الهرم",
  items: [],
  ...over,
});
const kg = (product_name: string, quantity: number, extra: Partial<OrderItemSnap> = {}): OrderItemSnap =>
  ({ quantity, unit: "كجم", pack_weight_kg: 0.5, product_name, ...extra });
const ship = (o: OrderSnap) => { const r = buildOrderShipment(o, sectors); expect(r.ok, JSON.stringify(r.errors)).toBe(true); return r.shipment!; };

// Reference copy of the coceg order card formatter (src/pages/Orders.tsx formatItemQty), to prove parity.
const cardFormatItemQty = (qty: number, unit?: string): string => {
  const n = (unit || "").trim().toLowerCase();
  const mass = ["كجم", "كيلو", "كيلوجرام", "kg", "جم", "جرام", "g"].includes(n);
  let q = qty; let suffix = unit || "";
  if (mass) { suffix = "ك"; if (unit === "جم" || unit === "جرام" || unit === "g") q = qty / 1000; }
  const fractions: Record<string, string> = { "0.25": "ربع", "0.5": "نص", "0.75": "٣/٤" };
  const whole = Math.floor(q); const frac = +(q - whole).toFixed(2); const fracLabel = fractions[String(frac)];
  let qtyStr: string;
  if (whole === 0 && fracLabel) qtyStr = fracLabel;
  else if (whole > 0 && fracLabel) qtyStr = whole + " و" + fracLabel;
  else if (whole === 1 && frac === 0) qtyStr = "";
  else qtyStr = q % 1 === 0 ? String(whole) : String(q);
  if (mass && whole === 0 && fracLabel === "نص") suffix = "";
  if (!suffix) return qtyStr || String(q);
  return qtyStr ? qtyStr + " " + suffix : suffix;
};

describe("Zodex product_name / product_desc match the coceg order card", () => {
  it("quantity formatter is identical to the card for many quantities and units", () => {
    for (const q of [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3, 0.3, 2.5]) {
      for (const u of ["كجم", "كيلو", "kg", "جم", "قطعة", "علبة", undefined]) {
        expect(formatCardQty(q, u)).toBe(cardFormatItemQty(q, u));
      }
    }
    expect(formatCardQty(500, "جم")).toBe("نص");
  });

  it("ORD-20261221-970872: 2 kg رقاب → '2 ك رقاب' in both fields", () => {
    const s = ship(base({
      items: [kg("رقاب", 2, { offer_name: "عرض الرقاب", product_id: "p-rekab" })],
      offer_instances: [{ offer_name: "عرض الرقاب", quantity: 1 }],
    }));
    expect(s.product_name).toBe("2 ك رقاب");
    expect(s.product_desc).toBe("عرض الرقاب: 2 ك رقاب");
  });

  it("fractional kilos follow the card: ربع ك / نص (no ك) / ك", () => {
    expect(cardItemLines([kg("لحم نعام مدخن", 0.25)])).toEqual(["ربع ك لحم مدخن"]);
    expect(cardItemLines([kg("لحم قطع", 0.5)])).toEqual(["نص لحم قطع"]);
    expect(cardItemLines([kg("كفتة", 1)])).toEqual(["ك كفتة"]);
    expect(cardItemLines([kg("كفتة", 1.5)])).toEqual(["1 ونص ك كفتة"]);
    expect(cardItemLines([kg("كفتة", 0.75)])).toEqual(["٣/٤ ك كفتة"]);
    expect(cleanCardName("سجق (عرض)")).toBe("سجق");
  });

  it("ORD-20261221-503916: بوكس العاصمة 1420 keeps every box item + the box name in the description", () => {
    const items = [
      kg("لحم قطع", 0.5, { offer_name: "بوكس العاصمة 1420" }),
      kg("لانشون", 0.5, { offer_name: "بوكس العاصمة 1420" }),
      kg("لحم نعام مدخن", 0.25, { offer_name: "بوكس العاصمة 1420" }),
      kg("كفتة", 1, { offer_name: "بوكس العاصمة 1420" }),
      kg("برجر", 1, { offer_name: "بوكس العاصمة 1420" }),
      kg("سجق", 1, { offer_name: "بوكس العاصمة 1420" }),
      kg("نخاع", 0.5, { offer_name: "بوكس العاصمة 1420" }),
      kg("استيك", 1),
    ];
    const s = ship(base({ items, offer_instances: [{ offer_name: "بوكس العاصمة 1420", quantity: 1 }] }));
    const expected = "نص لحم قطع، نص لانشون، ربع ك لحم مدخن، ك كفتة، ك برجر، ك سجق، نص نخاع، ك استيك";
    expect(s.product_name).toBe(expected);
    expect(s.product_desc).toBe("بوكس العاصمة 1420: " + expected);
    for (const l of ["ربع ك لحم مدخن", "ك كفتة", "نص لحم قطع", "ك برجر", "نص نخاع", "نص لانشون", "ك استيك", "ك سجق"]) {
      expect(s.product_name).toContain(l);
      expect(s.product_desc).toContain(l);
    }
  });

  it("offer label falls back to item offer_name, and shows × N when quantity > 1 (like the card badge)", () => {
    expect(cardOfferLabels({ items: [kg("كفتة", 1, { offer_name: "عرض أ" }), kg("برجر", 1, { offer_name: "عرض أ" })] })).toEqual(["عرض أ"]);
    expect(cardOfferLabels({ items: [], offer_instances: [{ offer_name: "بوكس", quantity: 2 }] })).toEqual(["بوكس × 2"]);
    const s = ship(base({ items: [kg("كفتة", 1)] }));
    expect(s.product_desc).toBe("ك كفتة");
  });

  it("duplicate lines of the same product are summed like the card", () => {
    expect(cardItemLines([kg("كوارع", 0.5, { product_id: "w" }), kg("كوارع", 0.5, { product_id: "w" })])).toEqual(["ك كوارع"]);
  });

  it("non-kilo units keep their unit, and gift lines are tagged (هدية)", () => {
    expect(cardItemLines([{ quantity: 3, unit: "قطعة", pack_weight_kg: 0.2, product_name: "بيض نعام" }])).toEqual(["3 قطعة بيض"]);
    expect(cardItemLines([{ quantity: 1, unit: "علبة", pack_weight_kg: 0.2, product_name: "سمن" }])).toEqual(["علبة سمن"]);
    const s = ship(base({ items: [kg("كفتة", 1, { product_id: "k" }), kg("برجر", 0.5, { product_id: "b", is_gift: true })] }));
    expect(s.product_name).toBe("ك كفتة، نص برجر (هدية)");
    expect(s.product_desc).toBe("ك كفتة، نص برجر (هدية)");
  });

  it("product_name never exceeds 250 chars and is cut at a whole item", () => {
    const items = Array.from({ length: 40 }, (_, i) => kg("منتج تجريبي طويل الاسم رقم " + (i + 1), 1, { product_id: "p" + i }));
    const s = ship(base({ items }));
    expect(s.product_name.length).toBeLessThanOrEqual(PRODUCT_NAME_MAX);
    expect(s.product_name.endsWith("…")).toBe(true);
    expect(s.product_desc.split("، ").length).toBe(40); // description keeps everything
    expect(joinWithin(["a", "b"], 10)).toBe("a، b");
  });
});
