import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// المرحلة 1 من المساعد الصوتي (موافقة م. عمرو «موافق» 28-11-2026): 39 أداة قراءة + موجّه المواضيع
const voiceSrc = readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8");
const migRaw = readFileSync("supabase/migrations/20261128170000_ai_voice_phase1_tools.sql", "utf8");
const mig = migRaw.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n"); // من غير التعليقات

const blocks = mig.split(/CREATE OR REPLACE FUNCTION public\./).slice(1).map((b) => ({ name: b.slice(0, b.indexOf("(")), body: b }));
const tools = blocks.filter((b) => b.name.startsWith("ai_tool_"));

const PHASE1 = [
  "chat_delay_patterns", "chat_conversion", "chat_conversion_by_campaign", "chat_quality", "chat_objections", "chat_shift_coverage",
  "calls_summary", "calls_missed", "calls_followup_backlog", "calls_ratings", "calls_objections", "calls_to_orders",
  "orders_status_summary", "orders_by_source", "orders_cancellations", "orders_duplicates", "website_b2b_summary", "chick_orders_summary",
  "shipping_by_company", "shipping_delays", "private_courier_status",
  "zodex_reconciliation", "zodex_sync_health",
  "collection_summary", "collection_outstanding", "collection_deposits",
  "returns_summary",
  "stock_level", "low_stock", "stock_movements", "stock_reconciliation_gaps",
  "meat_factory_purchases", "meat_factory_production", "meat_cost_variance", "feed_factory_summary", "feed_raw_purchases",
  "customers_overview", "customers_geography", "customers_segments",
];

