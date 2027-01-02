import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React, { useState, useRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Render the actual distribution dialog and save handler from Orders.tsx
// without loading the rest of the large orders page.
const source = readFileSync("src/pages/Orders.tsx", "utf8");
function extract(start: string, end: string) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error("Distribution dialog code not found: " + start);
  return source.slice(a, b);
}
const state = extract("  const [mixedDlgOrderId,", "  // Auto-open mixed collection dialog");
const logic = extract("  const changeMixedField =", "  // تحديث طريقة التحصيل + إعادة حساب المبلغ المطلوب من المندوب.");
const dialog = extract("      {/* توزيع مبالغ التحصيل المختلط */}", "      {/* اختيار طريقة التحصيل قبل تأكيد التسليم");

const code = ts.transpileModule(
  "return function Harness() {\n" +
  "const [orders, setOrders] = useState<any[]>([initial]);\n" +
  state + "\n" + logic +
  "\nreturn (<><button onClick={() => openMixedDialog('order-1')}>open</button>" +
  dialog + "</>); }",
  { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None } }
).outputText;

function mount(overrides: Record<string, unknown> = {}, storedOverrides: Record<string, unknown> | null = null, storedFails = false) {
  const initial = {
    id: "order-1", total: 1500, courier_cash_due: 1500,
    vodafone_cash_amount: 0, instapay_amount: 0, bank_transfer_amount: 0,
    other_amount: 0, free_amount: 0, deposit_amount: 0,
    transfer_reference: "", collection_method: null, ...overrides,
  };
  const updates: Record<string, unknown>[] = [];
  // The dialog loads the stored collection/deposit values from the database when it opens.
  const stored: Record<string, unknown> = { ...initial, ...(storedOverrides ?? {}) };
  const supabase = {
    from: () => ({
      update: (value: Record<string, unknown>) => ({
        eq: async () => { updates.push(value); return { error: null }; },
      }),
      insert: async () => ({ error: null }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => (storedFails ? { data: null, error: { message: "load failed" } } : { data: stored, error: null }),
        }),
      }),
    }),
  };
  const deps: Record<string, unknown> = {
    React, useState, useRef, initial, supabase, toast: { success: vi.fn(), error: vi.fn() },
    user: { id: "u1" }, handleStatusChange: vi.fn(),
    Dialog, DialogContent, DialogHeader, DialogTitle, Button, Input,
  };
  const Harness = new Function(...Object.keys(deps), code)(...Object.values(deps));
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "open" }));
  return { updates };
}

async function mountLoaded(overrides: Record<string, unknown> = {}, storedOverrides: Record<string, unknown> | null = null, storedFails = false) {
  const result = mount(overrides, storedOverrides, storedFails);
  if (storedFails) await waitFor(() => expect(screen.getByTestId("mixed-stored-load-error")).toBeInTheDocument());
  else await waitFor(() => expect(screen.queryByTestId("mixed-stored-loading")).toBeNull());
  return result;
}

function field(label: string): HTMLInputElement {
  const element = screen.getAllByText((_, el) => el?.tagName === "LABEL" && !!el.textContent?.includes(label))[0];
  return element.parentElement!.querySelector("input")!;
}
function change(label: string, value: string) {
  fireEvent.change(field(label), { target: { value } });
}
const cash = () => field("كاش مع المندوب");
const saveButton = () => screen.getByRole("button", { name: "حفظ التوزيع" });

