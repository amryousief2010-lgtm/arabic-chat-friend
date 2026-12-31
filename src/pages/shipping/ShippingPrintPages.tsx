import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ShippingBarcode } from "@/components/shipping/ShippingBarcode";
import { ShippingPrintLayout } from "@/components/shipping/ShippingPrintLayout";
import { sheetTotals } from "@/lib/shipping/commissions";
import { dash, money, parseWaybillList, sumCod, totalRow, type LabelSize } from "@/lib/shipping/print";
import { productTextFromItems } from "@/lib/shipping/display";
import { statusLabel } from "@/lib/shipping/statusModel";
import {
  courierDebtRows, deliveryReturnRows, pickupByDay, rate, shipmentAgeRows, ZODEX_REPORTS, type ReportShipment,
  REPORT_ALIASES,
} from "@/lib/shipping/reports";

type Ship = {
  id: string;
  waybill: string;
  recipient_name: string | null;
  phone1: string | null;
  phone2?: string | null;
  address: string | null;
  area_id?: string | null;
  governorate_id?: string | null;
  branch_id?: string | null;
  status_code: number;
  cod: number | null;
  product_text: string | null;
  moderator?: string | null;
  sender_name?: string | null;
  notes?: string | null;
  pieces?: number | null;
};

async function loadNames(ids: { area?: string | null; gov?: string | null; branch?: string | null }) {
  const [area, gov, branch] = await Promise.all([
    ids.area ? (supabase as any).from("shipping_areas").select("name").eq("id", ids.area).maybeSingle() : Promise.resolve({ data: null }),
    ids.gov ? (supabase as any).from("shipping_governorates").select("name").eq("id", ids.gov).maybeSingle() : Promise.resolve({ data: null }),
    ids.branch ? (supabase as any).from("shipping_branches").select("name").eq("id", ids.branch).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return {
    area: area.data?.name || null,
    governorate: gov.data?.name || null,
    branch: branch.data?.name || null,
  };
}

async function loadShipmentsByWaybills(bills: string[]): Promise<Ship[]> {
  if (!bills.length) return [];
  const { data } = await (supabase as any).from("shipping_shipments").select("*").in("waybill", bills);
  const byBill = new Map((data || []).map((r: Ship) => [r.waybill, r]));
  return bills.map((b) => byBill.get(b)).filter(Boolean) as Ship[];
}

function ShipmentTable({ rows }: { rows: Ship[] }) {
  const totals = sheetTotals(rows);
  return (
    <table>
      <thead>
        <tr>{["البوليصة", "المستلم", "موبايل", "العنوان", "المنتج", "التحصيل", "الحالة"].map((h) => <th key={h}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id || r.waybill}>
            <td>{r.waybill}</td>
            <td>{dash(r.recipient_name)}</td>
            <td dir="ltr">{dash(r.phone1)}</td>
            <td>{dash(r.address)}</td>
            <td>{dash(r.product_text)}</td>
            <td>{money(r.cod)}</td>
            <td>{statusLabel(r.status_code)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={5}>الإجمالي — العدد {totals.count}</td>
          <td>{money(totals.cod)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

function SignBoxes({ left, right }: { left: string; right: string }) {
  return (
    <div className="shipping-print-sign">
      <div>{left}<div style={{ marginTop: 36 }}>التوقيع: _______________</div></div>
      <div>{right}<div style={{ marginTop: 36 }}>التوقيع: _______________</div></div>
    </div>
  );
}

export function LabelsPrintPage() {
  const [params, setParams] = useSearchParams();
  const bills = parseWaybillList(params.get("waybills") || "");
  const layout = params.get("layout") || "1";
  const [rows, setRows] = useState<Ship[]>([]);
  useEffect(() => {
    void loadShipmentsByWaybills(bills).then(setRows);
  }, [params]);
  const perPage = layout === "3" ? 3 : 1;
  return (
    <ShippingPrintLayout title="طباعة بوالص" page={layout === "_a5" || layout === "_half_a4" ? "a4" : "label"} labelSize={layout === "_a5" ? "a4" : "100x150"}>
      <div className="shipping-print-toolbar no-print">
        <select aria-label="تخطيط الطباعة" value={layout} onChange={(event) => setParams({ waybills: bills.join(","), layout: event.target.value })}>
          <option value="1">1 بوليصة في الصفحة (تلت A4)</option>
          <option value="3">3 بوليصة في الصفحة (تلت A4)</option>
          <option value="_a5">طباعة بوليصة A5</option>
          <option value="_half_a4">طباعة بوليصة نص A4</option>
        </select>
        <button type="button" onClick={() => window.print()}>طباعة</button>
        <Link to="/shipping">رجوع</Link>
      </div>
      <div data-testid="selected-waybill-print" data-count={rows.length} style={{ display: "grid", gridTemplateColumns: perPage === 3 ? "1fr" : "1fr", gap: 12 }}>
        {rows.map((row) => (
          <div key={row.waybill} className="shipping-label" style={{ breakInside: "avoid", pageBreakInside: "avoid", border: "1px solid #222", padding: 8, minHeight: layout === "3" ? "32vh" : undefined }}>
            <ShippingBarcode value={row.waybill} height={40} />
            <div style={{ fontWeight: 800 }}>{row.waybill}</div>
            <div>المستلم: {dash(row.recipient_name)}</div>
            <div>موبايل: <span dir="ltr">{dash(row.phone1)}</span></div>
            <div>العنوان: {dash(row.address)}</div>
            <div>التحصيل: {money(row.cod)}</div>
            <div>المنتج: {dash(row.product_text)}</div>
          </div>
        ))}
      </div>
    </ShippingPrintLayout>
  );
}

export function WaybillPrintPage() {
  const { waybill = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const sizeParam = params.get("size");
  const size = (sizeParam === "a4" || sizeParam === "landscape" ? sizeParam : "100x150") as LabelSize;
  const [row, setRow] = useState<Ship | null>(null);
  const [names, setNames] = useState({ area: null as string | null, governorate: null as string | null, branch: null as string | null });
  useEffect(() => {
    void (async () => {
      const { data } = await (supabase as any).from("shipping_shipments").select("*").eq("waybill", waybill.toUpperCase()).maybeSingle();
      if (data?.order_id) {
        const items = await (supabase as any).from("order_items").select("quantity, product_name, is_gift, offer_name").eq("order_id", data.order_id);
        data.product_text = productTextFromItems(items.data || [], data.product_text);
      }
      setRow(data);
      if (data) setNames(await loadNames({ area: data.area_id, gov: data.governorate_id, branch: data.branch_id }));
    })();
  }, [waybill]);
  if (!row) return <div className="p-6">الشحنة غير موجودة</div>;
  if (size === "landscape") {
    return (
      <ShippingPrintLayout title="بوليصة شحن" page="label" labelSize="landscape">
        <div className="shipping-print-toolbar no-print">
          <button type="button" onClick={() => setParams({ size: "100x150" })}>100×150 مم</button>
          <button type="button" onClick={() => setParams({ size: "landscape" })}>بوليصة أفقية</button>
          <Link to={`/shipping/${row.waybill}`}>رجوع</Link>
        </div>
        <div className="shipping-label" data-testid="waybill-landscape" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 8, border: "1px solid #222", padding: 8 }}>
          <div>
            <ShippingBarcode value={row.waybill} height={48} />
            <div style={{ fontWeight: 800 }}>{row.waybill}</div>
            <div>المرسل اليه: {dash(row.recipient_name)}</div>
            <div>موبايل: <span dir="ltr">{dash(row.phone1)}</span></div>
            <div>العنوان: {dash(row.address)}</div>
          </div>
          <div>
            <div>التحصيل: {money(row.cod)}</div>
            <div>تكلفة الشحن: {money((row as any).shipping_fee)}</div>
            <div>المنتج: {dash(row.product_text)}</div>
            <div>ملاحظات: {dash(row.notes)}</div>
          </div>
          <div>
            <div>الراسل: {dash(row.sender_name) === "—" ? "نعام العاصمة" : row.sender_name}</div>
            <div>الفرع: {dash(names.branch)}</div>
            <div>المنطقة: {dash(names.area)}</div>
            <div>الحالة: {statusLabel(row.status_code)}</div>
          </div>
        </div>
      </ShippingPrintLayout>
    );
  }
  return (
    <ShippingPrintLayout title="ليبل بوليصة" page="label" labelSize={size}>
      <div className="shipping-print-toolbar no-print">
        <button type="button" onClick={() => setParams({ size: "100x150" })}>100×150 مم</button>
        <button type="button" onClick={() => setParams({ size: "a4" })}>A4</button>
        <button type="button" onClick={() => setParams({ size: "landscape" })}>بوليصة أفقية</button>
        <Link to={`/shipping/${row.waybill}`}>رجوع</Link>
      </div>
      <div className="shipping-label" data-testid="waybill-label">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <div>
            <div>الراسل: {dash(row.sender_name) === "—" ? "نعام العاصمة" : row.sender_name}</div>
            <div>الفرع: {dash(names.branch)}</div>
            <div>المودريتور: {dash(row.moderator)}</div>
          </div>
          <ShippingBarcode value={row.waybill} height={size === "a4" ? 56 : 40} />
        </div>
        <div style={{ fontSize: size === "a4" ? 22 : 16, fontWeight: 800, margin: size === "a4" ? "8px 0" : "4px 0" }}>{row.waybill}</div>
        <div>المستلم: {dash(row.recipient_name)}</div>
        <div>موبايل: <span dir="ltr">{dash(row.phone1)}</span>{row.phone2 ? <> / <span dir="ltr">{row.phone2}</span></> : null}</div>
        <div>العنوان: {dash(row.address)}</div>
        <div>المنطقة: {dash(names.area)} — المحافظة: {dash(names.governorate)}</div>
        <div>التحصيل: {money(row.cod)}</div>
        <div>المنتج: {dash(row.product_text)}</div>
      </div>
    </ShippingPrintLayout>
  );
}

export function DispatchPrintPage() {
  const { sheetId = "" } = useParams();
  const [sheet, setSheet] = useState<any>(null);
  const [courier, setCourier] = useState<string>("—");
  const [rows, setRows] = useState<Ship[]>([]);
  useEffect(() => {
    void (async () => {
      const { data } = await (supabase as any).from("shipping_sheets").select("*").eq("id", sheetId).maybeSingle();
      setSheet(data);
      if (!data) return;
      if (data.courier_id) {
        const c = await (supabase as any).from("shipping_couriers").select("display_name").eq("id", data.courier_id).maybeSingle();
        setCourier(c.data?.display_name || "—");
      }
      const items = await (supabase as any).from("shipping_sheet_items").select("shipment_id").eq("sheet_id", sheetId);
      const ids = (items.data || []).map((i: any) => i.shipment_id);
      if (!ids.length) { setRows([]); return; }
      const ships = await (supabase as any).from("shipping_shipments").select("*").in("id", ids);
      setRows(ships.data || []);
    })();
  }, [sheetId]);
  if (!sheet) return <div className="p-6">الشيت غير موجود</div>;
  const totals = sheetTotals(rows);
  const returned = sheet.sheet_type === "returned";
  return (
    <ShippingPrintLayout title={returned ? "إيصال مرتجع مندوب" : "شيت توزيع"} page="a4-landscape">
      <div className="no-print"><Link to={returned ? "/shipping/sheets" : `/shipping/dispatch/${sheet.id}`}>رجوع</Link></div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <div>
          <div>رقم الشيت: {dash(sheet.sheet_no)}</div>
          <div>المندوب: {courier}</div>
          <div>التاريخ: {dash(sheet.created_at?.slice(0, 10))}</div>
          <div>العدد: {totals.count} — التحصيل: {money(totals.cod)}</div>
        </div>
        <ShippingBarcode value={`SHEET-${sheet.sheet_no}`} />
      </div>
      <ShipmentTable rows={rows} />
      <SignBoxes left="تسليم المخزن / الموظف" right="استلام المندوب" />
    </ShippingPrintLayout>
  );
}

export function SheetsPrintPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const { data } = await (supabase as any).from("shipping_sheets").select("*").order("created_at", { ascending: false });
      const sheets = data || [];
      const enriched = [];
      for (const sheet of sheets) {
        const items = await (supabase as any).from("shipping_sheet_items").select("shipment_id").eq("sheet_id", sheet.id);
        const ids = (items.data || []).map((i: any) => i.shipment_id);
        let ships: Ship[] = [];
        if (ids.length) {
          const res = await (supabase as any).from("shipping_shipments").select("cod").in("id", ids);
          ships = res.data || [];
        }
        enriched.push({ ...sheet, count: ids.length, cod: sumCod(ships) });
      }
      setRows(enriched);
    })();
  }, []);
  return (
    <ShippingPrintLayout title="قائمة الشيتات" page="a4">
      <div className="no-print"><Link to="/shipping/sheets">رجوع</Link></div>
      <table>
        <thead><tr>{["رقم الشيت", "النوع", "الحالة", "التاريخ", "العدد", "التحصيل"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{dash(r.sheet_no)}</td>
              <td>{dash(r.sheet_type)}</td>
              <td>{dash(r.status)}</td>
              <td>{dash(r.created_at?.slice(0, 10))}</td>
              <td>{r.count}</td>
              <td>{money(r.cod)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4}>الإجمالي — العدد {rows.length}</td>
            <td>{rows.reduce((n, r) => n + (Number(r.count) || 0), 0)}</td>
            <td>{money(rows.reduce((n, r) => n + (Number(r.cod) || 0), 0))}</td>
          </tr>
        </tfoot>
      </table>
    </ShippingPrintLayout>
  );
}

export function ReportPrintPage() {
  const { reportId: rawReportId = "" } = useParams();
  const reportId = REPORT_ALIASES[rawReportId] || rawReportId;
  const [ships, setShips] = useState<ReportShipment[]>([]);
  const [couriers, setCouriers] = useState<any[]>([]);
  const [govs, setGovs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [safes, setSafes] = useState<any[]>([]);
  const [supply, setSupply] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [scopeBranchName, setScopeBranchName] = useState<string | null>(null);
  const { user } = useAuth();
  useEffect(() => {
    if (!user?.id) return;
    void (async () => {
      const [s, c, g, b, sf, su, co, scope] = await Promise.all([
        (supabase as any).from("shipping_shipments").select("waybill, status_code, cod, created_at, updated_at, courier_id, branch_id, governorate_id, failure_reason_id, sender_name").limit(5000),
        (supabase as any).from("shipping_couriers").select("id, display_name, branch_id"),
        (supabase as any).from("shipping_governorates").select("id, name"),
        (supabase as any).from("shipping_branches").select("id, name"),
        (supabase as any).from("shipping_safes").select("*"),
        (supabase as any).from("shipping_supply_reports").select("*"),
        (supabase as any).from("shipping_collection_reports").select("*"),
        (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.id).maybeSingle(),
      ]);
      const branchRows = b.data || [];
      const scopedId = scope.data?.branch_id as string | undefined;
      setShips(s.data || []);
      setCouriers(c.data || []);
      setGovs(g.data || []);
      setBranches(branchRows);
      setSafes(sf.data || []);
      setSupply(su.data || []);
      setCollections(co.data || []);
      setScopeBranchName(scopedId ? (branchRows.find((row: { id: string; name: string }) => row.id === scopedId)?.name || null) : null);
    })();
  }, [user?.id]);
  const meta = ZODEX_REPORTS.find((r) => r.id === reportId);
  const govName = (id: string | null | undefined) => govs.find((g) => g.id === id)?.name || "بدون محافظة";
  const branchName = (id: string | null | undefined) => branches.find((b) => b.id === id)?.name || "بدون فرع";
  const month = new Date().toISOString().slice(0, 7);
  const rows = useMemo(() => {
    if (reportId === "shipment-ages") return shipmentAgeRows(ships);
    if (reportId === "monthly-pickup") return pickupByDay(ships, month);
    if (reportId === "delivery-returns") return deliveryReturnRows(ships, govName);
    if (reportId === "courier-turnover" || reportId === "courier-stats") {
      return couriers.map((c) => {
        const mine = ships.filter((s) => s.courier_id === c.id);
        const delivered = mine.filter((s) => s.status_code === 5 || s.status_code === 18);
        return { المندوب: c.display_name, مسند: mine.length, مسلّم: delivered.length, التحصيل: delivered.reduce((n, s) => n + (Number(s.cod) || 0), 0), الدوران: rate(delivered.length, mine.length) };
      });
    }
    if (reportId === "courier-debt") {
      return courierDebtRows(safes, new Date(), scopeBranchName);
    }
    if (reportId === "sender-payments") {
      return supply.map((r) => ({ التقرير: r.zodex_report_no || "محلي", الصافي: Number(r.row_net) || 0 }));
    }
    if (reportId === "sender-revenue" || reportId === "sender-monthly") {
      const delivered = ships.filter((s) => s.status_code === 5);
      const cod = delivered.reduce((n, s) => n + (Number(s.cod) || 0), 0);
      return [{ الراسل: "نعام العاصمة", الشحنات: ships.length, المسلم: delivered.length, التحصيل: cod, المتوسط: delivered.length ? Math.round(cod / delivered.length) : 0 }];
    }
    if (reportId === "courier-commissions") {
      return collections.map((r) => ({ المندوب: r.courier_name || "—", التحصيل: Number(r.total_cod) || 0, العمولة: Number(r.total_commission) || 0, الشحن: Number(r.total_shipping) || 0 }));
    }
    if (reportId === "branch-costs" || reportId === "branch-deliveries") {
      const map = new Map<string, { recv: number; delivered: number; cod: number }>();
      for (const s of ships) {
        const name = branchName(s.branch_id);
        const cur = map.get(name) || { recv: 0, delivered: 0, cod: 0 };
        cur.recv += 1;
        if (s.status_code === 5) { cur.delivered += 1; cur.cod += Number(s.cod) || 0; }
        map.set(name, cur);
      }
      return [...map.entries()].map(([branch, v]) => reportId === "branch-deliveries"
        ? { الفرع: branch, مستلم: v.recv, مسلّم: v.delivered, "تحصيل تسليم ناجح": v.cod }
        : { الفرع: branch, مستلم: v.recv, مسلّم: v.delivered, التحصيل: v.cod });
    }
    if (reportId === "courier-daily") {
      const today = new Date().toISOString().slice(0, 10);
      return couriers.map((c) => {
        const mine = ships.filter((s) => s.courier_id === c.id && (s.updated_at || s.created_at || "").slice(0, 10) === today);
        return { المندوب: c.display_name, اليوم: today, العدد: mine.length, تسليم: mine.filter((s) => s.status_code === 5).length };
      });
    }
    if (reportId === "stopped-senders") {
      return [{ الراسل: "نعام العاصمة", الحالة: "نشط", ملاحظة: "الراسل الوحيد النشط في التصدير" }];
    }
    return [];
  }, [reportId, ships, couriers, safes, supply, collections, govs, branches, month, scopeBranchName]);
  if (!meta) return <div className="p-6">التقرير غير موجود</div>;
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const totals = totalRow(rows as Record<string, string | number>[], cols.filter((c) => c !== cols[0]));
  return (
    <ShippingPrintLayout title={meta.title} page="a4-landscape">
      <div className="no-print"><Link to={`/shipping/reports/${reportId}`}>رجوع</Link></div>
      <table>
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{String((r as any)[c] ?? "—")}</td>)}</tr>)}
        </tbody>
        {totals && (
          <tfoot>
            <tr>{cols.map((c) => <td key={c}>{String(totals[c] ?? "")}</td>)}</tr>
          </tfoot>
        )}
      </table>
    </ShippingPrintLayout>
  );
}

