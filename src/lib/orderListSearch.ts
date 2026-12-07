/** Quiet period before the orders page runs `search_orders` while the user types. */
export const ORDER_SEARCH_DEBOUNCE_MS = 350;

/**
 * True only for the newest in-flight orders fetch.
 * An older response must not replace the list or show an error after a newer
 * query has already started (typing, Enter, or clearing the box).
 */
export function isLatestOrderSearch(seq: number, latestSeq: number): boolean {
  return seq === latestSeq;
}
