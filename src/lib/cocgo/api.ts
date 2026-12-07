import { supabase } from "@/integrations/supabase/client";
import type { CocgoStatus } from "./format";

/** cocgo RPCs are not in the generated Database types yet. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as any).rpc(fn, args);

export interface CocgoItem { name: string; qty: number; unit: string | null }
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
  declareHandover: (amount: number, note: string | null) =>
    call<{ ok: boolean; handover_id: string; expected_cash: number; orders: number }>("cocgo_declare_handover", {
      p_declared_amount: amount, p_note: note,
    }),
};