function StatusListPrint({ title, statuses, back }: { title: string; statuses: number[]; back: string }) {
  const [rows, setRows] = useState<Ship[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_shipments").select("*").in("status_code", statuses).order("created_at", { ascending: false }).limit(500)
      .then(({ data }: any) => setRows(data || []));
  }, [statuses.join(",")]);
  return (
    <ShippingPrintLayout title={title} page="a4-landscape">
      <div className="no-print"><Link to={back}>رجوع</Link></div>
      <ShipmentTable rows={rows} />
      <SignBoxes left="تسليم / الموظف" right="الاستلام" />
    </ShippingPrintLayout>
  );
}

export function PickupPrintPage() {
  return <StatusListPrint title="إيصال استلام بيك أب / مخزن" statuses={[1, 2, 32]} back="/shipping/pickup" />;
}

export function ReturnsPrintPage() {
  return <StatusListPrint title="إيصال مرتجع" statuses={[7, 14, 19, 20, 21, 22, 24, 25, 27, 28, 31]} back="/shipping/returns" />;
}

export function ScanPrintPage() {
  const [params] = useSearchParams();
  const bills = parseWaybillList(params.get("bills"));
  const [rows, setRows] = useState<Ship[]>([]);
  useEffect(() => { void loadShipmentsByWaybills(bills).then(setRows); }, [params.get("bills")]);
  return (
    <ShippingPrintLayout title="إيصال استلام مخزن بالباركود" page="a4-landscape">
      <div className="no-print"><Link to="/shipping/scan">رجوع</Link></div>
      <ShipmentTable rows={rows} />
      <SignBoxes left="تسليم" right="استلام المخزن" />
    </ShippingPrintLayout>
  );
}

