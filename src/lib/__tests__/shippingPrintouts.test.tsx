import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ShippingBarcode } from "@/components/shipping/ShippingBarcode";
import { ShippingPrintLayout } from "@/components/shipping/ShippingPrintLayout";
import {
  DispatchPrintPage, InventoryPrintPage, PickupPrintPage, ReceivePrintPage, ReportPrintPage,
  ReturnsPrintPage, ScanPrintPage, SheetsPrintPage, WaybillPrintPage,
} from "@/pages/shipping/ShippingPrintPages";
import { SHIPPING_COMPANY_AR, cairoPrintStamp, parseWaybillList, totalRow } from "@/lib/shipping/print";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ profile: { full_name: "كاتب الشحن" }, user: { email: "clerk@example.test" } }),
}));

vi.mock("@/assets/company-logo.jpg", () => ({ default: "/company-logo.jpg" }));

const shipment = {
  id: "s1",
  waybill: "ZX900001",
  recipient_name: "عميل تجريبي 1",
  phone1: "01012345678",
  address: "المهندسين",
  status_code: 1,
  cod: 250,
  product_text: "ك كفتة",
  moderator: "آلاء",
  sender_name: "نعام العاصمة",
  area_id: null,
  governorate_id: null,
  branch_id: null,
};

const sheet = { id: "sh1", sheet_no: 12, sheet_type: "courier", status: "open", courier_id: "c1", created_at: "2026-12-30T08:00:00Z" };
const inventory = {
  created_at: "2026-12-30T08:00:00Z",
  scanned_waybills: ["ZX900001"],
  missing_waybills: ["ZX900002"],
  extra_waybills: ["ZX900003"],
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const result = async () => {
        if (table === "shipping_shipments") return { data: [shipment] };
        if (table === "shipping_sheets") return { data: [sheet] };
        if (table === "shipping_sheet_items") return { data: [{ shipment_id: "s1" }] };
        if (table === "shipping_couriers") return { data: [{ id: "c1", display_name: "مندوب تجريبي" }] };
        if (table === "shipping_inventory_counts") return { data: inventory };
        return { data: [] };
      };
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === "shipping_shipments") return { data: shipment };
          if (table === "shipping_sheets") return { data: sheet };
          if (table === "shipping_couriers") return { data: { display_name: "مندوب تجريبي" } };
          if (table === "shipping_inventory_counts") return { data: inventory };
          return { data: null };
        },
        then: (resolve: any, reject: any) => result().then(resolve, reject),
      };
      return chain;
    },
  },
}));

beforeAll(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => ({
      font: "",
      measureText: (text: string) => ({ width: String(text).length * 8 }),
    }),
  });
});

