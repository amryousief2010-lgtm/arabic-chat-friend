import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { ShippingPerformanceDashboard } from "./ShippingPerformanceDashboard";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { openPrintWindow, escapeHtml } from "@/lib/printPdf";
import {
  ageBucket, ageDays, courierDebtRows, deliveryReturnRows, pickupByDay, rate, shipmentAgeRows,
  REPORT_ALIASES, ZODEX_REPORTS, type ReportShipment,
} from "@/lib/shipping/reports";

type Row = Record<string, string | number>;

async function exportExcel(name: string, rows: Row[]) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "تقرير");
  XLSX.writeFile(wb, `${name}.xlsx`);
}

function printRows(title: string, rows: Row[]) {
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const head = cols.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
  const body = rows.map((r) => `<tr>${cols.map((c) => `<td>${escapeHtml(r[c])}</td>`).join("")}</tr>`).join("");
  openPrintWindow(title, `<header><h1>${escapeHtml(title)}</h1></header><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
}

function ReportTable({ title, rows, printTo }: { title: string; rows: Row[]; printTo?: string }) {
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void exportExcel(title, rows)}>تصدير Excel</Button>
          {printTo
            ? <Button variant="outline" asChild><Link to={printTo}>طباعة</Link></Button>
            : <Button variant="outline" onClick={() => printRows(title, rows)}>طباعة</Button>}
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50"><tr>{cols.map((c) => <th key={c} className="p-2 text-right">{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => <tr key={i} className="border-t">{cols.map((c) => <td key={c} className="p-2">{String(r[c] ?? "—")}</td>)}</tr>)}
          </tbody>
        </table>
        {!rows.length && <div className="p-6 text-center text-muted-foreground">لا توجد بيانات</div>}
      </CardContent>
    </Card>
  );
}

function queryError(error: { message?: string } | null, fallback: string) {
  return new Error(error?.message || fallback);
}

async function fetchAllRows<T extends { id?: string }>(table: string, columns: string): Promise<T[]> {
  const page = 1000;
  const rows: T[] = [];
  let lastId: string | null = null;
  for (let i = 0; i < 40; i += 1) {
    let query = (supabase as any).from(table).select(columns).order("id").limit(page);
    if (lastId) query = query.gt("id", lastId);
    const { data, error } = await query;
    if (error) throw queryError(error, `تعذر قراءة ${table}`);
    const batch = (data || []) as T[];
    rows.push(...batch);
    if (batch.length < page) break;
    lastId = batch[batch.length - 1]?.id || null;
    if (!lastId) break;
  }
  return rows;
}

function useReportData(enabled = true) {
  const { user, loading: authLoading } = useAuth();
  const [ships, setShips] = useState<ReportShipment[]>([]);
  const [couriers, setCouriers] = useState<any[]>([]);
  const [govs, setGovs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [safes, setSafes] = useState<any[]>([]);
  const [supply, setSupply] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [ops, setOps] = useState<any[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scopeBranchName, setScopeBranchName] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || authLoading || !user?.id) return;
    let cancelled = false;
    setReady(false);
    void (async () => {
      try {
        const [s, c, g, b, sf, su, co, op, scope] = await Promise.all([
          fetchAllRows<ReportShipment>("shipping_shipments", "id, waybill, status_code, cod, created_at, updated_at, courier_id, branch_id, governorate_id, failure_reason_id, sender_name"),
          fetchAllRows<any>("shipping_couriers", "id, display_name, branch_id"),
          fetchAllRows<any>("shipping_governorates", "id, name"),
          fetchAllRows<any>("shipping_branches", "id, name"),
          fetchAllRows<any>("shipping_safes", "*"),
          fetchAllRows<any>("shipping_supply_reports", "*"),
          fetchAllRows<any>("shipping_collection_reports", "*"),
          fetchAllRows<any>("shipping_fin_ops", "id, op_type, amount, expense_branch, sender_branch, created_at"),
          (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.id).maybeSingle(),
        ]);
        if (cancelled) return;
        const scopedId = scope?.data?.branch_id as string | undefined;
        setShips(s);
        setCouriers(c);
        setGovs(g);
        setBranches(b);
        setSafes(sf);
        setSupply(su);
        setCollections(co);
        setOps(op);
        setScopeBranchName(scopedId ? (b.find((row) => row.id === scopedId)?.name || null) : null);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "تعذر تحميل اللوحة");
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [enabled, authLoading, user?.id]);
  const govName = (id: string | null | undefined) => govs.find((g) => g.id === id)?.name || "بدون محافظة";
  const courierName = (id: string | null | undefined) => couriers.find((c) => c.id === id)?.display_name || "بدون مندوب";
  const branchName = (id: string | null | undefined) => branches.find((b) => b.id === id)?.name || "بدون فرع";
  return { ships, couriers, safes, supply, collections, ops, govName, courierName, branchName, scopeBranchName, ready, loadError };
}

export function ReportsIndexPage() {
  return (
    <Card>
      <CardHeader><CardTitle>التقارير</CardTitle></CardHeader>
      <CardContent className="grid sm:grid-cols-2 gap-2">
        {ZODEX_REPORTS.map((r) => <Link key={r.id} className="border rounded p-2 text-primary underline" to={r.path}>{r.title}</Link>)}
        <Link className="border rounded p-2 text-primary underline" to="/shipping/dashboard">لوحة الملخص</Link>
        <Link className="border rounded p-2 text-primary underline" to="/shipping/home">لوحة الشحن الرئيسية</Link>
      </CardContent>
    </Card>
  );
}

const FAST_REPORTS = new Set<string>(ZODEX_REPORTS.map((report) => report.id));

function useFastReport(reportId: string, month: string) {
  const { user, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!FAST_REPORTS.has(reportId) || authLoading || !user?.id) return;
    let cancelled = false;
    setRows(null);
    setError(null);
    void (supabase as any).rpc("shipping_report_snapshot", { p_report: reportId, p_month: month }).then(({ data, error: err }: { data: Row[] | null; error: { message?: string } | null }) => {
      if (cancelled) return;
      if (err) setError(err.message || "تعذر تحميل التقرير");
      else setRows(Array.isArray(data) ? data : []);
    });
    return () => { cancelled = true; };
  }, [reportId, month, authLoading, user?.id]);
  return { rows, error };
}

export function ReportPage() {
  const { reportId: rawReportId = "" } = useParams();
  const reportId = REPORT_ALIASES[rawReportId] || rawReportId;
  const fast = FAST_REPORTS.has(reportId);
  const data = useReportData(!fast);
  const fastReport = useFastReport(reportId, new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(new Date()));
  const meta = ZODEX_REPORTS.find((r) => r.id === reportId);
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(new Date());
  const rows = useMemo(() => {
    const ships = data.ships;
    if (reportId === "shipment-ages") return shipmentAgeRows(ships);
    if (reportId === "monthly-pickup") return pickupByDay(ships, month);
    if (reportId === "delivery-returns") return deliveryReturnRows(ships, data.govName);
    if (reportId === "courier-turnover" || reportId === "courier-stats") {
      return data.couriers.map((c) => {
        const mine = ships.filter((s) => s.courier_id === c.id);
        const delivered = mine.filter((s) => s.status_code === 5 || s.status_code === 18);
        return { المندوب: c.display_name, مسند: mine.length, مسلّم: delivered.length, التحصيل: delivered.reduce((n, s) => n + (Number(s.cod) || 0), 0), الدوران: rate(delivered.length, mine.length) };
      });
    }
    if (reportId === "courier-debt") {
      return courierDebtRows(data.safes, new Date(), data.scopeBranchName);
    }
    if (reportId === "sender-payments") {
      return data.supply.map((r) => ({ التقرير: r.zodex_report_no || "محلي", الصافي: Number(r.row_net) || 0, العمر: ageBucket(ageDays(r.created_at)), مؤكد: r.confirmed ? "نعم" : "لا" }));
    }
    if (reportId === "sender-revenue" || reportId === "sender-monthly") {
      const map = new Map<string, { shipments: number; delivered: number; cod: number }>();
      for (const s of ships) {
        if (reportId === "sender-monthly") {
          const day = s.created_at ? new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(new Date(s.created_at)) : "";
          if (day !== month) continue;
        }
        const name = s.sender_name || "نعام العاصمة";
        const cur = map.get(name) || { shipments: 0, delivered: 0, cod: 0 };
        cur.shipments += 1;
        if (s.status_code === 5) { cur.delivered += 1; cur.cod += Number(s.cod) || 0; }
        map.set(name, cur);
      }
      return [...map.entries()].map(([name, v]) => ({
        الراسل: name,
        الشحنات: v.shipments,
        المسلم: v.delivered,
        التحصيل: v.cod,
        المتوسط: v.delivered ? Math.round(v.cod / v.delivered) : 0,
      }));
    }
    if (reportId === "courier-commissions") {
      return data.collections.map((r) => ({ المندوب: r.courier_name || "—", التحصيل: Number(r.total_cod) || 0, العمولة: Number(r.total_commission) || 0, الشحن: Number(r.total_shipping) || 0 }));
    }
    if (reportId === "branch-costs" || reportId === "branch-deliveries") {
      const map = new Map<string, { recv: number; delivered: number; cod: number }>();
      for (const s of ships) {
        const name = data.branchName(s.branch_id);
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
      return data.couriers.map((c) => {
        const mine = ships.filter((s) => s.courier_id === c.id && (s.updated_at || s.created_at || "").slice(0, 10) === today);
        return { المندوب: c.display_name, اليوم: today, العدد: mine.length, تسليم: mine.filter((s) => s.status_code === 5).length };
      });
    }
    if (reportId === "stopped-senders") {
      return [{ الراسل: "نعام العاصمة", الحالة: "نشط", ملاحظة: "الراسل الوحيد النشط في التصدير" }];
    }
    return [];
  }, [reportId, data, month]);
  if (!meta) return <div className="p-6">التقرير غير موجود</div>;
  if (fast) {
    if (fastReport.error) return <div className="p-6">{fastReport.error}</div>;
    if (!fastReport.rows) return <div className="p-6">جاري التحميل…</div>;
    return (
      <>
        {reportId === "branch-deliveries" && <p className="p-3 text-sm">عمود التحصيل هنا هو تحصيل الشحنات ذات حالة تسليم ناجح فقط، وليس إجمالي مبلغ كل الشحنات.</p>}
        <ReportTable title={meta.title} rows={fastReport.rows} printTo={`/shipping/print/report/${reportId}`} />
      </>
    );
  }
  if (!data.ready) return <div className="p-6">جاري التحميل…</div>;
  if (data.loadError) return <div className="p-6">{data.loadError}</div>;
  return <ReportTable title={meta.title} rows={rows as Row[]} printTo={`/shipping/print/report/${reportId}`} />;
}

export function SummaryDashboardPage() {
  const { roles, user } = useAuth();
  const adminDashboard = (roles || []).some((role) => role === "general_manager" || role === "executive_manager");
  const clerkDashboard = (roles || []).includes("shipping_clerk") && !adminDashboard;
  const [branchId, setBranchId] = useState<string | null | undefined>(clerkDashboard ? undefined : null);
  useEffect(() => {
    if (!clerkDashboard || !user?.id) return;
    let cancelled = false;
    void (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.id).maybeSingle().then(({ data }: { data: { branch_id: string | null } | null }) => {
      if (!cancelled) setBranchId(data?.branch_id || null);
    });
    return () => { cancelled = true; };
  }, [clerkDashboard, user?.id]);
  if (adminDashboard) return <ShippingPerformanceDashboard />;
  if (clerkDashboard) {
    if (branchId === undefined) return <div className="p-6">جاري تحميل لوحة الملخص…</div>;
    return <ShippingPerformanceDashboard lockedBranchId={branchId} />;
  }
  return <ClerkSummaryDashboard />;
}

function ClerkSummaryDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEffect(() => {
    if (authLoading || !user?.id) return;
    let cancelled = false;
    void (async () => {
      try {
        const ships = await fetchAllRows<{ id: string; waybill: string; status_code: number; cod: number | null }>("shipping_shipments", "id, waybill, status_code, cod");
        const collections = await fetchAllRows<{ id: string; total_cod: number | null }>("shipping_collection_reports", "id, total_cod");
        const supply = await fetchAllRows<{ id: string; row_net: number | null; header_amount: number | null }>("shipping_supply_reports", "id, row_net, header_amount");
        const collectedItems = await fetchAllRows<{ id?: string; waybill: string }>("shipping_collection_items", "waybill");
        if (cancelled) return;
        const total = ships.length;
        const delivered = ships.filter((row) => row.status_code === 5).length;
        const returned = ships.filter((row) => [7, 8, 14].includes(row.status_code)).length;
        const collectedWaybills = new Set(collectedItems.map((row) => row.waybill));
        const awaiting = ships
          .filter((row) => row.status_code === 5 && !collectedWaybills.has(row.waybill))
          .reduce((sum, row) => sum + (Number(row.cod) || 0), 0);
        const collected = collections.reduce((n, r) => n + (Number(r.total_cod) || 0), 0);
        const remitted = supply.reduce((n, r) => n + (Number(r.row_net) || Number(r.header_amount) || 0), 0);
        setRows([
          { البند: "سرعة الوصول / SLA 3 أيام", القيمة: "هدف 3 أيام" },
          { البند: "إجمالي الشحنات", القيمة: total },
          { البند: "نسبة التسليم", القيمة: `${rate(delivered, total)}%` },
          { البند: "نسبة المرتجع", القيمة: `${rate(returned, total)}%` },
          { البند: "محصّل من المناديب", القيمة: collected },
          { البند: "مورّد للراسل", القيمة: remitted },
          { البند: "بانتظار التحصيل", القيمة: awaiting },
          { البند: "سرعة التوريد", القيمة: "هدف 3 أيام" },
          { البند: "سرعة التحصيل", القيمة: "هدف يومان" },
        ]);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "تعذر تحميل اللوحة");
      }
    })();
    return () => { cancelled = true; };
  }, [authLoading, user?.id]);
  if (loadError) return <div className="p-6 text-destructive">{loadError}</div>;
  if (!rows) return <div className="p-6">جاري تحميل لوحة الملخص…</div>;
  return <ReportTable title="لوحة الملخص" rows={rows} />;
}

export function HomeDashboardPage() {
  const data = useReportData();
  if (!data.ready) return <div className="p-6">جاري تحميل لوحة الشحن…</div>;
  if (data.loadError) return <div className="p-6 text-destructive">{data.loadError}</div>;
  const collected = data.ships.filter((s) => s.status_code === 5).reduce((n, s) => n + (Number(s.cod) || 0), 0);
  const revenue = data.ops.filter((o) => ["تكلفة التوصيل", "تكلفة الارتجاع", "تكلفة وزن زائد"].includes(o.op_type)).reduce((n, o) => n + (Number(o.amount) || 0), 0);
  const expenses = data.ops.filter((o) => String(o.op_type || "").includes("مصروف") || o.op_type === "أجور و مرتبات").reduce((n, o) => n + (Number(o.amount) || 0), 0);
  const courierBal = data.safes.filter((s) => s.kind === "courier").reduce((n, s) => n + (Number(s.imported_balance) || 0), 0);
  const managerBal = data.safes.filter((s) => s.kind === "manager").reduce((n, s) => n + (Number(s.imported_balance) || 0), 0);
  const rows: Row[] = [
    { البند: "المحصل", القيمة: collected },
    { البند: "الإيراد", القيمة: revenue },
    { البند: "المصروفات", القيمة: expenses },
    { البند: "رصيد المناديب", القيمة: courierBal },
    { البند: "رصيد المديرين", القيمة: managerBal },
  ];
  return <ReportTable title="لوحة الشحن الرئيسية" rows={rows} />;
}
