import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React, { useState } from "react";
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

function mount(overrides: Record<string, unknown> = {}) {
  const initial = {
    id: "order-1", total: 1500, courier_cash_due: 1500,
    vodafone_cash_amount: 0, instapay_amount: 0, bank_transfer_amount: 0,
    other_amount: 0, free_amount: 0, deposit_amount: 0,
    transfer_reference: "", collection_method: null, ...overrides,
  };
  const updates: Record<string, unknown>[] = [];
  const supabase = {
    from: () => ({
      update: (value: Record<string, unknown>) => ({
        eq: async () => { updates.push(value); return { error: null }; },
      }),
      insert: async () => ({ error: null }),
    }),
  };
  const deps: Record<string, unknown> = {
    React, useState, initial, supabase, toast: { success: vi.fn(), error: vi.fn() },
    user: { id: "u1" }, handleStatusChange: vi.fn(),
    Dialog, DialogContent, DialogHeader, DialogTitle, Button, Input,
  };
  const Harness = new Function(...Object.keys(deps), code)(...Object.values(deps));
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "open" }));
  return { updates };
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
    const { updates } = mount();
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
    (label) => {
      mount();
      change(label, "250.25");
      expect(cash()).toHaveValue(1249.75);
      expect(saveButton()).toBeEnabled();
      change(label, "");
      expect(cash()).toHaveValue(1500);
      expect(saveButton()).toBeEnabled();
    }
  );

  it("subtracts all other fields together", () => {
    mount();
    change("عربون محوّل مقدماً", "100");
    change("Vodafone Cash", "200");
    change("InstaPay", "300");
    change("تحويل بنكي", "150");
    change("أخرى", "50");
    change("مجاني / معفى", "25.10");
    expect(cash()).toHaveValue(674.9);
    expect(saveButton()).toBeEnabled();
  });

  it("corrects an initially unbalanced distribution when a reference or note changes", () => {
    mount({ courier_cash_due: 0 });
    expect(saveButton()).toBeDisabled();
    expect(screen.getByTestId("mixed-distribution-disabled-reason")).toHaveTextContent("أقل من إجمالي الطلب بمقدار 1,500");
    change("رقم مرجع التحويل", "ref");
    expect(cash()).toHaveValue(1500);
    expect(saveButton()).toBeEnabled();
    change("ملاحظات التحصيل", "ملاحظة");
    expect(cash()).toHaveValue(1500);
  });

  it("preserves manually edited cash, explains why saving is disabled, and resets on reopening", () => {
    mount();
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
    change("عربون محوّل مقدماً", "100");
    expect(cash()).toHaveValue(1400);
    expect(saveButton()).toBeEnabled();
  });

  it("disables saving and explains when other amounts exceed the order total", () => {
    const { updates } = mount();
    change("عربون محوّل مقدماً", "1600");
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("أكبر من إجمالي الطلب بمقدار 100");
    expect(updates).toHaveLength(0);
    change("عربون محوّل مقدماً", "1500");
    expect(cash()).toHaveValue(0);
    expect(saveButton()).toBeEnabled();
  });
});
