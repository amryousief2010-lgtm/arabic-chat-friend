// Pure decision rules for the Zodex API auto status updater (no Deno / network globals).
// Used by sync-zodex-api-status mode "auto" and by the dry-run harness. Unit-tested in
// src/lib/__tests__/zodexApiAutoStatus.test.ts.
//
// What the official Zodex API can and cannot do (verified 2026-12-11):
//   * getCurrentStatus / statusHistory give per-waybill status (+ date). No receiver phone, no COD, no
//     reference, no listing by date. So the API CANNOT pick the order for a waybill: LINKING stays with the
//     portal-scrape sync (sync-zodex-shipments), which is the only source of phone + COD. This module
//     never writes orders.shipping_bill_no.
//   * Status updates ARE possible for waybills already linked to an order: that is what this module decides.
//
// Rules mirror the existing syncs on main:
//   * returns (API codes 7, 8, 14) → same patch as sync-zodex-shipments RETURNS PROCESSING: status cancelled,
//     note line «[مرتجع - …] مرتجع من زودكس (…)», update_status_marker cancelled, release the Agouza reservation.
//     Never cancel an order that is already delivered (conflict → review), never on a link younger than
//     min_link_age_minutes (the scrape guard "not on a link made in this very run").
//   * delivered (API code 5) → status delivered (+ delivered_at from statusHistory when known). collection_status is
//     NEVER touched: «تم التحصيل» stays with the closed-invoice sync (sync-zodex-deliveries) / م. آلاء. Off by
//     default because sync-zodex-deliveries today only flips delivered on a closed invoice.
//   * orders already on a Zodex closed invoice are left to sync-zodex-deliveries (no API action).
//   * forward only: only open orders (pending / confirmed / processing / shipped …) move; final ones never.

import { AGOUZA_WAREHOUSE_ID, isPrivateCourier } from "./zodexSync.ts";

export const API_DELIVERED_CODES = new Set([5]);
export const API_RETURN_CODES = new Set([7, 8, 14]);
export const API_OPEN_CODES = new Set([1, 2, 3, 4, 6, 13, 100]);
export const API_REVIEW_CODES = new Set([18, 19, 20, 21, 25]);

/** Same buckets as SQL public.zodex_api_status_to_coceg. */
export function apiBucket(code: number | null | undefined): "delivered" | "cancelled" | "pending" | "review" | null {
  if (code == null) return null;
  if (API_DELIVERED_CODES.has(code)) return "delivered";
  if (API_RETURN_CODES.has(code)) return "cancelled";
  if (API_OPEN_CODES.has(code)) return "pending";
  if (API_REVIEW_CODES.has(code)) return "review";
  return null;
}

/** Order statuses that are final in coceg — the updater never moves them (forward only). */
export const FINAL_STATUSES = new Set(["delivered", "cancelled", "returned", "draft", "ملغى", "ملغي", "مسودة", "مرتجع", "مرتجع نهائي"]);

export interface AutoStatusSettings {
  enabled: boolean;
  dry_run: boolean;
  apply_returns: boolean;
  apply_delivered: boolean;
  max_updates_per_run: number;
  min_link_age_minutes: number;
}

export const DEFAULT_SETTINGS: AutoStatusSettings = {
  enabled: false, dry_run: true, apply_returns: false, apply_delivered: false, max_updates_per_run: 30, min_link_age_minutes: 60,
};

export interface OrderSnap {
  id: string;
  order_number: string;
  status: string | null;
  shipping_company?: string | null;
  source_warehouse_id?: string | null;
  notes?: string | null;
  delivered_at?: string | null;
  /** On a row of zodex_closed_invoice_orders (by order_id or bill_no). */
  in_closed_invoice: boolean;
  /** Latest zodex_bill_link_audit.created_at for this order+bill, or the manual link time; null if unknown. */
  linked_at: string | null;
}

export interface ApiSnap {
  code: number | null;
  status_ar: string | null;
  /** statusHistory date of the latest status (UTC ISO), when fetched. */
  status_date?: string | null;
}

export type AutoAction = "cancel_return" | "mark_delivered" | "none";

export interface AutoDecision {
  action: AutoAction;
  /** Why nothing is done (or why an action is held back). */
  skip?:
    | "unmapped_status" | "review_status" | "still_open" | "already_final" | "already_matches"
    | "conflict_delivered_vs_return" | "conflict_cancelled_vs_delivered"
    | "private_courier" | "closed_invoice_left_to_deliveries_sync" | "link_too_recent"
    | "returns_switch_off" | "delivered_switch_off";
  /** Would the action be applied with the current switches? (false = report only) */
  allowed: boolean;
  to_status?: string;
  patch?: Record<string, unknown>;
  release_agouza?: boolean;
}

