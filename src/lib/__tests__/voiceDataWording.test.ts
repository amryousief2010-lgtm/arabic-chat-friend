import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// حزمة صياغة البيانات المتقادمة أو غير المقاسة (موافقة م. عمرو «انشر» 28-11-2026، البند 1 من خطة مصادر البيانات)
const migRaw = readFileSync("supabase/migrations/20261128220000_ai_voice_data_wording.sql", "utf8");
const mig = migRaw.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
const blocks = mig.split(/CREATE OR REPLACE FUNCTION public\./).slice(1).map((b) => ({ name: b.slice(0, b.indexOf("(")), body: b }));
const byName = (n: string) => blocks.find((b) => b.name === n)!.body;

describe("data wording migration (static checks)", () => {
  it("is CREATE OR REPLACE FUNCTION only: no table, policy or data changes", () => {
    expect(mig).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE\s+(TABLE|POLICY|INDEX|TRIGGER|VIEW)|ENABLE ROW)\b/i);
    expect(mig).not.toMatch(/cm_messages|cm_ad_attributions|catering_|oihhbmawyeeihbzkvflw/);
    const names = blocks.map((b) => b.name).sort();
    expect(names).toEqual([
      "ai_asst_ar_date", "ai_tool_calls_followup_backlog", "ai_tool_calls_missed", "ai_tool_calls_objections", "ai_tool_calls_quality",
      "ai_tool_calls_ratings", "ai_tool_chat_objections", "ai_tool_chat_quality", "ai_tool_collection_deposits", "ai_tool_collection_outstanding",
      "ai_tool_collection_summary", "ai_tool_zodex_sync_health",
    ].sort());
  });

  it("keeps the SECURITY DEFINER + guard on every definer tool (calls_quality stays as on prod: invoker + ai_asst_require)", () => {
    for (const b of blocks.filter((x) => x.name.startsWith("ai_tool_") && x.name !== "ai_tool_calls_quality")) {
      expect(b.body, b.name).toMatch(/SECURITY DEFINER SET search_path = public/);
      const cm = /^ai_tool_(chat|calls)_/.test(b.name);
      expect(b.body, b.name).toContain(`PERFORM public.ai_asst_guard(${cm})`);
      expect(b.body, b.name).toMatch(/'data_until'/);
    }
    expect(byName("ai_tool_calls_quality")).toMatch(/ai_asst_require\(ARRAY\['general_manager','executive_manager','sales_manager'\]/);
    expect(byName("ai_tool_calls_quality")).toMatch(/'data_until'/);
  });

  it("only the two missed-call tools read phone numbers, and no output key carries personal data", () => {
    const phoneUsers = blocks.filter((b) => /phone_norm|normalize_phone_eg|\.phone2?\b/.test(b.body)).map((b) => b.name).sort();
    expect(phoneUsers).toEqual(["ai_tool_calls_followup_backlog", "ai_tool_calls_missed"]);
    expect(mig).not.toMatch(/'(phone[a-z_]*|customer_name|customer_phone|contact_name|contact_handle|order_number|order_numbers|bill_no|shipping_bill_no|address|email|customer)'/);
  });

  it("missed-call follow-up is 'unmeasured' (null, never 0%) when recording is not working, with a proxy and a must_say", () => {
    for (const n of ["ai_tool_calls_missed", "ai_tool_calls_followup_backlog"]) {
      const b = byName(n);
      expect(b, n).toContain("'غير مقاسة'");
      expect(b, n).toMatch(/0\.05 \* greatest\(1,/);
      expect(b, n).toMatch(/'must_say'/);
    }
    const m = byName("ai_tool_calls_missed");
    expect(m).toMatch(/'followup_pct', CASE WHEN measured THEN/);
    expect(m).toMatch(/'followed_up', CASE WHEN measured THEN/);
    expect(m).toMatch(/'called_back_and_answered_24h'/);
  });

  it("collection splits Zodex (actionable) from not-recorded carriers and never exposes one combined outstanding total", () => {
    for (const n of ["ai_tool_collection_outstanding", "ai_tool_collection_summary"]) {
      const b = byName(n);
      expect(b, n).toContain("collection_not_recorded");
      expect(b, n).toContain("'غير مسجّل لكل طلب'");
      expect(b, n).toContain("last_collection_mark_date");
      expect(b, n).toMatch(/'must_say'/);
    }
    expect(byName("ai_tool_collection_outstanding")).toContain("zodex_outstanding");
    expect(byName("ai_tool_collection_outstanding")).not.toMatch(/'by_carrier', coalesce\(\(SELECT jsonb_agg\(jsonb_build_object\('carrier', carrier, 'orders', n, 'value', v\)/);
    expect(byName("ai_tool_collection_summary")).not.toMatch(/'not_collected_value', \(SELECT round\(coalesce\(sum\(amt\) FILTER \(WHERE coalesce\(collection_status, 'not_collected'\) <> 'collected'\), 0\)\) FROM o\),\n/);
  });

  it("AI analysis tools report sample size and the last analysis date through must_say", () => {
    for (const n of ["ai_tool_chat_quality", "ai_tool_chat_objections", "ai_tool_calls_ratings", "ai_tool_calls_objections"]) {
      const b = byName(n);
      expect(b, n).toMatch(/'last_analysis_date'/);
      expect(b, n).toMatch(/'must_say'/);
      expect(b, n).toContain("jsonb_build_array('عين',");
      expect(b, n).toMatch(/status = 'done'/);
      expect(b, n).toContain("ai_asst_ar_date");
    }
  });

  it("zodex sync health stops reporting an empty 'last success' as a failure", () => {
    const b = byName("ai_tool_zodex_sync_health");
    expect(b).toContain("'last_run_at'");
    expect(b).toContain("'syncing_regularly'");
    expect(b).not.toContain("'last_successful_sync_at'");
    expect(b).not.toContain("'hours_since_last_success'");
  });
});

describe("withMustSay / withDataUntil (behaviour)", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    const mod = "../../../supabase/functions/ai-assistant-chat/voice.ts";
    v = await import(/* @vite-ignore */ mod);
  });
  const FU = { any: ["غير مقاس", "مش متسجل", "غير مسجل"], text: "متابعة الفايتة غير مقاسة لأنها مش بتتسجّل في النظام." };

  it("appends the sentence when the answer forgot it, and skips it when any accepted wording is present", () => {
    expect(v.withMustSay("كان فيه 102 مكالمة فايتة ومفيش متابعة.", [FU])).toBe("كان فيه 102 مكالمة فايتة ومفيش متابعة. متابعة الفايتة غير مقاسة لأنها مش بتتسجّل في النظام.");
    expect(v.withMustSay("فيه 102 فايتة، والمتابعة غير مقاسة.", [FU])).toBe("فيه 102 فايتة، والمتابعة غير مقاسة.");
    expect(v.withMustSay("المتابعة مش متسجّلة في النظام.", [FU])).toBe("المتابعة مش متسجّلة في النظام.");
    expect(v.withMustSay("تمام", [])).toBe("تمام");
  });

  it("'all' tokens (sample + last analysis date) must both appear; duplicates are appended once", () => {
    const S = { all: ["عينه", "7 نوفمبر"], text: "ده من عيّنة 15 محادثة محلَّلة من 400 في الفترة، وآخر تحليل كان في 7 نوفمبر." };
    expect(v.withMustSay("متوسط الجودة 2.7 من 5.", [S, S])).toBe("متوسط الجودة 2.7 من 5. " + S.text);
    expect(v.withMustSay("من عيّنة صغيرة، وآخر تحليل 7 نوفمبر.", [S])).toBe("من عيّنة صغيرة، وآخر تحليل 7 نوفمبر.");
    expect(v.withMustSay("من عيّنة صغيرة.", [S])).toContain("آخر تحليل كان في 7 نوفمبر");
  });

  it("normalises tashkeel, hamza and taa marbuta", () => {
    expect(v.normAr("عيِّنة")).toBe(v.normAr("عينه"));
    expect(v.normAr("المتابعة غير مقاسة")).toContain("مقاسه");
  });

  it("must_say text is added before the data date so the date is not repeated", () => {
    const t = v.withDataUntil(v.withMustSay("المحادثات 400.", [{ all: ["عينه", "7 نوفمبر"], text: "ده من عيّنة، وآخر تحليل كان في 7 نوفمبر." }]), [{ topic: "التحليل", date: "2026-11-07" }]);
    expect(t).toBe("المحادثات 400. ده من عيّنة، وآخر تحليل كان في 7 نوفمبر.");
  });

  it("the system prompt tells the model not to turn unmeasured data into zero", () => {
    expect(readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8")).toMatch(/followup_status = «غير مقاسة»/);
    expect(readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8")).toMatch(/collection_not_recorded معناه/);
  });
});