describe("Orders mixed collection distribution dialog", () => {
  it("automatically sets cash on delivery when the deposit changes and saves a reconciled distribution", async () => {
    const { updates } = await mountLoaded();
    change("عربون محوّل مقدماً", "100");
    expect(cash()).toHaveValue(1400);
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByTestId("mixed-distribution-disabled-reason")).toBeNull();

    fireEvent.click(saveButton());
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toEqual(expect.objectContaining({
      deposit_amount: 100, courier_cash_due: 1400, collection_method: "mixed_payment",
    }));
    expect(1500 - Number(updates[0].deposit_amount) - Number(updates[0].courier_cash_due)).toBe(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each(["Vodafone Cash", "InstaPay", "تحويل بنكي", "أخرى", "مجاني / معفى", "عربون محوّل مقدماً"])(
    "recalculates cash when %s changes",
    async (label) => {
      await mountLoaded();
      change(label, "250.25");
      expect(cash()).toHaveValue(1249.75);
      expect(saveButton()).toBeEnabled();
      change(label, "");
      expect(cash()).toHaveValue(1500);
      expect(saveButton()).toBeEnabled();
    }
  );

  it("subtracts all other fields together", async () => {
    await mountLoaded();
    change("عربون محوّل مقدماً", "100");
    change("Vodafone Cash", "200");
    change("InstaPay", "300");
    change("تحويل بنكي", "150");
    change("أخرى", "50");
    change("مجاني / معفى", "25.10");
    expect(cash()).toHaveValue(674.9);
    expect(saveButton()).toBeEnabled();
  });

  it("corrects an initially unbalanced distribution when a reference or note changes", async () => {
    await mountLoaded({ courier_cash_due: 0 });
    expect(saveButton()).toBeDisabled();
    expect(screen.getByTestId("mixed-distribution-disabled-reason")).toHaveTextContent("أقل من إجمالي الطلب بمقدار 1,500");
    change("رقم مرجع التحويل", "ref");
    expect(cash()).toHaveValue(1500);
    expect(saveButton()).toBeEnabled();
    change("ملاحظات التحصيل", "ملاحظة");
    expect(cash()).toHaveValue(1500);
  });

  it("preserves manually edited cash, explains why saving is disabled, and resets on reopening", async () => {
    await mountLoaded();
    change("كاش مع المندوب", "1200");
    change("عربون محوّل مقدماً", "100");
    expect(cash()).toHaveValue(1200);
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("أقل من إجمالي الطلب بمقدار 200");
    expect(screen.getByRole("alert")).toHaveTextContent("يدوياً");

    change("كاش مع المندوب", "1500");
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("أكبر من إجمالي الطلب بمقدار 100");

    change("كاش مع المندوب", "1400");
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();

    change("كاش مع المندوب", "1200");
    fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
    fireEvent.click(screen.getByRole("button", { name: "open" }));
    await waitFor(() => expect(screen.queryByTestId("mixed-stored-loading")).toBeNull());
    change("عربون محوّل مقدماً", "100");
    expect(cash()).toHaveValue(1400);
    expect(saveButton()).toBeEnabled();
  });

  it("disables saving and explains when other amounts exceed the order total", async () => {
    const { updates } = await mountLoaded();
    change("عربون محوّل مقدماً", "1600");
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("أكبر من إجمالي الطلب بمقدار 100");
    expect(updates).toHaveLength(0);
    change("عربون محوّل مقدماً", "1500");
    expect(cash()).toHaveValue(0);
    expect(saveButton()).toBeEnabled();
  });
  it("shows the stored deposit when the list row did not load it, and keeps it after saving the distribution", async () => {
    // The orders list row has no deposit_amount / bank / other / reference columns.
    const listRow = {
      id: "order-1", total: 1500, courier_cash_due: 0,
      vodafone_cash_amount: 0, instapay_amount: 0, free_amount: 0, transfer_reference: undefined,
      collection_method: null,
    };
    delete (listRow as Record<string, unknown>).transfer_reference;
    const { updates } = await mountLoaded(listRow, {
      deposit_amount: 200, deposit_method: "instapay", bank_transfer_amount: 0, other_amount: 0, transfer_reference: null,
      courier_cash_due: 0,
    });
    expect(field("عربون محوّل مقدماً")).toHaveValue(200);
    expect(screen.getByTestId("mixed-stored-deposit-method")).toHaveTextContent("إنستاباي");

    // Saving straight away keeps the stored deposit; the cash field is balanced by the user/auto-balance before saving.
    change("رقم مرجع التحويل", "ref");
    expect(cash()).toHaveValue(1300);
    expect(saveButton()).toBeEnabled();
    fireEvent.click(saveButton());
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toEqual(expect.objectContaining({ deposit_amount: 200, courier_cash_due: 1300, collection_method: "mixed_payment" }));
    expect(Number(updates[0].deposit_amount)).not.toBe(0);
    // total after discount 1500 − deposit 200 − cash 1300 = 0
    expect(1500 - Number(updates[0].deposit_amount) - Number(updates[0].courier_cash_due)).toBe(0);
  });

  it("keeps stored bank and other amounts that the list row did not load", async () => {
    const listRow = { id: "order-1", total: 1500, courier_cash_due: 900, vodafone_cash_amount: 0, instapay_amount: 0, free_amount: 0, collection_method: "mixed_payment" };
    const { updates } = await mountLoaded(listRow, { deposit_amount: 200, deposit_method: "vodafone_cash", bank_transfer_amount: 300, other_amount: 100, transfer_reference: "TR-9" });
    expect(field("تحويل بنكي")).toHaveValue(300);
    expect(field("أخرى")).toHaveValue(100);
    expect(field("رقم مرجع التحويل")).toHaveValue("TR-9");
    fireEvent.click(saveButton());
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toEqual(expect.objectContaining({ deposit_amount: 200, bank_transfer_amount: 300, other_amount: 100, transfer_reference: "TR-9" }));
    expect(1500 - Number(updates[0].courier_cash_due) - Number(updates[0].deposit_amount) - Number(updates[0].bank_transfer_amount) - Number(updates[0].other_amount)).toBe(0);
  });

  it("does not save the distribution when the stored deposit could not be loaded", async () => {
    const { updates } = await mountLoaded({ deposit_amount: 200 }, null, true);
    expect(saveButton()).toBeDisabled();
    fireEvent.click(saveButton());
    expect(updates).toHaveLength(0);
  });
});