describe("voice phase 1 migration (static checks)", () => {
  it("defines exactly the 39 tools, each wired in voice.ts for the 3 manager roles", () => {
    expect(PHASE1.length).toBe(39);
    expect(tools.map((t) => t.name).sort()).toEqual(PHASE1.map((n) => `ai_tool_${n}`).sort());
    for (const n of PHASE1) expect(voiceSrc).toContain(`name: "${n}", rpc: "ai_tool_${n}", roles: MGR`);
    expect(voiceSrc).not.toMatch(/financial_manager/);
  });

  it("every tool is read-only SECURITY DEFINER with the role guard; chat/call tools also need cm_can_read_all", () => {
    expect(mig).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE POLICY)\b/);
    for (const t of tools) {
      expect(t.body, t.name).toMatch(/LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public/);
      const cm = /^ai_tool_(chat|calls)_/.test(t.name);
      expect(t.body, t.name).toContain(`PERFORM public.ai_asst_guard(${cm})`);
      expect(t.body, t.name).toMatch(/'data_until'/);
    }
    const guard = blocks.find((b) => b.name === "ai_asst_guard")!.body;
    expect(guard).toMatch(/ai_asst_require\(ARRAY\['general_manager','executive_manager','sales_manager'\]/);
    expect(guard).toMatch(/IF _cm AND NOT public\.cm_can_read_all\(\) THEN RAISE EXCEPTION 'forbidden'/);
    expect(guard).not.toMatch(/SECURITY DEFINER/);
  });

  it("no forbidden sources and no personal fields in outputs", () => {
    expect(mig).not.toMatch(/cm_messages|cm_ad_attributions|catering_|oihhbmawyeeihbzkvflw|_fast\(/);
    expect(mig).not.toMatch(/cm_kpi_conversations_v|cm_kpi_orders_v|cm_kpi_missed_calls_v/);
    // مفيش مفاتيح ناتج فيها تليفون/اسم عميل/عنوان/رقم طلب أو بوليصة
    expect(mig).not.toMatch(/'(phone[a-z_]*|customer_name|customer_phone|contact_name|contact_handle|order_number|order_numbers|bill_no|shipping_bill_no|address|email|customer)'/);
    expect(mig).not.toMatch(/\b(customer_name|customer_phone|contact_name|contact_handle|order_number|phone_raw)\b/);
    // أرقام التليفون بتتقري بس جوه المساعدات الداخلية ومطابقة المكالمات الراجعة (والناتج أعداد بس)
    const phoneUsers = blocks.filter((b) => /phone_norm|normalize_phone_eg|\.phone2?\b/.test(b.body)).map((b) => b.name).sort();
    expect(phoneUsers).toEqual(["ai_asst_call_conversions", "ai_asst_chat_conversions", "ai_tool_calls_followup_backlog", "ai_tool_calls_missed"]);
  });

  it("internal phone-matching helpers are not executable by users; tools are revoked from anon", () => {
    expect(mig).toMatch(/proname IN \('ai_asst_chat_conversions', 'ai_asst_call_conversions'\)[\s\S]*REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated[\s\S]*TO service_role/);
    expect(mig).toMatch(/REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon'/);
    for (const n of PHASE1) expect(mig).toContain(`'ai_tool_${n}'`);
    for (const h of ["ai_asst_chat_conversions", "ai_asst_call_conversions"]) {
      expect(blocks.find((b) => b.name === h)!.body).not.toMatch(/SECURITY DEFINER/);
    }
  });

  it("D4: customer tools hide groups under 5 and never rank customers", () => {
    const cust = tools.filter((t) => t.name.startsWith("ai_tool_customers_"));
    expect(cust.length).toBe(3);
    expect(cust.find((t) => t.name === "ai_tool_customers_geography")!.body).toMatch(/customers < 5 THEN 'أخرى'/);
    expect(cust.find((t) => t.name === "ai_tool_customers_segments")!.body).toMatch(/HAVING count\(\*\) >= 5/);
    for (const t of cust) expect(t.body).not.toMatch(/total_spent|ORDER BY v DESC|cu\.name/);
  });

  it("D1: AI-analysis tools only read the existing sample and report its size", () => {
    for (const n of ["chat_quality", "chat_objections", "calls_ratings", "calls_objections"]) {
      const b = tools.find((t) => t.name === `ai_tool_${n}`)!.body;
      expect(b).toMatch(/'sample_note'/);
      expect(b).toMatch(/status = 'done'/);
    }
  });
});

describe("voice router and data date (behaviour)", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    const mod = "../../../supabase/functions/ai-assistant-chat/voice.ts"; // متغير عشان tsc بتاع الواجهة مايفحصش كود Deno
    v = await import(/* @vite-ignore */ mod);
  });
  const ROLES = ["general_manager"];

  it("every tool belongs to a group, every group tool exists, and any two groups give at most 12 tools", () => {
    const names = v.TOOLS.map((t: any) => t.name);
    expect(names.length).toBe(68);
    const grouped = new Set(Object.values(v.TOOL_GROUPS).flatMap((g: any) => g.tools));
    for (const n of names) expect(grouped.has(n), n).toBe(true);
    for (const n of grouped) expect(names).toContain(n);
    const keys = Object.keys(v.TOOL_GROUPS);
    for (const a of keys) for (const b of keys) {
      const r = v.toolsForGroups([a, b], ROLES);
      expect(r.length).toBeLessThanOrEqual(v.MAX_ROUTED_TOOLS);
      expect(r.length).toBeGreaterThanOrEqual(6);
    }
    expect(v.MAX_ROUTED_TOOLS).toBe(12);
    expect(v.toolsForGroups(["chats", "calls", "sales"], ROLES).length).toBeLessThanOrEqual(12);
    expect(v.toolsForGroups([], ROLES)).toEqual([]);
    expect(v.toolsForGroups(["chats"], ["financial_manager"])).toEqual([]);
  });

  it("keyword routing picks the right groups", () => {
    expect(v.keywordGroups("مين أبطأ واحدة في الرد على الواتساب؟")[0]).toBe("chats");
    expect(v.keywordGroups("كام مكالمة فايتة امبارح؟")[0]).toBe("calls");
    expect(v.keywordGroups("كام طلب اتلغى الأسبوع ده؟")[0]).toBe("sales");
    expect(v.keywordGroups("إيه الأصناف اللي قربت تخلص من المخزن؟")).toContain("stock");
    expect(v.keywordGroups("زودكس متأخرة في التحصيل؟")[0]).toBe("shipping");
    expect(v.keywordGroups("مشتريات مصنع اللحوم الشهر ده")[0]).toBe("factories");
    expect(v.keywordGroups("كام عميل جديد الشهر ده؟")).toContain("customers");
    expect(v.keywordGroups("الجو عامل إيه النهارده؟")).toEqual([]);
    expect(v.keywordGroups("من الخامس والعشرين لواحد وثلاثين أكتوبر، امتى الردود على الواتساب بتتأخر؟")).toEqual(["chats"]);
    expect(v.keywordGroups("مشتريات الخام الشهر ده")).toContain("factories");
    expect(v.keywordGroups("مبيعات الواتساب والمكالمات والمخزن").length).toBe(2);
    expect(v.keywordGroups("فاطمة عملت إيه الشهر ده بالتفصيل")).toContain("team");
    expect(v.keywordGroups("نزّلي تقرير فاطمة عن الطلبات في أكتوبر")).toEqual(expect.arrayContaining(["team", "sales"]));
    expect(v.keywordGroups("حصري أصناف منى")).toContain("team");
  });

  it("appends the data date of each source when the answer does not mention it (max 3 dates, stalest first)", () => {
    expect(v.withDataUntil("المكالمات الفايتة 21", [{ topic: "المكالمات الفايتة", date: "2026-11-23" }])).toBe("المكالمات الفايتة 21. آخر بيانات لحد 23 نوفمبر.");
    expect(v.withDataUntil("لحد 23 نوفمبر فيه 21 مكالمة.", [{ topic: "x", date: "2026-11-23" }])).toBe("لحد 23 نوفمبر فيه 21 مكالمة.");
    const two = v.withDataUntil("تمام.", [
      { topic: "المكالمات", date: "2026-11-11" }, { topic: "الطلبات", date: "2026-10-25" }, { topic: "المخزون", date: "2026-10-24" },
    ]);
    expect(two).toBe("تمام. آخر بيانات: المخزون لحد 24 أكتوبر، الطلبات لحد 25 أكتوبر، المكالمات لحد 11 نوفمبر.");
    expect(v.withDataUntil("مفيش", [])).toBe("مفيش");
    expect(v.withDataUntil("أبطأ ساعة 8 بالليل. Data until 31 October 2026.", [{ topic: "x", date: "2026-10-31" }])).toBe("أبطأ ساعة 8 بالليل. آخر بيانات لحد 31 أكتوبر.");
  });

  it("'not available' topics list group labels, not 64 tool topics", () => {
    const t = v.voiceTopics(ROLES);
    expect(t).toContain("المكالمات");
    expect(t.split("، ").length).toBe(Object.keys(v.TOOL_GROUPS).length);
    expect(v.voiceTopics(["financial_manager"])).toBe("");
  });
});
