import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildBulkPayload, buildOrderShipment, computeWeightKg, formatWeight, maskPhone, normalizeArabic as normShared, normalizeEgyptMobile,
  MAX_SHIPMENTS_PER_REQUEST, parseAddBulkResponse, type OrderSnap, type SectorSnap,
} from "../../../supabase/functions/_shared/zodexPayload";
import { filterSectors, normalizeArabic, type ZodexSector } from "../zodexSector";
import { AGOUZA_WAREHOUSE_ID, MAIN_WAREHOUSE_ID, ZODEX_UPLOAD_INELIGIBLE_AR } from "../../../supabase/functions/_shared/zodexEligibility";

const sectors = new Map<number, SectorSnap>([[100, { sector_id: 100, is_active: true }], [101, { sector_id: 101, is_active: false }]]);
const base = (over: Partial<OrderSnap> = {}): OrderSnap => ({
  id: "11111111-1111-1111-1111-111111111111", order_number: "ORD-20261211-000001", status: "pending",
  shipping_company: null, fulfillment_type: "delivery", shipping_bill_no: null,
  source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: "مخزن فرع العجوزة",
  subtotal: 1380, discount: 0, delivery_fee: 120, extra_charge: 0, total: 1500,
  deposit_amount: 0, vodafone_cash_amount: 0, instapay_amount: 0, bank_transfer_amount: 0, other_amount: 0,
  notes: "الدور التالت", delivery_address: "١٢ شارع الهرم الجيزة",
  customer_name: "عميل تجريبي", customer_phone: "01012345678", customer_phone2: null, customer_address: null,
  customer_governorate: "الجيزة", customer_city: "الهرم",
  zodex_sector_id: 100, zodex_sector_confirmed: true, zodex_sector_basis: "الجيزه|الهرم",
  items: [{ quantity: 2, unit: "كجم", pack_weight_kg: 0.5, product_name: "كفتة" }, { quantity: 0.5, unit: "كجم", pack_weight_kg: 0.5, product_name: "برجر" }],
  ...over,
});
const codes = (o: OrderSnap) => buildOrderShipment(o, sectors).errors.map((e) => e.code);

