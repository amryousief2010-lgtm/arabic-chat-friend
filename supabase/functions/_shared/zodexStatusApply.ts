// Persist latest Zodex status and route delivered/return decisions through the
// existing auto-status + delivery-confirmation rules. No stock movements.
import {
  applyBulkSentCod, confirmationPatch, decideDeliveryConfirmation, itemsFingerprint,
  itemsSummary, prepaidAmount, reviewNotification,
  type BulkSentCod, type ConfirmResult, type OrderItemLite, type ShipmentSnapshot,
} from "./zodexDeliveryConfirm.ts";
import {
  assertSafeOrderPatch, classifyStatusWrite, decideStatusAction, isManualWaybillOrder,
  noteLineFromPatch, notesAfterConfirmedChange, parseSettings, statusOnlyPatch,
  type OrderSnap,
} from "./zodexApiAutoStatus.ts";

const ALAA_USER_ID = "77b71c5f-cfa8-42bc-85de-ae536a3ec1c1";
const CONFIRM_CODES = new Set([5, 18, 21]);

export async function persistWaybillStatus(sb: any, row: Record<string, unknown>): Promise<any> {
  const { data, error } = await sb.rpc("zodex_upsert_waybill_status", { p_row: row });
  if (error) throw new Error("zodex_upsert_waybill_status: " + error.message);
  // Additive: keep shipping_shipments status in lockstep. Never throws into the Zodex path.
  try {
    const bill = String(row.bill_no ?? "").trim().toUpperCase();
    const status = row.status_id == null || row.status_id === "" ? null : Number(row.status_id);
    if (bill) {
      await sb.rpc("shipping_apply_zodex_status", {
        p_bill: bill,
        p_status: Number.isFinite(status as number) ? status : null,
        p_event_at: row.event_at ?? new Date().toISOString(),
        p_source: String(row.source ?? "zodex_sync"),
        p_cod: row.actual_cod == null || row.actual_cod === "" ? null : Number(row.actual_cod),
      });
    }
  } catch { /* shipping mirror must not break Zodex status persist */ }
  return data;
}

export async function recordSyncHealth(sb: any, source: string, ok: boolean, error?: string | null, code?: string | null) {
  try {
    await sb.rpc("zodex_record_sync_health", {
      p_source: source, p_ok: ok, p_error: error ?? null, p_error_code: code ?? null,
    });
  } catch { /* health must never break the caller */ }
}

async function loadConfirmInputs(sb: any, orderId: string, bill: string) {
  const { data: codRows } = await sb.rpc("zodex_bill_cod", { p_bills: [bill] });
  const snapRow = (codRows || [])[0];
  const snapshot: ShipmentSnapshot | null = snapRow ? {
    cod: snapRow.cod == null ? null : Number(snapRow.cod),
    cod_first: snapRow.cod_first == null ? null : Number(snapRow.cod_first),
    product_text: snapRow.product_text, service_type: snapRow.service_type, task_type: snapRow.task_type,
  } : null;
  const { data: items } = await sb.from("order_items").select("product_name, offer_name, quantity, is_gift").eq("order_id", orderId);
  const { data: sent } = await sb.from("zodex_bulk_sent_cod")
    .select("sent_cod, order_total_at_send, prepaid_at_send, items_fingerprint, product_desc")
    .eq("order_id", orderId).eq("bill_no", bill).maybeSingle();
  const { data: prepaidRow } = await sb.from("orders")
    .select("deposit_amount, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount")
    .eq("id", orderId).maybeSingle();
  return {
    snapshot,
    items: (items || []) as OrderItemLite[],
    sent: (sent || null) as BulkSentCod | null,
    prepaid: prepaidAmount(prepaidRow),
  };
}

/**
 * Apply existing Zodex status rules to a linked order after persisting the latest status.
 * Unknown waybills are stored on the review list by the upsert RPC and never auto-created.
 */
