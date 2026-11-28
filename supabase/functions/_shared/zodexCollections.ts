// Pure helpers for sync-zodex-collections (no Deno/Supabase imports: unit-testable).
import { amountMatchesZodex, isCancelledStatus, parseZodexDate } from "./zodexSync.ts";

export const SHIPPER_NAME = "نعام العاصمة";
export const STATUS_DELIVERED = "تسليم ناجح";

export interface CollectionRow {
  bill_no: string;
  status: string;
  invoice_no: string | null;
  cod: number;
  created_at: string | null;
  updated_at: string | null;
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

function normalizeBillNo(s: string | null | undefined): string {
  return String(s || "").trim().toUpperCase().replace(/\s+/g, "");
}

const KNOWN_STATUS = /^(تسليم ناجح|قيد التوصيل|تم الارتجاع للراسل|طلب بيك أب|تم الاستلام في المخزن.*)$/;

/** Parse the shippings.php table into rows (regex scan: the DOM parser blows the CPU budget). */
export function parseCollectionRows(html: string): CollectionRow[] {
  const rows: CollectionRow[] = [];
  const seen = new Set<string>();
  for (const chunk of html.split(/<tr[\s>]/i)) {
    if (!/ZX\d+/.test(chunk)) continue;
    const cells: string[] = [];
    const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let m: RegExpExecArray | null;
    while ((m = tdRe.exec(chunk)) !== null) {
      cells.push(stripTags(m[1]));
      if (cells.length > 45) break;
    }
    if (!cells.length) continue;

    let bill = "";
    for (const c of cells) {
      const bm = c.match(/ZX\d+/);
      if (bm) { bill = normalizeBillNo(bm[0]); break; }
    }
    if (!bill || seen.has(bill)) continue;
    seen.add(bill);

    // Exact status wording only (free-text notes such as «تسليم الاحد…» never match).
    const status = cells.find((c) => KNOWN_STATUS.test(c)) || "";

    // Closed supply invoice: «نعام العاصمة-108668» (the cell repeats the token twice).
    let invoiceNo: string | null = null;
    for (const c of cells) {
      const im = c.match(new RegExp(`${SHIPPER_NAME}-(\\d{4,7})(?:\\s|$)`));
      if (im) { invoiceNo = im[1]; break; }
    }

    // COD = the largest plain number cell (same heuristic as sync-zodex-shipments).
    let cod = 0;
    for (const c of cells) {
      if (/^\d{2,7}(\.\d+)?$/.test(c)) {
        const n = parseFloat(c);
        if (n > cod) cod = n;
      }
    }

    const dates: string[] = [];
    for (const c of cells) {
      const iso = parseZodexDate(c);
      if (iso) dates.push(iso);
    }
    let updatedAt: string | null = null;
    for (const d of dates) {
      if (!updatedAt || new Date(d).getTime() > new Date(updatedAt).getTime()) updatedAt = d;
    }
    rows.push({
      bill_no: bill,
      status,
      invoice_no: invoiceNo,
      cod,
      created_at: dates.length ? dates[0] : null,
      updated_at: updatedAt,
    });
  }
  return rows;
}

export type OrderForCollection = {
  id: string;
  status: string | null;
  collection_status: string | null;
  total: number | null;
  total_at_delivery?: number | null;
  delivered_at: string | null;
  /** 'manual' = waybill set by hand (م. آلاء). The DB trigger lock_manual_waybill silently
   *  discards Zodex-sync changes on those orders, so we skip them instead of fighting it. */
  shipping_bill_source?: string | null;
};

export type Decision =
  | { action: "mark"; patch: Record<string, unknown>; flips_delivered: boolean }
  | { action: "skip"; reason: "cancelled" | "already_collected" | "amount_mismatch" | "order_returned" | "manual_waybill" };

/**
 * What to do with one delivered+invoiced Zodex row and the order linked to its waybill.
 * Mirrors the patch the old deliveries sync and the sheet upload apply.
 */
export function decideCollection(
  row: Pick<CollectionRow, "cod" | "created_at">,
  order: OrderForCollection,
  nowIso: string,
): Decision {
  if (isCancelledStatus(order.status)) return { action: "skip", reason: "cancelled" };
  if (order.collection_status === "collected") return { action: "skip", reason: "already_collected" };
  if (order.status === "returned") return { action: "skip", reason: "order_returned" };
  if (order.shipping_bill_source === "manual") return { action: "skip", reason: "manual_waybill" };
  // The COD on the waybill must agree with our order (exact ±tolerance, or total + 110 shipping).
  const okAmount = amountMatchesZodex(Number(order.total || 0), row.cod).ok ||
    (order.total_at_delivery != null && amountMatchesZodex(Number(order.total_at_delivery), row.cod).ok);
  if (!okAmount) return { action: "skip", reason: "amount_mismatch" };

  const patch: Record<string, unknown> = {
    collection_status: "collected",
    zodex_synced_at: nowIso,
  };
  let flips = false;
  if (order.status !== "delivered") {
    patch.status = "delivered";
    patch.total_at_delivery = row.cod;
    if (!order.delivered_at) patch.delivered_at = row.created_at || nowIso;
    flips = true;
  }
  return { action: "mark", patch, flips_delivered: flips };
}

