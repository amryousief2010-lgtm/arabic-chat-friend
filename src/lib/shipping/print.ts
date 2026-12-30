/** Shared shipping print helpers. HTML + Cairo + RTL; no jsPDF text drawing. */

export const SHIPPING_PRINT_COLORS = {
  violet: "#662D8C",
  magenta: "#A4288A",
  orange: "#F37346",
} as const;

export const SHIPPING_SENDER = "نعام العاصمة";
export const SHIPPING_COMPANY_AR = "شركة نعام العاصمة";

export type LabelSize = "100x150" | "a4" | "landscape";

export function cairoPrintStamp(now = new Date()): string {
  return now.toLocaleString("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo" });
}

export function dash(value: unknown): string {
  const text = String(value ?? "").trim();
  return text ? text : "—";
}

export function money(value: unknown): string {
  if (value == null || value === "" || Number.isNaN(Number(value))) return "—";
  return Number(value).toLocaleString("en-US");
}

export function parseWaybillList(raw: string | null | undefined): string[] {
  return [...new Set(String(raw ?? "").split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
}

export function labelPageCss(size: LabelSize): string {
  if (size === "a4") return "@page { size: A4 portrait; margin: 10mm; }";
  if (size === "landscape") return "@page { size: A4 landscape; margin: 8mm; }";
  return "@page { size: 100mm 150mm; margin: 4mm; }";
}

export function sheetPageCss(landscape = true): string {
  return landscape
    ? "@page { size: A4 landscape; margin: 8mm; }"
    : "@page { size: A4 portrait; margin: 10mm; }";
}

export function sumCod(rows: { cod?: number | null }[]): number {
  return rows.reduce((sum, row) => sum + (Number(row.cod) || 0), 0);
}

const RATE_COLUMN = /دوران|نسبة|متوسط|معدل|%|rate|percent/i;

export function isRateColumn(key: string, rows: Record<string, string | number>[]): boolean {
  if (RATE_COLUMN.test(key)) return true;
  return rows.some((row) => String(row[key] ?? "").includes("%"));
}

export function totalRow(rows: Record<string, string | number>[], numericKeys: string[]): Record<string, string | number> | null {
  if (!rows.length) return null;
  const keys = Object.keys(rows[0]);
  const out: Record<string, string | number> = {};
  keys.forEach((key, index) => {
    if (index === 0) {
      out[key] = "الإجمالي";
      return;
    }
    if (isRateColumn(key, rows)) {
      out[key] = "";
      return;
    }
    if (numericKeys.includes(key) || rows.every((r) => r[key] === "" || r[key] == null || !Number.isNaN(Number(r[key])))) {
      const nums = rows.map((r) => Number(r[key])).filter((n) => Number.isFinite(n));
      out[key] = nums.length ? nums.reduce((a, b) => a + b, 0) : "";
      return;
    }
    out[key] = "";
  });
  return out;
}
