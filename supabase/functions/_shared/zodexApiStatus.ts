// Pure helpers for the Zodex API shadow sync (READ-ONLY). No Deno / network globals at import time.
export const ZODEX_API_BASE = "https://zodex-eg.com/api/shipment.php";

/** Only these Zodex API actions may ever be called. addBulkShipments & friends are deliberately absent. */
export const READ_ACTIONS = ["getAllSectors", "getCurrentStatus", "statusHistory", "getDeliveryCost", "getAllDeliveryCost"] as const;
export type ReadAction = (typeof READ_ACTIONS)[number];

export function assertReadAction(action: string): asserts action is ReadAction {
  if (!(READ_ACTIONS as readonly string[]).includes(action)) {
    throw new Error("Zodex action not allowed (read-only): " + action);
  }
}

export const MAX_WAYBILLS_PER_CALL = 50;
export const MAX_CALLS_PER_MINUTE = 10;

/** Zodex answers HTTP 401 {"error":"Limit exceeded"} when calls come too fast. Not an auth failure: stop the run, retry next tick. */
export class ZodexRateLimitError extends Error {
  constructor(message = "Zodex API rate limit (Limit exceeded)") { super(message); this.name = "ZodexRateLimitError"; }
}

export class ZodexAuthError extends Error {
  constructor(message = "Zodex API authentication failed (401)") { super(message); this.name = "ZodexAuthError"; }
}

/** Arabic status text → normalised key (strips diacritics/tatweel, folds letters, drops a leading «تم»). */
export function normalizeStatusText(s: string | null | undefined): string {
  let t = String(s ?? "")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
  t = t.replace(/^تم\s+/, "");
  return t;
}

/** Official Zodex status list (docs, 2026-12-09). More codes exist; unknown text maps to null and is stored for review. */
export const ZODEX_STATUS_NAMES: Record<number, string> = {
  1: "طلب بيك أب",
  2: "تم استلام البيك أب",
  3: "تم الاستلام في المخزن",
  4: "قيد التوصيل",
  5: "تسليم ناجح",
  6: "مؤجلة",
  7: "ارتجاع للمخزن",
  8: "تقفيل المرتجع",
  13: "فشل التسليم",
  14: "ارتجاع للراسل",
  18: "تسليم جزئي",
  19: "تهرب",
  20: "رفض ودفع الشحن",
  21: "مرتجع جزئي",
  25: "رفض ورفض الدفع",
  27: "في الطريق للتاجر",
  100: "معلقة",
};

const CODE_BY_NORM = new Map<string, number>(
  Object.entries(ZODEX_STATUS_NAMES).map(([code, name]) => [normalizeStatusText(name), Number(code)]),
);
// English names seen in live API responses (extend as more are observed).
const CODE_BY_EN = new Map<string, number>([
  ["success delivery", 5],
  ["returned to shipper", 14],
]);

export function mapStatusCode(ar: string | null | undefined, en?: string | null): number | null {
  const byAr = CODE_BY_NORM.get(normalizeStatusText(ar));
  if (byAr != null) return byAr;
  const byEn = CODE_BY_EN.get(String(en ?? "").trim().toLowerCase());
  return byEn ?? null;
}

/** Accepts the documented {response:[...]} wrapper AND the bare array the live API returns. */
export function unwrapResponse(payload: unknown): any[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    const r = (payload as Record<string, unknown>).response;
    if (Array.isArray(r)) return r;
    if (r && typeof r === "object") return [r];
  }
  return [];
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Zodex dates are Africa/Cairo local time "YYYY-MM-DD HH:MM:SS"; "0000-00-00 00:00:00" means none. Returns UTC ISO or null. */
export function parseCairoDate(s: string | null | undefined): string | null {
  const m = String(s ?? "").match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m || m[1] === "0000") return null;
  const [y, mo, d, h, mi, se] = m.slice(1).map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, se);
  // Find the Cairo UTC offset at that instant via Intl (handles Egypt DST).
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(asUtc)).map((p) => [p.type, p.value]));
  const cairoAsUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offset = cairoAsUtc - asUtc;
  const t = asUtc - offset;
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** Sliding-window limiter: at most maxPerMinute calls per rolling 60 s and at least minGapMs between calls. */
export class RateLimiter {
  private stamps: number[] = [];
  constructor(
    private readonly maxPerMinute = MAX_CALLS_PER_MINUTE,
    private readonly minGapMs = Math.ceil(60000 / MAX_CALLS_PER_MINUTE),
    private readonly now: () => number = () => Date.now(),
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}
  async wait(): Promise<void> {
    for (;;) {
      const t = this.now();
      this.stamps = this.stamps.filter((x) => t - x < 60000);
      const last = this.stamps[this.stamps.length - 1];
      const gapWait = last != null ? Math.max(0, this.minGapMs - (t - last)) : 0;
      const winWait = this.stamps.length >= this.maxPerMinute ? Math.max(0, 60000 - (t - this.stamps[0])) : 0;
      const w = Math.max(gapWait, winWait);
      if (w <= 0) break;
      await this.sleep(w);
    }
    this.stamps.push(this.now());
  }
}

export interface ZodexCreds { user: string; password: string }

/**
 * One Zodex API call (POST JSON {user,password,...extra}). Read actions only.
 * 401 / "User Not Found" → ZodexAuthError, NEVER retried. Network errors and 5xx retry (max 2 retries).
 */
export async function zodexCall(
  action: string,
  extra: Record<string, unknown>,
  creds: ZodexCreds,
  limiter: RateLimiter,
  fetchImpl: typeof fetch = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<any[]> {
  assertReadAction(action);
  const url = ZODEX_API_BASE + "?action=" + encodeURIComponent(action);
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    await limiter.wait();
    try {
      const res = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "coceg-zodex-api-shadow/1" },
        body: JSON.stringify({ user: creds.user, password: creds.password, ...extra }),
      });
      const text = await res.text();
      if (/limit exceeded/i.test(text)) throw new ZodexRateLimitError();
      if (res.status === 401 || /^\s*"?User Not Found"?\s*$/i.test(text)) throw new ZodexAuthError();
      if (res.status >= 500) throw new Error("Zodex HTTP " + res.status);
      if (!res.ok) throw new Error("Zodex HTTP " + res.status);
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { throw new Error("Zodex returned non-JSON (" + text.length + " bytes)"); }
      return unwrapResponse(parsed);
    } catch (e) {
      if (e instanceof ZodexAuthError || e instanceof ZodexRateLimitError) throw e;
      lastErr = e;
      if (attempt < 2) await sleep(attempt === 0 ? 3000 : 9000);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
