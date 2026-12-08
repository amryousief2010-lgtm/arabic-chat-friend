import { supabase } from "@/integrations/supabase/client";
import type { CocgoStatus } from "./format";

/** cocgo RPCs are not in the generated Database types yet. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as any).rpc(fn, args);

export interface CocgoItem {
  name: string; qty: number; unit: string | null;
  unit_price?: number | null; line_total?: number | null; offer?: string | null; kg?: number | null;
  is_diff?: boolean; is_gift?: boolean;
}
export interface CocgoOffer { name: string; qty: number }
/** Dropdown «حالة الطلب» — code = coceg orders.status value, label = coceg Arabic label (sales Orders page). */
export interface CocgoStatusOption {
  code: string; label: string; assignment_status: "delivered" | "postponed" | "cancelled";
  requires_note: boolean; requires_date_or_note: boolean;
}
export interface CocgoOrder {
  assignment_id: string;
  order_number: string;
  status: CocgoStatus;
  customer_first_name: string | null;
  area: string | null;
  phone_masked: string | null;
  address: string | null;
  items: CocgoItem[];
  expected_amount: number;
  amount_collected: number | null;
  payment_method: string | null;
  delivery_fee: number;
  postponed_until: string | null;
  reason: string | null;
  assigned_at: string;
  delivered_at: string | null;
  /** delivery-fee confirmation (flow B) */
  fee_status: CocgoFeeStatus;
  fee_is_box: boolean;
  box_shipping: number;
  fee_proposed: number | null;
  fee_note: string | null;
  fee_decision_note: string | null;
  courier_diff: number;
  suggested_fee: number | null;
  suggested_source: "cocgo" | "legacy" | "none" | null;
  auto_assigned: boolean;
  /** full details of the courier's own orders (t713u) */
  order_date: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_phone2: string | null;
  governorate: string | null;
  order_notes: string | null;
  customer_notes: string | null;
  offers: CocgoOffer[];
  subtotal: number;
  discount: number;
  extra_charge: number;
  order_total: number;
  order_payment_method: string | null;
  payment_status: string | null;
  order_status: string;
  shipping_amount: number;
  outcome_code: string | null;
  outcome_label: string | null;
  /** «مرتجع» from the courier waits for sales (t715s3471) */
  return_status: "pending_sales" | "confirmed" | "rejected" | null;
  return_note: string | null;
  return_decision_note: string | null;
}
export type CocgoFeeStatus =
  | "not_required" | "pending_courier" | "confirmed" | "proposed" | "accepted" | "rejected"
  | "box_higher_proposed" | "customer_agreed" | "customer_refused";

/** Fee states that still block delivery. */
export const FEE_BLOCKS_DELIVERY: CocgoFeeStatus[] = ["pending_courier", "proposed", "box_higher_proposed", "rejected"];

export interface CocgoFeeBadge {
  order_id: string; assignment_id: string; courier_name: string; assignment_status: string;
  fee_status: CocgoFeeStatus; badge: string | null; tone: "ok" | "warn" | "wait" | "none";
  fee_is_box: boolean; fee_base: number | null; fee_proposed: number | null; difference: number | null;
  fee_note: string | null; fee_decision_note: string | null; can_decide: boolean;
  courier_state: string | null; courier_state_label: string | null;
}
export interface CocgoNotice { id: string; title: string; description: string | null; type: string; is_read: boolean; created_at: string }

export interface CocgoSalesQueueRow {
  order_id: string; order_number: string; assignment_id: string; courier_name: string; fee_status: CocgoFeeStatus; badge: string;
  fee_is_box: boolean; fee_base: number | null; fee_proposed: number | null; difference: number | null; fee_note: string | null;
  courier_at: string | null; area: string | null;
}

export interface CocgoReturnQueueRow {
  order_id: string; order_number: string; assignment_id: string; courier_name: string; return_note: string | null;
  requested_at: string | null; order_status: string; area: string | null;
}

export interface CocgoStaffHandover {
  handover_id: string; courier_name: string; status: "pending" | "confirmed" | "rejected";
  declared_amount: number; cash_collected: number; shipping_kept: number; expected_cash: number;
  received_amount: number | null; variance: number | null; orders_count: number; order_numbers: string | null;
  declared_at: string; declare_note: string | null; confirmed_at: string | null; confirm_note: string | null;
  rejection_reason: string | null; posted_to_treasury: boolean;
}