export function ReceivePrintPage() {
  const [params] = useSearchParams();
  const bills = parseWaybillList(params.get("bills"));
  const [rows, setRows] = useState<Ship[]>([]);
  useEffect(() => { void loadShipmentsByWaybills(bills).then(setRows); }, [params.get("bills")]);
  return (
    <ShippingPrintLayout title="إيصال استلام مرتجع من المندوب" page="a4-landscape">
      <div className="no-print"><Link to="/shipping/receive-couriers">رجوع</Link></div>
      <ShipmentTable rows={rows} />
      <SignBoxes left="تسليم المندوب" right="استلام المخزن" />
    </ShippingPrintLayout>
  );
}

export function InventoryPrintPage() {
  const [count, setCount] = useState<any>(null);
  useEffect(() => {
    void (supabase as any).from("shipping_inventory_counts").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }: any) => setCount(data));
  }, []);
  const scanned: string[] = count?.scanned_waybills || [];
  const missing: string[] = count?.missing_waybills || [];
  const extra: string[] = count?.extra_waybills || [];
  return (
    <ShippingPrintLayout title="تقرير جرد الشحنات" page="a4">
      <div className="no-print"><Link to="/shipping/inventory">رجوع</Link></div>
      {!count && <div>لا يوجد جرد مسجّل</div>}
      {count && (
        <>
          <div>التاريخ: {dash(count.created_at)}</div>
          <div>ممسوح: {scanned.length} — ناقص: {missing.length} — زيادة: {extra.length}</div>
          <h2>الممسوح</h2>
          <ul>{scanned.map((w) => <li key={w}>{w}</li>)}</ul>
          <h2>الناقص</h2>
          <ul>{missing.map((w) => <li key={w}>{w}</li>)}</ul>
          <h2>الزيادة</h2>
          <ul>{extra.map((w) => <li key={w}>{w}</li>)}</ul>
        </>
      )}
    </ShippingPrintLayout>
  );
}
