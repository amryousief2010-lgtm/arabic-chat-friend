import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  AGOUZA_WAREHOUSE_ID,
  MAIN_WAREHOUSE_ID,
  isAgouzaSourceWarehouse,
  isZodexUploadEligible,
  resolveZodexDeliveryMethodAr,
  ZODEX_UPLOAD_DELIVERY_AGOUZA_AR,
  ZODEX_UPLOAD_INELIGIBLE_AR,
  ZODEX_UPLOAD_PICKUP_AGOUZA_AR,
} from "../../../supabase/functions/_shared/zodexEligibility";
import { isExpectedZodexShipment } from "../../../supabase/functions/_shared/zodexSync";

const AGOUZA_NAME = "مخزن فرع العجوزة";
const MAIN_NAME = "المخزن الرئيسي - المقر";

describe("Zodex upload eligibility — four delivery methods", () => {
  it("allows استلام من مخزن العجوزة", () => {
    const o = { fulfillment_type: "pickup", shipping_company: null, source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: AGOUZA_NAME };
    expect(resolveZodexDeliveryMethodAr(o)).toBe(ZODEX_UPLOAD_PICKUP_AGOUZA_AR);
    expect(isZodexUploadEligible(o)).toBe(true);
  });

  it("allows توصيل من منفذ العجوزة", () => {
    const o = { fulfillment_type: "delivery", shipping_company: null, source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: AGOUZA_NAME };
    expect(resolveZodexDeliveryMethodAr(o)).toBe(ZODEX_UPLOAD_DELIVERY_AGOUZA_AR);
    expect(isZodexUploadEligible(o)).toBe(true);
  });

  it("rejects استلام من المخزن الرئيسي", () => {
    const o = { fulfillment_type: "pickup", shipping_company: null, source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: MAIN_NAME };
    expect(resolveZodexDeliveryMethodAr(o)).toBe("استلام من المخزن الرئيسي");
    expect(isZodexUploadEligible(o)).toBe(false);
  });

  it("rejects توصيل بالمندوب الخاص (كيمو)", () => {
    const o = { fulfillment_type: "delivery", shipping_company: "مندوب خاص", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: MAIN_NAME };
    expect(resolveZodexDeliveryMethodAr(o)).toBe("توصيل بالمندوب الخاص (كيمو)");
    expect(isZodexUploadEligible(o)).toBe(false);
  });
});

describe("Zodex upload eligibility — edge cases", () => {
  it("rejects Agouza warehouse + مندوب خاص even when source_warehouse_id is Agouza", () => {
    expect(isZodexUploadEligible({
      fulfillment_type: "delivery",
      shipping_company: "مندوب خاص",
      source_warehouse_id: AGOUZA_WAREHOUSE_ID,
      source_warehouse_name: AGOUZA_NAME,
    })).toBe(false);
  });

  it("rejects main warehouse delivery even without shipping_company set", () => {
    expect(isZodexUploadEligible({
      fulfillment_type: "delivery",
      shipping_company: null,
      source_warehouse_id: MAIN_WAREHOUSE_ID,
      source_warehouse_name: MAIN_NAME,
    })).toBe(false);
  });

  it("rejects null / unknown warehouse", () => {
    expect(isZodexUploadEligible({ fulfillment_type: "delivery", shipping_company: null, source_warehouse_id: null })).toBe(false);
    expect(isZodexUploadEligible({
      fulfillment_type: "pickup", shipping_company: null,
      source_warehouse_id: "00000000-0000-0000-0000-000000000099",
      source_warehouse_name: "مخزن آخر",
    })).toBe(false);
  });

  it("identifies Agouza by warehouse name when the UUID differs (rehearsal)", () => {
    expect(isAgouzaSourceWarehouse({
      source_warehouse_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      source_warehouse_name: AGOUZA_NAME,
    })).toBe(true);
    expect(isZodexUploadEligible({
      fulfillment_type: "delivery",
      shipping_company: null,
      source_warehouse_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      source_warehouse_name: AGOUZA_NAME,
    })).toBe(true);
  });

  it("falls back to the production Agouza UUID when the warehouse name is missing", () => {
    expect(isZodexUploadEligible({
      fulfillment_type: "pickup",
      shipping_company: null,
      source_warehouse_id: AGOUZA_WAREHOUSE_ID,
      source_warehouse_name: null,
    })).toBe(true);
  });

  it("does not treat a non-Agouza name as Agouza even if the UUID matches production", () => {
    expect(isAgouzaSourceWarehouse({
      source_warehouse_id: AGOUZA_WAREHOUSE_ID,
      source_warehouse_name: MAIN_NAME,
    })).toBe(false);
  });

  it("rejects other shipping companies and unknown fulfillment types", () => {
    expect(isZodexUploadEligible({
      fulfillment_type: "delivery", shipping_company: "زودكس",
      source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: AGOUZA_NAME,
    })).toBe(false);
    expect(isZodexUploadEligible({
      fulfillment_type: "delivery_agouza", shipping_company: null,
      source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: AGOUZA_NAME,
    })).toBe(false);
  });

  it("exposes a clear Arabic rejection message", () => {
    expect(ZODEX_UPLOAD_INELIGIBLE_AR).toContain("استلام من مخزن العجوزة");
    expect(ZODEX_UPLOAD_INELIGIBLE_AR).toContain("توصيل من منفذ العجوزة");
  });
});

describe("historical Zodex tracking stays independent of the upload gate", () => {
  it("still treats unclassified / previously shipped pickup rows as expected Zodex shipments", () => {
    expect(isExpectedZodexShipment({ status: "pending", fulfillment_type: "pickup" })).toBe(true);
    expect(isExpectedZodexShipment({
      status: "delivered",
      source_warehouse_id: AGOUZA_WAREHOUSE_ID,
      fulfillment_type: "delivery",
    })).toBe(true);
  });
});

describe("upload gate is wired into sender + payload builder", () => {
  it("send and dry-run functions read source_warehouse_id and apply the shared eligibility helper", () => {
    const send = readFileSync("supabase/functions/zodex-send-bulk-shipments/index.ts", "utf8");
    const dry = readFileSync("supabase/functions/zodex-build-payload/index.ts", "utf8");
    const payload = readFileSync("supabase/functions/_shared/zodexPayload.ts", "utf8");
    expect(send).toMatch(/source_warehouse_id/);
    expect(send).toMatch(/isZodexUploadEligible/);
    expect(dry).toMatch(/source_warehouse_id/);
    expect(payload).toMatch(/NOT_ZODEX_UPLOAD_ELIGIBLE/);
    expect(payload).toMatch(/isZodexUploadEligible/);
  });
});
