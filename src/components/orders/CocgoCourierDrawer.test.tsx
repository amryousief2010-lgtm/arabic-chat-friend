import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  salesQueue: vi.fn(), areaPriceHistory: vi.fn(), areaPriceQueue: vi.fn(),
}));
vi.mock("@/lib/cocgo/api", () => ({ cocgoApi: api }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { channel: () => ({ on: () => ({ subscribe: () => ({}) }) }), removeChannel: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CocgoCourierDrawer from "./CocgoCourierDrawer";

const boxRow = { assignment_id: "a1", order_id: "o1", order_number: "ORD-20261201-000001", fee_status: "proposed", fee_is_box: true, fee_base: 50, fee_proposed: 80, difference: 30, badge: "بوكس", area: "المعادي", courier_name: "م", fee_note: null };
const regularRow = { ...boxRow, assignment_id: "a2", fee_is_box: false };

describe("CocgoCourierDrawer", () => {
  beforeEach(() => { vi.clearAllMocks(); api.areaPriceQueue.mockResolvedValue([]); });
  it("is hidden for users with nothing (same as the old panels)", async () => {
    api.salesQueue.mockRejectedValue(new Error("غير مصرح")); api.areaPriceHistory.mockRejectedValue(new Error("غير مصرح"));
    render(<MemoryRouter><CocgoCourierDrawer cocgoOrdersCount={0} cocgoOnly={false} onShowCocgoOrders={() => {}} /></MemoryRouter>);
    await waitFor(() => expect(api.salesQueue).toHaveBeenCalled());
    expect(screen.queryByTestId("cocgo-drawer-button")).toBeNull();
  });
  it("badge counts only box decisions; drawer loads the log lazily and applies the filter", async () => {
    api.salesQueue.mockResolvedValue([boxRow, regularRow]);
    api.areaPriceHistory.mockImplementation(async (n: number) => (n === 1 ? [{ id: "h" }] : [{ id: "h1", changed_at: "2026-12-10T10:00:00Z", governorate: "القاهرة", area: "المعادي", old_price: 40, new_price: 60, courier_name: "م", source: "courier_screen", order_number: null }]));
    const onShow = vi.fn();
    render(<MemoryRouter><CocgoCourierDrawer cocgoOrdersCount={3} cocgoOnly={false} onShowCocgoOrders={onShow} /></MemoryRouter>);
    expect(await screen.findByTestId("cocgo-drawer-badge")).toHaveTextContent("1");
    expect(api.areaPriceHistory).toHaveBeenCalledTimes(1); // light peek only, before opening
    fireEvent.click(screen.getByTestId("cocgo-drawer-button"));
    fireEvent.click(await screen.findByRole("button", { name: "عرض طلبات المندوب الخاص في القائمة" }));
    expect(onShow).toHaveBeenCalledWith(true);
  });
});
