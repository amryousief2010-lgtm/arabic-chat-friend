/** Quiet period before the orders page runs `search_orders` while the user types. */
export const ORDER_SEARCH_DEBOUNCE_MS = 350;

/** `search_orders` is expensive on 1–2 character prefixes; wait until the query is specific. */
export const ORDER_SEARCH_MIN_CHARS = 3;

/** Shown under the orders search box while the user has typed 1–2 characters. */
export const ORDER_SEARCH_MIN_CHARS_HINT = "اكتب 3 حروف على الأقل للبحث";

export function trimmedOrderSearch(raw: string): string {
  return raw.trim();
}

/** Empty restores the default list. 1–2 characters must not hit `search_orders`. */
export function isRunnableOrderSearch(raw: string): boolean {
  return trimmedOrderSearch(raw).length >= ORDER_SEARCH_MIN_CHARS;
}

export function isIncompleteOrderSearch(raw: string): boolean {
  const length = trimmedOrderSearch(raw).length;
  return length > 0 && length < ORDER_SEARCH_MIN_CHARS;
}

/**
 * True only for the newest in-flight orders fetch.
 * An older response must not replace the list or show an error after a newer
 * query has already started (typing, Enter, or clearing the box).
 */
export function isLatestOrderSearch(seq: number, latestSeq: number): boolean {
  return seq === latestSeq;
}

/** AbortController / Supabase abortSignal cancellations are expected while typing. */
export function isAbortedOrderSearchError(error: unknown): boolean {
  if (error == null) return false;
  if (typeof error === "string") {
    return /abort/i.test(error);
  }
  if (typeof error !== "object") return false;
  const err = error as { name?: unknown; message?: unknown; hint?: unknown; code?: unknown };
  if (err.name === "AbortError" || err.code === "ABORT_ERR" || err.code === "20") return true;
  const text = `${err.message ?? ""} ${err.hint ?? ""}`;
  return /abort/i.test(text);
}

/** Cancel the previous in-flight `search_orders` call and return a fresh controller. */
export function replaceOrderSearchAbort(
  current: AbortController | null,
): AbortController {
  current?.abort();
  return new AbortController();
}
