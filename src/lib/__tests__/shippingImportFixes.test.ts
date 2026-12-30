import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { areaNeedsGovernorateReview, normalizeImportPhone, senderDeliveryFee } from "../shipping/importNormalize";
import { statusLabel } from "../shipping/statusModel";

describe("Zodex import schema fixes", () => {
  it("restores the leading 0 on Egyptian mobiles stored as numbers", () => {
    expect(normalizeImportPhone(1012345678)).toBe("01012345678");
    expect(normalizeImportPhone("1012345678")).toBe("01012345678");
    expect(normalizeImportPhone("01012345678")).toBe("01012345678");
  });
  it("uses the sender price before the default area price", () => {
    expect(senderDeliveryFee(80, 65)).toBe(80);
    expect(senderDeliveryFee(null, 65)).toBe(65);
  });
  it("flags areas with no governorate or a blank name", () => {
    expect(areaNeedsGovernorateReview(null, "حي")).toBe(true);
    expect(areaNeedsGovernorateReview("gov", "")).toBe(true);
    expect(areaNeedsGovernorateReview("gov", "حي")).toBe(false);
    expect(statusLabel(0)).toBe("بدون حالة");
  });
  it("ships an additive migration for the rehearsal import gaps", () => {
    const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261230140000_zodex_import_schema_fixes.sql"), "utf8");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.zodex_import_rows");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.zodex_import_flags");
    expect(sql).toContain("بدون حالة");
    expect(sql).toContain("zodex_sector_id");
    expect(sql).toContain("shipping_sender_prices");
    expect(sql).toContain("shipping_deleted_shipments");
    expect(sql).toContain("shipping_link_orders_by_waybill");
    expect(sql).toContain("shipping_normalize_eg_phone");
    expect(sql).not.toMatch(/oihhbmawyeeihbzkvflw/);
  });
});
