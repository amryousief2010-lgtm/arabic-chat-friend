import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  decideCollection,
  parseCollectionRows,
  type OrderForCollection,
} from "../../../supabase/functions/_shared/zodexCollections";

const td = (v: string) => `<td>${v}</td>`;
function row(opts: { bill: string; status: string; invoice?: string; cod?: string; created?: string; changed?: string; note?: string }) {
  const cells = [
    "", opts.bill, opts.created ?? "2026-11-20 10:00 AM", "نعام العاصمة", "عميل", "منطقة", "عنوان",
    "0", "0", "0", "0", "منتج", "", "123", opts.note ?? "", "فرع المهندسين",
    opts.invoice ? `نعام العاصمة-${opts.invoice} نعام العاصمة-${opts.invoice}` : "",
    "", "", "", "القاهرة", opts.cod ?? "1500", "01012345678", "", opts.status, "pending", opts.changed ?? "2026-11-21 05:00 PM",
  ];
  return `<tr>${cells.map(td).join("")}</tr>`;
}
const page = (...rows: string[]) => `<table><tr><th>x</th></tr>${rows.join("")}</table>`;

describe("parseCollectionRows", () => {
  it("reads status, invoice number, COD and dates", () => {
    const [r] = parseCollectionRows(page(row({ bill: "ZX100", status: "تسليم ناجح", invoice: "108668" })));
    expect(r.bill_no).toBe("ZX100");
    expect(r.status).toBe("تسليم ناجح");
    expect(r.invoice_no).toBe("108668");
    expect(r.cod).toBe(1500);
    expect(r.created_at).toBe("2026-11-20T10:00:00+02:00");
    expect(r.updated_at).toBe("2026-11-21T17:00:00+02:00");
  });

  it("a delivered waybill without an invoice has invoice_no = null (Zodex has not paid yet)", () => {
    const [r] = parseCollectionRows(page(row({ bill: "ZX101", status: "تسليم ناجح" })));
    expect(r.status).toBe("تسليم ناجح");
    expect(r.invoice_no).toBeNull();
  });

  it("free-text notes that start with «تسليم» are never read as a status", () => {
    const [r] = parseCollectionRows(page(row({ bill: "ZX102", status: "قيد التوصيل", note: "تسليم الاحد إن شاء الله" })));
    expect(r.status).toBe("قيد التوصيل");
  });

  it("dedupes repeated waybills and ignores rows without a ZX number", () => {
    const rows = parseCollectionRows(
      page(row({ bill: "ZX1", status: "تسليم ناجح" }), row({ bill: "ZX1", status: "تسليم ناجح" }), "<tr><td>no bill</td></tr>"),
    );
    expect(rows).toHaveLength(1);
  });

  it("returned / pickup / in-transit rows keep their own status", () => {
    const rows = parseCollectionRows(page(
      row({ bill: "ZX2", status: "تم الارتجاع للراسل", invoice: "1111" }),
      row({ bill: "ZX3", status: "طلب بيك أب" }),
      row({ bill: "ZX4", status: "تم الاستلام في المخزن - فرع المهندسين" }),
    ));
    expect(rows.map((r) => r.status)).toEqual(["تم الارتجاع للراسل", "طلب بيك أب", "تم الاستلام في المخزن - فرع المهندسين"]);
  });
});

const NOW = "2026-11-28T18:03:00.000Z";
const order = (o: Partial<OrderForCollection> = {}): OrderForCollection => ({
  id: "o1", status: "delivered", collection_status: "not_collected", total: 1500, delivered_at: "2026-11-20T10:00:00Z", ...o,
});
const zrow = { cod: 1500, created_at: "2026-11-20T10:00:00+02:00" };

