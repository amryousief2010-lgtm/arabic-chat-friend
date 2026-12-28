import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";

const invoke = vi.fn();
const inFn = vi.fn(async () => ({ data: [] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    from: () => ({ select: () => ({ in: (...a: unknown[]) => (inFn as any)(...a) }) }),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/orders/ZodexSectorSelect", () => ({ ZodexSectorSelect: () => <div data-testid="sector-select" /> }));

import { AGOUZA_WAREHOUSE_ID, MAIN_WAREHOUSE_ID } from "@/lib/zodexClassify";
import ZodexBulkSendDialog, {
  isAlreadySentToZodex,
  isBulkSendCandidate,
  splitBulkCandidatesByCairoDay,
  dropIdsFromSelection,
  type BulkCandidateOrder,
} from "./ZodexBulkSendDialog";

const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 3600 * 1000).toISOString();

const mk = (id: string, extra: Partial<BulkCandidateOrder> = {}): BulkCandidateOrder => ({
  id, order_number: "ORD-" + id, status: "pending", shipping_company: null, shipping_bill_no: null,
  customer_name: "عميل " + id, fulfillment_type: "delivery", created_at: now.toISOString(),
  source_warehouse_id: AGOUZA_WAREHOUSE_ID, source_warehouse_name: "مخزن فرع العجوزة", ...extra,
});

function dryRunReply(ids: string[]) {
  return {
    data: {
      dry_run: true, kill_switch_enabled: true, max_per_batch: 100, requested: ids.length, ready: ids.length, failed: 0,
      results: ids.map((id) => ({ order_id: id, order_number: "ORD-" + id, customer_name: "x", sector_id: 1, sector_name: "قطاع", ok: true, cod: 100, weight_kg: 1, errors: [], warnings: [] })),
    },
    error: null,
  };
}

beforeEach(() => {
  invoke.mockReset();
  invoke.mockImplementation(async (_fn: string, opts: any) => dryRunReply(opts.body.order_ids));
  inFn.mockClear();
});

const rowIds = () => screen.queryAllByTestId("zodex-bulk-row").map((el) => within(el).getByText(/^ORD-/).textContent);
const checkedBoxes = () => screen.queryAllByTestId("zodex-row-checkbox").filter((el) => el.getAttribute("aria-checked") === "true" || (el as HTMLInputElement).checked);

describe("ZodexBulkSendDialog — no auto-select, already-sent exclusion, today-first list", () => {
  it("opens with nothing selected, even when today's orders are ready", async () => {
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={[mk("t1"), mk("t2")]} onSent={() => {}} />);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(rowIds()).toEqual(["ORD-t1", "ORD-t2"]);
    await waitFor(() => expect(screen.getAllByText("جاهز للإرسال").length).toBe(2));
    expect(checkedBoxes().length).toBe(0);
    expect(screen.getByTestId("zodex-confirm-send")).toBeDisabled();
    expect(screen.getByTestId("zodex-confirm-send")).toHaveTextContent("(0)");
  });

  it("«تحديد الكل» selects only visible orders; moderator can tick one order herself", async () => {
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={[mk("t1"), mk("t2"), mk("old1", { created_at: daysAgo(2) })]} onSent={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("جاهز للإرسال").length).toBe(2));
    fireEvent.click(screen.getAllByTestId("zodex-row-checkbox")[0]);
    expect(checkedBoxes().length).toBe(1);
    fireEvent.click(screen.getByTestId("zodex-select-all"));
    expect(checkedBoxes().length).toBe(2);
    expect(screen.getByTestId("zodex-confirm-send")).toHaveTextContent("(2)");
    fireEvent.click(screen.getByTestId("zodex-clear-selection"));
    expect(checkedBoxes().length).toBe(0);
  });

  it("hides main-warehouse pickup, private courier, and unknown-warehouse orders from the moderator list", async () => {
    const orders = [
      mk("agouza-delivery"),
      mk("agouza-pickup", { fulfillment_type: "pickup" }),
      mk("main-pickup", { fulfillment_type: "pickup", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر" }),
      mk("kimo", { shipping_company: "مندوب خاص", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر" }),
      mk("agouza-kimo", { shipping_company: "مندوب خاص" }),
      mk("unknown", { source_warehouse_id: null, source_warehouse_name: null }),
    ];
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(rowIds()).toEqual(["ORD-agouza-delivery", "ORD-agouza-pickup"]);
    expect(invoke.mock.calls[0][1].body.order_ids).toEqual(["agouza-delivery", "agouza-pickup"]);
  });

  it("hides already-sent orders (bill no, zodex_shipment_id or zodex_sent_at)", async () => {
    const orders = [
      mk("ok"),
      mk("bill", { shipping_bill_no: "ZX1" }),
      mk("sid", { zodex_shipment_id: "12345" }),
      mk("sent", { zodex_sent_at: daysAgo(0) }),
    ];
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(rowIds()).toEqual(["ORD-ok"]);
    expect(invoke.mock.calls[0][1].body.order_ids).toEqual(["ok"]);
  });

  it("shows today's orders by default, hides older ones behind a toggle; hiding unselects them", async () => {
    const orders = [mk("t1"), mk("old1", { created_at: daysAgo(1) }), mk("old2", { created_at: daysAgo(3) })];
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("جاهز للإرسال").length).toBe(1));
    expect(rowIds()).toEqual(["ORD-t1"]);
    const toggle = screen.getByTestId("zodex-toggle-older");
    expect(toggle).toHaveTextContent("إظهار الطلبات الأقدم (2)");

    fireEvent.click(toggle);
    await waitFor(() => expect(rowIds()).toEqual(["ORD-t1", "ORD-old1", "ORD-old2"]));
    expect(screen.getByTestId("zodex-toggle-older")).toHaveTextContent("إخفاء الطلبات الأقدم (2)");
    // revealing older orders loads their readiness, without selecting them
    const lastDry = invoke.mock.calls[invoke.mock.calls.length - 1][1].body;
    expect(lastDry).toMatchObject({ dry_run: true, order_ids: ["t1", "old1", "old2"] });
    expect(checkedBoxes().length).toBe(0);
    expect(screen.getAllByTestId("zodex-older-badge").length).toBe(2);

    fireEvent.click(screen.getByTestId("zodex-select-all"));
    expect(checkedBoxes().length).toBe(3);
    fireEvent.click(screen.getByTestId("zodex-toggle-older"));
    await waitFor(() => expect(rowIds()).toEqual(["ORD-t1"]));
    expect(checkedBoxes().length).toBe(1); // t1 stays, the two hidden older ones were un-ticked
    expect(screen.getByTestId("zodex-confirm-send")).toHaveTextContent("(1)");
  });

  it("0 today + N older: says no unsent orders today and still offers the older toggle", async () => {
    const orders = [mk("old1", { created_at: daysAgo(1) }), mk("old2", { created_at: daysAgo(2) }), mk("old3", { created_at: daysAgo(2) })];
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    expect(screen.getByTestId("zodex-no-today")).toHaveTextContent("لا توجد طلبات غير مرسلة لزودكس من اليوم");
    expect(screen.queryByText(/لا توجد طلبات قيد الانتظار بدون بوليصة/)).toBeNull();
    const toggle = screen.getByTestId("zodex-toggle-older");
    expect(toggle).toHaveTextContent("إظهار الطلبات الأقدم (3)");
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    await waitFor(() => expect(rowIds()).toEqual(["ORD-old1", "ORD-old2", "ORD-old3"]));
    expect(checkedBoxes().length).toBe(0);
  });

  it("reopening the dialog resets to nothing selected and older orders hidden", async () => {
    const orders = [mk("t1"), mk("old1", { created_at: daysAgo(1) })];
    const { rerender } = render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("جاهز للإرسال").length).toBe(1));
    fireEvent.click(screen.getByTestId("zodex-toggle-older"));
    await waitFor(() => expect(rowIds()).toEqual(["ORD-t1", "ORD-old1"]));
    fireEvent.click(screen.getByTestId("zodex-select-all"));
    expect(checkedBoxes().length).toBe(2);
    rerender(<ZodexBulkSendDialog open={false} onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    rerender(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={orders} onSent={() => {}} />);
    await waitFor(() => expect(rowIds()).toEqual(["ORD-t1"]));
    expect(checkedBoxes().length).toBe(0);
  });

  it("shows remaining Zodex COD, including 0 ج.م for fully prepaid / zero-total orders, and keeps them selectable", async () => {
    invoke.mockImplementation(async (_fn: string, opts: any) => ({
      data: {
        dry_run: true, kill_switch_enabled: true, max_per_batch: 100, requested: opts.body.order_ids.length, ready: opts.body.order_ids.length, failed: 0,
        results: opts.body.order_ids.map((id: string) => ({
          order_id: id, order_number: "ORD-" + id, customer_name: "x", sector_id: 1, sector_name: "قطاع",
          ok: true, cod: id === "zero" ? 0 : id === "partial" ? 300 : 500, weight_kg: 1, errors: [], warnings: [],
        })),
      },
      error: null,
    }));
    render(<ZodexBulkSendDialog open onOpenChange={() => {}} orders={[
      mk("zero", { total: 0 }),
      mk("full", { total: 500 }),
      mk("partial", { total: 500 }),
    ]} onSent={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("جاهز للإرسال").length).toBe(3));
    const rows = screen.getAllByTestId("zodex-bulk-row");
    expect(within(rows[0]).getByTestId("zodex-row-cod")).toHaveTextContent("0 ج.م");
    expect(within(rows[0]).getByTestId("zodex-row-cod")).toHaveTextContent("لا يوجد مبلغ للتحصيل");
    expect(within(rows[1]).getByTestId("zodex-row-cod")).toHaveTextContent("500 ج.م");
    expect(within(rows[2]).getByTestId("zodex-row-cod")).toHaveTextContent("300 ج.م");
    expect(within(rows[2]).getByTestId("zodex-row-cod")).toHaveTextContent("الباقي بعد خصم المدفوع مقدماً");
    fireEvent.click(screen.getByTestId("zodex-select-all"));
    expect(checkedBoxes().length).toBe(3);
    expect(screen.getByTestId("zodex-confirm-send")).toHaveTextContent("(3)");
  });

  it("Orders.tsx loads zodex_shipment_id / zodex_sent_at in both fetch paths", () => {
    const src = readFileSync("src/pages/Orders.tsx", "utf8");
    expect(src.match(/'zodex_shipment_id','zodex_sent_at',/g)?.length).toBe(2);
    expect(src).toMatch(/zodex_shipment_id: \(order as any\)\.zodex_shipment_id/);
    expect(src).toMatch(/zodex_shipment_id: o\.zodex_shipment_id/);
  });
});

describe("Zodex bulk send — pure helpers", () => {
  it("isAlreadySentToZodex / isBulkSendCandidate", () => {
    expect(isAlreadySentToZodex(mk("a"))).toBe(false);
    expect(isAlreadySentToZodex(mk("a", { shipping_bill_no: "  " }))).toBe(false);
    expect(isAlreadySentToZodex(mk("a", { shipping_bill_no: "ZX1" }))).toBe(true);
    expect(isAlreadySentToZodex(mk("a", { zodex_shipment_id: "99" }))).toBe(true);
    expect(isAlreadySentToZodex(mk("a", { zodex_sent_at: "2026-12-21T10:00:00Z" }))).toBe(true);
    expect(isBulkSendCandidate(mk("a", { zodex_sent_at: "2026-12-21T10:00:00Z" }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", { shipping_company: "زودكس" }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", { status: "delivered" }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", { fulfillment_type: "pickup" }))).toBe(true);
    expect(isBulkSendCandidate(mk("a", {
      fulfillment_type: "pickup", source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", {
      fulfillment_type: "delivery", shipping_company: "مندوب خاص",
      source_warehouse_id: MAIN_WAREHOUSE_ID, source_warehouse_name: "المخزن الرئيسي - المقر",
    }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", {
      fulfillment_type: "delivery", shipping_company: "مندوب خاص",
    }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", { source_warehouse_id: null, source_warehouse_name: null }))).toBe(false);
    expect(isBulkSendCandidate(mk("a", {
      source_warehouse_id: "rehearsal-agouza", source_warehouse_name: "مخزن فرع العجوزة",
    }))).toBe(true);
    expect(isBulkSendCandidate(mk("a", { total: 0 }))).toBe(true);
    expect(isBulkSendCandidate(mk("a", { total: 500 }))).toBe(true);
  });

  it("splits by Cairo calendar day; missing created_at counts as today", () => {
    // 2026-12-22 21:30 UTC = 2026-12-22 23:30 Cairo; 2026-12-21 22:30 UTC = 2026-12-22 00:30 Cairo
    const ref = new Date("2026-12-22T21:30:00Z");
    const list = [
      { id: "a", created_at: "2026-12-21T22:30:00Z" },
      { id: "b", created_at: "2026-12-21T21:30:00Z" },
      { id: "c", created_at: null },
      { id: "d" },
      { id: "e", created_at: "garbage" },
    ];
    const { todayCandidates, olderCandidates } = splitBulkCandidatesByCairoDay(list, ref);
    expect(todayCandidates.map((x) => x.id)).toEqual(["a", "c", "d", "e"]);
    expect(olderCandidates.map((x) => x.id)).toEqual(["b"]);
  });

  it("dropIdsFromSelection removes hidden ids only", () => {
    expect([...dropIdsFromSelection(new Set(["a", "b", "c"]), ["b", "z"])]).toEqual(["a", "c"]);
  });
});
