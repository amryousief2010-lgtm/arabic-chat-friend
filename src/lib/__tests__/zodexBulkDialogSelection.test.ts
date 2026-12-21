import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { checkedReadyIds } from "@/components/orders/ZodexBulkSendDialog";
import { filterSectors, type ZodexSector } from "@/lib/zodexSector";

describe("Zodex bulk send dialog — per-order selection", () => {
  const results = [
    { order_id: "a", ok: true },
    { order_id: "b", ok: false },
    { order_id: "c", ok: true },
  ];
  it("sends only checked AND ready orders (e.g. one specific order)", () => {
    expect(checkedReadyIds(results, new Set(["a"]))).toEqual(["a"]);
    expect(checkedReadyIds(results, new Set(["a", "b"]))).toEqual(["a"]);
    expect(checkedReadyIds(results, new Set(["a", "b", "c"]))).toEqual(["a", "c"]);
  });
  it("nothing checked → nothing sent", () => {
    expect(checkedReadyIds(results, new Set())).toEqual([]);
  });
  it("sales_moderator stays allowed in the button and the sender", () => {
    expect(readFileSync("src/pages/Orders.tsx", "utf8")).toMatch(/canBulkSendZodex =[\s\S]{0,300}sales_moderator/);
    expect(readFileSync("supabase/functions/zodex-send-bulk-shipments/index.ts", "utf8")).toMatch(/ALLOWED = \[[\s\S]{0,200}sales_moderator/);
  });
});

describe("Zodex sector search — Arabic normalization", () => {
  const s = (id: number, name: string, norm: string, gov: string): ZodexSector =>
    ({ sector_id: id, name, key_words: null, gov_id: null, gov_name: gov, name_norm: norm, kw_norm: [], is_active: true });
  const sectors = [s(1, "أبو النمرس", "ابو النمرس", "الجيزة"), s(2, "إمبابة", "امبابه", "الجيزة"), s(3, "مدينة نصر", "مدينه نصر", "القاهرة")];
  it("matches أ/إ/آ → ا and ة → ه", () => {
    expect(filterSectors(sectors, "ابو النمرس").map((x) => x.sector_id)).toEqual([1]);
    expect(filterSectors(sectors, "امبابه").map((x) => x.sector_id)).toEqual([2]);
    expect(filterSectors(sectors, "مدينه").map((x) => x.sector_id)).toEqual([3]);
  });
  it("matches by governorate and pins the suggestion first", () => {
    expect(filterSectors(sectors, "الجيزة").map((x) => x.sector_id).sort()).toEqual([1, 2]);
    expect(filterSectors(sectors, "", 2)[0].sector_id).toBe(2);
  });
});
