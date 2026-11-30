import * as XLSX from "xlsx";

export type VoiceWorkbookSheet = { name: string; headers: string[]; rows: unknown[][]; note?: string };
export type VoiceWorkbook = { filename: string; sheets: VoiceWorkbookSheet[] };

const PHONE_RE = /01[0125]\d{8}/;
const PII_KEY_RE = /^(phone|phone_raw|phone_norm|customer_name|customer|address|delivery_address|notes)$/i;

export function assertWorkbookHasNoPii(wb: VoiceWorkbook): void {
  const walk = (v: unknown, key?: string) => {
    if (key && PII_KEY_RE.test(key)) throw new Error(`pii key: ${key}`);
    if (typeof v === "string") {
      if (PHONE_RE.test(v.replace(/\s+/g, ""))) throw new Error("phone-like value in workbook");
    } else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === "object") {
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) walk(val, k);
    }
  };
  walk(wb);
}

export function workbookToXlsx(wb: VoiceWorkbook): ArrayBuffer {
  assertWorkbookHasNoPii(wb);
  const book = XLSX.utils.book_new();
  book.Workbook = { Views: [{ RTL: true }] };
  const sheets = wb.sheets?.length ? wb.sheets : [{ name: "تقرير", headers: ["ملاحظة"], rows: [["لا توجد بيانات"]] }];
  for (const sheet of sheets) {
    const name = String(sheet.name || "ورقة").replace(/[:\\/?*\[\]]/g, " ").slice(0, 31) || "ورقة";
    const aoa: unknown[][] = [sheet.headers ?? []];
    if (sheet.note) aoa.push([sheet.note]);
    for (const row of sheet.rows ?? []) aoa.push(Array.isArray(row) ? row : [row]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!dir"] = "rtl";
    const cols = Math.max(sheet.headers?.length ?? 1, ...aoa.map((r) => (Array.isArray(r) ? r.length : 1)), 1);
    ws["!cols"] = Array.from({ length: cols }, () => ({ wch: 18 }));
    XLSX.utils.book_append_sheet(book, ws, name);
  }
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

export function downloadVoiceWorkbook(wb: VoiceWorkbook): void {
  const buf = workbookToXlsx(wb);
  const filename = (wb.filename || "تقرير-مودريتور.xlsx").replace(/[/\\]/g, "-");
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
