/**
 * Shared bits of the Zodex «تسليم قيد المراجعة» review: used by the Zodex review tab and by the Orders page
 * (filter «محتاج مراجعة تسليم» + the review panel on each order card). One source of truth for labels, roles and the RPC.
 */
import { supabase } from "@/integrations/supabase/client";

export interface ZodexReviewRow {
  id: string;
  kind: "delivery" | "sync_conflict" | "order_edit";
  order_id: string | null;
  bill_no: string | null;
  status: "pending" | "confirmed";
  reasons: string[];
  order_number: string | null;
  customer_name: string | null;
  moderator_name: string | null;
  original_amount: number | null;
  delivered_amount: number | null;
  original_items: string | null;
  delivered_items: string | null;
  zodex_status_ar: string | null;
  created_at: string;
  confirmed_at: string | null;
}

/** coc order state shown on the review so the reviewer sees at a glance whether it was already handled. */
export interface ZodexReviewOrderState { status: string | null; collection_status: string | null }

/** Same as the RLS policy zdr_read_roles on public.zodex_delivery_reviews (who can SEE reviews). */
export const ZODEX_REVIEW_READ_ROLES = [
  "general_manager", "executive_manager", "sales_manager", "marketing_sales_manager", "warehouse_supervisor", "accountant",
] as const;
/** Same as the check inside the RPC confirm_zodex_delivery_review (who can CONFIRM). */
export const ZODEX_REVIEW_CONFIRM_ROLES = [
  "general_manager", "executive_manager", "sales_manager", "marketing_sales_manager",
] as const;

export const hasAnyRoleOf = (roles: readonly string[] | null | undefined, allowed: readonly string[]): boolean =>
  !!roles && roles.some((r) => allowed.includes(r));

export const REASON_AR: Record<string, string> = {
  partial_delivery: "تسليم جزئي على زودكس",
  partial_return: "مرتجع جزئي على زودكس",
  amount_unknown: "مبلغ التحصيل مش متاح من زودكس",
  amount_differs: "المبلغ المحصّل مختلف",
  cod_changed_by_zodex: "زودكس غيّر مبلغ التحصيل",
  replacement_or_partial_service: "استبدال / جزئي",
  order_total_missing: "إجمالي الأوردر غير مسجل",
  coc_cancelled_but_zodex_delivered: "ملغي في coc ومُسلَّم في زودكس",
  manual_waybill: "بوليصة يدوي",
  items_changed_after_send: "الأصناف اتعدلت بعد إرسال البوليصة",
  recipient_changed_after_send: "بيانات المستلم اتعدلت بعد إرسال البوليصة",
};
export const reasonLabel = (r: string) =>
  r.startsWith("waybill_sync_conflict") ? "تعارض بوليصة (" + r.split(":")[1] + ")" : (REASON_AR[r] || r);

export const ORDER_STATUS_AR: Record<string, string> = {
  pending: "قيد الانتظار", processing: "جاري التجهيز", shipped: "تم الشحن", delivered: "تم التوصيل", cancelled: "مرتجع",
};
export const ORDER_STATUS_COLOR: Record<string, string> = {
  pending: "#F37346", processing: "#662D8C", shipped: "#662D8C", delivered: "#15803D", cancelled: "#B42318",
};

export const fmtReviewAmount = (n: number | null) =>
  (n == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(n)));

/** All pending reviews in ONE query (the Orders page groups them by order_id on the client). */
export async function fetchPendingZodexReviews(): Promise<{ rows: ZodexReviewRow[]; error: string | null }> {
  const { data, error } = await (supabase as any)
    .from("zodex_delivery_reviews").select("*").eq("status", "pending")
    .order("created_at", { ascending: false }).limit(1000);
  if (error) return { rows: [], error: String(error.message || error) };
  return { rows: (data || []) as ZodexReviewRow[], error: null };
}

/** The one and only write path for confirming a review (existing RPC; it re-checks roles server-side). */
export async function confirmZodexDeliveryReview(reviewId: string, note: string | null): Promise<{ error: string | null }> {
  const { error } = await (supabase as any).rpc("confirm_zodex_delivery_review", { p_review_id: reviewId, p_note: note || null });
  return { error: error ? String(error.message || error) : null };
}

/** Distinct order ids that have at least one pending review, plus reviews grouped per order. */
export function groupReviewsByOrder(rows: ZodexReviewRow[]): { byOrder: Map<string, ZodexReviewRow[]>; unlinked: number } {
  const byOrder = new Map<string, ZodexReviewRow[]>();
  let unlinked = 0;
  for (const r of rows) {
    if (r.status !== "pending") continue;
    if (!r.order_id) { unlinked++; continue; }
    const list = byOrder.get(r.order_id);
    if (list) list.push(r); else byOrder.set(r.order_id, [r]);
  }
  return { byOrder, unlinked };
}

/** ?review=pending ↔ boolean, same style as ?q= in ordersPageLink.ts. */
export function readReviewPendingParam(search: string | URLSearchParams | null | undefined): boolean {
  if (search == null) return false;
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  return params.get("review") === "pending";
}
