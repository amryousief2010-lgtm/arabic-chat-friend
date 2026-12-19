/**
 * Breeder farm (مزرعة الأمهات) — professional Excel export, 6 sheets.
 * Frontend-only, built with exceljs. All totals/averages/rates are live Excel formulas
 * computed from the «سجل الإنتاج التفصيلي» sheet.
 *
 * Sheets: 1 الملخص التنفيذي · 2 ملخص الإنتاج اليومي · 3 مصفوفة الملاعب
 *         4 أداء الأسر · 5 سجل الإنتاج التفصيلي · 6 متابعة النقل للمعمل
 */
import type ExcelJSType from "exceljs";

export interface BreederFamily {
  id: string;
  family_number: string | number;
  pen?: string | null;
  status?: string | null;
  female_count?: number | null;
  male_count?: number | null;
}
export interface BreederEgg {
  id: string;
  production_date: string;
  family_id: string | null;
  egg_count: number | null;
  notes?: string | null;
}
export interface BreederTransfer {
  id: string;
  transfer_date: string;
  family_id: string | null;
  quantity?: number | null;
  damaged?: number | null;
  notes?: string | null;
  created_at?: string | null;
  transfer_batch_id?: string | null;
}
export interface BreederShipment {
  id?: string;
  production_id?: string | null;
  family_id?: string | null;
  production_date?: string | null;
  status?: string | null;
  created_at?: string | null;
}
export interface BreederExportFilters {
  family?: string; // "all" or family id
  from?: string;
  to?: string;
  month?: string; // "all" or "01".."12"
  year?: string; // "all" or "2026"
}
export interface BreederExportInput {
  families: BreederFamily[];
  eggs: BreederEgg[];
  transfers: BreederTransfer[];
  shipments?: BreederShipment[];
  filters?: BreederExportFilters;
  idleDaysThreshold?: number;
  exportedAt?: Date;
}

// ---------------------------------------------------------------- transfer status
const dk = (v: any) => String(v || "").slice(0, 10);
const fk = (familyId: any, date: any) => familyId + "|" + dk(date);

export interface TransferIndex {
  byKey: Map<string, BreederTransfer>;
  receivedIds: Set<string>;
  receivedKeys: Set<string>;
}

export function buildTransferIndex(transfers: BreederTransfer[] = [], shipments: BreederShipment[] = []): TransferIndex {
  const byKey = new Map<string, BreederTransfer>();
  for (const t of transfers || []) {
    if (!t || !t.family_id || !t.transfer_date) continue;
    const k = fk(t.family_id, t.transfer_date);
    const prev = byKey.get(k);
    if (!prev || String(t.created_at || "") < String(prev.created_at || "")) byKey.set(k, t);
  }
  const receivedIds = new Set<string>();
  const receivedKeys = new Set<string>();
  for (const s of shipments || []) {
    if (!s || s.status !== "received") continue;
    if (s.production_id) receivedIds.add(s.production_id);
    if (s.family_id && s.production_date) receivedKeys.add(fk(s.family_id, s.production_date));
  }
  return { byKey, receivedIds, receivedKeys };
}

export interface RecordTransferInfo {
  transferred: boolean;
  transferDate: string | null;
  batchNote: string;
}

/**
 * Real transfer status of one production record:
 *  - a farm_transfers row for the same family and production date (transfer_date), or
 *  - a hatchery shipment marked "received" for that record (legacy imports).
 * Auto-created "pending" shipment rows are NOT a transfer.
 */
export function recordTransferInfo(e: BreederEgg, idx: TransferIndex): RecordTransferInfo {
  const k = fk(e.family_id, e.production_date);
  const t = idx.byKey.get(k);
  if (t) return { transferred: true, transferDate: dk(t.created_at) || dk(t.transfer_date), batchNote: t.notes || "" };
  if (idx.receivedIds.has(e.id) || idx.receivedKeys.has(k)) return { transferred: true, transferDate: null, batchNote: "" };
  return { transferred: false, transferDate: null, batchNote: "" };
}

export type DayTransferState = "none" | "waiting" | "partial" | "full";

/** Per production-day transfer status from the real transfer records (not shipment rows). */
export function dayTransferStatus(rows: BreederEgg[], idx: TransferIndex) {
  let produced = 0, transferred = 0;
  let last: string | null = null;
  for (const e of rows || []) {
    const q = Number(e.egg_count) || 0;
    produced += q;
    const info = recordTransferInfo(e, idx);
    if (info.transferred) {
      transferred += q;
      if (info.transferDate && (!last || info.transferDate > last)) last = info.transferDate;
    }
  }
  const waiting = Math.max(0, produced - transferred);
  let state: DayTransferState;
  if (produced <= 0) state = "none";
  else if (waiting === 0) state = "full";
  else if (transferred === 0) state = "waiting";
  else state = "partial";
  return { state, produced, transferred, waiting, lastTransferDate: last };
}

// ---------------------------------------------------------------- helpers
const PURPLE = "FF662D8C", ACCENT = "FFA4288A", ORANGE = "FFF37346";
const LAV = "FFF3ECF8", LAV2 = "FFE9DDF2", GREY = "FFF5F5F7", ORANGE_L = "FFFDE6DC";
const GREEN_L = "FFE2F3E6", GREEN_D = "FF1E7B3C", RED_L = "FFFBE0E0", RED_D = "FFB3261E";
const YEL_L = "FFFFF4D6", YEL_D = "FF8A6100", DARK = "FF2B2B2B", MUTED = "FF6B6B6B";
const FONT = "Cairo";
const DATE_FMT = "dd/mm/yyyy";

const solid = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
const thin = { style: "thin" as const, color: { argb: "FFD9D0E3" } };
const BORDER = { top: thin, left: thin, bottom: thin, right: thin };
const C = { horizontal: "center" as const, vertical: "middle" as const, wrapText: true };
const R = { horizontal: "right" as const, vertical: "middle" as const, wrapText: true };
const font = (size = 11, bold = false, argb = DARK, italic = false) => ({ name: FONT, size, bold, italic, color: { argb } });

const colL = (n: number) => {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};
const parseD = (s: string) => { const [y, m, d] = dk(s).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const isoD = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = parseD(s); d.setUTCDate(d.getUTCDate() + n); return isoD(d); };
const daysBetween = (a: string, b: string) => Math.round((parseD(b).getTime() - parseD(a).getTime()) / 86400000);
const fmtDMY = (s: string) => { const [y, m, d] = dk(s).split("-"); return d + "/" + m + "/" + y; };
const famNum = (v: any) => { const n = parseInt(String(v ?? "").replace(/[^\d]/g, ""), 10); return isNaN(n) ? null : n; };
const DAYF = (ref: string) => 'CHOOSE(WEEKDAY(' + ref + ',2),"الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد")';
const F = (formula: string) => ({ formula });

function riyadhStamp(d: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Riyadh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value || "";
  let h = parseInt(g("hour"), 10); const ampm = h >= 12 ? "م" : "ص"; h = h % 12 || 12;
  return g("day") + "/" + g("month") + "/" + g("year") + " " + h + ":" + g("minute") + " " + ampm;
}
function riyadhToday(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return g("year") + "-" + g("month") + "-" + g("day");
}

function pageSetup(ws: ExcelJSType.Worksheet, stamp: string, fitHeight?: number) {
  ws.views = [{ rightToLeft: true, showGridLines: false }];
  ws.pageSetup = {
    paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: fitHeight ?? 0,
    horizontalCentered: true,
    margins: { left: 0.4, right: 0.4, top: 0.6, bottom: 0.6, header: 0.25, footer: 0.25 },
  };
  ws.headerFooter = {
    oddFooter: "&R&8تاريخ التصدير: " + stamp + "&C&8شركة نعام العاصمة — مزرعة الأمهات | صفحة &P من &N",
  };
}

function banner(ws: ExcelJSType.Worksheet, lastCol: number, title: string, subtitle: string) {
  const L = colL(lastCol);
  ws.mergeCells("A1:" + L + "1"); ws.mergeCells("A2:" + L + "2"); ws.mergeCells("A3:" + L + "3");
  for (let r = 1; r <= 3; r++) for (let c = 1; c <= lastCol; c++) ws.getCell(r, c).fill = solid(PURPLE);
  ws.getCell("A1").value = "شركة نعام العاصمة — مزرعة الأمهات";
  ws.getCell("A1").font = font(12, true, "FFF3D9FF");
  ws.getCell("A2").value = title;
  ws.getCell("A2").font = font(20, true, "FFFFFFFF");
  ws.getCell("A3").value = subtitle;
  ws.getCell("A3").font = font(11, false, "FFFFFFFF");
  for (let r = 1; r <= 3; r++) ws.getCell(r, 1).alignment = C as any;
  ws.getRow(1).height = 22; ws.getRow(2).height = 34; ws.getRow(3).height = 22;
  for (let c = 1; c <= lastCol; c++) ws.getCell(4, c).fill = solid(ORANGE);
  ws.getRow(4).height = 5;
}