/** Note line written on an API-detected return (same shape as the scrape sync note). */
export function returnNoteLine(stamp: string, statusAr: string | null | undefined): string {
  return "[مرتجع - " + stamp + "] مرتجع من زودكس (API: " + (statusAr || "مرتجع") + ")";
}

export function decideStatusAction(
  order: OrderSnap,
  api: ApiSnap,
  settings: AutoStatusSettings,
  ctx: { nowIso: string; stamp: string },
): AutoDecision {
  const bucket = apiBucket(api.code);
  const st = String(order.status || "").trim();
  if (bucket === null) return { action: "none", skip: "unmapped_status", allowed: false };
  if (bucket === "review") return { action: "none", skip: "review_status", allowed: false };

  if (FINAL_STATUSES.has(st)) {
    if (bucket === "cancelled" && st === "delivered") return { action: "none", skip: "conflict_delivered_vs_return", allowed: false };
    if (bucket === "delivered" && (st === "cancelled" || st === "ملغى" || st === "ملغي")) {
      return { action: "none", skip: "conflict_cancelled_vs_delivered", allowed: false };
    }
    return { action: "none", skip: bucket === "pending" ? "already_final" : (bucket === st ? "already_matches" : "already_final"), allowed: false };
  }
  if (bucket === "pending") return { action: "none", skip: "still_open", allowed: false };
  if (isPrivateCourier(order)) return { action: "none", skip: "private_courier", allowed: false };
  if (order.in_closed_invoice) return { action: "none", skip: "closed_invoice_left_to_deliveries_sync", allowed: false };

  const minAgeMs = Math.max(0, settings.min_link_age_minutes) * 60_000;
  if (minAgeMs > 0 && order.linked_at) {
    const age = new Date(ctx.nowIso).getTime() - new Date(order.linked_at).getTime();
    if (age < minAgeMs) return { action: "none", skip: "link_too_recent", allowed: false };
  }

  if (bucket === "cancelled") {
    const prefix = order.notes ? order.notes + "\n" : "";
    return {
      action: "cancel_return",
      allowed: settings.apply_returns,
      skip: settings.apply_returns ? undefined : "returns_switch_off",
      to_status: "cancelled",
      patch: {
        status: "cancelled",
        notes: prefix + returnNoteLine(ctx.stamp, api.status_ar),
        update_status_marker: "cancelled",
        update_status_updated_at: ctx.nowIso,
      },
      release_agouza: order.source_warehouse_id === AGOUZA_WAREHOUSE_ID,
    };
  }
  // bucket === "delivered"
  const patch: Record<string, unknown> = { status: "delivered" };
  if (!order.delivered_at && api.status_date) patch.delivered_at = api.status_date;
  return {
    action: "mark_delivered",
    allowed: settings.apply_delivered,
    skip: settings.apply_delivered ? undefined : "delivered_switch_off",
    to_status: "delivered",
    patch,
  };
}

/** Only these order columns may ever be written by the API updater. */
export const ORDER_PATCH_ALLOWED = new Set(["status", "notes", "update_status_marker", "update_status_updated_at", "delivered_at"]);
export function assertSafeOrderPatch(patch: Record<string, unknown>): void {
  for (const k of Object.keys(patch)) {
    if (!ORDER_PATCH_ALLOWED.has(k)) throw new Error("order column not allowed for the API updater: " + k);
  }
}

/** Parse the settings row defensively (missing row / columns → safe defaults = OFF). */
export function parseSettings(row: Record<string, unknown> | null | undefined): AutoStatusSettings {
  if (!row) return { ...DEFAULT_SETTINGS };
  const num = (v: unknown, d: number, lo: number, hi: number) => {
    const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
  };
  return {
    enabled: row.enabled === true,
    dry_run: row.dry_run !== false,
    apply_returns: row.apply_returns === true,
    apply_delivered: row.apply_delivered === true,
    max_updates_per_run: num(row.max_updates_per_run, DEFAULT_SETTINGS.max_updates_per_run, 0, 200),
    min_link_age_minutes: num(row.min_link_age_minutes, DEFAULT_SETTINGS.min_link_age_minutes, 0, 10080),
  };
}
