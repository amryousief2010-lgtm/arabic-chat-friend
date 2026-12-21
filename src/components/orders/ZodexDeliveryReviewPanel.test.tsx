import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const rpc = vi.fn(async () => ({ error: null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => (rpc as any)(...a) } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ZodexDeliveryReviewPanel from "./ZodexDeliveryReviewPanel";

const review: any = {
  id: "r1", kind: "delivery", order_id: "o1", bill_no: "ZX804113076", status: "pending", reasons: ["amount_differs"],
  order_number: "ORD-20261213-985932", customer_name: "عميل", moderator_name: "نورا", original_amount: 1550, delivered_amount: 1500,
  original_items: null, delivered_items: null, zodex_status_ar: "تسليم ناجح", created_at: "2026-12-15T10:00:00Z", confirmed_at: null,
};

describe("ZodexDeliveryReviewPanel (Orders page card)", () => {
  it("shows waybill, zodex status, amounts, coc status and collection", () => {
    render(<MemoryRouter><ZodexDeliveryReviewPanel reviews={[review]} orderStatus="delivered" collectionStatus="not_collected" canConfirm onConfirmed={() => {}} /></MemoryRouter>);
    expect(screen.getByText("ZX804113076")).toBeInTheDocument();
    expect(screen.getByText(/زودكس: تسليم ناجح/)).toBeInTheDocument();
    expect(screen.getByText("1,550")).toBeInTheDocument();
    expect(screen.getByText("1,500")).toBeInTheDocument();
    expect(screen.getByTestId("order-state-ORD-20261213-985932")).toHaveTextContent("تم التوصيل");
    expect(screen.getByTestId("order-state-ORD-20261213-985932")).toHaveTextContent("لم يتم التحصيل");
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("confirm calls the existing RPC and then onConfirmed", async () => {
    const done = vi.fn();
    render(<MemoryRouter><ZodexDeliveryReviewPanel reviews={[review]} orderStatus="delivered" collectionStatus="not_collected" canConfirm onConfirmed={done} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الاستلام رغم الاختلاف" }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("confirm_zodex_delivery_review", { p_review_id: "r1", p_note: null });
  });
  it("read-only roles get no confirm button", () => {
    render(<MemoryRouter><ZodexDeliveryReviewPanel reviews={[review]} orderStatus="delivered" collectionStatus="collected" canConfirm={false} onConfirmed={() => {}} /></MemoryRouter>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/للعرض فقط/)).toBeInTheDocument();
  });
});