export interface CocgoSummary {
  full_name: string;
  active: number;
  to_handover_count: number;
  cash_in_hand: number;
  shipping_kept_total: number;
  company_fee_accrued: number;
  eligible_kg_accrued: number;
  pending_handover: null | { id: string; declared_amount: number; expected_cash: number; declared_at: string };
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const cocgoApi = {
  summary: () => call<CocgoSummary>("cocgo_my_summary"),
  orders: (scope: "active" | "history" = "active") => call<CocgoOrder[]>("cocgo_my_orders", { p_scope: scope }),
  revealPhone: (id: string) => call<string | null>("cocgo_reveal_phone", { p_assignment_id: id }),
  start: (id: string) => call("cocgo_start_delivery", { p_assignment_id: id }),
  delivered: (id: string, amount: number, method: string, note: string | null) =>
    call<{ ok: boolean; shipping_fee_kept: number; eligible_kg: number; company_fee: number }>("cocgo_mark_delivered", {
      p_assignment_id: id, p_amount_collected: amount, p_payment_method: method, p_note: note,
      p_idempotency_key: `${id}:delivered`,
    }),
  postponed: (id: string, reason: string, until: string | null) =>
    call("cocgo_mark_postponed", { p_assignment_id: id, p_reason: reason, p_until: until }),
  cancelled: (id: string, reason: string) => call("cocgo_mark_cancelled", { p_assignment_id: id, p_reason: reason }),
  confirmFee: (id: string) => call("cocgo_confirm_fee", { p_assignment_id: id }),
  proposeFee: (id: string, fee: number, note: string) =>
    call<{ ok: boolean; fee_status: CocgoFeeStatus; difference: number | null }>("cocgo_propose_fee", {
      p_assignment_id: id, p_fee: fee, p_note: note,
    }),
  /** sales: accept | reject (non-box) — customer_agreed | customer_refused (box higher) */
  decideFee: (id: string, decision: "accept" | "reject" | "customer_agreed" | "customer_refused", note: string | null) =>
    call("cocgo_decide_fee", { p_assignment_id: id, p_decision: decision, p_note: note }),
  currentCourier: () => call<string | null>("cocgo_current_courier"),
  statusOptions: () => call<CocgoStatusOption[]>("cocgo_status_options_list"),
  /** one dropdown «حالة الطلب»: delivered (collection flow) | pending = مؤجل (date or note) | cancelled = مرتجع (note) */
  setStatus: (id: string, code: string, x: { note: string | null; until: string | null; amount: number | null; method: string }) =>
    call<{ ok: boolean; outcome: string; outcome_label: string }>("cocgo_set_status", {
      p_assignment_id: id, p_code: code, p_note: x.note, p_until: x.until, p_amount_collected: x.amount, p_payment_method: x.method,
    }),
  decideReturn: (id: string, decision: "confirm" | "reject", note: string | null) =>
    call<{ ok: boolean; decision: string }>("cocgo_decide_return", { p_assignment_id: id, p_decision: decision, p_note: note }),
  salesReturnQueue: () => call<CocgoReturnQueueRow[]>("cocgo_sales_return_queue"),
  myNotifications: () => call<CocgoNotice[]>("cocgo_my_notifications"),
  salesQueue: () => call<CocgoSalesQueueRow[]>("cocgo_sales_fee_queue"),
  staffHandovers: (status: string | null = null) => call<CocgoStaffHandover[]>("cocgo_staff_handovers", { p_status: status }),
  confirmHandover: (id: string, received: number, note: string | null, postTreasury: boolean) =>
    call("cocgo_confirm_handover", { p_handover_id: id, p_received_amount: received, p_note: note, p_post_treasury: postTreasury }),
  rejectHandover: (id: string, reason: string) => call("cocgo_reject_handover", { p_handover_id: id, p_reason: reason }),
  feeBadges: (orderIds: string[]) => call<CocgoFeeBadge[]>("cocgo_order_fee_badges", { p_order_ids: orderIds }),
  declareHandover: (amount: number, note: string | null) =>
    call<{ ok: boolean; handover_id: string; expected_cash: number; orders: number }>("cocgo_declare_handover", {
      p_declared_amount: amount, p_note: note,
    }),
};
