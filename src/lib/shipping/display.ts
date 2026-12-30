/** Display helpers for the Zodex-style shipping screens. Quantities stay decimal. */

export function cairoDay(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

export function cairoStamp(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo" });
}

/** Keep 0.25 / 0.50 / 1.50. Never round a kilogram quantity to an integer. */
export function formatKgQty(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const fixed = (Math.round(n * 1000) / 1000).toFixed(3).replace(/\.?0+$/, "");
  return fixed;
}

export function formatOrderItemLine(item: {
  quantity?: number | null;
  product_name?: string | null;
  is_gift?: boolean | null;
}): string {
  const qty = formatKgQty(item.quantity);
  const name = String(item.product_name ?? "").trim();
  const gift = item.is_gift ? " (هدية)" : "";
  return [qty, name].filter(Boolean).join(" ") + gift;
}

export function productTextFromItems(
  items: Array<{ quantity?: number | null; product_name?: string | null; is_gift?: boolean | null; offer_name?: string | null }>,
  fallback?: string | null,
): string {
  if (!items.length) return String(fallback ?? "").trim();
  const offers = [...new Set(items.map((item) => String(item.offer_name ?? "").trim()).filter(Boolean))];
  const lines = items.map(formatOrderItemLine).filter(Boolean);
  const body = lines.join("، ");
  return offers.length ? `${offers.join(" + ")}: ${body}` : body;
}

export function prepaidOf(order: {
  deposit_amount?: number | null;
  vodafone_cash_amount?: number | null;
  instapay_amount?: number | null;
  bank_transfer_amount?: number | null;
  other_amount?: number | null;
}): number {
  return [order.deposit_amount, order.vodafone_cash_amount, order.instapay_amount, order.bank_transfer_amount, order.other_amount]
    .reduce((sum, value) => sum + (Number(value) || 0), 0);
}
