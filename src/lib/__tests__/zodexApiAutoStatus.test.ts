import { describe, it, expect } from "vitest";
import {
  apiBucket, assertSafeOrderPatch, classifyStatusWrite, decideStatusAction, DEFAULT_SETTINGS, hasReturnNote,
  isManualWaybillOrder, noteLineFromPatch, notesAfterConfirmedChange, parseSettings, returnNoteLine, statusOnlyPatch,
  type OrderSnap,
} from "../../../supabase/functions/_shared/zodexApiAutoStatus";
import { mapStatusCode, RateLimiter, zodexCall, ZodexRateLimitError } from "../../../supabase/functions/_shared/zodexApiStatus";

const AGOUZA = "a970d469-37df-40e1-b99f-a49195a3778e";
const NOW = "2026-12-11T20:00:00.000Z";
const ctx = { nowIso: NOW, stamp: "11/12/2026" };
const ON = { ...DEFAULT_SETTINGS, enabled: true, dry_run: false, apply_returns: true, apply_delivered: true };
const order = (o: Partial<OrderSnap> = {}): OrderSnap => ({
  id: "o1", order_number: "ORD-1", status: "pending", shipping_company: null, source_warehouse_id: null,
  notes: null, delivered_at: null, in_closed_invoice: false, linked_at: "2026-12-09T10:00:00.000Z", ...o,
});

describe("zodex API auto status — decisions", () => {
  it("buckets match SQL zodex_api_status_to_coceg", () => {
    expect(apiBucket(5)).toBe("delivered");
    expect([7, 8, 14].map(apiBucket)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect([1, 2, 3, 4, 6, 13, 27, 100].every((c) => apiBucket(c) === "pending")).toBe(true);
    expect(mapStatusCode("في الطريق للتاجر")).toBe(27);
    expect(decideStatusAction(order(), { code: 27, status_ar: "في الطريق للتاجر" }, ON, ctx).skip).toBe("still_open");
    expect([18, 19, 20, 21, 25].every((c) => apiBucket(c) === "review")).toBe(true);
    expect(apiBucket(99)).toBeNull();
    expect(apiBucket(null)).toBeNull();
  });

  it("return on an open order → same patch as the scrape returns step, Agouza reservation released", () => {
    const d = decideStatusAction(order({ notes: "old note", source_warehouse_id: AGOUZA }), { code: 14, status_ar: "تم الارتجاع للراسل" }, ON, ctx);
    expect(d.action).toBe("cancel_return");
    expect(d.allowed).toBe(true);
    expect(d.patch).toEqual({
      status: "cancelled",
      notes: "old note\n" + returnNoteLine("11/12/2026", "تم الارتجاع للراسل"),
      update_status_marker: "cancelled",
      update_status_updated_at: NOW,
    });
    expect(d.release_agouza).toBe(true);
  });

  it("switches off → decision is reported but not allowed", () => {
    const off = { ...ON, apply_returns: false, apply_delivered: false };
    const r = decideStatusAction(order(), { code: 7, status_ar: "ارتجاع للمخزن" }, off, ctx);
    expect(r.allowed).toBe(false); expect(r.skip).toBe("returns_switch_off");
    const dl = decideStatusAction(order(), { code: 5, status_ar: "تسليم ناجح" }, off, ctx);
    expect(dl.allowed).toBe(false); expect(dl.skip).toBe("delivered_switch_off");
  });

  it("delivered → status only; delivered_at from statusHistory; collection never touched", () => {
    const d = decideStatusAction(order(), { code: 5, status_ar: "تسليم ناجح", status_date: "2026-12-11T11:41:08.000Z" }, ON, ctx);
    expect(d.action).toBe("mark_delivered");
    expect(d.patch).toEqual({ status: "delivered", delivered_at: "2026-12-11T11:41:08.000Z" });
    const keep = decideStatusAction(order({ delivered_at: "2026-12-10T00:00:00Z" }), { code: 5, status_ar: "x", status_date: "2026-12-11T11:41:08Z" }, ON, ctx);
    expect(keep.patch).toEqual({ status: "delivered" });
    expect(Object.keys(d.patch!)).not.toContain("collection_status");
  });

  it("forward only: final orders never move; conflicts are flagged", () => {
    expect(decideStatusAction(order({ status: "delivered" }), { code: 14, status_ar: "" }, ON, ctx).skip).toBe("conflict_delivered_vs_return");
    expect(decideStatusAction(order({ status: "cancelled" }), { code: 5, status_ar: "" }, ON, ctx).skip).toBe("conflict_cancelled_vs_delivered");
    expect(decideStatusAction(order({ status: "cancelled" }), { code: 14, status_ar: "" }, ON, ctx).skip).toBe("already_matches");
    expect(decideStatusAction(order({ status: "delivered" }), { code: 4, status_ar: "" }, ON, ctx).skip).toBe("already_final");
    expect(decideStatusAction(order({ status: "draft" }), { code: 5, status_ar: "" }, ON, ctx).action).toBe("none");
  });

  it("guards: in transit, unmapped, review, private courier, closed invoice, fresh link", () => {
    expect(decideStatusAction(order(), { code: 4, status_ar: "" }, ON, ctx).skip).toBe("still_open");
    expect(decideStatusAction(order(), { code: null, status_ar: "جديدة" }, ON, ctx).skip).toBe("unmapped_status");
    expect(decideStatusAction(order(), { code: 19, status_ar: "تهرب" }, ON, ctx).skip).toBe("review_status");
    expect(decideStatusAction(order({ shipping_company: "مندوب خاص" }), { code: 5, status_ar: "" }, ON, ctx).skip).toBe("private_courier");
    expect(decideStatusAction(order({ in_closed_invoice: true }), { code: 5, status_ar: "" }, ON, ctx).skip).toBe("closed_invoice_left_to_deliveries_sync");
    expect(decideStatusAction(order({ linked_at: "2026-12-11T19:30:00.000Z" }), { code: 14, status_ar: "" }, ON, ctx).skip).toBe("link_too_recent");
    expect(decideStatusAction(order({ linked_at: "2026-12-11T18:30:00.000Z" }), { code: 14, status_ar: "" }, ON, ctx).action).toBe("cancel_return");
  });

  it("order patch allow-list: never the waybill, collection or money columns", () => {
    expect(() => assertSafeOrderPatch({ status: "delivered", delivered_at: NOW })).not.toThrow();
    // collection_status / total_at_delivery are allowed since the delivery-confirmation step (2026-12-14).
    for (const k of ["shipping_bill_no", "total", "customer_id", "moderator", "notes_extra"]) {
      expect(() => assertSafeOrderPatch({ [k]: 1 })).toThrow();
    }
  });

  it("settings: missing row / garbage = OFF + dry-run; values clamped", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ enabled: "true", dry_run: null }).enabled).toBe(false);
    expect(parseSettings({ dry_run: null }).dry_run).toBe(true);
    const s = parseSettings({ enabled: true, dry_run: false, max_updates_per_run: 9999, min_link_age_minutes: -5 });
    expect(s.max_updates_per_run).toBe(200); expect(s.min_link_age_minutes).toBe(0);
  });
});

