/**
 * Links that open the Orders page (/orders) already searched for one order, so the page shows that order's card
 * (search_orders runs across all months). Used by the Zodex «تسليم قيد المراجعة» cards.
 */

/** Order number as stored: ORD-YYYYMMDD-NNNNNN (digits only after the prefix). Anything else is rejected. */
const ORDER_NUMBER_RE = /^ORD-\d{8}-\d{4,10}$/i;

/** Trim + Arabic/Persian digits → Latin. Returns the canonical order number or null. */
export function normalizeOrderNumberParam(raw: string | null | undefined): string | null {
  const v = String(raw ?? "")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim()
    .toUpperCase();
  return ORDER_NUMBER_RE.test(v) ? v : null;
}

/** Read ?q= from a location search string ("?q=ORD-..."). Null when missing or not an order number. */
export function readOrdersQueryParam(search: string | URLSearchParams | null | undefined): string | null {
  if (search == null) return null;
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  return normalizeOrderNumberParam(params.get("q"));
}

/** /orders?q=ORD-... for a known order number; plain /orders when the number is unusable. */
export function ordersPageHref(orderNumber: string | null | undefined): string {
  const n = normalizeOrderNumberParam(orderNumber);
  return n ? "/orders?q=" + encodeURIComponent(n) : "/orders";
}
