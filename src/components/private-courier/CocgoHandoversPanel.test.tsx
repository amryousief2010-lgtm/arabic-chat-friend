import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { CocgoStaffHandover } from "@/lib/cocgo/api";

const api = vi.hoisted(() => ({
  staffHandovers: vi.fn(),
  confirmHandover: vi.fn(),
  rejectHandover: vi.fn(),
}));
vi.mock("@/lib/cocgo/api", () => ({ cocgoApi: api }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { channel: () => ({ on: () => ({ subscribe: () => ({}) }) }), removeChannel: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { COCGO_TREASURY_POST_LINE, COCGO_ZERO_AMOUNT_HINT, CocgoHandoversPanel, cocgoTreasuryReference } from "./CocgoHandoversPanel";

const pending: CocgoStaffHandover = {
  handover_id: "11111111-1111-4111-8111-111111111111",
  courier_name: "مندوب الاختبار",
  status: "pending",
  declared_amount: 150,
  cash_collected: 180,
  shipping_kept: 30,
  expected_cash: 150,
  received_amount: null,
  variance: null,
  orders_count: 1,
  order_numbers: "ORD-1",
  declared_at: "2026-12-20T10:00:00Z",
  declare_note: null,
  confirmed_at: null,
  confirm_note: null,
  rejection_reason: null,
  posted_to_treasury: false,
};

const confirmed: CocgoStaffHandover = {
  ...pending,
  handover_id: "22222222-2222-4222-8222-222222222222",
  status: "confirmed",
  received_amount: 150,
  variance: 0,
  confirmed_at: "2026-12-20T12:00:00Z",
  posted_to_treasury: true,
};

describe("CocgoHandoversPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.confirmHandover.mockResolvedValue({ ok: true });
    api.rejectHandover.mockResolvedValue({ ok: true });
  });

  it("hides the optional treasury toggle and always posts on confirm", async () => {
    api.staffHandovers.mockResolvedValue([pending]);
    render(<CocgoHandoversPanel />);
    expect(await screen.findByText("مندوب الاختبار")).toBeInTheDocument();
    expect(screen.queryByText("إضافة المبلغ لخزينة المخزن الرئيسي (توريد مندوب)")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByTestId(`cocgo-treasury-line-${pending.handover_id}`)).toHaveTextContent(COCGO_TREASURY_POST_LINE);

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الاستلام" }));
    await waitFor(() => expect(api.confirmHandover).toHaveBeenCalledWith(pending.handover_id, 150, null, true));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining(COCGO_TREASURY_POST_LINE));
  });

  it("disables confirm and shows the zero-amount hint when the received amount is 0 or empty", async () => {
    api.staffHandovers.mockResolvedValue([pending]);
    render(<CocgoHandoversPanel />);
    const amount = await screen.findByDisplayValue("150");
    const confirmBtn = screen.getByRole("button", { name: "تأكيد الاستلام" });
    expect(confirmBtn).not.toBeDisabled();
    expect(screen.queryByTestId(`cocgo-zero-amount-hint-${pending.handover_id}`)).toBeNull();

    fireEvent.change(amount, { target: { value: "0" } });
    expect(screen.getByRole("button", { name: "تأكيد الاستلام" })).toBeDisabled();
    expect(screen.getByTestId(`cocgo-zero-amount-hint-${pending.handover_id}`)).toHaveTextContent(COCGO_ZERO_AMOUNT_HINT);
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الاستلام" }));
    expect(api.confirmHandover).not.toHaveBeenCalled();

    fireEvent.change(amount, { target: { value: "" } });
    expect(screen.getByRole("button", { name: "تأكيد الاستلام" })).toBeDisabled();
    expect(screen.getByTestId(`cocgo-zero-amount-hint-${pending.handover_id}`)).toHaveTextContent(COCGO_ZERO_AMOUNT_HINT);
  });

  it("shows the treasury reference on a confirmed posted row", async () => {
    api.staffHandovers.mockResolvedValue([confirmed]);
    render(<CocgoHandoversPanel />);
    expect(await screen.findByTestId(`cocgo-treasury-ref-${confirmed.handover_id}`)).toHaveTextContent(
      cocgoTreasuryReference(confirmed.handover_id),
    );
  });
});
