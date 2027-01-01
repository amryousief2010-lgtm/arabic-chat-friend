import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import EditOrderItemsDialog from "@/components/orders/EditOrderItemsDialog";
import { zodexCollectAmount } from "../../lib/zodexClassify";

const db = vi.hoisted(() => ({
  order: {} as Record<string, unknown>,
  auth: { user: { id: "u1" } } as { user: { id: string }; [key: string]: unknown },
  rpc: vi.fn(),
  loadError: false,
  rows: [] as Record<string, unknown>[],
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useOptionalAuth: () => db.auth }));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    if (table === "products") {
      return { select: () => ({ eq: () => ({ order: () => Object.assign(Promise.resolve({ data: [{ id: "p1", name: "منتج", price: 1500, unit: "قطعة" }], error: null }), { returns: async () => ({ data: [{ id: "p1", name: "منتج", price: 1500, unit: "قطعة" }], error: null }) }) }) }) };
    }
    if (table === "orders") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve(db.loadError
              ? { data: null, error: { message: "load failed" } }
              : { data: { ...db.order }, error: null }),
          }),
        }),
      };
    }
    if (table === "order_items") {
      return { select: () => ({ eq: () => Promise.resolve({ data: db.rows.map((r) => ({ ...r })), error: null }) }) };
    }
    return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
  };
  return { supabase: { from, rpc: (...args: unknown[]) => db.rpc(...args) } };
});


vi.mock("@/lib/agouzaReservations", () => ({
  AGOUZA_WAREHOUSE_ID: "agouza",
  fetchOrderSourceWarehouseId: vi.fn(async () => "main"),
  releaseAgouzaForOrder: vi.fn(),
  reserveAgouzaForOrder: vi.fn(),
}));

const line = { id: "line-1", product_id: "p1", product_name: "منتج", quantity: 1, unit_price: 1500 };

function view(saved = vi.fn(), refreshed = vi.fn(), closed = vi.fn()) {
  return (
    <EditOrderItemsDialog open onOpenChange={closed} orderId="order-1"
      initialItems={[line]} initialDiscount={0} initialDeliveryFee={0}
      onSaved={saved} onDepositSaved={refreshed} />
  );
}

async function openSection(saved = vi.fn(), refreshed = vi.fn(), closed = vi.fn()) {
  const rendered = render(view(saved, refreshed, closed));
  await screen.findByTestId("edit-order-deposit");
  return rendered;
}

function fill(amount: string, method = "instapay", note = "") {
  fireEvent.change(screen.getByTestId("edit-deposit-amount"), { target: { value: amount } });
  fireEvent.change(screen.getByTestId("edit-deposit-method"), { target: { value: method } });
  fireEvent.change(screen.getByTestId("edit-deposit-note"), { target: { value: note } });
}

const save = () => fireEvent.click(screen.getByRole("button", { name: "حفظ التغييرات" }));
const calls = () => db.rpc.mock.calls.map(([fn]) => fn);

function setDiscount(value: string) {
  const input = screen.getByText("الخصم (يُخصم من الإجمالي)").parentElement!.querySelector("input")!;
  fireEvent.change(input, { target: { value } });
}

