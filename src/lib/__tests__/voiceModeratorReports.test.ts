import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { assertWorkbookHasNoPii, workbookToXlsx, type VoiceWorkbook } from "@/lib/voiceModeratorWorkbook";

const voiceSrc = readFileSync("supabase/functions/ai-assistant-chat/voice.ts", "utf8");
const mig = readFileSync("supabase/migrations/20261201010000_ai_voice_moderator_reports.sql", "utf8");
const rollback = readFileSync("supabase/rollbacks/20261201010000_ai_voice_moderator_reports_ROLLBACK.sql", "utf8");

const NEW_TOOLS = ["moderator_section_report", "moderator_orders", "moderator_products", "moderator_ops"] as const;

describe("voice moderator reports migration contract", () => {
  it("adds four SECURITY DEFINER read-only tools, gated to the three manager roles, with no PII columns", () => {
    for (const n of NEW_TOOLS) {
      expect(mig).toContain(`CREATE OR REPLACE FUNCTION public.ai_tool_${n}`);
      expect(voiceSrc).toContain(`name: "${n}", rpc: "ai_tool_${n}"`);
    }
    expect(mig).toContain("SECURITY DEFINER");
    expect(mig).toContain("PERFORM public.ai_asst_guard(false)");
    expect(mig).not.toMatch(/jsonb_build_object\([^)]*(phone_raw|phone_norm|customer_name|delivery_address)/);
    expect(mig).not.toMatch(/jsonb_build_object\(\s*'phone/);
    expect(mig).toContain("coalesce(m.is_active, true)");
    expect(mig).not.toContain("WHERE m.slug IN ('aya', 'noura', 'manal', 'mariam', 'soha')");
    expect(rollback).toContain("DROP FUNCTION IF EXISTS public.ai_tool_moderator_section_report");
    expect(rollback).toContain("WHERE m.slug IN ('aya', 'noura', 'manal', 'mariam', 'soha')");
    expect(rollback).not.toContain("DROP FUNCTION IF EXISTS public.cm_report_kg_bucket");
  });
});

describe("voice moderator report routing and workbook", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    const mod = "../../../supabase/functions/ai-assistant-chat/voice.ts";
    v = await import(/* @vite-ignore */ mod);
  });

  it("puts the four new tools first in sales and team so they survive the 12-tool cap", () => {
    expect(v.TOOLS.map((t: { name: string }) => t.name)).toHaveLength(68);
    expect(v.TOOL_GROUPS.sales.tools.slice(0, 4)).toEqual([...NEW_TOOLS]);
    expect(v.TOOL_GROUPS.team.tools.slice(0, 4)).toEqual([...NEW_TOOLS]);
    const names = v.toolsForGroups(["team", "sales"], ["sales_manager"]).map((t: { name: string }) => t.name);
    expect(names.length).toBeLessThanOrEqual(12);
    for (const n of NEW_TOOLS) expect(names).toContain(n);
  });

  it("routes named-moderator questions to the team group", () => {
    expect(v.keywordGroups("فاطمة عملت إيه الشهر ده بالتفصيل")[0]).toBe("team");
    expect(v.keywordGroups("ابعثي تقرير نورا")).toContain("team");
  });

  it("detaches the workbook for download and hides sheet rows from the model payload", () => {
    const data = {
      ok: true,
      net_sales: 12000,
      workbook: {
        filename: "تقرير-مودريتور-فاطمة-2026-10-01-2026-10-31.xlsx",
        sheets: [{ name: "ملخص", headers: ["المودريتور", "صافي المبيعات"], rows: [["فاطمة", 12000]] }],
      },
    };
    const { result, workbook } = v.detachWorkbook(data);
    expect(workbook?.filename).toContain("فاطمة");
    expect(workbook?.sheets[0].rows[0][1]).toBe(12000);
    expect((result as { workbook: { attached: boolean; sheets: Array<{ rows: number }> } }).workbook.attached).toBe(true);
    expect((result as { workbook: { sheets: Array<{ rows: number }> } }).workbook.sheets[0].rows).toBe(1);
  });
});

describe("voice workbook xlsx", () => {
  const sample: VoiceWorkbook = {
    filename: "تقرير-مودريتور-فاطمة-2026-10-01-2026-10-31.xlsx",
    sheets: [
      { name: "ملخص", headers: ["المودريتور", "صافي المبيعات"], rows: [["فاطمة", 154320]] },
      { name: "أرقام الطلبات", headers: ["رقم الطلب", "الحالة", "القيمة"], rows: [["A-1024", "تم التوصيل", 900]], note: "عيّنة" },
    ],
  };

  it("builds a valid xlsx and rejects phone-like values", () => {
    const buf = workbookToXlsx(sample);
    expect(buf.byteLength).toBeGreaterThan(1000);
    const head = String.fromCharCode(...new Uint8Array(buf).slice(0, 2));
    expect(head).toBe("PK");
    expect(() => assertWorkbookHasNoPii(sample)).not.toThrow();
    expect(() => assertWorkbookHasNoPii({
      filename: "x.xlsx",
      sheets: [{ name: "س", headers: ["تليفون"], rows: [["01012345678"]] }],
    })).toThrow(/phone-like/);
  });
});