function headerRow(ws: ExcelJSType.Worksheet, r: number, headers: string[], startCol = 1, bg = PURPLE, h = 34) {
  headers.forEach((t, i) => {
    const c = ws.getCell(r, startCol + i);
    c.value = t; c.font = font(10.5, true, "FFFFFFFF"); c.fill = solid(bg); c.alignment = C as any; c.border = BORDER as any;
  });
  ws.getRow(r).height = h;
}

function styleCell(c: ExcelJSType.Cell, o: { fmt?: string; align?: any; bold?: boolean; bg?: string; color?: string; sz?: number; italic?: boolean } = {}) {
  c.font = font(o.sz ?? 10.5, !!o.bold, o.color ?? DARK, !!o.italic);
  c.alignment = (o.align ?? C) as any;
  c.border = BORDER as any;
  if (o.fmt) c.numFmt = o.fmt;
  if (o.bg) c.fill = solid(o.bg);
}

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

// ---------------------------------------------------------------- period resolution
export function resolvePeriod(eggs: BreederEgg[], f: BreederExportFilters = {}, now = new Date()) {
  const today = riyadhToday(now);
  const dates = (eggs || []).map((e) => dk(e.production_date)).filter(Boolean).sort();
  const minD = dates[0] || today;
  const maxD = dates[dates.length - 1] || today;
  let from = f.from || "";
  let to = f.to || "";
  const year = f.year && f.year !== "all" ? f.year : "";
  const month = f.month && f.month !== "all" ? f.month : "";
  if (year || month) {
    const y = year || (from || to || maxD).slice(0, 4);
    let mFrom: string, mTo: string;
    if (month) {
      mFrom = y + "-" + month + "-01";
      mTo = isoD(new Date(Date.UTC(Number(y), Number(month), 0)));
    } else {
      mFrom = y + "-01-01"; mTo = y + "-12-31";
    }
    from = from && from > mFrom ? from : mFrom;
    to = to && to < mTo ? to : mTo;
  }
  if (!from) from = minD;
  if (!to) to = maxD > today ? maxD : today;
  if (from > to) { const t = from; from = to; to = t; }
  return { from, to };
}