describe("shipping printouts", () => {
  it("keeps Arabic names in logical order, not reversed", () => {
    render(
      <MemoryRouter>
        <ShippingPrintLayout title="ليبل بوليصة">
          <div>عميل تجريبي 1</div>
        </ShippingPrintLayout>
      </MemoryRouter>,
    );
    expect(screen.getByText("عميل تجريبي 1")).toBeInTheDocument();
    expect(screen.queryByText("1 يبرجت ليمع")).not.toBeInTheDocument();
    expect(screen.getByTestId("shipping-print-root")).toHaveAttribute("dir", "rtl");
    expect(screen.getByText(SHIPPING_COMPANY_AR)).toBeInTheDocument();
    expect(screen.getByText(/كاتب الشحن/)).toBeInTheDocument();
  });

  it("encodes the waybill as Code128", async () => {
    render(<ShippingBarcode value="ZX900001" />);
    const svg = await screen.findByRole("img", { name: "باركود ZX900001" });
    expect(svg).toHaveAttribute("data-barcode", "ZX900001");
    expect(svg).toHaveAttribute("data-barcode-format", "CODE128");
    await waitFor(() => expect(svg.querySelector("text")?.textContent || svg.innerHTML).toContain("ZX900001"));
  });

  it("renders the waybill label from DB fields without inventing values", async () => {
    render(
      <MemoryRouter initialEntries={["/shipping/print/label/ZX900001"]}>
        <Routes>
          <Route path="/shipping/print/label/:waybill" element={<WaybillPrintPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/عميل تجريبي 1/)).toBeInTheDocument();
    expect(screen.getByText(/ك كفتة/)).toBeInTheDocument();
    expect(screen.getByText(/آلاء/)).toBeInTheDocument();
    expect(screen.queryByText(/1 يبرجت ليمع/)).not.toBeInTheDocument();
    expect(screen.getByTestId("waybill-label")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "باركود ZX900001" })).toHaveAttribute("data-barcode", "ZX900001");
  });

  it("builds a totals row from the printed report numbers only", () => {
    expect(totalRow([{ الفرع: "المهندسين", التحصيل: 100 }, { الفرع: "أسيوط", التحصيل: 50 }], ["التحصيل"]))
      .toMatchObject({ الفرع: "الإجمالي", التحصيل: 150 });
    expect(totalRow(
      [{ المندوب: "أ", مسند: 2, مسلّم: 1, الدوران: 50 }, { المندوب: "ب", مسند: 1, مسلّم: 1, الدوران: 100 }],
      ["مسند", "مسلّم", "الدوران"],
    )).toMatchObject({ المندوب: "الإجمالي", مسند: 3, مسلّم: 2, الدوران: "" });
    expect(parseWaybillList("zx1\nzx2, ZX1")).toEqual(["ZX1", "ZX2"]);
    expect(cairoPrintStamp(new Date("2026-12-30T08:00:00Z"))).toMatch(/2026/);
  });

  it("renders dispatch, sheets, report, pickup, scan, returns, receive, and inventory prints", async () => {
    const cases: Array<[string, ReactElement, RegExp]> = [
      ["/shipping/print/dispatch/sh1", <DispatchPrintPage />, /شيت توزيع|مندوب تجريبي/],
      ["/shipping/print/sheets", <SheetsPrintPage />, /قائمة الشيتات/],
      ["/shipping/print/report/sender-revenue", <ReportPrintPage />, /متوسط إيراد الراسلين|نعام العاصمة/],
      ["/shipping/print/pickup", <PickupPrintPage />, /إيصال استلام بيك أب/],
      ["/shipping/print/scan?bills=ZX900001", <ScanPrintPage />, /إيصال استلام مخزن/],
      ["/shipping/print/returns", <ReturnsPrintPage />, /إيصال مرتجع/],
      ["/shipping/print/receive?bills=ZX900001", <ReceivePrintPage />, /إيصال استلام مرتجع/],
      ["/shipping/print/inventory", <InventoryPrintPage />, /تقرير جرد الشحنات|ZX900002/],
    ];
    for (const [path, element, text] of cases) {
      const view = render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/shipping/print/dispatch/:sheetId" element={element} />
            <Route path="/shipping/print/sheets" element={element} />
            <Route path="/shipping/print/report/:reportId" element={element} />
            <Route path="/shipping/print/pickup" element={element} />
            <Route path="/shipping/print/scan" element={element} />
            <Route path="/shipping/print/returns" element={element} />
            <Route path="/shipping/print/receive" element={element} />
            <Route path="/shipping/print/inventory" element={element} />
          </Routes>
        </MemoryRouter>,
      );
      expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
      expect(screen.getByTestId("shipping-print-root")).toHaveAttribute("dir", "rtl");
      view.unmount();
    }
  });

  it("wires clerk print buttons to dedicated print routes and hides chrome", () => {
    const module = readFileSync(resolve(process.cwd(), "src/pages/shipping/ShippingModule.tsx"), "utf8");
    const dispatch = readFileSync(resolve(process.cwd(), "src/pages/shipping/ShippingCouriers.tsx"), "utf8");
    const reports = readFileSync(resolve(process.cwd(), "src/pages/shipping/ShippingReports.tsx"), "utf8");
    const layout = readFileSync(resolve(process.cwd(), "src/components/shipping/ShippingPrintLayout.tsx"), "utf8");
    const dash = readFileSync(resolve(process.cwd(), "src/components/layout/DashboardLayout.tsx"), "utf8");
    const badge = readFileSync(resolve(process.cwd(), "src/components/VersionBadge.tsx"), "utf8");
    expect(module).toContain("/shipping/print/label/");
    expect(module).toContain("print/pickup");
    expect(module).toContain("print/scan");
    expect(module).toContain("print/inventory");
    expect(module).toContain("print/returns");
    expect(module).not.toMatch(/window\.print\(\)/);
    expect(dispatch).toContain("/shipping/print/dispatch/");
    expect(dispatch).toContain("/shipping/print/receive");
    expect(reports).toContain("/shipping/print/report/");
    expect(layout).toContain("شركة نعام العاصمة");
    expect(layout).toContain("@media print");
    expect(layout).toContain("Cairo");
    expect(layout).toContain(".shipping-print-sign > div");
    expect(layout).not.toContain("counter(page)");
    expect(layout).toContain("width: 100%");
    expect(layout).toContain("box-sizing: border-box");
    expect(layout).toContain("min-height: auto");
    expect(layout).toContain("3.5mm");
    expect(dash).toContain("data-print-chrome");
    expect(badge).toContain('className="no-print print:hidden"');
    expect(badge).toContain("data-print-chrome");
  });

  it("does not render a page counter in the print footer", () => {
    render(
      <MemoryRouter>
        <ShippingPrintLayout title="ليبل بوليصة" page="label">
          <div className="shipping-label">ZX900001</div>
        </ShippingPrintLayout>
      </MemoryRouter>,
    );
    expect(screen.queryByText(/صفحة/)).not.toBeInTheDocument();
    expect(screen.getByTestId("shipping-print-root").className).toContain("is-label");
  });
});
