/** تحويل JSON بوابة 010hotline إلى صفوف cm_import_hotline_cdr (نفس شكل toCdrPayload في csvImport). */

export interface SwitchAttempt {
  username: string;
  switch_time?: string;
  switching_status: string;
  call_status?: string;
  answer_time?: string;
  end_time?: string;
}

export interface HotlineCdrPayload {
  cdr_id: string;
  a_number: string;
  b_number: string;
  start_time: string;
  call_direction: string;
  attempts: SwitchAttempt[];
  call_record?: string;
  end_time?: string;
  call_result?: string;
  call_duration?: string;
}

export interface MappedHotlineCdr {
  rows: HotlineCdrPayload[];
  recordings: Array<{ cdrId: string; startTime: string; expired: boolean }>;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** يحوّل وقت البوابة إلى صيغة يقبلها cm_cdr_ts: DD-MM-YYYY HH:MM:SS أو ISO بإزاحة. */
export function toCdrTimestamp(raw: unknown): string | null {
  const v = String(raw ?? "").trim();
  if (!v || v === "---") return null;
  if (/^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/.test(v)) return v;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$/.test(v)) return v;
  const ymd = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]} ${ymd[4]}:${ymd[5]}:${ymd[6] ?? "00"}`;
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if (dmy) return `${dmy[1]}-${dmy[2]}-${dmy[3]} ${dmy[4]}:${dmy[5]}:${dmy[6] ?? "00"}`;
  return null;
}

export function asRecordList(payload: unknown): Record<string, unknown>[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  if (typeof payload !== "object") return [];
  const o = payload as Record<string, unknown>;
  const nested = o.ivrList ?? (o.ivrCustomEntityObject as Record<string, unknown> | undefined)?.ivrList
    ?? o.ivrCustomEntityObject ?? o.data;
  if (Array.isArray(nested)) return nested.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  if (nested && typeof nested === "object") {
    return Object.values(nested as Record<string, unknown>).filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  }
  return [];
}

const str = (v: unknown) => String(v ?? "").trim();
const truthyFlag = (v: unknown) => {
  const s = str(v).toLowerCase();
  return s === "true" || s === "1" || s === "yes";
};

/** تسجيل متاح في البوابة: محوَّلة + ANSWERED_BY_AGENT (نفس شرط زر التشغيل في الواجهة). */
export function portalHasDownloadableRecording(row: Record<string, unknown>): boolean {
  const result = str(row.callResult ?? row.call_result).toUpperCase();
  return truthyFlag(row.isSwitched ?? row.is_switched) && result === "ANSWERED_BY_AGENT";
}

/** انتهاء التسجيل: 5 أيام من بداية يوم startTime (توقيت البوابة المحلي) — مطابق isExpiredWithStartOfDay. */
export function isPortalRecordingExpired(startTime: string, now = new Date()): boolean {
  const ts = toCdrTimestamp(startTime);
  if (!ts) return true;
  const m = /^(\d{2})-(\d{2})-(\d{4}) /.exec(ts);
  if (!m) {
    const t = Date.parse(ts);
    if (!Number.isFinite(t)) return true;
    return now.getTime() - t >= 5 * 86400000;
  }
  const startDay = Date.UTC(+m[3], +m[2] - 1, +m[1]);
  const cairo = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now);
  const [y, mo, d] = cairo.split("-").map(Number);
  const today = Date.UTC(y, mo - 1, d);
  const cutoff = today - 5 * 86400000;
  return startDay <= cutoff;
}

function mapAttempt(raw: Record<string, unknown>): SwitchAttempt | null {
  const username = str(raw.username ?? raw.userName ?? raw.Username);
  const switching = str(raw.switchingStatus ?? raw.switching_status ?? raw.SwitchingStatus).toUpperCase();
  if (!username && !switching) return null;
  const a: SwitchAttempt = { username, switching_status: switching || "MISSED" };
  const opt: Record<string, string | undefined> = {
    switch_time: toCdrTimestamp(raw.switchTime ?? raw.switch_time) ?? (str(raw.switchTime ?? raw.switch_time) || undefined),
    call_status: str(raw.callStatus ?? raw.call_status) || undefined,
    answer_time: toCdrTimestamp(raw.answerTime ?? raw.answer_time) ?? (str(raw.answerTime ?? raw.answer_time) || undefined),
    end_time: toCdrTimestamp(raw.endTime ?? raw.end_time) ?? (str(raw.endTime ?? raw.end_time) || undefined),
  };
  for (const [k, v] of Object.entries(opt)) if (v && v !== "---") (a as unknown as Record<string, string>)[k] = v;
  return a;
}

export function mapHotlineCdrJson(cdrPayload: unknown, switchPayload?: unknown): MappedHotlineCdr {
  const cdrs = asRecordList(cdrPayload);
  const switches = asRecordList(switchPayload);
  const byId = new Map<string, SwitchAttempt[]>();
  for (const s of switches) {
    const id = str(s.cdrId ?? s.cdr_id);
    if (!id) continue;
    const att = mapAttempt(s);
    if (!att) continue;
    const list = byId.get(id) ?? [];
    list.push(att);
    byId.set(id, list);
  }
  for (const list of byId.values()) {
    list.sort((x, y) => (x.switch_time ?? "").localeCompare(y.switch_time ?? ""));
  }

  const rows: HotlineCdrPayload[] = [];
  const recordings: MappedHotlineCdr["recordings"] = [];
  const seen = new Set<string>();

  for (const e of cdrs) {
    const cdr_id = str(e.cdrId ?? e.cdr_id);
    if (!cdr_id || seen.has(cdr_id)) continue;
    const start_time = toCdrTimestamp(e.startTime ?? e.start_time);
    const call_direction = str(e.callDirection ?? e.call_direction).toUpperCase();
    if (!start_time || (call_direction !== "INBOUND" && call_direction !== "OUTBOUND")) continue;
    seen.add(cdr_id);

    const a_number = str(e.a ?? e.aNumber ?? e.a_number);
    const b_number = str(e.b ?? e.bNumber ?? e.b_number);
    const row: HotlineCdrPayload = {
      cdr_id,
      a_number,
      b_number,
      start_time,
      call_direction,
      attempts: byId.get(cdr_id) ?? [],
    };
    const end_time = toCdrTimestamp(e.endTime ?? e.end_time);
    const call_result = str(e.callResult ?? e.call_result).toUpperCase();
    const call_duration = str(e.callDuration ?? e.call_duration);
    const downloadable = portalHasDownloadableRecording(e);
    const call_record = downloadable ? cdr_id : str(e.callRecord ?? e.call_record);
    if (end_time) row.end_time = end_time;
    if (call_result) row.call_result = call_result;
    if (call_duration) row.call_duration = call_duration;
    if (call_record && call_record !== "---") row.call_record = call_record;
    rows.push(row);

    if (downloadable) {
      const expired = e.isExpired === true || e.isExpired === "true" || isPortalRecordingExpired(start_time);
      recordings.push({ cdrId: cdr_id, startTime: start_time, expired });
    }
  }

  return { rows, recordings };
}

export function cairoYmd(d = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const v = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${v("year")}-${v("month")}-${v("day")}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysInclusive(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  return Math.round((b - a) / 86400000) + 1;
}

/** افتراضي: آخر 3 أيام حتى اليوم بتوقيت القاهرة، بحد أقصى 5 أيام شاملة. */
export function resolvePullRange(fromDate?: string, toDate?: string, now = new Date()): { fromDate: string; toDate: string } {
  const today = cairoYmd(now);
  let to = /^\d{4}-\d{2}-\d{2}$/.test(toDate || "") ? toDate! : today;
  let from = /^\d{4}-\d{2}-\d{2}$/.test(fromDate || "") ? fromDate! : addDaysYmd(to, -2);
  if (from > to) [from, to] = [to, from];
  if (to > today) to = today;
  if (from > today) from = today;
  const span = daysInclusive(from, to);
  if (!Number.isFinite(span) || span > 5) from = addDaysYmd(to, -4);
  return { fromDate: from, toDate: to };
}

export function portalRangeBounds(fromDate: string, toDate: string): { from: string; to: string } {
  return { from: `${fromDate} 00:00:00`, to: `${toDate} 23:59:59` };
}
