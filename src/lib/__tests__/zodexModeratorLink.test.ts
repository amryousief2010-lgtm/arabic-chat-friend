import { describe, it, expect } from "vitest";
import {
  ZODEX_MODERATOR_ALIASES,
  moderatorsInZodexText,
  normalizeArabicName,
  orderModeratorId,
  pickModeratorLinkWinner,
  type ModeratorRef,
} from "../../../supabase/functions/_shared/zodexModeratorLink";
import { resolveWindow } from "../../../supabase/functions/_shared/zodexSync";

const MODS: ModeratorRef[] = [
  { id: "noura", display_name: "نورا", canonical_name: "نورا" },
  { id: "aya", display_name: "آية", canonical_name: "أية" },
  { id: "hagar", display_name: "هاجر", canonical_name: "هاجر" },
  { id: "soha", display_name: "سها", canonical_name: "سها" },
  { id: "mariam", display_name: "مريم", canonical_name: "مريم" },
  { id: "fatma", display_name: "فاطمة", canonical_name: "فاطمة" },
];

const ord = (x: Record<string, any>) => ({
  id: "o", total: 500, created_at: "2026-12-10T10:00:00Z", status: "pending", moderator_id: "aya", ...x,
});
const pick = (cands: any[], text: string, extra: Record<string, any> = {}) =>
  pickModeratorLinkWinner(cands, { zodexModeratorText: text, moderators: MODS, billCreatedAt: "2026-12-10T12:00:00Z", cod: 600, ...extra });

describe("Arabic name normalization", () => {
  it("strips diacritics, tatweel, spaces; unifies أ إ آ ا, ى ي, ة ه", () => {
    expect(normalizeArabicName("آيَـه")).toBe(normalizeArabicName("أية"));
    expect(normalizeArabicName("فاطمة")).toBe(normalizeArabicName("فاطمه"));
    expect(normalizeArabicName("هاجر")).toBe("هاجر");
    expect(normalizeArabicName("آيه 01028181775")).toBe("ايه");
  });
  it("does NOT make a final ا and ي equivalent globally", () => {
    expect(normalizeArabicName("سها")).not.toBe(normalizeArabicName("سهي"));
  });
});

describe("moderator in Zodex text", () => {
  it("matches the name among other text, with the moderator phone attached", () => {
    expect(moderatorsInZodexText("آيه 01028181775", MODS)).toEqual(["aya"]);
    expect(moderatorsInZodexText("طلب هاجر - مستعجل", MODS)).toEqual(["hagar"]);
    expect(moderatorsInZodexText("فاطمه حماده", MODS)).toEqual(["fatma"]);
  });
  it("alias map: سها <-> سهي / سهى", () => {
    expect(ZODEX_MODERATOR_ALIASES["سها"]).toEqual(expect.arrayContaining(["سهي", "سهى"]));
    expect(moderatorsInZodexText("سهي", MODS)).toEqual(["soha"]);
    expect(moderatorsInZodexText("سهى 01000000000", MODS)).toEqual(["soha"]);
    expect(moderatorsInZodexText("سها", MODS)).toEqual(["soha"]);
  });
  it("whole words only; unknown names do not match", () => {
    expect(moderatorsInZodexText("مريمان", MODS)).toEqual([]);
    expect(moderatorsInZodexText("سعاد", MODS)).toEqual([]);
    expect(moderatorsInZodexText("", MODS)).toEqual([]);
  });
  it("order moderator resolves by id, then by free text", () => {
    expect(orderModeratorId({ moderator_id: "aya" }, MODS)).toBe("aya");
    expect(orderModeratorId({ moderator: "أية" }, MODS)).toBe("aya");
    expect(orderModeratorId({ moderator: "?" }, MODS)).toBeNull();
  });
});

