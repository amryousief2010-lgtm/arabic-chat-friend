import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// تغطية كل أقسام التطبيق للمساعد الصوتي (طلب م. عمرو 28-11-2026): 14 أداة قراءة جديدة + مواضيع الموجّه
const voiceSrc = readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8");
const migRaw = readFileSync("supabase/migrations/20261129010000_ai_voice_full_read_coverage.sql", "utf8");
const mig = migRaw.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
const blocks = mig.split(/CREATE OR REPLACE FUNCTION public\./).slice(1).map((b) => ({ name: b.slice(0, b.indexOf("(")), body: b }));
const tools = blocks.filter((b) => b.name.startsWith("ai_tool_"));

const NEW = [
  "farm_eggs", "farm_flocks", "hatchery_batches", "hatchery_client_balances", "brooding_summary", "slaughter_summary", "live_ostrich_stock",
  "dept_treasuries", "meat_factory_stock", "website_store", "hr_overview", "employee_activity", "pending_approvals", "social_media_summary",
];

describe("voice full-coverage migration (static checks)", () => {
  it("defines exactly the 14 new tools, each wired in voice.ts for the 3 manager roles", () => {
    expect(tools.map((t) => t.name).sort()).toEqual(NEW.map((n) => `ai_tool_${n}`).sort());
    for (const n of NEW) {
      expect(voiceSrc).toContain(`name: "${n}", rpc: "ai_tool_${n}", roles: MGR`);
      expect(mig).toContain(`'ai_tool_${n}'`);
    }
  });

  it("every tool is read-only SECURITY DEFINER STABLE with the role guard first; employee activity also needs cm_can_read_all", () => {
    expect(mig).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|MERGE|COPY|CREATE POLICY|CREATE TABLE|CREATE TRIGGER)\b/);
    for (const t of tools) {
      expect(t.body, t.name).toMatch(/LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public/);
      const first = t.body.slice(t.body.indexOf("BEGIN") + 5).trim().split("\n")[0];
      expect(first, t.name).toBe(`PERFORM public.ai_asst_guard(${t.name === "ai_tool_employee_activity"});`);
      expect(t.body, t.name).toMatch(/'data_until'/);
    }
    // الإضافة الوحيدة غير الدوال: فهرس جزئي لسجل المحادثات
    expect((mig.match(/CREATE INDEX/g) ?? []).length).toBe(1);
    expect(mig).toMatch(/CREATE INDEX IF NOT EXISTS cm_audit_log_actor_at_idx ON public\.cm_audit_log \(at\) WHERE actor_id IS NOT NULL/);
    const helper = blocks.find((b) => b.name === "ai_asst_action_ar")!.body;
    expect(helper).not.toMatch(/SECURITY DEFINER/);
  });

  it("no forbidden sources and no personal or secret fields", () => {
    expect(mig).not.toMatch(/cm_messages|cm_ad_attributions|catering_|oihhbmawyeeihbzkvflw|auth\.|AI_ASSISTANT_TODAY/);
    expect(mig).not.toMatch(/\b(phone|phone_raw|phone_norm|phone2_raw|national_id|email|address|address_1|address_2|customer_name|client_name|client_name_snapshot|beneficiary|counterparty|password|token|secret|bank_account_number|user_agent|photo_url|daily_rate)\b/);
    // المرتبات إجمالي بس (sum) ومفيش مرتب لموظف بعينه في الناتج
    const hr = tools.find((t) => t.name === "ai_tool_hr_overview")!.body;
    expect(hr).toMatch(/round\(sum\(sal\)\)/);
    expect(hr).not.toMatch(/full_name/);
    // أسماء الموظفين في نشاط الموظفين بس، ومن profile_directory
    const nameUsers = tools.filter((t) => /full_name/.test(t.body)).map((t) => t.name);
    expect(nameUsers).toEqual(["ai_tool_employee_activity"]);
    expect(tools.find((t) => t.name === "ai_tool_employee_activity")!.body).toMatch(/LEFT JOIN public\.profile_directory pd/);
  });

  it("employee activity excludes automatic actions and the ads attribution audit", () => {
    const b = tools.find((t) => t.name === "ai_tool_employee_activity")!.body;
    expect(b).toMatch(/action IN \('reserve', 'release', 'commit'\)/);
    expect(b).toMatch(/NOT LIKE 'sales_dispatch%'/);
    expect(b).toMatch(/actor_id IS NOT NULL AND action <> 'recording_upload_started'\s+AND entity IN \(/);
  });

  it("tables missing in some environments are read through to_regclass + EXECUTE", () => {
    for (const t of ["website_inbox", "woo_site_products", "woo_sync_log", "website_inbox_audit"]) {
      const users = tools.filter((x) => new RegExp(`public\\.${t}\\b`).test(x.body));
      for (const u of users) expect(u.body, `${u.name}/${t}`).toMatch(new RegExp(`to_regclass\\('public\\.${t}'\\) IS NOT NULL`));
    }
  });
});

describe("voice full-coverage router", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    const mod = "../../../supabase/functions/ai-assistant-chat/voice.ts";
    v = await import(/* @vite-ignore */ mod);
  });

  it("new topics route Egyptian questions to the right group", () => {
    expect(v.keywordGroups("المزرعة جابت كام بيضة الأسبوع ده؟")[0]).toBe("farm");
    expect(v.keywordGroups("نسبة الفقس في المعمل الشهر ده كام؟")[0]).toBe("hatchery");
    expect(v.keywordGroups("النافق في التحضين كام؟")).toContain("brooding");
    expect(v.keywordGroups("المجزر دبح كام نعامة الشهر ده؟")[0]).toBe("slaughter");
    expect(v.keywordGroups("رصيد النعام الحي كام؟")).toContain("slaughter");
    expect(v.keywordGroups("المتجر فيه كام منتج خلصان؟")[0]).toBe("store");
    expect(v.keywordGroups("عندنا كام موظف شغال؟")[0]).toBe("hr");
    expect(v.keywordGroups("مين سجل حاجات في المجزر النهارده؟")).toContain("activity");
    expect(v.keywordGroups("نشاط أحمد الجمل الأسبوع ده")[0]).toBe("activity");
    expect(v.keywordGroups("إيه الحاجات المستنية اعتماد؟")).toContain("approvals");
    expect(v.keywordGroups("فريق السوشيال نزل كام بوست؟")[0]).toBe("social");
    expect(v.toolsForGroups(["activity"], ["general_manager"]).map((t: any) => t.name)[0]).toBe("employee_activity");
    expect(v.toolsForGroups(["treasury"], ["general_manager"]).map((t: any) => t.name)).toContain("dept_treasuries");
  });

  it("older routes are unchanged", () => {
    expect(v.keywordGroups("الجو عامل إيه النهارده؟")).toEqual([]);
    expect(v.keywordGroups("مشتريات مصنع اللحوم الشهر ده")[0]).toBe("factories");
    expect(v.keywordGroups("كام طلب اتلغى الأسبوع ده؟")[0]).toBe("sales");
  });
});