export async function applyLinkedWaybillStatus(sb: any, opts: {
  bill: string;
  status_id: number | null;
  status_ar: string | null;
  status_date?: string | null;
  source: string;
  actual_cod?: number | null;
}): Promise<{ applied: boolean; skip?: string; review?: boolean }> {
  const bill = opts.bill.toUpperCase();
  const { data: order } = await sb.from("orders")
    .select("id, order_number, status, shipping_bill_no, shipping_bill_source, shipping_company, source_warehouse_id, notes, delivered_at, shipping_bill_manual_at, total, delivery_fee, moderator, collection_status, customers(name)")
    .eq("shipping_bill_no", bill)
    .maybeSingle();
  if (!order) return { applied: false, skip: "unknown_waybill" };

  const { data: setRow } = await sb.from("zodex_api_auto_settings").select("*").eq("id", true).maybeSingle();
  const settings = parseSettings(setRow as any);
  if (!settings.enabled || settings.dry_run) return { applied: false, skip: "auto_switch_off" };

  const { data: closed } = await sb.from("zodex_closed_invoice_orders").select("id").or(`order_id.eq.${order.id},bill_no.eq.${bill}`).limit(1);
  const { data: audit } = await sb.from("zodex_bill_link_audit").select("created_at").eq("order_id", order.id).eq("bill_no", bill).order("created_at", { ascending: false }).limit(1);

  const snap: OrderSnap = {
    id: order.id, order_number: order.order_number, status: order.status,
    shipping_company: order.shipping_company, source_warehouse_id: order.source_warehouse_id,
    notes: order.notes, delivered_at: order.delivered_at,
    in_closed_invoice: !!(closed && closed.length),
    linked_at: audit?.[0]?.created_at ?? order.shipping_bill_manual_at ?? null,
  };
  const nowIso = new Date().toISOString();
  const stamp = new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
  let d = decideStatusAction(snap, { code: opts.status_id, status_ar: opts.status_ar, status_date: opts.status_date ?? null }, settings, { nowIso, stamp });

  if (d.action === "none" || !d.allowed || !d.patch) return { applied: false, skip: d.skip };
  if (isManualWaybillOrder(order.shipping_bill_source)) return { applied: false, skip: "manual_waybill" };

  let conf: ConfirmResult | null = null;
  if (d.action === "mark_delivered" && settings.apply_delivery_confirmation && opts.status_id != null && CONFIRM_CODES.has(opts.status_id)) {
    const ci = await loadConfirmInputs(sb, order.id, bill);
    if (opts.actual_cod != null && ci.snapshot) ci.snapshot = { ...ci.snapshot, cod: opts.actual_cod };
    else if (opts.actual_cod != null) ci.snapshot = { cod: opts.actual_cod };
    const base = decideDeliveryConfirmation({
      order_total: order.total, order_prepaid: ci.prepaid, order_delivery_fee: order.delivery_fee,
      api_code: opts.status_id, snapshot: ci.snapshot, shipping_fee_allowances: settings.shipping_fee_allowances,
    });
    const hasZodex = !!ci.snapshot && ci.snapshot.cod != null;
    conf = ci.sent
      ? applyBulkSentCod(base, {
        order_total: order.total, prepaid_now: ci.prepaid,
        items_fingerprint_now: itemsFingerprint(ci.items), sent: ci.sent, has_zodex_cod: hasZodex,
      })
      : base;
    d = { ...d, patch: { ...d.patch, ...confirmationPatch(conf, nowIso) } };
  }

  assertSafeOrderPatch(d.patch);
  const statusPatch = statusOnlyPatch(d.patch);
  assertSafeOrderPatch(statusPatch);
  const { data: upd, error: uErr } = await sb.from("orders").update(statusPatch).eq("id", order.id).eq("status", order.status).select("id, status, notes");
  const res = classifyStatusWrite({ error: uErr, rows: upd as any }, d.to_status);
  if (res.outcome !== "applied") return { applied: false, skip: res.outcome };

  if (conf && conf.verdict === "review") {
    const { data: ex } = await sb.from("zodex_delivery_reviews").select("id").eq("kind", "delivery").eq("order_id", order.id).eq("bill_no", bill).maybeSingle();
    if (!ex) {
      const ci = await loadConfirmInputs(sb, order.id, bill);
      const entry = {
        bill_no: bill, order_number: order.order_number, customer_name: order.customers?.name ?? null,
        moderator_name: order.moderator ?? null, original_amount: order.total == null ? null : Number(order.total),
        delivered_amount: conf.delivered_amount, original_items: itemsSummary(ci.items),
        delivered_items: ci.snapshot?.product_text ?? null, reasons: conf.reasons,
      };
      await sb.from("zodex_delivery_reviews").insert({
        kind: "delivery", order_id: order.id, status: "pending",
        zodex_status_code: opts.status_id, zodex_status_ar: opts.status_ar, source: opts.source, ...entry,
      });
      const n = reviewNotification(entry);
      await sb.from("notifications").insert({ ...n, type: "zodex_delivery_review", target_user_id: ALAA_USER_ID, order_id: order.id });
    }
  }

  const line = noteLineFromPatch(d.patch, order.notes);
  const curNotes = (upd as any)?.[0]?.notes ?? null;
  const newNotes = notesAfterConfirmedChange(curNotes, line);
  if (newNotes != null) await sb.from("orders").update({ notes: newNotes }).eq("id", order.id);

  // Phase 1: no stock movements (Agouza ledger is being compared with Egex).
  return { applied: true, review: conf?.verdict === "review" };
}
