
import { describe, it, expect } from "vitest";
import {
  findCompetingWaybills,
  isEmptyModeratorText,
  moderatorsInZodexText,
  type ModeratorRef,
} from "../../../supabase/functions/_shared/zodexModeratorLink";

const MODS: ModeratorRef[] = [
  { id: "hagar", display_name: "هاجر", canonical_name: "هاجر" },
  { id: "fatma", display_name: "فاطمة", canonical_name: "فاطمة" },
  { id: "soha", display_name: "سها", canonical_name: "سها" },
];

describe("aliases added 14 Dec (Amr)", () => {
  it("منال on Zodex = هاجر", () => expect(moderatorsInZodexText("منال", MODS)).toEqual(["hagar"]));
  it("فاظمه on Zodex = فاطمة", () => expect(moderatorsInZodexText("فاظمه", MODS)).toEqual(["fatma"]));
  it("does not leak to other moderators", () => expect(moderatorsInZodexText("منال", MODS)).not.toContain("fatma"));
});

describe("empty «رقم الطلب» → legacy fallback", () => {
  it("detects empty / digits-only", () => {
    expect(isEmptyModeratorText("")).toBe(true);
    expect(isEmptyModeratorText(null)).toBe(true);
    expect(isEmptyModeratorText("01012345678")).toBe(true);
    expect(isEmptyModeratorText("هاجر")).toBe(false);
  });
});

describe("competing waybills", () => {
  it("two bills same moderator + phone + same candidate → both blocked", () => {
    const m = findCompetingWaybills([
      { bill_no: "ZX1", moderatorIds: ["h"], phoneKeys: ["123456789"], candidateOrderIds: ["o1"] },
      { bill_no: "ZX2", moderatorIds: ["h"], phoneKeys: ["123456789"], candidateOrderIds: ["o1"] },
    ]);
    expect(m.get("ZX1")).toEqual(["ZX2"]);
    expect(m.get("ZX2")).toEqual(["ZX1"]);
  });
  it("different moderator or no shared candidate → not competing", () => {
    const m = findCompetingWaybills([
      { bill_no: "ZX1", moderatorIds: ["h"], phoneKeys: ["123456789"], candidateOrderIds: ["o1"] },
      { bill_no: "ZX2", moderatorIds: ["n"], phoneKeys: ["123456789"], candidateOrderIds: ["o1"] },
      { bill_no: "ZX3", moderatorIds: ["h"], phoneKeys: ["123456789"], candidateOrderIds: ["o2"] },
    ]);
    expect(m.size).toBe(0);
  });
  it("chains block all three", () => {
    const m = findCompetingWaybills([
      { bill_no: "A", moderatorIds: ["h"], phoneKeys: ["1"], candidateOrderIds: ["o1"] },
      { bill_no: "B", moderatorIds: ["h"], phoneKeys: ["1"], candidateOrderIds: ["o1", "o2"] },
      { bill_no: "C", moderatorIds: ["h"], phoneKeys: ["1"], candidateOrderIds: ["o2"] },
    ]);
    expect([...m.keys()].sort()).toEqual(["A", "B", "C"]);
  });
});
