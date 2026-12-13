import { canAutoReload } from "@/lib/updateChecker";

/** cocgo auto-update helpers: never reload while the courier is typing or a request is in flight. */

let inflight = 0;
export const cocgoInflight = () => inflight;

/** Wrap an API object so every call is counted while its promise is pending. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function trackBusy<T extends Record<string, (...args: any[]) => any>>(api: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, fn] of Object.entries(api)) {
    out[k] = (...args: unknown[]) => {
      inflight++;
      let p: unknown;
      try { p = fn(...args); } catch (e) { inflight--; throw e; }
      const done = () => { inflight--; };
      Promise.resolve(p).then(done, done);
      return p;
    };
  }
  return out as T;
}

const TEXT_TYPES = new Set(["text", "number", "tel", "password", "search", "email", "url", ""]);

/** Safe moment to reload: no request in flight, nothing typed, no open dialog. */
export function isCocgoIdle(doc: Document = document): boolean {
  if (inflight > 0) return false;
  const active = doc.activeElement;
  if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return false;
  for (const el of Array.from(doc.querySelectorAll("input, textarea"))) {
    if (el instanceof HTMLInputElement) {
      if (!TEXT_TYPES.has(el.type)) continue;
      if (el.value.trim() !== "") return false;
    } else if (el instanceof HTMLTextAreaElement && el.value.trim() !== "") return false;
  }
  return canAutoReload();
}

export const UPDATE_RELOAD_KEY = "cocgo-update-reload-at";
export const UPDATE_RELOAD_GUARD_MS = 90_000;

/** Loop guard: after an automatic reload, wait at least 90 s before another one (CDN lag etc.). */
export function mayAutoReload(now: number, lastRaw: string | null, guardMs = UPDATE_RELOAD_GUARD_MS): boolean {
  const last = Number(lastRaw);
  if (!lastRaw || !Number.isFinite(last) || last > now) return true;
  return now - last >= guardMs;
}

/** Plain reload on purpose: index.html is never cached (see vercel.json) and the service worker skips navigations, so no cache wipe / SW unregister (that raced with token refresh). */
export function applyCocgoUpdate(): void {
  try { sessionStorage.setItem(UPDATE_RELOAD_KEY, String(Date.now())); } catch { /* ignore */ }
  window.location.reload();
}