describe("decideCollection", () => {
  it("delivered order → only collection_status + zodex_synced_at change", () => {
    const d = decideCollection(zrow, order(), NOW);
    expect(d).toEqual({ action: "mark", flips_delivered: false, patch: { collection_status: "collected", zodex_synced_at: NOW } });
  });

  it("not-yet-delivered order → flips to delivered with delivered_at and total_at_delivery (same patch as the sheet upload)", () => {
    const d = decideCollection(zrow, order({ status: "shipped", delivered_at: null }), NOW);
    expect(d.action).toBe("mark");
    if (d.action === "mark") {
      expect(d.flips_delivered).toBe(true);
      expect(d.patch).toMatchObject({ status: "delivered", collection_status: "collected", total_at_delivery: 1500, delivered_at: zrow.created_at });
    }
  });

  it("already collected → skipped (idempotent: a second hourly run marks nothing)", () => {
    expect(decideCollection(zrow, order({ collection_status: "collected" }), NOW)).toEqual({ action: "skip", reason: "already_collected" });
  });

  it("cancelled and returned orders are never touched", () => {
    expect(decideCollection(zrow, order({ status: "cancelled" }), NOW)).toEqual({ action: "skip", reason: "cancelled" });
    expect(decideCollection(zrow, order({ status: "returned" }), NOW)).toEqual({ action: "skip", reason: "order_returned" });
  });

  it("manual waybills are skipped: the DB trigger lock_manual_waybill would discard the change anyway", () => {
    expect(decideCollection(zrow, order({ shipping_bill_source: "manual" }), NOW)).toEqual({ action: "skip", reason: "manual_waybill" });
  });

  it("COD that disagrees with the order total is skipped; total + 110 shipping fee is accepted", () => {
    expect(decideCollection({ ...zrow, cod: 900 }, order(), NOW)).toEqual({ action: "skip", reason: "amount_mismatch" });
    expect(decideCollection({ ...zrow, cod: 1610 }, order(), NOW).action).toBe("mark");
  });
});

describe("wiring (static)", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  const fn = read("supabase/functions/sync-zodex-collections/index.ts");
  const mig = read("supabase/migrations/20261128230000_zodex_collections_hourly_cron.sql");
  const cfg = read("supabase/config.toml");

  it("gateway JWT check is off and auth is enforced in the function (cron secret / service role / ops role)", () => {
    expect(cfg).toMatch(/\[functions\.sync-zodex-collections\]\s*verify_jwt = false/);
    expect(fn).toContain("isZodexCronSecret(req)");
    expect(fn).toContain("requireVerifiedUser");
    expect(fn).toContain("userHasAnyRole");
  });

  it("Zodex stays read-only: only GET pages (and the login POST); no other Zodex request", () => {
    expect(fn).not.toMatch(/method:\s*"(PUT|DELETE|PATCH)"/);
    const posts = fn.match(/method:\s*"POST"/g) || [];
    expect(posts).toHaveLength(1); // the login form
  });

  it("writes only to orders and zodex_sync_runs; no notifications, no auto-linking", () => {
    const tables = [...fn.matchAll(/\.from\("([a-z_]+)"\)/g)].map((m) => m[1]);
    expect(new Set(tables)).toEqual(new Set(["zodex_sync_runs", "orders"]));
    expect(fn).not.toContain('from("notifications")');
    expect(fn).not.toMatch(/shipping_bill_no:\s/);
  });

  it("migration: one hourly job, secret read from Vault, definer entry point not exposed on the Data API, no table/policy changes", () => {
    expect(mig).toContain("zodex-collections-hourly");
    expect(mig).toMatch(/'3 \* \* \* \*'/);
    expect(mig).toContain("vault.decrypted_secrets");
    expect(mig).toContain("x-zodex-cron-secret");
    expect(mig).toMatch(/REVOKE ALL ON FUNCTION private\.invoke_scheduled_zodex_collections\(integer, integer\) FROM anon, authenticated/);
    expect(mig).not.toMatch(/CREATE TABLE|ALTER TABLE|CREATE POLICY|DROP POLICY|GRANT .* ON .*public\./i);
    expect(mig).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/); // no embedded JWT
  });
});
