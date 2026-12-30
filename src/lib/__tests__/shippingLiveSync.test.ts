import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  SHIPPING_BACKFILL_FROM,
  applyStatusChange,
  backfillWindowNeeded,
  formatSyncIndicator,
  parseManualWaybill,
  mergeShipment,
  orderCod,
  scrapeRowToShipment,
  upsertByWaybill,
  type LiveShipment,
  type StatusHistoryRow,
} from "../shipping/liveSync";
import { productDesc, zodexCollectAmount } from "../../../supabase/functions/_shared/zodexPayload";

describe("shipping live sync", () => {
  it("does not duplicate a waybill on repeated send or sync upserts", () => {
    const store = new Map<string, LiveShipment>();
    const first = upsertByWaybill(store, {
      waybill: "zx100",
      order_id: "order-1",
      recipient_name: "منى",
      phone1: "01012345678",
      status_code: 1,
      cod: 250,
      product_text: "ك كفتة",
      source: "coc_order",
    });
    const second = upsertByWaybill(store, {
      waybill: "ZX100",
      recipient_name: "منى علي",
      status_code: 1,
      source: "zodex_sync",
    });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(store.size).toBe(1);
    expect(store.get("ZX100")?.order_id).toBe("order-1");
    expect(store.get("ZX100")?.source).toBe("coc_order");
    expect(store.get("ZX100")?.recipient_name).toBe("منى");
  });

  it("mirrors a sent COC order with COD = total minus prepaid and card product text", () => {
    const items = [{ quantity: 1, product_name: "كفتة", unit: "كجم", product_id: "p1", pack_weight_kg: null }];
    const product = productDesc({ items, offer_instances: [] });
    const prepaid = 50;
    const total = 300;
    expect(orderCod(total, prepaid)).toBe(250);
    expect(zodexCollectAmount(total, prepaid)).toBe(250);
    const store = new Map<string, LiveShipment>();
    const { row } = upsertByWaybill(store, {
      waybill: "ZX200",
      order_id: "ord-2",
      recipient_name: "أحمد",
      phone1: "01112345678",
      status_code: 1,
      cod: orderCod(total, prepaid),
      product_text: product,
      moderator: "آلاء",
      source: "coc_order",
    });
    expect(row.source).toBe("coc_order");
    expect(row.cod).toBe(250);
    expect(row.product_text).toBe(product);
    expect(row.moderator).toBe("آلاء");
    expect(row.status_code).toBe(1);
  });

  it("pulls a Zodex-only shipment that is not yet in shipping_shipments", () => {
    const store = new Map<string, LiveShipment>();
    const incoming = scrapeRowToShipment({
      bill_no: "ZX300",
      receiver: "سارة",
      phones: ["01212345678"],
      cod: 180,
      status_code: 1,
      moderator_text: "نورا",
      snap: { product_text: "نص كبدة", cod: 180 },
    });
    const { created, row } = upsertByWaybill(store, incoming);
    expect(created).toBe(true);
    expect(row.source).toBe("zodex_sync");
    expect(row.recipient_name).toBe("سارة");
    expect(row.product_text).toBe("نص كبدة");
    expect(upsertByWaybill(store, incoming).created).toBe(false);
    expect(store.size).toBe(1);
  });

  it("propagates a Zodex status change onto the existing shipment and history", () => {
    const store = new Map<string, LiveShipment>();
    const history: StatusHistoryRow[] = [];
    upsertByWaybill(store, { waybill: "ZX400", status_code: 1, source: "coc_order", order_id: "o4" });
    const first = applyStatusChange(store, history, "ZX400", 4, "portal");
    const again = applyStatusChange(store, history, "ZX400", 4, "portal");
    expect(first.changed).toBe(true);
    expect(again.changed).toBe(false);
    expect(store.get("ZX400")?.status_code).toBe(4);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ waybill: "ZX400", from_code: 1, to_code: 4 });
  });

  it("links an imported waybill without changing its source or creating a second row", () => {
    const existing: LiveShipment = {
      waybill: "ZX500",
      status_code: 3,
      source: "zodex_import",
      recipient_name: "قديم",
    };
    const merged = mergeShipment(existing, {
      waybill: "ZX500",
      order_id: "ord-5",
      status_code: 1,
      source: "coc_order",
      phone1: "01000000000",
    });
    expect(merged.source).toBe("zodex_import");
    expect(merged.order_id).toBe("ord-5");
    expect(merged.status_code).toBe(3);
    expect(merged.phone1).toBe("01000000000");
  });

  it("uses the one-time backfill window from 2026-12-30 00:00 Riyadh", () => {
    expect(SHIPPING_BACKFILL_FROM).toBe("2026-12-29T21:00:00.000Z");
    expect(backfillWindowNeeded({ scrapeFrom: "2026-12-30T04:00:00.000Z" })).toBe(true);
    expect(backfillWindowNeeded({ backfillCompletedAt: "2026-12-30T05:00:00.000Z", scrapeFrom: "2026-12-30T04:00:00.000Z" })).toBe(false);
  });

  it("formats the /shipping indicator from sync state", () => {
    expect(formatSyncIndicator(null)).toEqual({
      lastSync: "لم تتم بعد", mirrored: 0, pulled: 0, error: null, pull: "سحب زودكس متوقف — الإدخال يدوي",
    });
    expect(formatSyncIndicator({ last_success_at: "2026-12-30T06:00:00Z", mirrored_count: 4, pulled_count: 7, last_error: "timeout", scrape_pull_enabled: true }))
      .toMatchObject({ lastSync: "2026-12-30T06:00:00Z", mirrored: 4, pulled: 7, error: "timeout", pull: null });
    expect(formatSyncIndicator({ last_error: "captcha", pulled_count: 0, scrape_pull_enabled: false }))
      .toMatchObject({ error: null, pull: "سحب زودكس متوقف — الإدخال يدوي" });
  });

  it("accepts an existing Zodex waybill and rejects a malformed one", () => {
    expect(parseManualWaybill("")).toEqual({ ok: true, waybill: null });
    expect(parseManualWaybill(" zx804113638 ")).toEqual({ ok: true, waybill: "ZX804113638" });
    expect(parseManualWaybill("ABC123").ok).toBe(false);
  });

  it("wires send, scrape, status persist, and the shipping page indicator", () => {
    const send = readFileSync(resolve(process.cwd(), "supabase/functions/zodex-send-bulk-shipments/index.ts"), "utf8");
    const scrape = readFileSync(resolve(process.cwd(), "supabase/functions/sync-zodex-shipments/index.ts"), "utf8");
    const persist = readFileSync(resolve(process.cwd(), "supabase/functions/_shared/zodexStatusApply.ts"), "utf8");
    const page = readFileSync(resolve(process.cwd(), "src/pages/shipping/ShippingModule.tsx"), "utf8");
    const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261230210000_shipping_live_sync.sql"), "utf8");
    expect(send).toContain("shipping_upsert_from_order");
    expect(send).toContain("coc_order");
    expect(scrape).toContain("shipping_upsert_from_zodex");
    expect(scrape).toContain("scrape_pull_disabled");
    expect(scrape).toContain("dnhmilojeuvmjazoqlzi");
    expect(scrape).toContain("shipping_backfill_live");
    expect(scrape).toContain("SHIPPING_BACKFILL_FROM");
    expect(persist).toContain("shipping_apply_zodex_status");
    expect(page).toContain("shipping-sync-indicator");
    expect(page).toContain("shipping-scrape-stopped");
    const created = readFileSync(resolve(process.cwd(), "src/pages/shipping/ShippingRound3Pages.tsx"), "utf8");
    expect(created).toContain("parseManualWaybill");
    expect(created).toContain("رقم البوليصة موجود بالفعل");
    expect(page).toContain("shipping_sync_state");
    expect(sql).toContain("trg_shipping_mirror_order_waybill");
    expect(sql).toContain("2026-12-29 21:00:00+00");
    expect(sql).toContain("shipping_upsert_from_order");
    expect(sql).not.toMatch(/cm_ad_attributions|catering_|hr_employees|mohtaseb/);
  });
});