// ---------------------------------------------------------------- workbook builder
export async function buildBreederFarmWorkbook(input: BreederExportInput): Promise<ExcelJSType.Workbook> {
  const ExcelJS = (await import("exceljs")).default;
  const now = input.exportedAt || new Date();
  const stamp = riyadhStamp(now);
  const idle = Number(input.idleDaysThreshold) > 0 ? Math.round(Number(input.idleDaysThreshold)) : 45;
  const filters = input.filters || {};

  let families = [...(input.families || [])];
  const famFiltered = !!filters.family && filters.family !== "all";
  if (famFiltered) families = families.filter((f) => f.id === filters.family);
  families.sort((a, b) => {
    const na = famNum(a.family_number), nb = famNum(b.family_number);
    if (na !== null && nb !== null && na !== nb) return na - nb;
    return String(a.family_number).localeCompare(String(b.family_number), "ar");
  });
  const famIds = new Set(families.map((f) => f.id));
  const famById = new Map(families.map((f) => [f.id, f]));
  const allEggs = (input.eggs || []).filter((e) => e.family_id && famIds.has(e.family_id) && e.production_date);
  const transfers = (input.transfers || []).filter((t) => !famFiltered || t.family_id === filters.family);
  const idx = buildTransferIndex(input.transfers || [], input.shipments || []);

  const { from: P_FROM, to: P_TO } = resolvePeriod(allEggs, filters, now);
  const YEAR = P_TO.slice(0, 4);
  const logEggs = allEggs
    .filter((e) => dk(e.production_date).slice(0, 4) === YEAR)
    .sort((a, b) => {
      const da = dk(a.production_date), db = dk(b.production_date);
      if (da !== db) return da < db ? -1 : 1;
      const na = famNum(famById.get(a.family_id!)?.family_number) ?? 0, nb = famNum(famById.get(b.family_id!)?.family_number) ?? 0;
      return na - nb;
    });

  const days: string[] = [];
  for (let d = P_FROM; d <= P_TO && days.length < 1100; d = addDays(d, 1)) days.push(d);
  const nDays = Math.max(days.length, 1);
  if (!days.length) days.push(P_FROM);

  const S_DASH = "الملخص التنفيذي", S_DAY = "ملخص الإنتاج اليومي", S_MAT = "مصفوفة الملاعب";
  const S_FAM = "أداء الأسر", S_LOG = "سجل الإنتاج التفصيلي", S_TR = "متابعة النقل للمعمل";

  const wb = new ExcelJS.Workbook();
  wb.creator = "شركة نعام العاصمة — coceg.net";
  wb.created = now;
  (wb as any).calcProperties = { fullCalcOnLoad: true };
  const wsD = wb.addWorksheet(S_DASH);
  const wsY = wb.addWorksheet(S_DAY);
  const wsM = wb.addWorksheet(S_MAT);
  const wsF = wb.addWorksheet(S_FAM);
  const wsL = wb.addWorksheet(S_LOG);
  const wsT = wb.addWorksheet(S_TR);
  for (const ws of [wsD, wsY, wsM, wsF, wsL, wsT]) pageSetup(ws, stamp);

  // ================================================================ 5. سجل الإنتاج التفصيلي
  const LOG_HDR = 6;
  const LOG_FIRST = LOG_HDR + 1;
  const LOG_LAST = Math.max(LOG_FIRST, LOG_HDR + logEggs.length);
  banner(wsL, 12, "سجل الإنتاج التفصيلي — " + YEAR, "كل سجلات إنتاج البيض على مستوى الأسرة واليوم — استخدم الفلتر (▼) في رؤوس الأعمدة لاختيار أي فترة أو أسرة أو حالة نقل");
  wsL.mergeCells("A5:E5");
  wsL.getCell("A5").value = F('"الفترة المحددة: من "&TEXT(N5,"dd/mm/yyyy")&" إلى "&TEXT(O5,"dd/mm/yyyy")');
  wsL.getCell("A5").font = font(10, true, PURPLE); wsL.getCell("A5").alignment = R as any;
  // period bounds in hidden cells N5/O5 (referenced by all period formulas)
  wsL.getCell("N5").value = parseD(P_FROM); wsL.getCell("O5").value = parseD(P_TO);
  wsL.getColumn(14).hidden = true; wsL.getColumn(15).hidden = true;
  wsL.mergeCells("F5:H5");
  wsL.getCell("F5").value = "تاريخ التصدير: " + stamp;
  wsL.getCell("F5").font = font(10, true, ACCENT); wsL.getCell("F5").alignment = R as any;
  wsL.mergeCells("I5:L5");
  wsL.getCell("I5").value = "الصفوف المظللة بالبنفسجي الفاتح = داخل الفترة المحددة";
  wsL.getCell("I5").font = font(9, false, MUTED, true);
  wsL.getCell("I5").alignment = R as any;
  headerRow(wsL, LOG_HDR, ["م", "التاريخ", "اليوم", "رقم الأسرة", "الملعب", "عدد البيض", "حالة النقل للمعمل", "تاريخ النقل", "أيام من الإنتاج للنقل", "ضمن الفترة المحددة؟", "ملاحظات الإنتاج", "وصف دفعة النقل"]);
  logEggs.forEach((e, i) => {
    const r = LOG_FIRST + i;
    const f = famById.get(e.family_id!);
    const ti = recordTransferInfo(e, idx);
    const row = wsL.getRow(r);
    const vals: any[] = [
      i + 1, parseD(e.production_date), F(DAYF("B" + r)),
      famNum(f?.family_number) ?? String(f?.family_number ?? ""), f?.pen ? String(f.pen) : "", Number(e.egg_count) || 0,
      ti.transferred ? "تم النقل للمعمل" : "بانتظار النقل",
      ti.transferDate ? parseD(ti.transferDate) : (ti.transferred ? "تم النقل (استلام المعمل)" : "—"),
      F("IF(ISNUMBER(H" + r + "),H" + r + "-B" + r + ',"—")'),
      F("IF(AND(B" + r + ">=$N$5,B" + r + "<=$O$5)," + '"نعم","لا")'),
      e.notes || "", ti.batchNote,
    ];
    vals.forEach((v, c) => {
      const cell = row.getCell(c + 1);
      cell.value = v;
      styleCell(cell, { bg: i % 2 ? GREY : undefined, align: c === 10 || c === 11 ? R : C });
    });
    row.getCell(2).numFmt = DATE_FMT;
    if (ti.transferDate) row.getCell(8).numFmt = DATE_FMT;
    row.height = 18;
  });
  if (!logEggs.length) {
    wsL.mergeCells(LOG_FIRST, 1, LOG_FIRST, 12);
    for (let c = 1; c <= 12; c++) styleCell(wsL.getCell(LOG_FIRST, c));
    wsL.getCell(LOG_FIRST, 1).value = "لا توجد سجلات إنتاج";
  }
  wsL.autoFilter = "A" + LOG_HDR + ":L" + LOG_LAST;
  wsL.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: LOG_HDR }];
  const rt = LOG_LAST + 1;
  wsL.mergeCells(rt, 1, rt, 5);
  wsL.getCell(rt, 1).value = "الإجمالي " + YEAR;
  wsL.getCell(rt, 6).value = F("SUM(F" + LOG_FIRST + ":F" + LOG_LAST + ")");
  wsL.getCell(rt, 7).value = F("COUNTA(B" + LOG_FIRST + ":B" + LOG_LAST + ')&" سجل"');
  for (let c = 1; c <= 12; c++) styleCell(wsL.getCell(rt, c), { bold: true, bg: LAV2, color: PURPLE });
  wsL.mergeCells(rt + 1, 1, rt + 1, 5);
  wsL.getCell(rt + 1, 1).value = "إجمالي الفترة المحددة";
  wsL.getCell(rt + 1, 6).value = F('SUMIFS(F' + LOG_FIRST + ":F" + LOG_LAST + ",J" + LOG_FIRST + ":J" + LOG_LAST + ',"نعم")');
  wsL.getCell(rt + 1, 7).value = F('COUNTIFS(J' + LOG_FIRST + ":J" + LOG_LAST + ',"نعم")&" سجل"');
  for (let c = 1; c <= 12; c++) styleCell(wsL.getCell(rt + 1, c), { bold: true, bg: ORANGE_L, color: "FF9A3E1C" });
  wsL.getCell(LOG_HDR, 13).value = "أول سجل لليوم";
  logEggs.forEach((_, i) => {
    const r = LOG_FIRST + i;
    wsL.getCell(r, 13).value = i === 0 ? 1 : F("IF(B" + r + "<>B" + (r - 1) + ",1,0)");
  });
  if (!logEggs.length) wsL.getCell(LOG_FIRST, 13).value = 0;
  wsL.getColumn(13).hidden = true;
  [6, 13, 12, 10, 10, 11, 19, 16, 13, 13, 32, 42].forEach((w, i) => { wsL.getColumn(i + 1).width = w; });
  wsL.addConditionalFormatting({ ref: "G" + LOG_FIRST + ":G" + LOG_LAST, rules: [
    { type: "expression", formulae: ['G' + LOG_FIRST + '="تم النقل للمعمل"'], style: { fill: solid(GREEN_L), font: font(10.5, true, GREEN_D) } } as any,
    { type: "expression", formulae: ['G' + LOG_FIRST + '="بانتظار النقل"'], style: { fill: solid(ORANGE_L), font: font(10.5, true, "FF9A3E1C") } } as any,
  ] });
  wsL.addConditionalFormatting({ ref: "A" + LOG_FIRST + ":L" + LOG_LAST, rules: [
    { type: "expression", formulae: ['$J' + LOG_FIRST + '="نعم"'], style: { fill: solid(LAV) } } as any,
  ] });
  wsL.pageSetup.printTitlesRow = LOG_HDR + ":" + LOG_HDR;
  wsL.properties.tabColor = { argb: "FF9C7BB5" };

  const LR = (col: string) => "'" + S_LOG + "'!$" + col + "$" + LOG_FIRST + ":$" + col + "$" + LOG_LAST;
  const PF = "'" + S_LOG + "'!$N$5", PT = "'" + S_LOG + "'!$O$5";

  // ================================================================ 2. ملخص الإنتاج اليومي
  const DAY_HDR = 6;
  const DAY_FIRST = DAY_HDR + 1;
  const DAY_LAST = DAY_HDR + nDays;
  const DY_TOT = DAY_LAST + 1;
  banner(wsY, 13, "ملخص الإنتاج اليومي", "الفترة من " + fmtDMY(P_FROM) + " إلى " + fmtDMY(P_TO) + " (" + nDays + " يومًا) — كل أيام الفترة معروضة، والأيام بدون إنتاج تظهر باهتة");
  wsY.mergeCells("A5:M5");
  wsY.getCell("A5").value = "كل الأرقام محسوبة بمعادلات من «سجل الإنتاج التفصيلي» — أي تعديل في السجل ينعكس هنا تلقائيًا.";
  wsY.getCell("A5").font = font(9, false, MUTED, true);
  wsY.getCell("A5").alignment = R as any;
  headerRow(wsY, DAY_HDR, ["م", "التاريخ", "اليوم", "إجمالي البيض", "عدد الأسر المنتجة", "متوسط البيض لكل أسرة منتجة", "أرقام الأسر المنتجة", "المنقول للمعمل", "بانتظار النقل", "حالة النقل", "تراكمي الفترة", "نسبة اليوم من إجمالي الفترة", "ملاحظات"], 1, PURPLE, 42);
  const eggsByDay = new Map<string, BreederEgg[]>();
  for (const e of logEggs) { const d = dk(e.production_date); if (!eggsByDay.has(d)) eggsByDay.set(d, []); eggsByDay.get(d)!.push(e); }
  days.forEach((dd, i) => {
    const r = DAY_FIRST + i;
    const rowsToday = eggsByDay.get(dd) || [];
    const famsToday = Array.from(new Set(rowsToday.filter((e) => (Number(e.egg_count) || 0) > 0).map((e) => {
      const f = famById.get(e.family_id!); return famNum(f?.family_number) ?? String(f?.family_number ?? "");
    }))).sort((a: any, b: any) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b))));
    const notes = Array.from(new Set(rowsToday.map((e) => e.notes).filter(Boolean))).join(" | ");
    const vals: any[] = [
      i + 1, parseD(dd), F(DAYF("B" + r)),
      F("SUMIFS(" + LR("F") + "," + LR("B") + ",B" + r + ")"),
      F('COUNTIFS(' + LR("B") + ",B" + r + "," + LR("F") + ',">0")'),
      F('IF(E' + r + '=0,"—",D' + r + "/E" + r + ")"),
      famsToday.length ? famsToday.join("، ") : "—",
      F('SUMIFS(' + LR("F") + "," + LR("B") + ",B" + r + "," + LR("G") + ',"تم النقل للمعمل")'),
      F("D" + r + "-H" + r),
      F('IF(D' + r + '=0,"—",IF(I' + r + '=0,"تم النقل بالكامل",IF(H' + r + '=0,"بانتظار النقل","نقل جزئي")))'),
      F("SUM($D$" + DAY_FIRST + ":D" + r + ")"),
      F("IF($D$" + DY_TOT + "=0,0,D" + r + "/$D$" + DY_TOT + ")"),
      notes,
    ];
    vals.forEach((v, c) => { const cell = wsY.getCell(r, c + 1); cell.value = v; styleCell(cell, { bg: i % 2 ? GREY : undefined }); });
    wsY.getCell(r, 2).numFmt = DATE_FMT;
    wsY.getCell(r, 6).numFmt = "0.00";
    wsY.getCell(r, 12).numFmt = "0.0%";
    wsY.getCell(r, 4).font = font(11, true, rowsToday.length ? ORANGE : MUTED);
    wsY.getRow(r).height = 19;
  });
  wsY.mergeCells(DY_TOT, 1, DY_TOT, 3);
  wsY.getCell(DY_TOT, 1).value = "الإجمالي / المتوسط";
  wsY.getCell(DY_TOT, 4).value = F("SUM(D" + DAY_FIRST + ":D" + DAY_LAST + ")");
  wsY.getCell(DY_TOT, 5).value = F("AVERAGE(E" + DAY_FIRST + ":E" + DAY_LAST + ")");
  wsY.getCell(DY_TOT, 6).value = F('IF(SUM(E' + DAY_FIRST + ":E" + DAY_LAST + ')=0,"—",D' + DY_TOT + "/SUM(E" + DAY_FIRST + ":E" + DAY_LAST + "))");
  wsY.getCell(DY_TOT, 7).value = F('COUNTIF(D' + DAY_FIRST + ":D" + DAY_LAST + ',">0")&" يوم إنتاج من "&COUNTA(B' + DAY_FIRST + ":B" + DAY_LAST + ")");
  wsY.getCell(DY_TOT, 8).value = F("SUM(H" + DAY_FIRST + ":H" + DAY_LAST + ")");
  wsY.getCell(DY_TOT, 9).value = F("SUM(I" + DAY_FIRST + ":I" + DAY_LAST + ")");
  wsY.getCell(DY_TOT, 10).value = F('IF(D' + DY_TOT + '=0,"—",TEXT(H' + DY_TOT + "/D" + DY_TOT + ',"0.0%")&" منقول")');
  wsY.getCell(DY_TOT, 11).value = F("K" + DAY_LAST);
  wsY.getCell(DY_TOT, 12).value = F("SUM(L" + DAY_FIRST + ":L" + DAY_LAST + ")");
  for (let c = 1; c <= 13; c++) styleCell(wsY.getCell(DY_TOT, c), { bold: true, bg: LAV2, color: PURPLE });
  wsY.getCell(DY_TOT, 5).numFmt = "0.00"; wsY.getCell(DY_TOT, 6).numFmt = "0.00"; wsY.getCell(DY_TOT, 12).numFmt = "0%";
  wsY.getRow(DY_TOT).height = 30;
  const sb = DY_TOT + 2;
  const stats: [string, string, string][] = [
    ["متوسط الإنتاج لكل يوم في الفترة (شامل أيام بدون إنتاج)", "D" + DY_TOT + "/COUNTA(B" + DAY_FIRST + ":B" + DAY_LAST + ")", "0.00"],
    ["متوسط الإنتاج لكل يوم إنتاج فعلي", 'IFERROR(D' + DY_TOT + '/COUNTIF(D' + DAY_FIRST + ":D" + DAY_LAST + ',">0"),0)', "0.00"],
    ["أعلى إنتاج في يوم واحد", "MAX(D" + DAY_FIRST + ":D" + DAY_LAST + ")", "0"],
    ["تاريخ أعلى يوم إنتاج", "INDEX(B" + DAY_FIRST + ":B" + DAY_LAST + ",MATCH(MAX(D" + DAY_FIRST + ":D" + DAY_LAST + "),D" + DAY_FIRST + ":D" + DAY_LAST + ",0))", DATE_FMT],
    ["عدد أيام بدون إنتاج", "COUNTIF(D" + DAY_FIRST + ":D" + DAY_LAST + ",0)", "0"],
  ];
  stats.forEach(([lab, fm, fmt], i) => {
    const r = sb + i;
    wsY.mergeCells(r, 2, r, 5);
    wsY.getCell(r, 2).value = lab; wsY.getCell(r, 2).font = font(10, true, PURPLE); wsY.getCell(r, 2).alignment = R as any;
    const c = wsY.getCell(r, 6); c.value = F(fm); styleCell(c, { bold: true, bg: LAV, fmt });
  });
  wsY.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: DAY_HDR }];
  [5, 12, 10, 10, 11, 12, 20, 10, 10, 16, 10, 11, 24].forEach((w, i) => { wsY.getColumn(i + 1).width = w; });
  wsY.addConditionalFormatting({ ref: "D" + DAY_FIRST + ":D" + DAY_LAST, rules: [
    { type: "dataBar", cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: { argb: ACCENT }, gradient: true } as any,
  ] });
  wsY.addConditionalFormatting({ ref: "A" + DAY_FIRST + ":M" + DAY_LAST, rules: [
    { type: "expression", formulae: ["$D" + DAY_FIRST + "=0"], style: { font: font(10.5, false, "FFA0A0A0") } } as any,
  ] });
  wsY.addConditionalFormatting({ ref: "J" + DAY_FIRST + ":J" + DAY_LAST, rules: [
    { type: "expression", formulae: ['J' + DAY_FIRST + '="تم النقل بالكامل"'], style: { fill: solid(GREEN_L), font: font(10, true, GREEN_D) } } as any,
    { type: "expression", formulae: ['J' + DAY_FIRST + '="بانتظار النقل"'], style: { fill: solid(ORANGE_L), font: font(10, true, "FF9A3E1C") } } as any,
    { type: "expression", formulae: ['J' + DAY_FIRST + '="نقل جزئي"'], style: { fill: solid(YEL_L), font: font(10, true, YEL_D) } } as any,
  ] });
  wsY.addConditionalFormatting({ ref: "C" + DAY_FIRST + ":C" + DAY_LAST, rules: [
    { type: "expression", formulae: ['C' + DAY_FIRST + '="الجمعة"'], style: { font: font(10.5, true, ACCENT) } } as any,
  ] });
  wsY.pageSetup.printTitlesRow = DAY_HDR + ":" + DAY_HDR;
  wsY.properties.tabColor = { argb: ACCENT };

  // ================================================================ 4. أداء الأسر
  const FAM_HDR = 6;
  const FAM_FIRST = FAM_HDR + 1;
  const famRows: (BreederFamily | null)[] = families.length ? families : [null];
  const FAM_LAST = FAM_HDR + famRows.length;
  const FT = FAM_LAST + 1;
  banner(wsF, 16, "تحليل أداء الأسر", "أداء كل أسرة في الفترة من " + fmtDMY(P_FROM) + " إلى " + fmtDMY(P_TO) + " ومقارنته بإجمالي سنة " + YEAR + " حتى " + fmtDMY(P_TO));
  wsF.mergeCells("A5:P5");
  wsF.getCell("A5").value = "حد التوقف المعتمد في إعدادات المزرعة: " + idle + " يومًا (الأرقام الأكبر منه بالأحمر) — التصنيف: ممتاز = معدل بيض/أنثى في الفترة أعلى من أو يساوي متوسط المزرعة، متوسط = أنتجت وأقل من المتوسط، يحتاج متابعة = لم تنتج في الفترة.";
  wsF.getCell("A5").font = font(9, false, MUTED, true);
  wsF.getCell("A5").alignment = R as any;
  wsF.getRow(5).height = 28;
  headerRow(wsF, FAM_HDR, ["الترتيب", "رقم الأسرة", "الملعب", "حالة الأسرة", "عدد الإناث", "عدد الذكور", "بيض الفترة", "بيض السنة " + YEAR, "أيام الإنتاج في الفترة", "نسبة أيام الإنتاج", "معدل بيض/أنثى (الفترة)", "معدل بيض/أنثى (السنة)", "نصيب الأسرة من إنتاج الفترة", "آخر تاريخ إنتاج", "أيام التوقف منذ آخر بيضة", "تصنيف الأداء"], 1, PURPLE, 46);
  famRows.forEach((f, i) => {
    const r = FAM_FIRST + i;
    const n: any = f ? (famNum(f.family_number) ?? String(f.family_number)) : "";
    const lastDates = f ? allEggs.filter((e) => e.family_id === f.id && dk(e.production_date) <= P_TO && (Number(e.egg_count) || 0) > 0).map((e) => dk(e.production_date)).sort() : [];
    const last = lastDates.length ? lastDates[lastDates.length - 1] : null;
    const statusAr = !f ? "" : (f.status === "active" ? "نشطة" : f.status === "inactive" ? "موقوفة" : (f.status || "—"));
    const vals: any[] = [
      f ? F("RANK(G" + r + ",$G$" + FAM_FIRST + ":$G$" + FAM_LAST + ",0)") : "",
      n, f?.pen ? String(f.pen) : "", statusAr,
      f ? Number(f.female_count) || 0 : 0, f ? Number(f.male_count) || 0 : 0,
      F('SUMIFS(' + LR("F") + "," + LR("D") + ",B" + r + "," + LR("B") + ',">="&' + PF + "," + LR("B") + ',"<="&' + PT + ")"),
      F('SUMIFS(' + LR("F") + "," + LR("D") + ",B" + r + "," + LR("B") + ',"<="&' + PT + ")"),
      F('COUNTIFS(' + LR("D") + ",B" + r + "," + LR("B") + ',">="&' + PF + "," + LR("B") + ',"<="&' + PT + "," + LR("F") + ',">0")'),
      F("I" + r + "/(" + PT + "-" + PF + "+1)"),
      F('IF(E' + r + '=0,"—",G' + r + "/E" + r + ")"),
      F('IF(E' + r + '=0,"—",H' + r + "/E" + r + ")"),
      F("IF($G$" + FT + "=0,0,G" + r + "/$G$" + FT + ")"),
      last ? parseD(last) : "—",
      F('IF(ISNUMBER(N' + r + ")," + PT + "-N" + r + ',"—")'),
      F('IF(G' + r + '=0,"يحتاج متابعة",IF(K' + r + ">=IF($E$" + FT + "=0,0,$G$" + FT + "/$E$" + FT + '),"ممتاز","متوسط"))'),
    ];
    vals.forEach((v, c) => { const cell = wsF.getCell(r, c + 1); cell.value = v; styleCell(cell, { bg: i % 2 ? GREY : undefined }); });
    wsF.getCell(r, 2).font = font(11, true, PURPLE);
    wsF.getCell(r, 10).numFmt = "0.0%"; wsF.getCell(r, 13).numFmt = "0.0%";
    wsF.getCell(r, 11).numFmt = "0.00"; wsF.getCell(r, 12).numFmt = "0.00";
    if (last) wsF.getCell(r, 14).numFmt = DATE_FMT;
    wsF.getCell(r, 17).value = F("G" + r + "*1000+(1000-IF(ISNUMBER(B" + r + "),B" + r + ",ROW()))");
    wsF.getCell(r, 18).value = F("IF(G" + r + "=0,IF(ISNUMBER(O" + r + "),O" + r + ",9999)*1000+IF(ISNUMBER(B" + r + "),B" + r + ",0),-1)");
    wsF.getRow(r).height = 19;
  });
  wsF.getCell(FAM_HDR, 17).value = "مفتاح الترتيب"; wsF.getCell(FAM_HDR, 18).value = "مفتاح المتابعة";
  wsF.getColumn(17).hidden = true; wsF.getColumn(18).hidden = true;
  wsF.mergeCells(FT, 1, FT, 4);
  wsF.getCell(FT, 1).value = "الإجمالي";
  for (const col of ["E", "F", "G", "H", "I"]) wsF.getCell(col + FT).value = F("SUM(" + col + FAM_FIRST + ":" + col + FAM_LAST + ")");
  wsF.getCell("J" + FT).value = F("AVERAGE(J" + FAM_FIRST + ":J" + FAM_LAST + ")");
  wsF.getCell("K" + FT).value = F("IF(E" + FT + "=0,0,G" + FT + "/E" + FT + ")");
  wsF.getCell("L" + FT).value = F("IF(E" + FT + "=0,0,H" + FT + "/E" + FT + ")");
  wsF.getCell("M" + FT).value = F("SUM(M" + FAM_FIRST + ":M" + FAM_LAST + ")");
  wsF.getCell("N" + FT).value = F('COUNTIF(G' + FAM_FIRST + ":G" + FAM_LAST + ',">0")&" أسرة منتجة"');
  wsF.getCell("P" + FT).value = F('COUNTIF(P' + FAM_FIRST + ":P" + FAM_LAST + ',"يحتاج متابعة")&" تحتاج متابعة"');
  for (let c = 1; c <= 16; c++) styleCell(wsF.getCell(FT, c), { bold: true, bg: LAV2, color: PURPLE });
  wsF.getCell("J" + FT).numFmt = "0.0%"; wsF.getCell("K" + FT).numFmt = "0.00"; wsF.getCell("L" + FT).numFmt = "0.00"; wsF.getCell("M" + FT).numFmt = "0%";
  wsF.getRow(FT).height = 26;
  wsF.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", xSplit: 2, ySplit: FAM_HDR }];
  [8, 8, 8, 9, 8, 8, 9, 10, 10, 10, 11, 11, 11, 12, 11, 14].forEach((w, i) => { wsF.getColumn(i + 1).width = w; });
  wsF.addConditionalFormatting({ ref: "P" + FAM_FIRST + ":P" + FAM_LAST, rules: [
    { type: "expression", formulae: ['P' + FAM_FIRST + '="ممتاز"'], style: { fill: solid(GREEN_L), font: font(10.5, true, GREEN_D) } } as any,
    { type: "expression", formulae: ['P' + FAM_FIRST + '="متوسط"'], style: { fill: solid(YEL_L), font: font(10.5, true, YEL_D) } } as any,
    { type: "expression", formulae: ['P' + FAM_FIRST + '="يحتاج متابعة"'], style: { fill: solid(RED_L), font: font(10.5, true, RED_D) } } as any,
  ] });
  wsF.addConditionalFormatting({ ref: "G" + FAM_FIRST + ":G" + FAM_LAST, rules: [
    { type: "dataBar", cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: { argb: ORANGE }, gradient: true } as any,
  ] });
  wsF.addConditionalFormatting({ ref: "O" + FAM_FIRST + ":O" + FAM_LAST, rules: [
    { type: "cellIs", operator: "greaterThan", formulae: [String(idle)], style: { font: font(10.5, true, RED_D) } } as any,
  ] });
  wsF.addConditionalFormatting({ ref: "D" + FAM_FIRST + ":D" + FAM_LAST, rules: [
    { type: "expression", formulae: ['D' + FAM_FIRST + '="موقوفة"'], style: { font: font(10.5, true, MUTED, true) } } as any,
  ] });
  wsF.autoFilter = "A" + FAM_HDR + ":P" + FAM_LAST;
  wsF.pageSetup.printTitlesRow = FAM_HDR + ":" + FAM_HDR;
  wsF.properties.tabColor = { argb: ORANGE };

  const FR = (col: string) => "'" + S_FAM + "'!$" + col + "$" + FAM_FIRST + ":$" + col + "$" + FAM_LAST;

  // ================================================================ 3. مصفوفة الملاعب
  const NP = famRows.length;
  const MAT_HDR = 9;
  const MAT_FIRST = MAT_HDR + 1;
  const MAT_LAST = MAT_HDR + nDays;
  const TOTC = 3 + NP;
  const TL = colL(TOTC), LASTP = colL(2 + NP);
  banner(wsM, TOTC, "مصفوفة الملاعب — إنتاج البيض اليومي لكل ملعب", "الفترة من " + fmtDMY(P_FROM) + " إلى " + fmtDMY(P_TO) + " — بديل احترافي لشيت المتابعة الخارجي: التاريخ × الملاعب");
  const matLabels: [number, string][] = [[6, "عدد الإناث"], [7, "بيض الفترة"], [8, "بيض السنة " + YEAR]];
  for (const [rr, lab] of matLabels) {
    wsM.mergeCells(rr, 1, rr, 2);
    for (let cc = 1; cc <= TOTC; cc++) {
      const c = wsM.getCell(rr, cc);
      c.fill = solid(rr !== 7 ? ACCENT : ORANGE); c.font = font(10, true, "FFFFFFFF"); c.alignment = C as any; c.border = BORDER as any;
    }
    wsM.getCell(rr, 1).value = lab;
    wsM.getRow(rr).height = 20;
  }
  headerRow(wsM, MAT_HDR, ["التاريخ", "اليوم", ...famRows.map((f) => (f ? "م " + f.family_number : "—")), "إجمالي اليوم"], 1, PURPLE, 26);
  for (let k = 0; k < NP; k++) {
    const col = colL(3 + k), fr = FAM_FIRST + k;
    wsM.getCell(col + "6").value = F("'" + S_FAM + "'!E" + fr);
    wsM.getCell(col + "7").value = F("SUM(" + col + MAT_FIRST + ":" + col + MAT_LAST + ")");
    wsM.getCell(col + "8").value = F("'" + S_FAM + "'!H" + fr);
  }
  wsM.getCell(TL + "6").value = F("SUM(C6:" + LASTP + "6)");
  wsM.getCell(TL + "7").value = F("SUM(C7:" + LASTP + "7)");
  wsM.getCell(TL + "8").value = F("SUM(C8:" + LASTP + "8)");
  days.forEach((dd, i) => {
    const r = MAT_FIRST + i;
    wsM.getCell(r, 1).value = parseD(dd); wsM.getCell(r, 1).numFmt = DATE_FMT;
    wsM.getCell(r, 2).value = F(DAYF("A" + r));
    for (let k = 0; k < NP; k++) {
      const col = colL(3 + k), fr = FAM_FIRST + k;
      wsM.getCell(col + r).value = F("SUMIFS(" + LR("F") + "," + LR("B") + ",$A" + r + "," + LR("D") + ",'" + S_FAM + "'!$B" + fr + ")");
      wsM.getCell(col + r).numFmt = "0;-0;;";
    }
    wsM.getCell(r, TOTC).value = F("SUM(C" + r + ":" + LASTP + r + ")");
    for (let c = 1; c <= TOTC; c++) styleCell(wsM.getCell(r, c), { bg: i % 2 ? GREY : undefined, sz: 10 });
    wsM.getCell(r, TOTC).font = font(10.5, true, PURPLE); wsM.getCell(r, TOTC).fill = solid(LAV);
    wsM.getRow(r).height = 18;
  });
  const MT = MAT_LAST + 1;
  wsM.mergeCells(MT, 1, MT, 2);
  wsM.getCell(MT, 1).value = "إجمالي البيض للملاعب (الفترة)";
  for (let k = 0; k <= NP; k++) { const col = colL(3 + k); wsM.getCell(col + MT).value = F(col + "7"); }
  for (let c = 1; c <= TOTC; c++) styleCell(wsM.getCell(MT, c), { bold: true, bg: ORANGE, color: "FFFFFFFF" });
  wsM.getRow(MT).height = 32;
  const MT2 = MT + 1;
  wsM.mergeCells(MT2, 1, MT2, 2);
  wsM.getCell(MT2, 1).value = "معدل بيض/أنثى في الفترة";
  for (let k = 0; k <= NP; k++) {
    const col = colL(3 + k);
    wsM.getCell(col + MT2).value = F('IF(' + col + '6=0,"—",' + col + MT + "/" + col + "6)");
    wsM.getCell(col + MT2).numFmt = "0.00";
  }
  for (let c = 1; c <= TOTC; c++) styleCell(wsM.getCell(MT2, c), { bold: true, bg: LAV2, color: PURPLE, sz: 9 });
  wsM.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", xSplit: 2, ySplit: MAT_HDR }];
  wsM.getColumn(1).width = 12; wsM.getColumn(2).width = 9;
  const penW = NP <= 20 ? 5.4 : Math.max(4.5, 108 / NP);
  for (let k = 0; k < NP; k++) wsM.getColumn(3 + k).width = penW;
  wsM.getColumn(TOTC).width = 9;
  wsM.addConditionalFormatting({ ref: "C" + MAT_FIRST + ":" + LASTP + MAT_LAST, rules: [
    { type: "cellIs", operator: "greaterThan", formulae: ["0"], style: { fill: solid("FFF9C9A8"), font: font(10, true, "FF8A3410") } } as any,
  ] });
  wsM.pageSetup.printTitlesRow = "6:" + MAT_HDR;
  wsM.properties.tabColor = { argb: "FFF6B28F" };
  wsM.mergeCells(MT2 + 2, 1, MT2 + 2, TOTC);
  wsM.getCell(MT2 + 2, 1).value = "الخلايا الملوّنة = أيام بها إنتاج. «بيض السنة " + YEAR + "» محسوب حتى نهاية الفترة من سجل الإنتاج. الأصفار مخفية لتسهيل القراءة.";
  wsM.getCell(MT2 + 2, 1).font = font(9, false, MUTED, true);
  wsM.getCell(MT2 + 2, 1).alignment = R as any;

  // ================================================================ 6. متابعة النقل للمعمل
  banner(wsT, 11, "متابعة النقل للمعمل", "دفعات نقل البيض من المزرعة إلى معمل التفريخ — مجمّعة حسب دفعة النقل");
  wsT.mergeCells("A5:K5");
  wsT.getCell("A5").value = "تاريخ النقل = تاريخ تسجيل الدفعة في التطبيق. «بانتظار النقل» = بيض مسجّل في الإنتاج ولم يُسجَّل له نقل بعد.";
  wsT.getCell("A5").font = font(9, false, MUTED, true);
  wsT.getCell("A5").alignment = R as any;
  const TH = 6;
  headerRow(wsT, TH, ["م", "تاريخ تسجيل النقل", "وصف الدفعة", "فترة إنتاج البيض (من)", "فترة إنتاج البيض (إلى)", "عدد السجلات", "عدد البيض المنقول", "الهالك المسجل", "الصافي", "متوسط أيام الانتظار من الإنتاج للنقل", "ضمن الفترة المحددة؟"], 1, PURPLE, 44);
  const batches = new Map<string, BreederTransfer[]>();
  for (const t of [...transfers].sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")))) {
    const key = t.transfer_batch_id || t.id;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(t);
  }
  const bl = Array.from(batches.values()).sort((a, b) => String(a[0].created_at || "").localeCompare(String(b[0].created_at || "")));
  const TF = TH + 1;
  bl.forEach((v, i) => {
    const r = TF + i;
    const ds = v.map((x) => dk(x.transfer_date)).filter(Boolean).sort();
    const waits = v.map((x) => (x.created_at && x.transfer_date ? daysBetween(dk(x.transfer_date), dk(x.created_at)) : 0));
    const noteCount = new Map<string, number>();
    v.forEach((x) => { if (x.notes) noteCount.set(x.notes, (noteCount.get(x.notes) || 0) + 1); });
    const note = Array.from(noteCount.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    const created = dk(v[0].created_at) || ds[0];
    const vals: any[] = [
      i + 1, created ? parseD(created) : "—", note || "—", ds[0] ? parseD(ds[0]) : "—", ds.length ? parseD(ds[ds.length - 1]) : "—",
      v.length, v.reduce((s, x) => s + (Number(x.quantity) || 0), 0), v.reduce((s, x) => s + (Number(x.damaged) || 0), 0),
      F("G" + r + "-H" + r), waits.length ? Math.round((waits.reduce((s, x) => s + x, 0) / waits.length) * 10) / 10 : 0,
      created ? F("IF(AND(B" + r + ">=" + PF + ",B" + r + "<=" + PT + '),"نعم","لا")') : "—",
    ];
    vals.forEach((val, c) => { const cell = wsT.getCell(r, c + 1); cell.value = val; styleCell(cell, { bg: i % 2 ? GREY : undefined, align: c === 2 ? R : C }); });
    [2, 4, 5].forEach((c) => { if (wsT.getCell(r, c).value instanceof Date) wsT.getCell(r, c).numFmt = DATE_FMT; });
    wsT.getRow(r).height = 19;
  });
  const hasB = bl.length > 0;
  if (!hasB) { wsT.mergeCells(TF, 1, TF, 11); for (let c = 1; c <= 11; c++) styleCell(wsT.getCell(TF, c)); wsT.getCell(TF, 1).value = "لا توجد دفعات نقل"; }
  const TL2 = TF + Math.max(1, bl.length) - 1;
  const TT = TL2 + 1;
  wsT.mergeCells(TT, 1, TT, 5);
  wsT.getCell(TT, 1).value = "الإجمالي";
  for (const col of ["F", "G", "H", "I"]) wsT.getCell(col + TT).value = hasB ? F("SUM(" + col + TF + ":" + col + TL2 + ")") : 0;
  wsT.getCell("J" + TT).value = hasB ? F("IFERROR(ROUND(AVERAGE(J" + TF + ":J" + TL2 + "),1),0)") : 0;
  for (let c = 1; c <= 11; c++) styleCell(wsT.getCell(TT, c), { bold: true, bg: LAV2, color: PURPLE });
  const pb = TT + 2;
  wsT.mergeCells(pb, 1, pb, 7);
  wsT.getCell(pb, 1).value = "البيض المسجّل في الفترة وبانتظار النقل للمعمل";
  wsT.getCell(pb, 1).font = font(13, true, PURPLE);
  wsT.getCell(pb, 1).alignment = R as any;
  const PH = pb + 1;
  headerRow(wsT, PH, ["م", "تاريخ الإنتاج", "اليوم", "رقم الأسرة", "عدد البيض", "أيام الانتظار حتى نهاية الفترة", "الحالة"], 1, ORANGE, 32);
  const pend = logEggs
    .filter((e) => { const d = dk(e.production_date); return d >= P_FROM && d <= P_TO && !recordTransferInfo(e, idx).transferred; })
    .sort((a, b) => {
      const da = dk(a.production_date), db = dk(b.production_date);
      if (da !== db) return da < db ? -1 : 1;
      return (famNum(famById.get(a.family_id!)?.family_number) ?? 0) - (famNum(famById.get(b.family_id!)?.family_number) ?? 0);
    });
  const PFIRST = PH + 1;
  pend.forEach((e, i) => {
    const r = PFIRST + i;
    const f = famById.get(e.family_id!);
    const vals: any[] = [i + 1, parseD(e.production_date), F(DAYF("B" + r)), famNum(f?.family_number) ?? String(f?.family_number ?? ""), Number(e.egg_count) || 0, F(PT + "-B" + r), "بانتظار النقل"];
    vals.forEach((val, c) => { const cell = wsT.getCell(r, c + 1); cell.value = val; styleCell(cell, { bg: i % 2 ? GREY : undefined }); });
    wsT.getCell(r, 2).numFmt = DATE_FMT;
  });
  if (!pend.length) { wsT.mergeCells(PFIRST, 1, PFIRST, 7); for (let c = 1; c <= 7; c++) styleCell(wsT.getCell(PFIRST, c)); wsT.getCell(PFIRST, 1).value = "لا يوجد بيض بانتظار النقل في الفترة"; wsT.getCell(PFIRST, 1).font = font(10.5, true, GREEN_D); }
  const PLAST = PFIRST + Math.max(1, pend.length) - 1;
  const PTOT = PLAST + 1;
  wsT.mergeCells(PTOT, 1, PTOT, 4);
  wsT.getCell(PTOT, 1).value = "الإجمالي";
  wsT.getCell(PTOT, 5).value = pend.length ? F("SUM(E" + PFIRST + ":E" + PLAST + ")") : 0;
  wsT.getCell(PTOT, 6).value = pend.length ? F("MAX(F" + PFIRST + ":F" + PLAST + ")") : 0;
  wsT.getCell(PTOT, 7).value = "أطول انتظار (يوم)";
  for (let c = 1; c <= 7; c++) styleCell(wsT.getCell(PTOT, c), { bold: true, bg: ORANGE_L, color: "FF9A3E1C" });
  [5, 14, 36, 14, 14, 10, 13, 11, 10, 16, 12].forEach((w, i) => { wsT.getColumn(i + 1).width = w; });
  if (hasB) wsT.addConditionalFormatting({ ref: "K" + TF + ":K" + TL2, rules: [
    { type: "expression", formulae: ['K' + TF + '="نعم"'], style: { fill: solid(LAV), font: font(10.5, true, PURPLE) } } as any,
  ] });
  wsT.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: TH }];
  wsT.pageSetup.printTitlesRow = TH + ":" + TH;
  wsT.properties.tabColor = { argb: GREEN_D };

  // ================================================================ 1. الملخص التنفيذي
  const NC = 16;
  pageSetup(wsD, stamp);
  wsD.views = [{ rightToLeft: true, showGridLines: false, zoomScale: 90 }];
  wsD.properties.tabColor = { argb: PURPLE };
  for (let c = 1; c <= NC; c++) wsD.getColumn(c).width = 10.6;
  const dLines: [string | null, number, boolean, string][] = [
    ["شركة نعام العاصمة — مزرعة الأمهات", 12, true, "FFF3D9FF"],
    ["تقرير إنتاج بيض مزرعة الأمهات — الملخص التنفيذي والتحليلات", 20, true, "FFFFFFFF"],
    [null, 11, false, "FFFFFFFF"],
  ];
  dLines.forEach(([txt, sz, b, col], i) => {
    const r = i + 1;
    wsD.mergeCells(r, 1, r, NC);
    for (let c = 1; c <= NC; c++) wsD.getCell(r, c).fill = solid(PURPLE);
    if (txt) wsD.getCell(r, 1).value = txt;
    wsD.getCell(r, 1).font = font(sz, b, col); wsD.getCell(r, 1).alignment = C as any;
  });
  wsD.getCell("A3").value = F('"الفترة: من "&TEXT(' + PF + ',"dd/mm/yyyy")&" إلى "&TEXT(' + PT + ',"dd/mm/yyyy")&"   |   تاريخ التصدير: ' + stamp + '   |   المصدر: بيانات التطبيق (مزرعة الأمهات ← الإنتاج اليومي)"' + (famFiltered ? '&"   |   أسرة محددة: م ' + String(families[0]?.family_number ?? "") + '"' : ""));
  wsD.getRow(1).height = 22; wsD.getRow(2).height = 34; wsD.getRow(3).height = 22;
  for (let c = 1; c <= NC; c++) wsD.getCell(4, c).fill = solid(ORANGE);
  wsD.getRow(4).height = 5;

  const DY = "'" + S_DAY + "'";
  const cards: [string, string, string, string, any][] = [
    ["إجمالي البيض في الفترة", DY + "!D" + DY_TOT, "0", PURPLE, F('"خلال "&(' + PT + "-" + PF + '+1)&" يومًا"')],
    ["إجمالي السنة " + YEAR + " حتى نهاية الفترة", "SUMIFS(" + LR("F") + "," + LR("B") + ',"<="&' + PT + ")", "0", ACCENT, "من 01/01/" + YEAR],
    ["عدد الأسر", "COUNTA(" + FR("B") + ")", "0", "FF7B3FA0", F("'" + S_FAM + "'!E" + FT + '&" أنثى / "&' + "'" + S_FAM + "'!F" + FT + '&" ذكر"')],
    ["متوسط الإنتاج اليومي في الفترة", DY + "!D" + DY_TOT + "/(" + PT + "-" + PF + "+1)", "0.00", ORANGE, F('"بيضة/يوم — "&COUNTIF(' + DY + "!D" + DAY_FIRST + ":D" + DAY_LAST + ',">0")&" يوم إنتاج فعلي"')],
    ["معدل بيض / أنثى في الفترة", "'" + S_FAM + "'!K" + FT, "0.00", PURPLE, F("'" + S_FAM + "'!G" + FT + '&" بيضة ÷ "&' + "'" + S_FAM + "'!E" + FT + '&" أنثى"')],
    ["أعلى يوم إنتاج في الفترة", "MAX(" + DY + "!D" + DAY_FIRST + ":D" + DAY_LAST + ")", "0", ORANGE, F('"بتاريخ "&TEXT(INDEX(' + DY + "!B" + DAY_FIRST + ":B" + DAY_LAST + ",MATCH(MAX(" + DY + "!D" + DAY_FIRST + ":D" + DAY_LAST + ")," + DY + "!D" + DAY_FIRST + ":D" + DAY_LAST + ',0)),"dd/mm/yyyy")')],
    ["المنقول للمعمل من إنتاج الفترة", DY + "!H" + DY_TOT, "0", "FF2E8B57", F('TEXT(IF(' + DY + "!D" + DY_TOT + "=0,0," + DY + "!H" + DY_TOT + "/" + DY + "!D" + DY_TOT + '),"0.0%")&" من إنتاج الفترة"')],
    ["بانتظار النقل للمعمل", DY + "!I" + DY_TOT, "0", "FFC2542B", F('"بيضة من "&COUNTIFS(' + LR("G") + ',"بانتظار النقل",' + LR("B") + ',">="&' + PF + "," + LR("B") + ',"<="&' + PT + ')&" سجل"')],
  ];
  wsD.getRow(5).height = 8;
  cards.forEach(([lab, val, fmt, col, sub], i) => {
    const rr = i < 4 ? 6 : 10;
    const c1 = 1 + (i % 4) * 4, c2 = c1 + 3;
    for (const r of [rr, rr + 1, rr + 2]) {
      wsD.mergeCells(r, c1, r, c2);
      for (let c = c1; c <= c2; c++) wsD.getCell(r, c).fill = solid(col);
    }
    const a = wsD.getCell(rr, c1); a.value = lab; a.font = font(10, true, "FFFFFFFF"); a.alignment = C as any;
    const b = wsD.getCell(rr + 1, c1); b.value = F(val); b.font = font(24, true, "FFFFFFFF"); b.alignment = C as any; b.numFmt = fmt;
    const s = wsD.getCell(rr + 2, c1); s.value = sub; s.font = font(9, false, "FFFBEFFF"); s.alignment = C as any;
    wsD.getRow(rr).height = 20; wsD.getRow(rr + 1).height = 36; wsD.getRow(rr + 2).height = 18;
  });
  wsD.getRow(9).height = 8; wsD.getRow(13).height = 10;

  const section = (r: number, c1: number, c2: number, text: string) => {
    wsD.mergeCells(r, c1, r, c2);
    const c = wsD.getCell(r, c1); c.value = text; c.font = font(12, true, "FFFFFFFF"); c.alignment = R as any;
    for (let cc = c1; cc <= c2; cc++) wsD.getCell(r, cc).fill = solid(PURPLE);
    wsD.getRow(r).height = 24;
  };
  const hdr = (r: number, c: number, text: string, span = 1, bg = ACCENT) => {
    if (span > 1) wsD.mergeCells(r, c, r, c + span - 1);
    for (let cc = c; cc < c + span; cc++) { const x = wsD.getCell(r, cc); x.fill = solid(bg); x.border = BORDER as any; x.font = font(9.5, true, "FFFFFFFF"); x.alignment = C as any; }
    wsD.getCell(r, c).value = text;
  };
  const cell = (r: number, c: number, v: any, span = 1, o: { fmt?: string; bg?: string; bold?: boolean; color?: string } = {}) => {
    if (span > 1) wsD.mergeCells(r, c, r, c + span - 1);
    for (let cc = c; cc < c + span; cc++) { const x = wsD.getCell(r, cc); x.border = BORDER as any; x.alignment = C as any; x.font = font(10, !!o.bold, o.color ?? DARK); if (o.bg) x.fill = solid(o.bg); }
    const x = wsD.getCell(r, c); x.value = v; if (o.fmt) x.numFmt = o.fmt;
    return x;
  };

  // Monthly trend A-G
  section(14, 1, 7, "  الاتجاه الشهري لإنتاج " + YEAR + " (حتى نهاية الفترة)");
  ["الشهر", "إجمالي البيض", "أيام الإنتاج", "الأسر المنتجة", "متوسط/يوم إنتاج", "التغير عن الشهر السابق", "نسبة الشهر من السنة"].forEach((h, i) => hdr(15, 1 + i, h));
  wsD.getRow(15).height = 32;
  for (let m = 1; m <= 12; m++) {
    const r = 15 + m; const bg = m % 2 === 0 ? GREY : undefined;
    const inM = "DATE(" + YEAR + "," + m + ",1)", endM = "MIN(EOMONTH(DATE(" + YEAR + "," + m + ",1),0)," + PT + ")";
    cell(r, 1, MONTHS_AR[m - 1], 1, { bg });
    cell(r, 2, F("SUMIFS(" + LR("F") + "," + LR("B") + ',">="&' + inM + "," + LR("B") + ',"<="&' + endM + ")"), 1, { bg });
    cell(r, 3, F("SUMPRODUCT((" + LR("B") + ">=" + inM + ")*(" + LR("B") + "<=" + endM + ")*(" + LR("M") + "=1))"), 1, { bg });
    cell(r, 4, F("SUMPRODUCT((" + FR("B") + '<>"")*(COUNTIFS(' + LR("D") + "," + FR("B") + "," + LR("B") + ',">="&' + inM + "," + LR("B") + ',"<="&' + endM + ")>0))"), 1, { bg });
    cell(r, 5, F('IF(C' + r + '=0,"—",B' + r + "/C" + r + ")"), 1, { fmt: "0.00", bg });
    const chg = m === 1 ? '"—"' : 'IF(B' + (r - 1) + '=0,"—",(B' + r + "-B" + (r - 1) + ")/B" + (r - 1) + ")";
    cell(r, 6, F('IF(DATE(' + YEAR + "," + m + ",1)>" + PT + ',"—",' + chg + ")"), 1, { fmt: "+0.0%;-0.0%;0.0%", bg });
    cell(r, 7, F("IF($B$28=0,0,B" + r + "/$B$28)"), 1, { fmt: "0.0%", bg });
    wsD.getRow(r).height = 18;
  }
  cell(28, 1, "إجمالي " + YEAR, 1, { bg: LAV2, bold: true, color: PURPLE });
  cell(28, 2, F("SUM(B16:B27)"), 1, { bg: LAV2, bold: true, color: PURPLE });
  cell(28, 3, F("SUM(C16:C27)"), 1, { bg: LAV2, bold: true, color: PURPLE });
  cell(28, 4, "", 1, { bg: LAV2 });
  cell(28, 5, F('IF(C28=0,"—",B28/C28)'), 1, { fmt: "0.00", bg: LAV2, bold: true, color: PURPLE });
  cell(28, 6, "", 1, { bg: LAV2 });
  cell(28, 7, F("SUM(G16:G27)"), 1, { fmt: "0%", bg: LAV2, bold: true, color: PURPLE });

  // Family table I-P
  section(14, 9, 16, "  إنتاج كل أسرة في الفترة مقابل السنة " + YEAR);
  hdr(15, 9, "الأسرة"); hdr(15, 10, "بيض الفترة", 2); hdr(15, 12, "بيض " + YEAR, 2); hdr(15, 14, "التصنيف", 3);
  for (let i = 0; i < famRows.length; i++) {
    const r = 16 + i, fr = FAM_FIRST + i, bg = i % 2 ? GREY : undefined;
    cell(r, 9, F('"م "&' + "'" + S_FAM + "'!B" + fr), 1, { bg, bold: true, color: PURPLE });
    cell(r, 10, F("'" + S_FAM + "'!G" + fr), 2, { bg });
    cell(r, 12, F("'" + S_FAM + "'!H" + fr), 2, { bg });
    cell(r, 14, F("'" + S_FAM + "'!P" + fr), 3, { bg });
  }
  const famEnd = 15 + famRows.length;
  wsD.addConditionalFormatting({ ref: "N16:P" + famEnd, rules: [
    { type: "expression", formulae: ['N16="ممتاز"'], style: { fill: solid(GREEN_L), font: font(10, true, GREEN_D) } } as any,
    { type: "expression", formulae: ['N16="متوسط"'], style: { fill: solid(YEL_L), font: font(10, true, YEL_D) } } as any,
    { type: "expression", formulae: ['N16="يحتاج متابعة"'], style: { fill: solid(RED_L), font: font(10, true, RED_D) } } as any,
  ] });

  // Top / follow-up
  const TOP0 = Math.max(30, famEnd + 2);
  section(TOP0, 1, 7, "  الأعلى إنتاجًا والأسر التي تحتاج متابعة في الفترة");
  ["#", "الأسرة", "بيض الفترة", "بيض " + YEAR, "معدل بيض/أنثى", "آخر إنتاج", "أيام التوقف"].forEach((h, i) => hdr(TOP0 + 1, 1 + i, h));
  wsD.getRow(TOP0 + 1).height = 30;
  const Q = "'" + S_FAM + "'!$Q$" + FAM_FIRST + ":$Q$" + FAM_LAST, Rk = "'" + S_FAM + "'!$R$" + FAM_FIRST + ":$R$" + FAM_LAST;
  const FB = "'" + S_FAM + "'!$B$" + FAM_FIRST + ":$B$" + FAM_LAST;
  const topN = Math.min(5, famRows.length);
  for (let k = 0; k < topN; k++) {
    const r = TOP0 + 2 + k;
    const pos = "MATCH(LARGE(" + Q + "," + (k + 1) + ")," + Q + ",0)";
    const bg = k < 3 ? GREEN_L : undefined;
    cell(r, 1, "الأعلى " + (k + 1), 1, { bg, bold: true });
    cell(r, 2, F('IFERROR("م "&INDEX(' + FB + "," + pos + '),"—")'), 1, { bg, bold: true, color: PURPLE });
    const cols: [string, number][] = [["G", 3], ["H", 4], ["K", 5], ["N", 6], ["O", 7]];
    cols.forEach(([src, col]) => {
      cell(r, col, F("IFERROR(INDEX('" + S_FAM + "'!$" + src + "$" + FAM_FIRST + ":$" + src + "$" + FAM_LAST + "," + pos + '),"—")'), 1, { fmt: col === 6 ? DATE_FMT : col === 5 ? "0.00" : undefined, bg });
    });
  }
  const FU0 = TOP0 + 2 + topN;
  wsD.mergeCells(FU0, 1, FU0, 7);
  wsD.getCell(FU0, 1).value = "أسر لم تنتج في الفترة (الأطول توقفًا أولًا)";
  wsD.getCell(FU0, 1).font = font(10, true, RED_D); wsD.getCell(FU0, 1).alignment = R as any;
  for (let k = 0; k < topN; k++) {
    const r = FU0 + 1 + k;
    const pos = "MATCH(LARGE(" + Rk + "," + (k + 1) + ")," + Rk + ",0)";
    cell(r, 1, "متابعة " + (k + 1), 1, { bg: RED_L, bold: true });
    cell(r, 2, F('IF(IFERROR(LARGE(' + Rk + "," + (k + 1) + '),-1)<0,"—","م "&INDEX(' + FB + "," + pos + "))"), 1, { bg: RED_L, bold: true, color: PURPLE });
    const cols: [string, number][] = [["G", 3], ["H", 4], ["D", 5], ["N", 6], ["O", 7]];
    cols.forEach(([src, col]) => {
      cell(r, col, F('IF($B' + r + '="—","—",INDEX(' + "'" + S_FAM + "'!$" + src + "$" + FAM_FIRST + ":$" + src + "$" + FAM_LAST + "," + pos + "))"), 1, { fmt: col === 6 ? DATE_FMT : undefined, bg: RED_L });
    });
  }

  // Monthly bars (in-cell, formula driven) beside the top lists
  const MB0 = TOP0;
  section(MB0, 9, 16, "  رسم بياني: إنتاج البيض الشهري " + YEAR);
  for (let m = 1; m <= 12; m++) {
    const r = MB0 + m;
    const mr = 15 + m;
    wsD.getCell(r, 9).value = MONTHS_AR[m - 1];
    wsD.getCell(r, 9).font = font(9.5, false, DARK); wsD.getCell(r, 9).alignment = R as any;
    wsD.mergeCells(r, 10, r, 15);
    wsD.getCell(r, 10).value = F('REPT("█",IF(MAX($B$16:$B$27)=0,0,ROUND(B' + mr + "/MAX($B$16:$B$27)*40,0)))");
    wsD.getCell(r, 10).font = font(9, false, ACCENT); wsD.getCell(r, 10).alignment = { horizontal: "left", vertical: "middle" } as any;
    wsD.getCell(r, 16).value = F("B" + mr);
    wsD.getCell(r, 16).font = font(9.5, true, PURPLE); wsD.getCell(r, 16).alignment = C as any;
    wsD.getRow(r).height = 16;
  }

  // Notes
  const NO = Math.max(FU0 + topN + 2, MB0 + 14);
  section(NO, 1, 16, "  ملاحظات تحليلية للإدارة");
  const obs: any[] = [
    F('"• إنتاج الفترة "&' + DY + "!D" + DY_TOT + '&" بيضة خلال "&COUNTIF(' + DY + "!D" + DAY_FIRST + ":D" + DAY_LAST + ',">0")&" يوم إنتاج من "&(' + PT + "-" + PF + '+1)&" يومًا، بمتوسط "&TEXT(IFERROR(' + DY + "!D" + DY_TOT + "/(" + PT + "-" + PF + '+1),0),"0.00")&" بيضة يوميًا."'),
    F('"• "&' + "'" + S_FAM + "'!N" + FT + '&" من "&COUNTA(' + FR("B") + ')&" أسرة، و"&COUNTIF(' + FR("P") + ',"يحتاج متابعة")&" أسرة تحتاج متابعة لأنها لم تنتج في الفترة."'),
    F('"• المنقول للمعمل "&' + DY + "!H" + DY_TOT + '&" بيضة، والمتبقي بانتظار النقل "&' + DY + "!I" + DY_TOT + '&" بيضة."'),
    "• حالة النقل محسوبة من سجل النقل الفعلي للمعمل (حركات نقل المزرعة)، وليس من شحنات «بانتظار الاستلام» التي ينشئها النظام تلقائيًا عند تسجيل الإنتاج.",
    "• ورقة «مصفوفة الملاعب» تعرض إنتاج كل يوم لكل ملعب، وورقة «أداء الأسر» تقارن أيام التوقف بحد التوقف المعتمد (" + idle + " يومًا).",
  ];
  obs.forEach((t, i) => {
    const r = NO + 1 + i;
    wsD.mergeCells(r, 1, r, NC);
    const c = wsD.getCell(r, 1); c.value = t; c.font = font(10); c.alignment = R as any;
    wsD.getRow(r).height = 19;
    for (let cc = 1; cc <= NC; cc++) wsD.getCell(r, cc).fill = solid("FFFBF8FD");
  });
  wsD.pageSetup.printArea = "A1:P" + (NO + obs.length + 1);

  return wb;
}

export function breederExportFileName(from?: string, to?: string) {
  return "تقرير_إنتاج_بيض_مزرعة_الأمهات_" + (from || "بداية") + "_" + (to || "نهاية") + ".xlsx";
}

/** Builds and downloads the workbook in the browser. */
export async function exportBreederFarmExcel(input: BreederExportInput): Promise<void> {
  const wb = await buildBreederFarmWorkbook(input);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf as any], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const period = resolvePeriod(
    (input.filters?.family && input.filters.family !== "all" ? (input.eggs || []).filter((e) => e.family_id === input.filters!.family) : input.eggs) || [],
    input.filters || {}, input.exportedAt || new Date(),
  );
  a.href = url;
  a.download = breederExportFileName(period.from, period.to);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
