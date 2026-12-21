import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { CocgoOrder } from "@/lib/cocgo/api";

vi.mock("@/lib/cocgo/goApi", () => ({ cocgoApi: { routes: async () => [] } }));
import { OrdersView } from "./CocgoOrdersList";

const mk = (i: number, name: string, phone: string, extra: Partial<CocgoOrder> = {}): CocgoOrder => ({
  assignment_id: "a" + i, order_number: "ORD-2026121" + i + "-00000" + i, status: "assigned", customer_first_name: name.split(" ")[0], area: "طنطا", phone_masked: phone,
  address: "x", items: [], expected_amount: 100, delivery_fee: 0, postponed_until: null, assigned_at: "2026-12-14T10:00:00Z", fee_status: "confirmed",
  order_date: "2026-12-14T10:00:00Z", customer_name: name, customer_phone: phone, customer_phone2: null, governorate: "الغربية", area_key: "tanta", area_governorate: "الغربية",
  return_status: null, offers: [], order_total: 100, remaining_due: 100, prepaid_total: 0, ...extra,
} as unknown as CocgoOrder);
const rows = [mk(1, "محمد أحمد", "01099934583"), mk(2, "إيمان عبد الله", "01122334455"), mk(3, "آلاء حامد", "01201112223")];
const shown = (c: HTMLElement) => [...c.querySelectorAll('[data-testid^="order-"]')].map((e) => e.getAttribute("data-testid"));

describe("OrdersView search (cocgo /go/orders and /go/road)", () => {
  it.each([
    ["محمد", 1], ["ايمان", 1], ["عبدالله", 1], ["احمد محمد", 1], ["الاء", 1], ["4583", 1], ["01099934583", 1], ["+20 109 993 4583", 1], ["١٠٩٩٩٣٤٥٨٣", 1],
    ["\u202a01099934583\u202c", 1], ["خالد", 0],
  ])("query %j → %i order(s)", async (q, n) => {
    const { container } = render(<OrdersView rows={rows} loading={false} empty="e" renderCard={() => null} />);
    fireEvent.change(screen.getByLabelText("بحث"), { target: { value: q } });
    await waitFor(() => expect(shown(container).length).toBe(n));
  });

  it("starts from initialQuery (carried over from the other tab)", async () => {
    const { container } = render(<OrdersView rows={rows} loading={false} empty="e" renderCard={() => null} initialQuery="4455" />);
    await waitFor(() => expect(shown(container)).toEqual(["order-ORD-20261212-000002"]));
    expect((screen.getByLabelText("بحث") as HTMLInputElement).value).toBe("4455");
  });

  it("no match here but a match in the other tab → shows a button that opens it with the same query", async () => {
    const onOpen = vi.fn();
    const road = [mk(9, "سعيد منصور", "01555666777", { status: "out_for_delivery" })];
    render(<OrdersView rows={rows} loading={false} empty="e" renderCard={() => null} others={[{ label: "في الطريق", rows: road, onOpen }]} />);
    expect(screen.queryByTestId("other-في الطريق")).toBeNull();
    await act(async () => { fireEvent.change(screen.getByLabelText("بحث"), { target: { value: "منصور" } }); });
    const btn = await screen.findByTestId("other-في الطريق");
    expect(btn).toHaveTextContent("فيه 1 طلب مطابق كمان في «في الطريق»");
    fireEvent.click(btn);
    expect(onOpen).toHaveBeenCalledWith("منصور");
    expect(screen.getByText(/لا توجد طلبات مطابقة/)).toBeInTheDocument();
  });
});
