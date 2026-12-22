import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import EditOrderItemsDialog from "@/components/orders/EditOrderItemsDialog";

const db = vi.hoisted(() => ({ extra: undefined as number | undefined }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/integrations/supabase/client", () => {
  const products = [{ id: "p-kebda", name: "كبدة", price: 1530, unit: "kg" }];
  const from = (table: string) => {
    if (table === "products") {
      return { select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: products, error: null }) }) }) };
    }
    if (table === "orders") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: db.extra === undefined ? { source_warehouse_id: null } : { source_warehouse_id: null, extra_charge: db.extra },
                error: null,
              }),
          }),
        }),
      };
    }
    if (table === "order_offer_instances") {
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
    }
    return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
  };
  return { supabase: { from, rpc: (...args: unknown[]) => (rpcMock as (...a: unknown[]) => unknown)(...args) } };
});

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn(async () => ({ data: null, error: null })) }));

const regularLine = { id: "line-1", product_id: "p-kebda", product_name: "كبدة", quantity: 1, unit_price: 1530, offer_name: null };

async function open(props: { initialExtraCharge?: number } = {}) {
  render(
    <EditOrderItemsDialog
      open
      onOpenChange={() => {}}
      orderId="order-soha"
      initialItems={[regularLine] as any}
      initialDiscount={0}
      initialDeliveryFee={0}
      {...props}
      onSaved={() => {}}
    />,
  );
  await screen.findByText("الإجمالي بعد الخصم");
}

const shownTotal = () => screen.getByText("الإجمالي بعد الخصم").parentElement?.querySelector("span:last-child")?.textContent?.trim();

async function save() {
  fireEvent.click(screen.getByRole("button", { name: "حفظ التغييرات" }));
  await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));
  return (rpcMock.mock.calls[0] as unknown as [string, Record<string, unknown>])[1];
}

describe("EditOrderItemsDialog keeps سعر إضافي in the total", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
    Element.prototype.scrollIntoView = () => {};
  });
  beforeEach(() => {
    rpcMock.mockClear();
    db.extra = undefined;
  });

  it("shows سعر إضافي and includes it in الإجمالي بعد الخصم (ORD-20261222-125606)", async () => {
    db.extra = 120;
    await open({ initialExtraCharge: 120 });
    await waitFor(() => expect(screen.getByTestId("edit-items-extra-charge")).toBeTruthy());
    expect(screen.getByTestId("edit-items-extra-charge").textContent).toContain("سعر إضافي");
    expect(shownTotal()).toBe((1650).toLocaleString() + " ج.م");
  });

  it("saving passes p_total including extra_charge", async () => {
    db.extra = 120;
    await open({ initialExtraCharge: 120 });
    const args = await save();
    expect(args.p_subtotal).toBe(1530);
    expect(args.p_delivery_fee).toBe(0);
    expect(args.p_total).toBe(1650);
  });

  it("reads the stored extra charge even when the caller did not pass it", async () => {
    db.extra = 120;
    await open();
    await waitFor(() => expect(screen.getByTestId("edit-items-extra-charge")).toBeTruthy());
    const args = await save();
    expect(args.p_total).toBe(1650);
  });

  it("no extra charge: total stays the subtotal and no row is shown", async () => {
    db.extra = 0;
    await open({ initialExtraCharge: 0 });
    expect(screen.queryByTestId("edit-items-extra-charge")).toBeNull();
    expect(shownTotal()).toBe((1530).toLocaleString() + " ج.م");
    const args = await save();
    expect(args.p_total).toBe(1530);
  });

  it("typed shipping is added on top of extra charge", async () => {
    db.extra = 120;
    await open({ initialExtraCharge: 120 });
    const shipping = screen.getByText("الشحن").parentElement?.querySelector("input") as HTMLInputElement;
    fireEvent.change(shipping, { target: { value: "50" } });
    expect(shownTotal()).toBe((1700).toLocaleString() + " ج.م");
    const args = await save();
    expect(args.p_delivery_fee).toBe(50);
    expect(args.p_total).toBe(1700);
  });
});