describe("zodex API rate limit", () => {
  it("'Limit exceeded' stops at once (no retry, not an auth error)", async () => {
    let calls = 0;
    const fakeFetch = (async () => { calls++; return new Response(JSON.stringify({ error: "Limit exceeded" }), { status: 401 }); }) as unknown as typeof fetch;
    const lim = new RateLimiter(100, 0, () => 0, async () => {});
    let err: unknown = null;
    try { await zodexCall("getCurrentStatus", { waybill: ["ZX1"] }, { user: "u", password: "p" }, lim, fakeFetch, async () => {}); } catch (e) { err = e; }
    expect(err instanceof ZodexRateLimitError).toBe(true);
    expect(calls).toBe(1);
  });
});

describe("zodex API auto status — manual waybill skip + confirmed-change notes", () => {
  it("manual waybill = same condition as lock_manual_waybill (shipping_bill_source = 'manual')", () => {
    expect(isManualWaybillOrder("manual")).toBe(true);
    for (const v of [null, undefined, "", "auto", "zodex", "Manual", "MANUAL", " manual"]) expect(isManualWaybillOrder(v)).toBe(false);
  });

  it("status write is sent without notes; the note line is recovered from the decision patch", () => {
    const d = decideStatusAction(order({ notes: "old note" }), { code: 14, status_ar: "تم الارتجاع للراسل" }, ON, ctx);
    expect(statusOnlyPatch(d.patch!)).toEqual({
      status: "cancelled", update_status_marker: "cancelled", update_status_updated_at: NOW,
    });
    expect(noteLineFromPatch(d.patch, "old note")).toBe(returnNoteLine(ctx.stamp, "تم الارتجاع للراسل"));
    const d2 = decideStatusAction(order(), { code: 14, status_ar: "تم الارتجاع للراسل" }, ON, ctx);
    expect(noteLineFromPatch(d2.patch, null)).toBe(returnNoteLine(ctx.stamp, "تم الارتجاع للراسل"));
    const dd = decideStatusAction(order(), { code: 5, status_ar: "تسليم ناجح" }, ON, ctx);
    expect(noteLineFromPatch(dd.patch, null)).toBeNull();
    expect(statusOnlyPatch(dd.patch!)).toEqual(dd.patch);
  });

  it("write outcome is judged on the row returned after triggers", () => {
    expect(classifyStatusWrite({ rows: [{ status: "cancelled" }] }, "cancelled").outcome).toBe("applied");
    expect(classifyStatusWrite({ rows: [{ status: "delivered" }] }, "delivered").outcome).toBe("applied");
    // lock_manual_waybill reverted the status → blocked
    expect(classifyStatusWrite({ rows: [{ status: "pending" }] }, "cancelled").outcome).toBe("blocked_by_trigger");
    expect(classifyStatusWrite({ rows: [] }, "cancelled").outcome).toBe("status_changed_meanwhile");
    expect(classifyStatusWrite({ rows: null }, "cancelled").outcome).toBe("status_changed_meanwhile");
    expect(classifyStatusWrite({ error: { message: "boom" }, rows: null }, "cancelled")).toEqual({ outcome: "error", error: "boom" });
  });

  it("note is appended once; an existing API return note (any stamp) is not duplicated", () => {
    const line = returnNoteLine("14/12/2026 2:00 م", "تم الارتجاع للراسل");
    expect(notesAfterConfirmedChange(null, line)).toBe(line);
    expect(notesAfterConfirmedChange("old", line)).toBe("old\n" + line);
    const earlier = returnNoteLine("14/12/2026 1:40 م", "تم الارتجاع للراسل");
    expect(hasReturnNote("x\n" + earlier)).toBe(true);
    expect(notesAfterConfirmedChange("x\n" + earlier, line)).toBeNull();
    expect(notesAfterConfirmedChange("old", null)).toBeNull();
    // prod case ORD-20261208-085027: three repeated notes → nothing more would be added
    expect(notesAfterConfirmedChange([earlier, earlier, earlier].join("\n"), line)).toBeNull();
  });
});
