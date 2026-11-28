import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const voiceSrc = readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8");
const migRaw = readFileSync("supabase/migrations/20261129020000_ai_voice_wording_slips.sql", "utf8");
const mig = migRaw.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
const blocks = mig.split(/CREATE OR REPLACE FUNCTION public\./).slice(1).map((b) => ({ name: b.slice(0, b.indexOf("(")), body: b }));
const byName = (n: string) => blocks.find((b) => b.name === n)!.body;

describe("wording-slips migration (static checks)", () => {
  it("is CREATE OR REPLACE of the two affected read-only functions only", () => {
    expect(mig).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE\s+(TABLE|POLICY|INDEX|TRIGGER|VIEW)|ENABLE ROW)\b/i);
    expect(mig).not.toMatch(/cm_messages|cm_ad_attributions|catering_|oihhbmawyeeihbzkvflw|AI_ASSISTANT_TODAY/);
    expect(blocks.map((b) => b.name).sort()).toEqual(["ai_tool_farm_flocks", "ai_tool_social_media_summary"]);
  });

  it("keeps SECURITY DEFINER, STABLE, the role guard first, and data_until", () => {
    for (const b of blocks) {
      expect(b.body, b.name).toMatch(/LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public/);
      const first = b.body.slice(b.body.indexOf("BEGIN") + 5).trim().split("\n")[0];
      expect(first, b.name).toBe("PERFORM public.ai_asst_guard(false);");
      expect(b.body, b.name).toMatch(/'data_until'/);
      expect(b.body, b.name).toMatch(/'must_say'/);
    }
  });

  it("farm tool exposes an explicit Arabic count and a complete family list (no 8-item cap)", () => {
    const b = byName("ai_tool_farm_flocks");
    expect(b).toMatch(/'العائلات_النشطة_اللي_مباضتش_آخر_7_أيام'/);
    expect(b).toMatch(/'active_no_eggs_last_7_days_ar'/);
    expect(b).toMatch(/'families_list_is_complete',\s*true/);
    expect(b).toMatch(/'count_cues'/);
    expect(b).not.toMatch(/LIMIT\s+8/);
    expect(voiceSrc).toContain("العائلات_النشطة_اللي_مباضتش_آخر_7_أيام");
  });

  it("social tool has an Egyptian speech_note and does not mix ads with team posts", () => {
    const b = byName("ai_tool_social_media_summary");
    expect(b).toMatch(/'speech_note'/);
    expect(b).toMatch(/مفيش تقرير يومي من فريق السوشيال/);
    expect(b).toMatch(/متقولش إن البوستات كانت صفر لحد تاريخ آخر تقرير/);
    expect(b).toMatch(/أرقام إعلانات ميتا المصدّرة، مش بوستات فريق السوشيال/);
  });

  it("our user-facing strings do not contain the typo صنتج and do contain منتج", () => {
    const toolsBlock = voiceSrc.slice(voiceSrc.indexOf("export const TOOLS"), voiceSrc.indexOf("export const MAX_ROUTED_TOOLS"));
    expect(toolsBlock).not.toMatch(/صنتج/);
    expect(mig).not.toMatch(/صنتج/);
    expect(voiceSrc).toMatch(/منتج/);
    expect((voiceSrc.match(/صنتج/g) ?? []).length).toBeLessThanOrEqual(3);
  });
});

describe("answer typo and count guards", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    v = await import(/* @vite-ignore */ "../../../supabase/functions/ai-assistant-chat/voice.ts");
  });

  it("fixes the model typo صنتج to منتج, including the plural typo first", () => {
    expect(v.fixAnswerTypos("المتجر فيه صنتج واحد خلصان وهو كوارع النعام.")).toBe("المتجر فيه منتج واحد خلصان وهو كوارع النعام.");
    expect(v.fixAnswerTypos("فيه صنتجات خلصانة.")).toBe("فيه منتجات خلصانة.");
    expect(v.fixAnswerTypos("المتجر فيه منتج واحد خلصان.")).toBe("المتجر فيه منتج واحد خلصان.");
  });

  it("replaces a wrong count next to مباضتش with the tool's exact number, then must_say does not repeat it", () => {
    const item = { all: ["12"], count: 12, count_cues: ["مباضتش"], text: "فيه 12 عيلة نشطة مباضتش آخر 7 أيام." };
    const before = "في مزرعة الأمهات في 14 عيلة شغالة، وكمان في 8 عائلات مباضتش آخر 7 أيام.";
    const fixed = v.correctCueCounts(before, [item]);
    expect(fixed).toBe("في مزرعة الأمهات في 14 عيلة شغالة، وكمان في 12 عائلات مباضتش آخر 7 أيام.");
    expect(v.withMustSay(fixed, [item])).toBe(fixed);
    expect(v.withMustSay(before, [item])).toContain("فيه 12 عيلة نشطة مباضتش آخر 7 أيام.");
  });

  it("flags 8 in the farm answer as unverified, but accepts 27 نوفمبر as a date and the real count 12", () => {
    const facts = new Set([14, 12, 7, 27]); // 27 may also appear as a fact (data_until day); we still test date context
    const extra = new Set([6, 15, 30, 72, 2026, 1, 2, 3, 4, 5, 6, 7]);
    const wrong = "في مزرعة الأمهات في 14 عيلة شغالة، وكمان في 8 عائلات مباضتش آخر 7 أيام، والبيانات لحد 27 نوفمبر.";
    expect(v.filterUnverified(wrong, facts, extra)).toEqual([8]);
    const right = "في مزرعة الأمهات في 14 عيلة شغالة، وكمان في 12 عيلة نشطة مباضتش آخر 7 أيام، والبيانات لحد 27 نوفمبر.";
    expect(v.filterUnverified(right, facts, extra)).toEqual([]);
    expect(v.filterUnverified("من 1–28 نوفمبر نزلوا 0 بوست.", new Set([0]), extra)).toEqual([]);
  });
});