describe("pickModeratorLinkWinner", () => {
  it("links when the name matches, whatever the amount", () => {
    const p = pick([ord({ id: "a", total: 100 })], "آيه 01028181775");
    expect(p.winner?.id).toBe("a");
    expect("reason" in p && p.reason).toBe("phone+moderator");
    expect("amountOk" in p ? p.amountOk : undefined).toBe(false);
  });
  it("does not link when the name differs", () => {
    expect(pick([ord({ id: "a" })], "هاجر").failure).toBe("moderator_mismatch");
  });
  it("does not link when the Zodex field is empty or names nobody", () => {
    expect(pick([ord({})], "").failure).toBe("no_moderator_in_zodex_row");
    expect(pick([ord({})], "سعاد").failure).toBe("moderator_name_unknown");
  });
  it("refuses a field naming two moderators", () => {
    expect(pick([ord({})], "آيه هاجر").failure).toBe("moderator_name_ambiguous");
  });
  it("سها on coc matches سهي on Zodex", () => {
    expect(pick([ord({ id: "s", moderator_id: "soha" })], "سهي").winner?.id).toBe("s");
  });
  it("picks the order closest in time to the shipment", () => {
    const p = pick([ord({ id: "old", created_at: "2026-12-08T10:00:00Z" }), ord({ id: "near", created_at: "2026-12-10T09:00:00Z" })], "اية");
    expect(p.winner?.id).toBe("near");
  });
  it("an order created 2h AFTER the shipment (real data) beats an older order days before", () => {
    const p = pick([ord({ id: "old", created_at: "2026-12-08T10:00:00Z" }), ord({ id: "after", created_at: "2026-12-10T14:00:00Z" })], "اية");
    expect(p.winner?.id).toBe("after");
  });
  it("amount breaks a tie between orders created minutes apart; still tied -> refuse", () => {
    const a = ord({ id: "a", created_at: "2026-12-10T09:00:00Z", total: 490 });
    const b = ord({ id: "b", created_at: "2026-12-10T09:03:00Z", total: 900 });
    expect(pick([a, b], "اية", { cod: 600 }).winner?.id).toBe("a"); // 490 + 110 = 600
    expect(pick([a, b], "اية", { cod: 5000 }).failure).toBe("ambiguous_orders");
    const c = ord({ id: "c", created_at: "2026-12-10T09:01:00Z", total: 490 });
    expect(pick([a, c], "اية", { cod: 600 }).failure).toBe("ambiguous_orders");
  });
  it("open order preferred over cancelled; cancelled is a documentation link", () => {
    const can = ord({ id: "c", status: "cancelled", created_at: "2026-12-10T11:00:00Z" });
    const open = ord({ id: "o", created_at: "2026-12-10T09:00:00Z" });
    expect(pick([can, open], "اية").winner?.id).toBe("o");
    const only = pick([can], "اية");
    expect(only.winner?.id).toBe("c");
    expect("flags" in only ? only.flags : undefined).toContain("cancelled_order_doc");
  });
  it("a return bill links only to a cancelled order", () => {
    expect(pick([ord({ id: "o" })], "اية", { returnBill: true }).failure).toBeDefined();
    expect(pick([ord({ id: "c", status: "cancelled" })], "اية", { returnBill: true }).winner?.id).toBe("c");
  });
});

describe("resolveWindow: scheduled quick run without a stored timestamp (fix B)", () => {
  const cycleStart = "2026-12-14T00:00:00.000Z";
  it("uses the 48h quick window instead of 30 days", () => {
    const w = resolveWindow({ mode: "quick", lastSuccessAt: null, cycleStart, scheduledQuick: true });
    expect(w.mode).toBe("quick");
    expect(w.first_run).toBe(true);
    expect(new Date(w.from).toISOString()).toBe("2026-12-12T00:00:00.000Z");
  });
  it("manual / full runs keep the wide window", () => {
    expect(resolveWindow({ mode: "quick", lastSuccessAt: null, cycleStart }).mode).toBe("full");
    expect(resolveWindow({ mode: "full", lastSuccessAt: null, cycleStart, scheduledQuick: true }).mode).toBe("full");
  });
  it("with a stored timestamp it is unchanged", () => {
    const w = resolveWindow({ mode: "quick", lastSuccessAt: "2026-12-13T00:00:00.000Z", cycleStart, scheduledQuick: true });
    expect(w.from).toBe("2026-12-11T00:00:00.000Z");
  });
});
