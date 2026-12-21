/**
 * «فائتة من مين؟» لمكالمات الخط الساخن الواردة الفائتة — عرض فقط، من بيانات مخزَّنة أصلاً.
 * 1) محاولات التحويل المحفوظة في cm_calls.switch_attempts (من Switched.csv): كل مودريتور رُنّت عليه المكالمة ولم يقبلها
 *    (MISSED / BUSY / REJECTED) ← «فائتة من: …».
 * 2) لو لا توجد محاولات محفوظة (انقطعت في القائمة الصوتية، أو حُوِّلت ولم يسجّل البوابة أي رنّة):
 *    المودريتور صاحبة الشيفت وقت المكالمة من cm_shift_assignments ← «حسب الشيفت (تقديري): …».
 * 3) لا أحد على الشيفت في ذلك الوقت ← «خارج الدوام». لا جدول شيفت لذلك اليوم ← «لا يوجد جدول شيفت».
 */
export interface SwitchAttemptStored { username?: string | null; switch_time?: string | null; switching_status?: string | null }
export interface HotlineUsernameMap { username: string; moderator_id: string | null }
export interface ShiftAssignment { work_date: string; starts_at: string; ends_at: string; moderator_id: string | null }

export type MissedAttribution =
  | { kind: "rung"; names: string[]; statuses: string[] }
  | { kind: "shift"; names: string[] }
  | { kind: "off_hours" }
  | { kind: "no_schedule" };

const cairoParts = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return { date: [p.year, p.month, p.day].join("-"), time: [String(Number(p.hour) % 24).padStart(2, "0"), p.minute, p.second].join(":") };
};
const prevDay = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
const hhmmss = (t: string) => (t.length === 5 ? t + ":00" : t.slice(0, 8));

/** الشيفتات التي تغطي لحظة المكالمة (تشمل الشيفت الليلي الممتد بعد منتصف الليل من اليوم السابق). */
export function shiftsAt(startedAt: string, shifts: ShiftAssignment[]): { dayHasSchedule: boolean; moderatorIds: string[] } {
  const { date, time } = cairoParts(startedAt);
  const prev = prevDay(date);
  const dayHasSchedule = shifts.some((s) => s.work_date === date || (s.work_date === prev && hhmmss(s.ends_at) <= hhmmss(s.starts_at)));
  const ids: string[] = [];
  for (const s of shifts) {
    if (!s.moderator_id) continue;
    const a = hhmmss(s.starts_at), b = hhmmss(s.ends_at);
    const overnight = b <= a;
    const hit = s.work_date === date
      ? (overnight ? time >= a : time >= a && time < b)
      : overnight && s.work_date === prev && time < b;
    if (hit && !ids.includes(s.moderator_id)) ids.push(s.moderator_id);
  }
  return { dayHasSchedule, moderatorIds: ids };
}

/** ترتيب المحاولات بوقت التحويل (كما يفعل الخادم)، مع الحفاظ على ترتيب الملف عند التساوي. */
const ordered = (att: SwitchAttemptStored[]) =>
  att.map((a, i) => ({ a, i })).sort((x, y) => {
    const tx = x.a.switch_time ?? "", ty = y.a.switch_time ?? "";
    return tx === ty ? x.i - y.i : tx < ty ? -1 : 1;
  }).map((x) => x.a);

export function attributeMissedCall(
  call: { started_at: string; switch_attempts?: SwitchAttemptStored[] | null },
  usernames: HotlineUsernameMap[],
  moderatorNames: Record<string, string>,
  shifts: ShiftAssignment[] | null,
): MissedAttribution {
  const map = new Map(usernames.map((u) => [u.username.trim().toLowerCase(), u.moderator_id]));
  const names: string[] = []; const statuses: string[] = [];
  for (const a of ordered(call.switch_attempts ?? [])) {
    const st = (a.switching_status ?? "").trim().toUpperCase();
    if (st === "ACCEPTED") continue;
    const uname = (a.username ?? "").trim().toLowerCase();
    if (!uname) continue;
    const mid = map.get(uname);
    const name = (mid && moderatorNames[mid]) || uname;
    if (!names.includes(name)) { names.push(name); statuses.push(st); }
  }
  if (names.length) return { kind: "rung", names, statuses };
  if (shifts === null) return { kind: "no_schedule" };
  const s = shiftsAt(call.started_at, shifts);
  if (s.moderatorIds.length) return { kind: "shift", names: s.moderatorIds.map((id) => moderatorNames[id] ?? "—") };
  return s.dayHasSchedule ? { kind: "off_hours" } : { kind: "no_schedule" };
}

export function missedAttributionText(a: MissedAttribution): string {
  switch (a.kind) {
    case "rung": return "فائتة من: " + a.names.join("، ");
    case "shift": return "حسب الشيفت (تقديري): " + a.names.join("، ");
    case "off_hours": return "خارج الدوام";
    default: return "لا يوجد جدول شيفت";
  }
}