describe("addBulkShipments dry-run payload builder", () => {
  it("builds a shipment with exactly the documented fields", () => {
    const r = buildOrderShipment(base(), sectors);
    expect(r.ok).toBe(true);
    expect(r.shipment).toEqual({
      sector_id: "100", product_name: "2 ك كفتة، نص برجر", product_desc: "2 ك كفتة، نص برجر", phone_1: "01012345678",
      service_type: 1, price: 1500, weight: "2.5 kg", address: "١٢ شارع الهرم الجيزة", notes: "الدور التالت", client_name: "عميل تجريبي", order_id: "ORD-20261211-000001",
    });
    expect(Object.keys(r.shipment!)).not.toContain("user");
    expect(Object.keys(r.shipment!)).not.toContain("password");
  });
  it("COD equals orders.total and the body never carries credentials", () => {
    const res = buildBulkPayload([base()], [], sectors);
    expect(res.body.shipments[0].price).toBe(1500);
    expect(res.dry_run).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/password|"user"/);
  });
  it("includes Agouza pickup orders like regular orders (2026-12-21) and excludes non-Zodex carriers", () => {
    expect(buildOrderShipment(base({ fulfillment_type: "pickup" }), sectors).ok).toBe(true);
    expect(codes(base({ fulfillment_type: "pickup" }))).not.toContain("PICKUP_EXCLUDED");
    expect(codes(base({ fulfillment_type: null }))).toContain("PICKUP_EXCLUDED");
    expect(codes(base({ shipping_company: "مندوب خاص" }))).toContain("NOT_ZODEX_CARRIER");
  });
  it("uploads only Agouza pickup / Agouza delivery and rejects the other delivery methods", () => {
    expect(buildOrderShipment(base({ fulfillment_type: "delivery" }), sectors).ok).toBe(true);
    expect(buildOrderShipment(base({ fulfillment_type: "pickup" }), sectors).ok).toBe(true);
    expect(codes(base({
      fulfillment_type: "pickup", shipping_company: null,
      source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    }))).toContain("NOT_ZODEX_UPLOAD_ELIGIBLE");
    expect(codes(base({
      fulfillment_type: "delivery", shipping_company: "مندوب خاص",
      source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    }))).toContain("NOT_ZODEX_UPLOAD_ELIGIBLE");
    expect(codes(base({
      fulfillment_type: "delivery", shipping_company: "مندوب خاص",
      source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: "مخزن فرع العجوزة",
    }))).toContain("NOT_ZODEX_UPLOAD_ELIGIBLE");
    expect(codes(base({ source_warehouse_id: null, source_warehouse_name: null }))).toContain("NOT_ZODEX_UPLOAD_ELIGIBLE");
    expect(buildOrderShipment(base({
      source_warehouse_id: "rehearsal-agouza-uuid", source_warehouse_name: "مخزن فرع العجوزة",
    }), sectors).ok).toBe(true);
    const blocked = buildOrderShipment(base({
      fulfillment_type: "pickup", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    }), sectors);
    expect(blocked.errors.find((e) => e.code === "NOT_ZODEX_UPLOAD_ELIGIBLE")?.message).toBe(ZODEX_UPLOAD_INELIGIBLE_AR);
  });
  it("skips ineligible orders in a mixed batch and still builds the Agouza ones", () => {
    const agouza = base();
    const mainPickup = base({
      id: "22222222-2222-2222-2222-222222222222", order_number: "ORD-MAIN",
      fulfillment_type: "pickup", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    });
    const res = buildBulkPayload([agouza, mainPickup], [], sectors);
    expect(res.ready).toBe(1);
    expect(res.failed).toBe(1);
    expect(res.results.find((r) => r.order_number === "ORD-MAIN")!.errors.map((e) => e.code)).toContain("NOT_ZODEX_UPLOAD_ELIGIBLE");
    expect(res.body.shipments).toHaveLength(1);
  });
  it("blocks already-sent orders and pickup stays eligible with allow_pickup option", () => {
    expect(codes(base({ zodex_sent_at: "2026-12-21T10:00:00Z" }))).toContain("ALREADY_SENT");
    expect(buildOrderShipment(base({ fulfillment_type: "pickup" }), sectors, { allow_pickup: true }).ok).toBe(true);
  });
  it("parses both {response:[...]} and bare [...] addBulkShipments shapes", () => {
    const wrapped = parseAddBulkResponse({ response: [{ waybill: "ZX1", id: 52, order_id: "ORD-1", sector_store_name: "Giza" }] });
    expect(wrapped).toEqual([{ waybill: "ZX1", id: "52", qr_code: null, order_id: "ORD-1", sector_store_name: "Giza" }]);
    const bare = parseAddBulkResponse([{ waybill: "ZX2", id: "53", qr_code: "QR", order_id: "ORD-2", sector_store_name: "Cairo" }]);
    expect(bare).toEqual([{ waybill: "ZX2", id: "53", qr_code: "QR", order_id: "ORD-2", sector_store_name: "Cairo" }]);
  });
  it("blocks existing waybill, final statuses", () => {
    expect(codes(base({ shipping_bill_no: "ZX804112970" }))).toContain("HAS_WAYBILL");
    for (const s of ["delivered", "cancelled"]) expect(codes(base({ status: s }))).toContain("STATUS_NOT_SHIPPABLE");
  });
  it("requires a confirmed, known, active sector", () => {
    expect(codes(base({ zodex_sector_id: null }))).toContain("SECTOR_MISSING");
    expect(codes(base({ zodex_sector_confirmed: false }))).toContain("SECTOR_UNCONFIRMED");
    expect(codes(base({ zodex_sector_id: 999 }))).toContain("SECTOR_UNKNOWN");
    expect(codes(base({ zodex_sector_id: 101 }))).toContain("SECTOR_UNKNOWN");
  });
  it("warns when the city changed after the sector was confirmed", () => {
    const r = buildOrderShipment(base({ customer_city: "فيصل" }), sectors);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain("SECTOR_BASIS_CHANGED");
  });
  it("validates phones (Egyptian mobiles only) and drops a bad second phone with a warning", () => {
    expect(codes(base({ customer_phone: "0123" }))).toContain("PHONE_INVALID");
    expect(codes(base({ customer_phone: null }))).toContain("PHONE_INVALID");
    expect(normalizeEgyptMobile("+20 101 234 5678")).toBe("01012345678");
    expect(normalizeEgyptMobile("٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
    expect(normalizeEgyptMobile("01312345678")).toBeNull();
    const r = buildOrderShipment(base({ customer_phone2: "12" }), sectors);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain("PHONE2_DROPPED");
    expect(buildOrderShipment(base({ customer_phone2: "01112345678" }), sectors).shipment!.phone_2).toBe("01112345678");
    expect(maskPhone("01012345678")).toBe("*******678");
  });
  it("checks COD: whole remaining amount (total − prepaid), consistent with its parts", () => {
    expect(codes(base({ total: 1500.5, subtotal: 1380.5 }))).toContain("COD_INVALID");
    expect(codes(base({ total: 1700 }))).toContain("COD_MISMATCH");
    expect(codes(base({ total: -1, subtotal: -121 }))).toContain("COD_INVALID");
    expect(codes(base({ total: null }))).toContain("COD_INVALID");
    expect(codes(base({ deposit_amount: -50 }))).toContain("PREPAID_NEGATIVE");
  });
  it("accepts fully prepaid, partially prepaid, and zero-total orders with remaining COD", () => {
    const zero = buildOrderShipment(base({ total: 0, subtotal: 1500, discount: 1500, delivery_fee: 0 }), sectors);
    expect(zero.ok).toBe(true);
    expect(zero.cod).toBe(0);
    expect(zero.shipment!.price).toBe(0);

    const fullPay = buildOrderShipment(base({
      total: 500, subtotal: 500, delivery_fee: 0, instapay_amount: 500,
    }), sectors);
    expect(fullPay.ok).toBe(true);
    expect(fullPay.cod).toBe(0);
    expect(fullPay.shipment!.price).toBe(0);

    const partial = buildOrderShipment(base({
      total: 500, subtotal: 500, delivery_fee: 0, deposit_amount: 200,
    }), sectors);
    expect(partial.ok).toBe(true);
    expect(partial.cod).toBe(300);
    expect(partial.shipment!.price).toBe(300);

    expect(codes(base({
      total: 500, subtotal: 500, delivery_fee: 0, vodafone_cash_amount: 600,
    }))).toContain("PREPAID_EXCEEDS_TOTAL");
    expect(buildOrderShipment(base({
      total: 500, subtotal: 500, delivery_fee: 0, vodafone_cash_amount: 600,
    }), sectors).ok).toBe(false);
  });
  it("never alters delivery_fee / total: offer-box shipping stays as saved (COD = total with the fee included)", () => {
    const o = base({ delivery_fee: 240, subtotal: 1260, total: 1500 });
    const snapshot = JSON.stringify(o);
    const r = buildOrderShipment(o, sectors);
    expect(r.ok).toBe(true);
    expect(r.shipment!.price).toBe(1500);
    expect(JSON.stringify(o)).toBe(snapshot);
    expect(JSON.stringify(r.shipment)).not.toContain("delivery_fee");
  });
  it("computes weight: kg lines use quantity, other units use pack weight, unknown lines warn", () => {
    expect(computeWeightKg(base().items).kg).toBe(2.5);
    expect(computeWeightKg([{ quantity: 2, unit: "قطعة", pack_weight_kg: 0.5, product_name: "x" }]).kg).toBe(1);
    const partial = buildOrderShipment(base({ items: [...base().items, { quantity: 1, unit: "عبوة", pack_weight_kg: null, product_name: "بطاطس صوابع" }] }), sectors);
    expect(partial.ok).toBe(true);
    expect(partial.warnings.map((w) => w.code)).toContain("WEIGHT_PARTIAL");
    expect(codes(base({ items: [{ quantity: 1, unit: "عبوة", pack_weight_kg: null, product_name: "بطاطس صوابع" }] }))).toContain("WEIGHT_MISSING");
    expect(formatWeight(2.5)).toBe("2.5 kg");
  });
  it("returns per-order errors, ORDER_NOT_FOUND, and flags duplicates in a batch without dropping them", () => {
    const a = base(); const b = base({ id: "22222222-2222-2222-2222-222222222222", order_number: "ORD-2" });
    const bad = base({ id: "33333333-3333-3333-3333-333333333333", order_number: "ORD-3", zodex_sector_confirmed: false });
    const res = buildBulkPayload([a, b, bad], ["44444444-4444-4444-4444-444444444444"], sectors);
    expect(res.requested).toBe(4); expect(res.ready).toBe(2); expect(res.failed).toBe(2);
    expect(res.results.find((r) => r.order_number === "ORD-2")!.warnings.map((w) => w.code)).toContain("DUPLICATE_IN_BATCH");
    expect(res.results.find((r) => r.order_number === "ORD-3")!.errors[0].code).toBe("SECTOR_UNCONFIRMED");
    expect(res.results.at(-1)!.errors[0].code).toBe("ORDER_NOT_FOUND");
  });
  it("refuses more than 1000 shipments (Zodex limit per request)", () => {
    const many = Array.from({ length: MAX_SHIPMENTS_PER_REQUEST + 1 }, (_, i) => base({ id: String(i), order_number: "O" + i }));
    expect(() => buildBulkPayload(many, [], sectors)).toThrow(/TOO_MANY/);
  });
  it("the edge function can never reach Zodex: no fetch, no Zodex URL, no credentials, read-only calls", () => {
    for (const p of ["supabase/functions/zodex-build-payload/index.ts", "supabase/functions/_shared/zodexPayload.ts"]) {
      const src = readFileSync(p, "utf8").replace(/\/\/.*$/gm, "");
      expect(src).not.toMatch(/fetch\s*\(/);
      expect(src).not.toMatch(/zodex-eg\.com/);
      expect(src).not.toMatch(/ZODEX_API_(USERNAME|PASSWORD)/);
      expect(src).not.toMatch(/zodexCall|zodexApiStatus/);
      expect(src).not.toMatch(/\.(insert|update|upsert|delete|rpc)\s*\(/);
    }
  });
});

describe("sector helpers", () => {
  it("normalizer matches the shared one and handles Arabic digits/diacritics", () => {
    for (const s of ["١٥ مايو", "الأزبكية", "  مدينة   نصر ", "كمبوند دجلة بالمز", "المنيل - الروضة", "عبن شمس"]) expect(normalizeArabic(s)).toBe(normShared(s));
    expect(normalizeArabic("١٥مايو")).toBe("15مايو");
  });
  const S = (id: number, name: string, kw: string[], gov = "الجيزة", active = true): ZodexSector =>
    ({ sector_id: id, name, key_words: kw.join(","), gov_id: "6", gov_name: gov, name_norm: normalizeArabic(name), kw_norm: kw.map(normalizeArabic), is_active: active });
  it("filters by name / keyword / governorate, hides inactive, floats the suggestion first", () => {
    const list = [S(1, "الهرم", ["هرم"]), S(2, "فيصل", []), S(3, "المعادي", ["معادى"], "القاهرة"), S(4, "الهرم القديم", [], "الجيزة", false)];
    expect(filterSectors(list, "هرم").map((s) => s.sector_id)).toEqual([1]);
    expect(filterSectors(list, "معادي").map((s) => s.sector_id)).toEqual([3]);
    expect(filterSectors(list, "القاهره").map((s) => s.sector_id)).toEqual([3]);
    expect(filterSectors(list, "", 2)[0].sector_id).toBe(2);
  });
});
