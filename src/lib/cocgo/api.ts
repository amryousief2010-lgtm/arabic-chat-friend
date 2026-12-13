import { supabase } from "@/integrations/supabase/client";
import type { CocgoStatus } from "./format";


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
  suggested_source: "approved" | "cocgo" | "legacy" | "none" | null;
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
  /** cocgo v2: area identity + cash-due fields (scope 'cash_due') */
  area_key: string | null;
  area_governorate: string | null;
  handover_id: string | null;
  handover_status: "pending" | "confirmed" | "rejected" | null;
  shipping_kept: number;
  net_due: number;
  /** المودريتور اللي سجّل الطلب + موبايل خطه (cm_lines) — null لو غير متوفر */
  moderator_name: string | null;
  moderator_phone: string | null;
  /** المدفوع مقدماً قبل التسليم (t738u/t739u) — الباقي = remaining_due = المطلوب تحصيله */
  deposit_amount?: number;
  instapay_amount?: number;
  vodafone_cash_amount?: number;
  bank_transfer_amount?: number;
  prepaid_total?: number;
  remaining_due?: number;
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
  /** cocgo v2 stage counts (same filters as the lists) */
  assigned_count: number;
  on_road_count: number;
  postponed_count: number;
  return_pending_count: number;
  cash_due_count: number;
  cash_due_unhanded_count: number;
  cash_due_pending_count: number;
  cash_due_net: number;
  cash_due_unhanded_net: number;
  route_governorates: number;
  route_areas: number;
  area_price_pending: number;
}

/** «خط السير» row: one area of one governorate. */
export interface CocgoRouteRow {
  governorate: string; area_key: string; area: string; is_aliased: boolean;
  open_assigned: number; open_on_road: number; open_total: number; delivered_total: number;
  current_price: number | null; current_source: "cocgo" | "legacy" | "none" | null; current_observations: number | null;
  approved_price: number | null; approved_at: string | null;
  pending_id: string | null; pending_price: number | null; pending_note: string | null; pending_at: string | null;
  last_decision: "approved" | "rejected" | null; last_decision_note: string | null; last_decision_at: string | null;
  last_updated: string | null; price_status: "approved" | "pending" | "none";
}

export interface CocgoAreaPriceHistoryRow {
  id: string; area_key: string; area: string; governorate: string;
  old_price: number | null; new_price: number; courier_name: string | null; changed_by_name: string | null;
  source: "courier_screen" | "delivery_screen"; order_number: string | null; note: string | null; changed_at: string;
}

export interface CocgoAreaPriceQueueRow {
  proposal_id: string; courier_name: string; area_key: string; area: string; governorate: string;
  current_price: number | null; approved_price: number | null; proposed_price: number; note: string;
  created_at: string; updated_at: string; open_orders: number;
}

/**
 * Builds the cocgo RPC API on a given Supabase client.
 * - admin/staff components (Orders panels, handovers…) use the default `cocgoApi` below = main coc session;
 * - the /go portal uses `cocgoApi` from "./goApi" = the separate cocgo session (sb-cocgo-auth).
 */
export function createCocgoApi(client: unknown) {
  /** cocgo RPCs are not in the generated Database types yet. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rpc = (fn: string, args?: Record<string, unknown>) => (client as any).rpc(fn, args);
  async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await rpc(fn, args);
    if (error) throw error;
    return data as T;
  }
  return {
  summary: () => call<CocgoSummary>("cocgo_my_summary"),
  orders: (scope: "active" | "history" | "cash_due" = "active") => call<CocgoOrder[]>("cocgo_my_orders", { p_scope: scope }),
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
  /** t752u: طلب عادي من غير شحن — تسجيل الشحن = سعر المنطقة المعتمد بالظبط (السيرفر بيرفض غيره) → مؤكَّد للتسليم */
  courierSetFee: (id: string, fee: number, note: string | null) =>
    call<{ ok: boolean; fee: number; fee_status: CocgoFeeStatus; review: string }>("cocgo_courier_set_fee", {
      p_assignment_id: id, p_fee: fee, p_note: note, p_no_fee: false,
    }),
  /** sales: «تمت المراجعة» لمبلغ كتبه المندوب بنفسه (مفيش تعديل على الطلب) */
  reviewCourierFee: (id: string, note: string | null) => call("cocgo_review_courier_fee", { p_assignment_id: id, p_note: note }),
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
  routes: () => call<CocgoRouteRow[]>("cocgo_my_routes"),
  /** t755u: المندوب يحفظ/يعدّل سعر شحن المنطقة مباشرة (معتمد فوراً، من غير موافقة المبيعات) */
  saveAreaPrice: (areaKey: string, price: number, note: string | null) =>
    call<{ ok: boolean; changed: boolean; area_key: string; old_price: number | null; new_price: number }>("cocgo_courier_save_area_price", {
      p_area_key: areaKey, p_price: price, p_note: note,
    }),
  areaPriceHistory: (limit = 300) => call<CocgoAreaPriceHistoryRow[]>("cocgo_area_price_history", { p_limit: limit }),
  proposeAreaPrice: (areaKey: string, price: number, note: string) =>
    call<{ ok: boolean; proposal_id: string; updated: boolean }>("cocgo_propose_area_price", { p_area_key: areaKey, p_price: price, p_note: note }),
  areaPriceQueue: () => call<CocgoAreaPriceQueueRow[]>("cocgo_area_price_queue"),
  decideAreaPrice: (id: string, decision: "approve" | "reject", note: string | null) =>
    call<{ ok: boolean; decision: string }>("cocgo_decide_area_price", { p_proposal_id: id, p_decision: decision, p_note: note }),
  declareHandover: (amount: number, note: string | null) =>
    call<{ ok: boolean; handover_id: string; expected_cash: number; orders: number }>("cocgo_declare_handover", {
      p_declared_amount: amount, p_note: note,
    }),
  };
}

/** Default (main coc session) — for admin/staff components. The /go portal must use ./goApi instead. */
export const cocgoApi = createCocgoApi(supabase);