describe("EditOrderItemsDialog deposit", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
    Element.prototype.scrollIntoView = () => {};
  });

  beforeEach(() => {
    vi.clearAllMocks();
    db.loadError = false;
    db.rows = [line];
    db.auth = { user: { id: "u1" }, isSalesManager: true };
    db.order = {
      id: "order-1", status: "pending", created_by: "u2", total: 1500, extra_charge: 0,
      deposit_amount: 0, instapay_amount: 0, vodafone_cash_amount: 0, bank_transfer_amount: 0,
      payment_status: "unpaid", collection_status: "pending", collection_method: null,
    };
    db.rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
      if (fn === "save_order_items_edit") {
        db.order = { ...db.order, total: args.p_total };
        db.rows = (args.p_items as Record<string, unknown>[])
          .filter((it) => !it._deleted)
          .map((it, i) => ({ ...it, id: it.id ?? "new-line-" + i }));
        return { data: null, error: null };
      }
      if (fn === "order_set_prepaid_deposit") {
        db.order = { ...db.order, deposit_amount: args.p_amount };
        return { data: { ok: true, deposit_amount: args.p_amount, total: db.order.total, remaining_due: Number(db.order.total) - Number(args.p_amount) }, error: null };
      }
      return { data: null, error: null };
    });
  });

  it("places deposit fields in the totals block and saves items before the deposit with one button", async () => {
    const saved = vi.fn();
    await openSection(saved);
    const section = screen.getByTestId("edit-order-deposit");
    // The deposit group follows the total itself inside the same totals block.
    expect(screen.getByText("الإجمالي بعد الخصم").parentElement!.nextElementSibling).toBe(section);
    expect(section.parentElement).toBe(screen.getByText("المجموع الفرعي للأصناف").closest(".border-t"));
    expect(within(section).getByTestId("edit-deposit-amount")).toBeTruthy();
    expect(within(section).getByTestId("edit-deposit-note")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "حفظ العربون" })).toBeNull();
    expect(screen.queryByTestId("edit-deposit-save")).toBeNull();

    const options = within(screen.getByTestId("edit-deposit-method")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["اختر طريقة الدفع", "فودافون كاش", "إنستاباي", "تحويل بنكي", "نقدي في الشركة", "أخرى"]);

    fill("١٠٠", "vodafone_cash", "  مرجع  ");
    expect(screen.getByTestId("edit-deposit-summary").textContent).toContain("المطلوب تحصيله");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,400 ج.م");

    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit", "order_set_prepaid_deposit"]);
    expect(db.rpc).toHaveBeenNthCalledWith(1, "save_order_items_edit", expect.objectContaining({ p_total: 1500 }));
    expect(db.rpc).toHaveBeenNthCalledWith(2, "order_set_prepaid_deposit", {
      p_order_id: "order-1", p_amount: 100, p_method: "vodafone_cash", p_note: "مرجع",
    });
    const collect = zodexCollectAmount(Number(db.order.total), 100);
    expect(collect).toBe(1400);
    expect(Number(db.order.total) - Number(db.order.deposit_amount) - Number(collect)).toBe(0);
  });

  it("calculates and validates against the new discounted total", async () => {
    const saved = vi.fn();
    await openSection(saved);
    setDiscount("200");
    fill("1400");
    expect(screen.getByText("العربون أكبر من إجمالي الطلب")).toBeTruthy();
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("العربون أكبر من إجمالي الطلب"));
    expect(db.rpc).not.toHaveBeenCalled();

    setDiscount("100");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("0 ج.م");
    setDiscount("-100");
    fill("1550");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("50 ج.م");

    setDiscount("100");
    fill("100.25");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,299.75 ج.م");
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(db.rpc).toHaveBeenNthCalledWith(1, "save_order_items_edit", expect.objectContaining({ p_total: 1400 }));
    expect(Number(db.order.total) - Number(db.order.deposit_amount) - 1299.75).toBeCloseTo(0, 8);
  });

  it("allows a deposit above the old total when the new total is large enough", async () => {
    const saved = vi.fn();
    await openSection(saved);
    fireEvent.change(screen.getByTestId("qty-input"), { target: { value: "2" } });
    fill("2000");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,000 ج.م");
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit", "order_set_prepaid_deposit"]);
  });

  it("does not call the deposit RPC when the deposit is unchanged", async () => {
    db.order = { ...db.order, deposit_amount: 300 };
    const saved = vi.fn();
    await openSection(saved);
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,200 ج.م");
    fireEvent.change(screen.getByTestId("edit-deposit-amount"), { target: { value: "400" } });
    fireEvent.change(screen.getByTestId("edit-deposit-amount"), { target: { value: "300" } });
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit"]);
  });

  it("waits for the items save to finish before saving the deposit", async () => {
    let finish!: () => void;
    const implementation = db.rpc.getMockImplementation()!;
    db.rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
      if (fn === "save_order_items_edit") await new Promise<void>((resolve) => { finish = resolve; });
      return implementation(fn, args);
    });
    const saved = vi.fn();
    await openSection(saved);
    fill("100");
    save();
    await waitFor(() => expect(calls()).toEqual(["save_order_items_edit"]));
    expect(calls()).not.toContain("order_set_prepaid_deposit");
    fireEvent.click(screen.getByRole("button", { name: "جاري الحفظ..." }));
    finish();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit", "order_set_prepaid_deposit"]);
  });

  it("does not save the deposit if saving items fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    db.rpc.mockImplementation(async () => ({ data: null, error: { message: "فشل حفظ المنتجات" } }));
    const saved = vi.fn();
    await openSection(saved);
    fill("100");
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("فشل حفظ المنتجات"));
    expect(calls()).toEqual(["save_order_items_edit"]);
    expect(saved).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it.each([
    ["الحساب", { isAccountant: true }],
    ["المدير", { isGeneralManager: true }],
    ["التنفيذي", { isExecutiveManager: true }],
    ["المخزن", { isWarehouseSupervisor: true }],
    ["المبيعات", { isSalesManager: true }],
  ])("shows deposit fields for %s", async (_name, role) => {
    db.auth = { user: { id: "u1" }, ...role };
    const saved = vi.fn();
    await openSection(saved);
    expect(screen.getByTestId("edit-deposit-amount")).toBeEnabled();
    fill("100");
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit", "order_set_prepaid_deposit"]);
  });

  it("allows a moderator only on their own order", async () => {
    db.auth = { user: { id: "u2" }, isSalesModerator: true };
    const saved = vi.fn();
    await openSection(saved);
    expect(screen.getByTestId("edit-deposit-amount")).toBeEnabled();
    fill("100");
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit", "order_set_prepaid_deposit"]);
  });

  it.each([
    ["مودريتور لطلب آخر", { isSalesModerator: true }],
    ["تسويق", { isMarketingSalesManager: true }],
    ["مندوب", {}],
  ])("hides deposit fields from %s", async (_name, role) => {
    db.auth = { user: { id: "u1" }, ...role };
    const saved = vi.fn();
    render(view(saved));
    await screen.findByText("الإجمالي بعد الخصم");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByTestId("edit-order-deposit")).toBeNull();
    expect(db.rpc).not.toHaveBeenCalled();
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit"]);
  });

  it.each([
    ["delivered", { status: "delivered" }],
    ["cancelled", { status: "cancelled" }],
    ["collected", { collection_status: "collected" }],
    ["mixed", { collection_method: "mixed_payment" }],
  ])("locks the deposit when %s", async (_name, change) => {
    db.order = { ...db.order, deposit_amount: 200, ...change };
    const saved = vi.fn();
    await openSection(saved);
    expect(screen.getByTestId("edit-deposit-locked")).toBeTruthy();
    expect(screen.getByTestId("edit-deposit-amount")).toBeDisabled();
    expect(screen.getByTestId("edit-deposit-method")).toBeDisabled();
    expect(screen.getByTestId("edit-deposit-note")).toBeDisabled();
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,300 ج.م");
    fill("100");
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("قبل التسليم فقط")));
    expect(db.rpc).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it("does not write a deposit for a locked order during a normal save", async () => {
    db.order = { ...db.order, deposit_amount: 200, status: "delivered" };
    const saved = vi.fn();
    await openSection(saved);
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(calls()).toEqual(["save_order_items_edit"]);
  });

  it.each([
    ["-1", "instapay", "", "مبلغ العربون غير صحيح"],
    ["1501", "instapay", "", "العربون أكبر من إجمالي الطلب"],
    ["1500.01", "instapay", "", "العربون أكبر من إجمالي الطلب"],
    ["abc", "instapay", "", "مبلغ العربون غير صحيح"],
    ["100", "", "", "اختر طريقة دفع العربون"],
    ["100", "other", "", "اكتب ملاحظة لطريقة «أخرى»"],
  ])("rejects invalid deposit %s / %s", async (amount, method, note, message) => {
    await openSection();
    fill(amount, method, note);
    expect(screen.getByText(message)).toBeTruthy();
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("supports clearing an existing deposit", async () => {
    db.order = { ...db.order, deposit_amount: 300 };
    const saved = vi.fn();
    await openSection(saved);
    fill("0", "cash_office");
    expect(screen.getByTestId("edit-deposit-remaining").textContent).toBe("1,500 ج.م");
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(db.rpc).toHaveBeenCalledWith("order_set_prepaid_deposit", {
      p_order_id: "order-1", p_amount: 0, p_method: "cash_office", p_note: null,
    });
  });

  it("keeps the dialog and deposit after a partial failure and allows a safe retry", async () => {
    const implementation = db.rpc.getMockImplementation()!;
    let fail = true;
    db.rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
      if (fn === "order_set_prepaid_deposit" && fail) return { data: null, error: { message: "الطلب محصَّل بالفعل" } };
      return implementation(fn, args);
    });
    const saved = vi.fn(), refreshed = vi.fn(), closed = vi.fn();
    await openSection(saved, refreshed, closed);
    setDiscount("100");
    fill("100", "bank_transfer");
    save();
    await waitFor(() => expect(screen.getByTestId("edit-deposit-save-error")).toBeTruthy());
    const message = screen.getByTestId("edit-deposit-save-error").textContent!;
    expect(message).toContain("تم حفظ المنتجات والخصم، لكن لم يتم حفظ العربون");
    expect(message).toContain("الطلب محصَّل بالفعل");
    expect(toast.error).toHaveBeenCalledWith(message);
    expect(toast.success).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalledWith(false);
    expect(refreshed).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("edit-deposit-amount")).toHaveValue("100");
    expect(db.order.total).toBe(1400);
    expect(db.order.deposit_amount).toBe(0);

    fail = false;
    await waitFor(() => expect(screen.getByRole("button", { name: "حفظ التغييرات" })).toBeEnabled());
    save();
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(db.order.deposit_amount).toBe(100);
  });

  it("does not allow recording when loading the order fails", async () => {
    db.loadError = true;
    render(view());
    await screen.findByRole("alert");
    expect(screen.queryByTestId("edit-order-deposit")).toBeNull();
  });
});
