import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const reviews = [
  { id: "r1", kind: "delivery", order_id: "o1", bill_no: "ZX804113076", status: "pending", reasons: ["amount_differs"], order_number: "ORD-20261213-985932",
    customer_name: "عميل", moderator_name: "نورا", original_amount: 1550, delivered_amount: 1500, original_items: null, delivered_items: null, zodex_status_ar: "تسليم ناجح", created_at: "2026-12-15T10:00:00Z", confirmed_at: null },
  { id: "r2", kind: "sync_conflict", order_id: "o2", bill_no: "ZX1", status: "pending", reasons: [], order_number: "ORD-20261208-085027",
    customer_name: "عميل ٢", moderator_name: "هاجر", original_amount: null, delivered_amount: null, original_items: null, delivered_items: null, zodex_status_ar: null, created_at: "2026-12-15T10:00:00Z", confirmed_at: null },
];
const orders = [
  { id: "o1", status: "delivered", collection_status: "not_collected" },
  { id: "o2", status: "cancelled", collection_status: "collected" },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "orders") return { select: () => ({ in: async () => ({ data: orders, error: null }) }) };
      const chain: any = {
        select: () => chain, order: () => chain, limit: () => chain, eq: () => chain,
        then: (res: any, rej: any) => Promise.resolve({ data: reviews, error: null }).then(res, rej),
      };
      return chain;
    },
    rpc: async () => ({ error: null }),
  },
}));

import { ZodexDeliveryReviewsTab } from "./ZodexDeliveryReviewsTab";

describe("ZodexDeliveryReviewsTab", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("order link opens the Orders page searched for that order (not /orders/:id)", async () => {
    render(<MemoryRouter><ZodexDeliveryReviewsTab /></MemoryRouter>);
    const link = await screen.findByRole("link", { name: "ORD-20261213-985932" });
    expect(link).toHaveAttribute("href", "/orders?q=ORD-20261213-985932");
    expect(link).not.toHaveAttribute("target", "_blank");
  });
  it("shows the coc order status and collection state on each card", async () => {
    render(<MemoryRouter><ZodexDeliveryReviewsTab /></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId("order-state-ORD-20261213-985932")).toBeInTheDocument());
    expect(screen.getByTestId("order-state-ORD-20261213-985932")).toHaveTextContent("تم التوصيل");
    expect(screen.getByTestId("order-state-ORD-20261213-985932")).toHaveTextContent("لم يتم التحصيل");
    expect(screen.getByTestId("order-state-ORD-20261208-085027")).toHaveTextContent("مرتجع");
    expect(screen.getByTestId("order-state-ORD-20261208-085027")).toHaveTextContent("تم التحصيل");
  });
});
