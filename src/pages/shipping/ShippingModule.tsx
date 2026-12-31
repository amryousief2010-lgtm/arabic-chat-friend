import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  canTransition, childWaybill, FAILURE_REASONS, returnCostAllowed,
  SERVICE_TYPES, SHIPPING_STATUSES, statusLabel,
} from "@/lib/shipping/statusModel";
import { isShippingCourierOnly, maskShippingPhone, shippingCan } from "@/lib/shipping/permissions";
import { visibleForShippingScope } from "@/lib/shipping/employeeRoles";
import { normalizeImportPhone } from "@/lib/shipping/importNormalize";
import { formatSyncIndicator, orderCod } from "@/lib/shipping/liveSync";
import { parseWaybillList } from "@/lib/shipping/print";
import { cairoDay, cairoStamp, prepaidOf, productTextFromItems } from "@/lib/shipping/display";
import { clerkRouteBlocked, MISSING_SCREENS } from "@/lib/shipping/zodexNav";
import { canSeeShippingAi } from "@/lib/shipping/aiAccess";
import { ZodexShippingShell } from "@/components/shipping/ZodexShippingShell";
import {
  AddBranchPage, BranchDashboardPage, BranchKpisPage, BranchShipmentsPage,
  CashSheetsPage, DeletedFinOpsPage, ExportFinPage, ExportShipmentsPage,
  InventoryLogPage, NoAreaShipmentsPage, NoDataPage, NotesPage, OperatingShipmentsPage,
  OverdueOperatingPage, ShipperAccountsPage, ShipperShipmentsPage, StoreOperatingPage,
} from "./ShippingWorkingScreens";
import {
  AddSheetPage, AiNeededPage, AllShipmentsPage, BranchTimingsPage, CheckPage, CourierShipmentsPage,
  DelayedPage, DetailPage, ExcelUploadPage, HomePage, InventoryPage, NewShipmentPage, PickupPage,
  ReturnsPage, ScanPage, SellerAppPage, SheetsPage, TermsPage,
} from "./ShippingRound3Pages";

const WaybillPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.WaybillPrintPage })));
const LabelsPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.LabelsPrintPage })));
const DispatchPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.DispatchPrintPage })));
const SheetsPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.SheetsPrintPage })));
const ReportPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.ReportPrintPage })));
const PickupPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.PickupPrintPage })));
const ReturnsPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.ReturnsPrintPage })));
const ScanPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.ScanPrintPage })));
const ReceivePrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.ReceivePrintPage })));
const InventoryPrintPage = lazy(() => import("./ShippingPrintPages").then((m) => ({ default: m.InventoryPrintPage })));

const MembersPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.MembersPage })));
const MemberFormPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.MemberFormPage })));
const DispatchPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.DispatchPage })));
const DispatchSheetPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.DispatchSheetPage })));
const ReceiveFromCouriersPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.ReceiveFromCouriersPage })));
const CourierHomePage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.CourierHomePage })));
const CourierShipmentPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.CourierShipmentPage })));
const CourierKpisPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.CourierKpisPage })));
const CourierDailyStatsPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.CourierDailyStatsPage })));
const CourierLocationsPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.CourierLocationsPage })));
const StaffRolesPage = lazy(() => import("./ShippingCouriers").then((m) => ({ default: m.StaffRolesPage })));
const FinOpsPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.FinOpsPage })));
const SafesPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.SafesPage })));
const CollectionReportsPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.CollectionReportsPage })));
const CollectionReportDetailPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.CollectionReportDetailPage })));
const SupplyReportsPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.SupplyReportsPage })));
const SupplyReportDetailPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.SupplyReportDetailPage })));
const ExpensesPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.ExpensesPage })));
const CashReportPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.CashReportPage })));
const CashProfitPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.CashProfitPage })));
const BranchCostsPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.BranchCostsPage })));
const FinReviewPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.FinReviewPage })));
const AccountsImportPage = lazy(() => import("./ShippingAccounts").then((m) => ({ default: m.AccountsImportPage })));
const ReportsIndexPage = lazy(() => import("./ShippingReports").then((m) => ({ default: m.ReportsIndexPage })));
const ReportPage = lazy(() => import("./ShippingReports").then((m) => ({ default: m.ReportPage })));
const SummaryDashboardPage = lazy(() => import("./ShippingReports").then((m) => ({ default: m.SummaryDashboardPage })));
const TasksPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.TasksPage })));
const ChatsPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.ChatsPage })));
const ClientRequestsPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.ClientRequestsPage })));
const ComplaintsPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.ComplaintsPage })));
const WhatsappPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.WhatsappPage })));
const MerchantStockPage = lazy(() => import("./ShippingModules").then((m) => ({ default: m.MerchantStockPage })));

type Shipment = {
  id: string;
  waybill: string;
  recipient_name: string | null;
  phone1: string | null;
  address: string | null;
  status_code: number;
  cod: number | null;
  shipping_fee: number | null;
  return_fee: number | null;
  product_text: string | null;
  notes: string | null;
  postpone_date: string | null;
  created_at: string;
  branch_id: string | null;
  sender_name?: string | null;
};

function useShipments(status?: number | number[], page = 0, pageSize = 50, search = "") {
  const { user } = useAuth();
  const [rows, setRows] = useState<Shipment[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const from = page * pageSize;
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, phone1, phone2, address, status_code, cod, shipping_fee, product_text, notes, created_at, updated_at, branch_id, courier_id, sender_name, order_id", { count: "planned" }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + pageSize - 1);
    if (typeof status === "number") q = q.eq("status_code", status);
    if (Array.isArray(status)) q = q.in("status_code", status);
    const term = search.trim();
    if (term) q = q.or(`waybill.ilike.%${term}%,phone1.ilike.%${term}%,recipient_name.ilike.%${term}%`);
    const { data, error: err, count } = await q;
    setTotal(count ?? 0);
    if (err) setError(err.message);
    let scopeBranch: string | null = null;
    if (user?.id) {
      const scope = await (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.id).maybeSingle();
      scopeBranch = scope.data?.branch_id ?? null;
    }
    setRows(((data || []) as Shipment[]).filter((r) => visibleForShippingScope(r.branch_id, scopeBranch)));
  }, [status, user?.id, page, pageSize, search]);
  useEffect(() => { void load(); }, [load]);
  return { rows, total, error, load };
}

function ShipmentTable({ rows, fullPhone }: { rows: Shipment[]; fullPhone: boolean }) {
  const [q, setQ] = useState("");
  const filtered = rows.filter((r) => {
    const hay = [r.waybill, r.recipient_name, r.phone1, r.product_text].join(" ").toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });
  const codSum = filtered.reduce((s, r) => s + (Number(r.cod) || 0), 0);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 items-center">
        <Input placeholder="بحث: بوليصة / مستلم / موبايل / منتج" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" />
        <Badge variant="secondary">{filtered.length} شحنة</Badge>
        <Badge variant="outline">تحصيل {codSum.toLocaleString("en-US")}</Badge>
      </div>
      <div className="overflow-x-auto border rounded-md">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {["البوليصة", "التاريخ", "المستلم", "موبايل 1", "المنطقة/العنوان", "التحصيل", "الحالة", "المنتج"].map((h) => (
                <th key={h} className="p-2 text-right font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2 font-mono"><Link className="text-primary underline" to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
                <td className="p-2 whitespace-nowrap">{cairoDay(r.created_at)}</td>
                <td className="p-2">{r.recipient_name || "—"}</td>
                <td className="p-2 font-mono" dir="ltr">{maskShippingPhone(r.phone1, fullPhone)}</td>
                <td className="p-2 max-w-[180px] truncate">{r.address || "—"}</td>
                <td className="p-2">{r.cod ?? "—"}</td>
                <td className="p-2"><Badge style={{ background: SHIPPING_STATUSES.find((s) => s.code === r.status_code)?.color, color: "#fff" }}>{statusLabel(r.status_code)}</Badge></td>
                <td className="p-2 max-w-[180px] truncate">{r.product_text || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <div className="p-6 text-center text-muted-foreground">لا توجد شحنات</div>}
      </div>
    </div>
  );
}

function ShipmentBulkBar({ rows }: { rows: Shipment[] }) {
  const { roles } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [next, setNext] = useState("");
  const cod = rows.reduce((s, r) => s + (Number(r.cod) || 0), 0);
  const exportRows = () => {
    const chosen = rows.filter((r) => selected.includes(r.id));
    const list = chosen.length ? chosen : rows;
    const csv = ["waybill,recipient,cod,status", ...list.map((r) => `${r.waybill},${r.recipient_name || ""},${r.cod ?? ""},${r.status_code}`)].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shipments.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const applyStatus = async () => {
    if (!shippingCan(roles, "change_status")) return;
    if (!selected.length || !next) return;
    if (!window.confirm(`تأكيد تعديل حالة ${selected.length} شحنة إلى ${statusLabel(Number(next))}؟`)) return;
    for (const id of selected) {
      const row = rows.find((r) => r.id === id);
      if (!row || !canTransition(row.status_code, Number(next))) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: Number(next), updated_at: new Date().toISOString() }).eq("id", id);
      await (supabase as any).from("shipping_status_history").insert({ shipment_id: id, from_code: row.status_code, to_code: Number(next), note: "تعديل جماعي" });
    }
    window.location.reload();
  };
  return (
    <div className="zx-actions">
      <span>عدد {rows.length}</span>
      <span>مبلغ التحصيل {cod}</span>
      <button type="button" className="zx-btn" onClick={() => setSelected(rows.map((r) => r.id))}>تحديد الصفحة</button>
      <Link className="zx-btn" to="/shipping/dispatch">توجيه البيك أب للمناديب</Link>
      <Link className="zx-btn" to="/shipping/scan">Scan</Link>
      <Link className="zx-btn" to="/shipping/print/sheets">طباعة</Link>
      <button type="button" className="zx-btn" onClick={exportRows}>تصدير شيت</button>
      <Link className="zx-btn" to={selected[0] ? `/shipping/print/label/${rows.find((r) => r.id === selected[0])?.waybill}` : "/shipping"}>طباعة ملصق</Link>
      <Link className="zx-btn" to="/shipping/whatsapp">WhatsApp</Link>
      {shippingCan(roles, "change_status") && (
        <>
          <select value={next} onChange={(e) => setNext(e.target.value)}>
            <option value="">تعديل حالة الشحنات</option>
            {SHIPPING_STATUSES.map((s) => <option key={s.code} value={s.code}>{s.nameAr}</option>)}
          </select>
          <button type="button" className="zx-btn" onClick={() => void applyStatus()}>تنفيذ</button>
        </>
      )}
    </div>
  );
}

function OldListPage({ status, title, printTo }: { status?: number | number[]; title: string; printTo?: string }) {
  const { roles } = useAuth();
  const [page, setPage] = useState(0);
  const search = new URLSearchParams(useLocation().search).get("q") || "";
  const { rows, total, error } = useShipments(status, page, 50, search);
  const fullPhone = shippingCan(roles, "view_shipment");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        {printTo && <Button variant="outline" asChild><Link to={printTo}>طباعة الإيصال</Link></Button>}
      </CardHeader>
      <CardContent>
        <ShipmentBulkBar rows={rows} />
        {error && <div className="text-destructive text-sm mb-2">{error}</div>}
        <div className="text-sm mb-2">العدد الكلي: {total} — الصفحة {page + 1} من {Math.max(1, Math.ceil(total / 50))}</div>
        <ShipmentTable rows={rows} fullPhone={fullPhone} />
        <div className="zx-actions">
          <button type="button" className="zx-btn" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>السابق</button>
          <button type="button" className="zx-btn" disabled={(page + 1) * 50 >= total} onClick={() => setPage((p) => p + 1)}>التالي</button>
        </div>
      </CardContent>
    </Card>
  );
}

function OldNewShipmentPage() {
  const nav = useNavigate();
  const [form, setForm] = useState({
    waybill: "", sender_name: "نعام العاصمة", sender_phone: "", sender_address: "",
    recipient_name: "", phone1: "", phone2: "", client_code: "", address: "", area: "",
    shipping_fee: "", location: "", product_text: "", cod: "", service_type_id: "1",
    description: "", order_number: "", flyer: "", notes: "", weight: "", size: "", quantity: "",
  });
  const [err, setErr] = useState<string | null>(null);
  const [prefillMsg, setPrefillMsg] = useState<string | null>(null);
  const set = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const prefillFromOrder = async () => {
    const orderNumber = form.order_number.trim();
    if (!orderNumber) { setPrefillMsg("اكتب رقم الطلب أولاً"); return; }
    const { data: order } = await (supabase as any).from("orders")
      .select("id, order_number, total, delivery_fee, notes, delivery_address, deposit_amount, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount, customers(name, phone, phone2, address)")
      .eq("order_number", orderNumber).maybeSingle();
    if (!order) { setPrefillMsg("رقم الطلب غير موجود"); return; }
    const { data: items } = await (supabase as any).from("order_items").select("quantity, product_name, is_gift, offer_name").eq("order_id", order.id);
    const customer = order.customers || {};
    const cod = orderCod(Number(order.total), prepaidOf(order));
    setForm((prev) => ({
      ...prev,
      recipient_name: customer.name || prev.recipient_name,
      phone1: customer.phone || prev.phone1,
      phone2: customer.phone2 || prev.phone2,
      address: order.delivery_address || customer.address || prev.address,
      shipping_fee: order.delivery_fee != null ? String(order.delivery_fee) : prev.shipping_fee,
      cod: cod != null ? String(cod) : prev.cod,
      product_text: productTextFromItems(items || [], prev.product_text),
      notes: order.notes || prev.notes,
    }));
    setPrefillMsg("تم ملء بيانات الطلب. الإرسال إلى زودكس لم يتغير.");
  };

  const save = async () => {
    setErr(null);
    const waybill = form.waybill.trim().toUpperCase();
    if (!/^ZX[0-9]+[PR]?$/.test(waybill) || !form.phone1 || !form.recipient_name || !form.address || !form.cod) {
      setErr("البوليصة واسم المستلم والموبايل والعنوان والتحصيل مطلوبة");
      return;
    }
    const { data: user } = await supabase.auth.getUser();
    let orderId: string | null = null;
    if (form.order_number.trim()) {
      const { data: order } = await (supabase as any).from("orders").select("id").eq("order_number", form.order_number.trim()).maybeSingle();
      orderId = order?.id ?? null;
    }
    const { error } = await (supabase as any).from("shipping_shipments").insert({
      waybill, recipient_name: form.recipient_name, phone1: normalizeImportPhone(form.phone1), phone2: form.phone2 || null,
      address: form.address, cod: Number(form.cod), shipping_fee: form.shipping_fee ? Number(form.shipping_fee) : null,
      product_text: form.product_text, notes: form.notes || null, service_type_id: Number(form.service_type_id),
      status_code: 1, sender_name: form.sender_name || "نعام العاصمة", sender_zodex_id: 215, created_by: user.user?.id,
      order_id: orderId, pieces: form.quantity && Number.isInteger(Number(form.quantity)) ? Number(form.quantity) : null,
    });
    if (error) { setErr(error.message); return; }
    nav(`/shipping/${waybill}`);
  };
  return (
    <div className="zx-card">
      <h2>اضافة شحنة</h2>
      <div className="zx-grid">
        <label>الراسل *<Input value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)} /></label>
        <label>اسم الراسل الفرعى<Input value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)} /></label>
        <label>رقم الراسل الفرعى<Input value={form.sender_phone} onChange={(e) => set("sender_phone", e.target.value)} /></label>
        <label>عنوان الراسل الفرعى<Input value={form.sender_address} onChange={(e) => set("sender_address", e.target.value)} /></label>
        <label>منطقة الراسل الفرعى<Input value={form.area} onChange={(e) => set("area", e.target.value)} /></label>
      </div>
      <h2>بيانات المستلم (المرسل اليه)</h2>
      <div className="zx-grid">
        <label>موبايل 1 *<Input value={form.phone1} onChange={(e) => set("phone1", e.target.value)} placeholder="اكتب رقم الموبايل ثم أضغط Enter" /></label>
        <label>الاسم *<Input value={form.recipient_name} onChange={(e) => set("recipient_name", e.target.value)} /></label>
        <label>موبايل 2<Input value={form.phone2} onChange={(e) => set("phone2", e.target.value)} /></label>
        <label>كود العميل<Input value={form.client_code} onChange={(e) => set("client_code", e.target.value)} /></label>
        <label>العنوان *<Input value={form.address} onChange={(e) => set("address", e.target.value)} /></label>
        <label>المنطقة *<Input value={form.area} onChange={(e) => set("area", e.target.value)} /></label>
        <label>تكلفة الشحن<Input value={form.shipping_fee} onChange={(e) => set("shipping_fee", e.target.value)} /></label>
        <label>رابط الموقع كاملاً<Input value={form.location} onChange={(e) => set("location", e.target.value)} /></label>
      </div>
      <h2>بيانات الشحنة</h2>
      <div className="zx-grid">
        <label>اسم المنتج<textarea value={form.product_text} onChange={(e) => set("product_text", e.target.value)} /></label>
        <label>مبلغ التحصيل *<Input value={form.cod} onChange={(e) => set("cod", e.target.value)} /></label>
        <label>نوع الخدمة
          <select value={form.service_type_id} onChange={(e) => set("service_type_id", e.target.value)}>
            {SERVICE_TYPES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>الوصف<textarea value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
        <label>رقم الطلب
          <div className="flex gap-2">
            <Input value={form.order_number} onChange={(e) => set("order_number", e.target.value)} />
            <Button type="button" variant="outline" onClick={() => void prefillFromOrder()}>سحب من الطلب</Button>
          </div>
        </label>
        <label>رقم الفلاير<Input value={form.flyer} onChange={(e) => set("flyer", e.target.value)} /></label>
        <label>الملاحظات<textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} /></label>
        <label>الوزن<Input value={form.weight} onChange={(e) => set("weight", e.target.value)} /></label>
        <label>الحجم<Input value={form.size} onChange={(e) => set("size", e.target.value)} /></label>
        <label>العدد<Input value={form.quantity} onChange={(e) => set("quantity", e.target.value)} /></label>
        <label>رقم البوليصة ZX<Input value={form.waybill} onChange={(e) => set("waybill", e.target.value)} /></label>
      </div>
      {prefillMsg && <p className="text-sm mt-2">{prefillMsg}</p>}
      {err && <div className="text-destructive text-sm">{err}</div>}
      <div className="zx-actions"><button type="button" className="zx-btn" onClick={() => void save()}>أضافة</button></div>
    </div>
  );
}

function OldDetailPage() {
  const { waybill = "" } = useParams();
  const { roles } = useAuth();
  const [row, setRow] = useState<Shipment | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [postpone, setPostpone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await (supabase as any).from("shipping_shipments").select("*").eq("waybill", waybill.toUpperCase()).maybeSingle();
    setRow(data);
    if (!data) return;
    const h = await (supabase as any).from("shipping_status_history").select("*").eq("shipment_id", data.id).order("created_at", { ascending: false });
    const n = await (supabase as any).from("shipping_notes").select("*").eq("shipment_id", data.id).order("created_at", { ascending: false });
    let historyRows = h.data || [];
    if (!historyRows.length) {
      const imported = await (supabase as any).from("zodex_import_rows").select("payload").eq("waybill", data.waybill).eq("dataset", "shipments").limit(1).maybeSingle();
      const payload = imported.data?.payload;
      if (payload) {
        historyRows = [{
          id: "import-" + data.waybill,
          created_at: payload["تاريخ اخر حالة"] || payload["اخر تغيير بالحالة"] || data.updated_at,
          from_code: null,
          to_code: data.status_code,
          note: payload["حالة الشحنة"] || statusLabel(data.status_code),
          actor_id: payload["المندوب"] || payload["الأدمن"] || null,
        }];
      }
    }
    setHistory(historyRows);
    setNotes(n.data || []);
  }, [waybill]);
  useEffect(() => { void load(); }, [load]);

  const changeStatus = async () => {
    if (!row) return;
    const next = Number(to);
    if (!canTransition(row.status_code, next)) { setMsg("الانتقال غير مسموح من الحالة الحالية"); return; }
    if (next === 13 && !reason) { setMsg("فشل التسليم يحتاج سبب"); return; }
    if ((next === 6 || next === 800) && !postpone) { setMsg("التأجيل يحتاج تاريخ"); return; }
    const before = { ...row };
    const patch: any = { status_code: next, updated_at: new Date().toISOString() };
    if (reason) patch.failure_reason_id = Number(reason);
    if (postpone) patch.postpone_date = postpone;
    if (returnCostAllowed(next) && row.return_fee == null) patch.return_fee = row.shipping_fee;
    const { error } = await (supabase as any).from("shipping_shipments").update(patch).eq("id", row.id);
    if (error) { setMsg(error.message); return; }
    const { data: user } = await supabase.auth.getUser();
    await (supabase as any).from("shipping_status_history").insert({
      shipment_id: row.id, from_code: row.status_code, to_code: next,
      reason_id: reason ? Number(reason) : null, postpone_date: postpone || null, actor_id: user.user?.id,
    });
    await (supabase as any).from("shipping_audit_log").insert({
      shipment_id: row.id, action: "status_change", before_row: before, after_row: { ...before, ...patch }, actor_id: user.user?.id,
    });
    if (next === 18 || next === 17) {
      const child = childWaybill(row.waybill, next === 18 ? "partial_return" : "exchange");
      await (supabase as any).from("shipping_shipments").insert({
        waybill: child, parent_waybill: row.waybill, recipient_name: row.recipient_name, phone1: row.phone1,
        address: row.address, status_code: next === 18 ? 21 : 22, cod: 0, sender_zodex_id: 215,
      });
    }
    setMsg(null);
    void load();
  };

  const addNote = async () => {
    if (!row || !note.trim() || !shippingCan(roles, "add_note")) return;
    const { data: user } = await supabase.auth.getUser();
    await (supabase as any).from("shipping_notes").insert({ shipment_id: row.id, body: note.trim(), created_by: user.user?.id });
    setNote("");
    void load();
  };

  if (!row) return <div className="p-6">الشحنة غير موجودة</div>;
  const nexts = SHIPPING_STATUSES.find((s) => s.code === row.status_code)?.next || [];
  return (
    <div className="space-y-3">
      <div className="zx-actions" style={{ background: "#111", padding: 8, borderRadius: 8 }}>
        {row.phone1 && <a className="zx-btn" href={`tel:${row.phone1}`}>اتصال بالمرسل اليه</a>}
        <Link className="zx-btn" to="/shipping/scan">عدد مرات الفحص</Link>
        <Link className="zx-btn" to="/shipping/inventory">عدد مرات الجرد</Link>
        <Link className="zx-btn" to="/shipping/whatsapp">ارسال رسالة</Link>
        <Link className="zx-btn" to={`/shipping/print/label/${row.waybill}?size=landscape`}>طباعة</Link>
        <Link className="zx-btn" to={`/shipping/print/label/${row.waybill}`}>طباعة ملصق</Link>
        <span className="zx-btn">تكاليف الشحن: {row.shipping_fee ?? "—"}</span>
        <Link className="zx-btn" to="/shipping/tasks">اضافة تاسك</Link>
      </div>
      <Card>
        <CardHeader><CardTitle className="font-mono">{row.waybill}</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2 text-sm">
          <div>المستلم: {row.recipient_name}</div>
          <div>موبايل: <span dir="ltr">{maskShippingPhone(row.phone1, true)}</span></div>
          <div>العنوان: {row.address}</div>
          <div>الحالة: {statusLabel(row.status_code)}</div>
          <div>التحصيل: {row.cod}</div>
          <div>الشحن: {row.shipping_fee ?? "—"}</div>
          <div>تكلفة المرتجع: {returnCostAllowed(row.status_code) ? (row.return_fee ?? "—") : "تُسجل بعد تقفيل المرتجع"}</div>
          <div>المنتج: {row.product_text}</div>
          <div>التاريخ: {cairoStamp(row.created_at)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>تعديل الحالة</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">الحالة التالية</option>
            {nexts.map((c) => <option key={c} value={c}>{statusLabel(c)}</option>)}
          </select>
          {Number(to) === 13 && (
            <select className="border rounded h-10 px-2" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">سبب الفشل</option>
              {FAILURE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          {(Number(to) === 6 || Number(to) === 800) && <Input type="date" value={postpone} onChange={(e) => setPostpone(e.target.value)} />}
          <Button onClick={() => { if (window.confirm("تأكيد تعديل حالة الشحنة؟")) void changeStatus(); }}>حفظ الحالة</Button>
          <Button variant="outline" asChild><Link to={`/shipping/print/label/${row.waybill}`}>طباعة ملصق</Link></Button>
          <Button variant="outline" asChild><Link to={`/shipping/print/label/${row.waybill}?size=landscape`}>طباعة</Link></Button>
          {msg && <div className="text-destructive text-sm w-full">{msg}</div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>الملاحظات</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="flex gap-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة جديدة — لا تُحذف" />
            <Button onClick={() => void addNote()}>اضافة ملاحظة</Button>
          </div>
          {notes.map((n) => <div key={n.id} className="border rounded p-2 text-sm">{n.body}</div>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>سجل الحالات</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1">
          {history.map((h) => <div key={h.id}>{cairoStamp(h.created_at)} — {h.actor_id || "—"} — {h.from_code == null ? "—" : statusLabel(h.from_code)} ← {h.note || statusLabel(h.to_code)} — {h.reason_id || "—"}</div>)}
          {!history.length && <div>لا يوجد سجل حالات محفوظ لهذه البوليصة.</div>}
        </CardContent>
      </Card>
    </div>
  );
}

function OldScanPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<string>("");
  const receive = async () => {
    const bills = [...new Set(text.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    let ok = 0;
    for (const bill of bills) {
      const { data } = await (supabase as any).from("shipping_shipments").select("id, status_code").eq("waybill", bill).maybeSingle();
      if (!data) continue;
      if (!canTransition(data.status_code, 3) && data.status_code !== 3) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: 3, updated_at: new Date().toISOString() }).eq("id", data.id);
      await (supabase as any).from("shipping_status_history").insert({ shipment_id: data.id, from_code: data.status_code, to_code: 3, note: "استلام مخزن بالباركود" });
      ok++;
    }
    setResult(`تم استلام ${ok} من ${bills.length}`);
  };
  return (
    <div className="grid md:grid-cols-[280px_1fr] gap-3">
      <div className="zx-card">
        <h2>قراءة الباركود</h2>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" /> رقم الموبيل</label>
        <textarea className="w-full min-h-[160px] border rounded p-2 font-mono mt-2" value={text} onChange={(e) => setText(e.target.value)} placeholder="رقم البوليصة..." />
        <button type="button" className="zx-green mt-2" onClick={() => void receive()}>تنفيذ</button>
        {result && <div className="mt-2">{result}</div>}
      </div>
      <div className="zx-card">
        <div className="zx-actions">
          <span>عدد الشحنات تحت الفحص: {parseWaybillList(text).length}</span>
          <button type="button" className="zx-btn" onClick={() => { setText(""); setResult(""); }}>ازالة شحنات الفحص</button>
        </div>
        <h2>كافة الشحنات</h2>
        <p className="text-sm text-muted-foreground">امسح البوليصة ثم اضغط تنفيذ لاستلامها في المخزن. نفس مسار الباركود السابق.</p>
        <Link to={`/shipping/print/scan?bills=${encodeURIComponent(parseWaybillList(text).join(","))}`}>طباعة إيصال الاستلام</Link>
      </div>
    </div>
  );
}

const BRANCH_LABELS: Record<string, string> = {
  name: "اسم الفرع",
  zodex_id: "رقم زودكس",
  is_agouza_alias: "منفذ العجوزة",
};

function SimpleTablePage({ table, title, cols }: { table: string; title: string; cols: string[] }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    void (supabase as any).from(table).select("*").limit(300).then(({ data }: any) => {
      setRows(data || []);
      setLoading(false);
    });
  }, [table]);
  if (loading) return <div className="p-6">جاري التحميل…</div>;
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        {!loading && <table className="w-full text-sm">
          <thead><tr>{cols.map((c) => <th key={c} className="p-2 text-right">{table === "shipping_branches" ? (BRANCH_LABELS[c] || c) : c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">{cols.map((c) => <td key={c} className="p-2">{c === "is_agouza_alias" ? (r[c] ? "نعم" : "لا") : String(r[c] ?? "—")}</td>)}</tr>
            ))}
          </tbody>
        </table>}
        {table === "shipping_branches" && <p className="text-xs text-muted-foreground mt-2">فرع المهندسين مربوط بمخزن/منفذ العجوزة — مش موقع مخزون مكرر.</p>}
        {table === "shipping_areas" && !rows.length && <p className="text-sm text-muted-foreground">الأحياء الكاملة (~497) تُحمَّل لاحقًا من تصدير زودكس. القاهرة افتراضي 65 والجيزة 75.</p>}
      </CardContent>
    </Card>
  );
}

function OldSheetsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  useEffect(() => {
    void (supabase as any).from("shipping_sheets").select("*").eq("sheet_type", "pickup").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  }, []);
  return (
    <div>
      <h2>شيتات البيك أب</h2>
      <div className="zx-actions">{Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={n === page ? "zx-btn orange" : "zx-btn"} onClick={() => setPage(n)}>{n}</button>
      ))}</div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>رقم البوليصة<input /></label>
          <label>الراسل<select><option>اختار</option><option>نعام العاصمة</option></select></label>
          <label>المندوب<select><option>اختار</option></select></label>
          <label>من<input type="date" /></label>
          <label>إلي<input type="date" /></label>
          <label>رقم الشيت<input /></label>
        </div>
        <button type="button" className="zx-btn mt-2">بحث</button>
      </div>
      <div className="zx-actions">
        <Link className="zx-btn" to="/shipping/sheets/new">اضافة شيت</Link>
        <Link className="zx-btn" to="/shipping/print/sheets">تصدير</Link>
      </div>
      {rows.slice((page - 1) * 20, page * 20).map((r) => (
        <div key={r.id} className="zx-card">شيت بيك أب رقم {r.sheet_no} — {r.status} <Link to={`/shipping/print/dispatch/${r.id}`}>طباعة الشيت</Link></div>
      ))}
    </div>
  );
}

function OldAddSheetPage() {
  const [waybills, setWaybills] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const find = async () => {
    const bills = parseWaybillList(waybills);
    if (!bills.length) { setRows([]); return; }
    const { data } = await (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, status_code, cod, sender_name").in("waybill", bills);
    setRows(data || []);
  };
  const save = async () => {
    if (!rows.length) { setMsg("أضف بوالص قبل إنشاء الشيت"); return; }
    const { data, error } = await (supabase as any).from("shipping_sheets").insert({ sheet_type: "pickup" }).select("id").maybeSingle();
    if (error) { setMsg(error.message); return; }
    if (data?.id) {
      await (supabase as any).from("shipping_sheet_items").insert(rows.map((r) => ({ sheet_id: data.id, shipment_id: r.id })));
    }
    setMsg("تم إنشاء الشيت");
  };
  return (
    <div className="zx-card">
      <h2>إضافة شيت بيك أب</h2>
      <div className="zx-form-row">
        <label>المندوب</label><select><option>اختار</option></select>
        <label>الراسل</label><select><option>اختار</option><option>نعام العاصمة</option></select>
      </div>
      <div className="zx-actions">
        <label><input type="radio" name="sheet-search" defaultChecked /> رقم البوليصة</label>
        <label><input type="radio" name="sheet-search" /> رقم الطلب</label>
        <label><input type="radio" name="sheet-search" /> كود العميل</label>
        <label><input type="radio" name="sheet-search" /> رقم الهاتف</label>
      </div>
      <textarea className="w-full min-h-[100px] border rounded p-2" value={waybills} onChange={(e) => setWaybills(e.target.value)} />
      <div>عدد الشحنات: {rows.length}</div>
      <button type="button" className="zx-btn" onClick={() => void find()}>بحث</button>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr>{["رقم البوليصة", "الراسل", "المرسل اليه", "حالة الشحنة", "مبلغ التحصيل"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.waybill}</td><td>{r.sender_name || "نعام العاصمة"}</td><td>{r.recipient_name}</td><td>{statusLabel(r.status_code)}</td><td>{r.cod}</td></tr>)}</tbody>
      </table>
      <button type="button" className="zx-btn" onClick={() => void save()}>اضافة</button>
      {msg && <p>{msg}</p>}
    </div>
  );
}

function OldInventoryPage() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const run = async () => {
    const scanned = [...new Set(text.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    const { data } = await (supabase as any).from("shipping_shipments").select("waybill").in("status_code", [3, 6, 7, 16]);
    const expected = new Set<string>((data || []).map((r: any) => r.waybill));
    const missing = [...expected].filter((w) => !scanned.includes(w));
    const extra = scanned.filter((w) => !expected.has(w));
    await (supabase as any).from("shipping_inventory_counts").insert({ scanned_waybills: scanned, missing_waybills: missing, extra_waybills: extra });
    setMsg(`مطابق ${scanned.length - extra.length} — ناقص ${missing.length} — زيادة ${extra.length}`);
  };
  return (
    <Card>
      <CardHeader><CardTitle>جرد الشحنات</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <label>فرع: <select><option>اختار فرع</option></select></label>
        <textarea className="w-full min-h-[140px] border rounded p-2 font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder="ضع المؤشر هنا وقم بمسح البوالص بالباركود مباشرة (كل بوليصة في سطر)..." />
        <div>سكان ارقام البوالص الموجودة فعلياً في الفرع: {parseWaybillList(text).length} بوليصة مدخلة</div>
        <Button onClick={() => void run()}>بدء مطابقة الشحنات</Button>
        <Button variant="outline" asChild><Link to="/shipping/print/inventory">طباعة تقرير الجرد</Link></Button>
        {msg && <div>{msg}</div>}
      </CardContent>
    </Card>
  );
}

function AreasPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [govs, setGovs] = useState<Record<string, string>>({});
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void Promise.all([
      (supabase as any).from("shipping_areas").select("id, name, governorate_id, zodex_sector_id, needs_review, delivery_fee").order("name").limit(800),
      (supabase as any).from("shipping_governorates").select("id, name"),
    ]).then(([areas, governorates]: any[]) => {
      setRows(areas.data || []);
      setGovs(Object.fromEntries((governorates.data || []).map((g: any) => [g.id, g.name])));
      setLoading(false);
    });
  }, []);
  const filtered = onlyMissing ? rows.filter((r) => !r.governorate_id || r.needs_review) : rows;
  if (loading) return <div className="p-6">جاري التحميل…</div>;
  return (
    <Card>
      <CardHeader><CardTitle>الأحياء والأسعار</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
          مناطق بدون محافظة
        </label>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{["الحي", "المحافظة", "قطاع زودكس", "سعر افتراضي", "مراجعة"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.name || "—"}</td>
                  <td className="p-2">{r.governorate_id ? (govs[r.governorate_id] || r.governorate_id) : "بدون محافظة"}</td>
                  <td className="p-2">{r.zodex_sector_id ?? "—"}</td>
                  <td className="p-2">{r.delivery_fee ?? "—"}</td>
                  <td className="p-2">{r.needs_review || !r.governorate_id ? "مراجعة" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="text-sm text-muted-foreground">الأحياء الكاملة (~497) تُحمَّل من تصدير زودكس. القاهرة افتراضي 65 والجيزة 75. سعر الراسل نعام يُقرأ من قائمة أسعار الراسل.</p>}
      </CardContent>
    </Card>
  );
}

function ImportPage() {
  const [msg, setMsg] = useState("جاري قراءة عدد الشحنات المستوردة…");
  const load = async () => {
    const [{ count: shipments }, { count: imported }, batches] = await Promise.all([
      (supabase as any).from("shipping_shipments").select("id", { count: "exact", head: true }),
      (supabase as any).from("shipping_shipments").select("id", { count: "exact", head: true }).eq("source", "zodex_import"),
      (supabase as any).from("shipping_import_batches").select("id", { count: "exact", head: true }),
    ]);
    setMsg(`الشحنات في النظام: ${shipments ?? 0}. المستورد من زودكس: ${imported ?? 0}. دفعات الاستيراد المسجّلة: ${batches.count ?? 0}. القائمة تعرض كل الصفحات، وليست أول 500 فقط.`);
  };
  useEffect(() => { void load(); }, []);
  return (
    <Card>
      <CardHeader><CardTitle>استيراد زودكس</CardTitle></CardHeader>
      <CardContent className="text-sm space-y-2">
        <p>{msg}</p>
        <Button variant="outline" onClick={() => void load()}>فحص المطابقة</Button>
      </CardContent>
    </Card>
  );
}

function OldHomePage() {
  return (
    <div>
      <div className="zx-home-split">
        <div className="zx-home-actions">
          <Link className="zx-btn" to="/shipping/courier">تطبيق المندوب</Link>
          <Link className="zx-btn" to="/shipping/seller-app">تطبيق البائع</Link>
          <Link className="zx-btn" to="/shipping/import">تنزيل فورم الاكسيل</Link>
        </div>
        <div className="zx-home-actions">
          <Link className="zx-btn orange" to="/shipping/new">اضف طلب</Link>
          <Link className="zx-btn" to="/shipping/complaints">اضافة شكوى</Link>
          <Link className="zx-btn" to="/shipping/terms">الشروط والأحكام</Link>
        </div>
      </div>
      <div className="zx-stat mt-4">
        <div>الإحصائيات</div>
        <Link to="/shipping/dashboard" className="text-white underline">الذهاب للإحصائيات</Link>
      </div>
    </div>
  );
}

function MissingPage() {
  const { slug = "" } = useParams();
  const title = MISSING_SCREENS[slug] || slug;
  return (
    <div className="zx-card">
      <h2>{title}</h2>
      <p>هذه الشاشة موجودة في قائمة زودكس ولم تُبنَ بعد في COC. لا توجد بيانات معروضة.</p>
    </div>
  );
}

function OldCheckPage() {
  const [waybill, setWaybill] = useState("");
  const [rows, setRows] = useState<Shipment[]>([]);
  const [searched, setSearched] = useState(false);
  const search = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, phone1, address, status_code, cod, product_text, created_at, sender_name").order("created_at", { ascending: false }).limit(50);
    if (waybill.trim()) q = q.ilike("waybill", `%${waybill.trim()}%`);
    const { data } = await q;
    setRows(data || []);
    setSearched(true);
  };
  return (
    <div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>رقم البوليصة<input value={waybill} onChange={(e) => setWaybill(e.target.value)} /></label>
          <label>رقم الطلب<input /></label>
          <label>الراسل<select><option>اختار</option><option>نعام العاصمة</option></select></label>
          <label>عهدة العضو<select><option>اختار</option></select></label>
          <label>حالة الشحنة<select><option>اختار</option></select></label>
          <label>الحالة من<input type="date" /></label>
          <label>الحالة الى<input type="date" /></label>
          <label>المدينة<select><option>اختار المدينة</option></select></label>
        </div>
        <button type="button" className="zx-btn mt-2" onClick={() => void search()}>بحث</button>
      </div>
      <div className="zx-actions">
        <span>عدد</span><span>مبلغ التحصيل</span><span>طباعة</span><span>طباعة ملصق</span><span>Scan</span>
      </div>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr>{["رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "المنطقة", "مبلغ التحصيل", "موبايل 1", "حالة الشحنة"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
              <td>{cairoDay(r.created_at)}</td>
              <td>{r.sender_name || "نعام العاصمة"}</td>
              <td>{r.recipient_name}</td>
              <td>{r.address}</td>
              <td>{r.cod}</td>
              <td dir="ltr">{r.phone1}</td>
              <td>{statusLabel(r.status_code)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {searched && !rows.length && <p>لا يوجد نتائج</p>}
    </div>
  );
}

function OldCourierShipmentsPage() {
  const [courier, setCourier] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [couriers, setCouriers] = useState<any[]>([]);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    void (supabase as any).from("shipping_couriers").select("id, display_name").order("display_name").then(({ data }: any) => setCouriers(data || []));
  }, []);
  const show = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, status_code, cod, created_at, courier_id").eq("status_code", 4).order("created_at", { ascending: false }).limit(50);
    if (courier) q = q.eq("courier_id", courier);
    const { data } = await q;
    setRows(data || []);
    setShown(true);
  };
  return (
    <div className="zx-card">
      <h2>شحنات المناديب</h2>
      <div className="zx-form-row">
        <label>المندوب</label>
        <select value={courier} onChange={(e) => setCourier(e.target.value)}>
          <option value="">من فضلك اختار</option>
          {couriers.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
        </select>
        <label>شيت</label>
        <select><option>من فضلك اختار</option></select>
      </div>
      <button type="button" className="zx-btn" onClick={() => void show()}>عرض</button>
      {shown && (
        <table className="table table-striped table-bordered table-condensed">
          <thead><tr>{["البوليصة", "المستلم", "الحالة", "التحصيل", "التاريخ"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td><td>{r.recipient_name}</td><td>{statusLabel(r.status_code)}</td><td>{r.cod}</td><td>{cairoDay(r.created_at)}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

function DeletedShipmentsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void (supabase as any).from("shipping_deleted_shipments").select("*").order("deleted_at", { ascending: false }).limit(50).then(({ data }: any) => {
      setRows(data || []);
      setLoading(false);
    });
  }, []);
  return (
    <div className="zx-card">
      {loading && <p>جاري التحميل…</p>}
      {!loading && <h2>الشحنات المحذوفة</h2>}
      {!loading && !rows.length && <p>لا توجد شحنات محذوفة معروضة.</p>}
      {rows.map((r) => <div key={r.id}>{r.waybill || r.id}</div>)}
    </div>
  );
}

function OldPickupPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, address, recipient_name").in("status_code", [1, 2, 32]).limit(50).then(({ data }: any) => setRows(data || []));
  }, []);
  const groups = new Map<string, any[]>();
  for (const row of rows) {
    const key = row.sender_name || "نعام العاصمة";
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  return (
    <div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>الفرع<select><option>اختار الفرع</option></select></label>
          <label>المدينة<select><option>اختار المدينة</option></select></label>
          <label>المنطقة<select><option>اختار المنطقة</option></select></label>
          <label>من<input type="date" /></label>
          <label>إلي<input type="date" /></label>
        </div>
        <button type="button" className="zx-btn mt-2">بحث</button>
      </div>
      <div className="zx-actions">
        <Link className="zx-btn" to="/shipping/sheets/new">اضف شيت</Link>
        <Link className="zx-btn" to="/shipping/print/pickup">طباعة</Link>
        <span>فحص الشحنات</span>
        <span>توجيه البيك أب للمناديب</span>
      </div>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr>{["", "الراسل", "المنطقة", "العنوان", "عدد الشحنات", "الربط بطلبات العملاء"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {[...groups.entries()].map(([sender, list]) => (
            <tr key={sender}>
              <td><input type="checkbox" /></td>
              <td>{sender}</td>
              <td>{list[0]?.address || "—"}</td>
              <td>{list[0]?.address || "—"}</td>
              <td>{list.length}</td>
              <td>الربط بطلبات العملاء</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OldReturnsPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, recipient_name, status_code, updated_at, address").in("status_code", [7, 14, 19, 20, 21, 22, 24, 25, 27, 28, 31]).order("updated_at", { ascending: false }).limit(50).then(({ data }: any) => setRows(data || []));
  }, []);
  return (
    <div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>الراسل<select><option>اختار الراسل</option><option>نعام العاصمة</option></select></label>
          <label>فرع<select><option>اختار الفرع</option></select></label>
          <label>المحاولة<select><option>كل المحاولات</option></select></label>
          <label>المحافظة<select><option>اختار المحافظة</option></select></label>
          <label>المندوب<select><option>اختار المندوب</option></select></label>
        </div>
        <button type="button" className="zx-btn mt-2">بحث</button>
      </div>
      <div className="zx-actions">
        <button type="button" className="zx-btn">نسخ الشحنات</button>
        <button type="button" className="zx-btn">رفض الاستلام و تم دفع الشحن</button>
        <button type="button" className="zx-btn">رفض الاستلام و رفض الدفع</button>
      </div>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr>{["", "رقم البوليصة", "الراسل", "المنطقة", "العميل", "حالة الشحنة الحالية", "اخر تغيير بالحالة"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><input type="checkbox" /></td><td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td><td>{r.sender_name || "نعام العاصمة"}</td><td>{r.address}</td><td>{r.recipient_name}</td><td>{statusLabel(r.status_code)}</td><td>{cairoStamp(r.updated_at)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function OldDelayedPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_shipments").select("postpone_date, waybill").in("status_code", [6, 800]).limit(500).then(({ data }: any) => setRows(data || []));
  }, []);
  const groups = new Map<string, number>();
  for (const row of rows) {
    const day = row.postpone_date || "بدون تاريخ";
    groups.set(day, (groups.get(day) || 0) + 1);
  }
  return (
    <div>
      <div className="zx-card">
        <div className="zx-form-row">
          <label>من التاريخ</label><input type="date" />
          <label>إلي التاريخ</label><input type="date" />
          <label>الفرع</label><select><option>اختار</option></select>
        </div>
        <button type="button" className="zx-btn">بحث</button>
      </div>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr><th>تاريخ التأجيل</th><th>عدد كافة الشحنات</th></tr></thead>
        <tbody>{[...groups.entries()].map(([day, count]) => <tr key={day}><td>{day}</td><td>{count}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function ShippingSyncIndicator() {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<{
    last_sync_at?: string | null;
    last_success_at?: string | null;
    mirrored_count?: number | null;
    pulled_count?: number | null;
    last_error?: string | null;
    scrape_pull_enabled?: boolean | null;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await (supabase as any).from("shipping_sync_state").select("last_sync_at, last_success_at, mirrored_count, pulled_count, last_error, scrape_pull_enabled").eq("id", true).maybeSingle();
      if (!cancelled) {
        setState(data ?? null);
        setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (!ready) return <div className="text-xs text-muted-foreground" data-testid="shipping-sync-indicator">جاري التحميل…</div>;
  const view = formatSyncIndicator(state);
  const when = view.lastSync === "لم تتم بعد" ? view.lastSync : new Date(view.lastSync).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });
  return (
    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1" data-testid="shipping-sync-indicator">
      <span>آخر مزامنة: {when}</span>
      <span>مرآة الطلبات: {view.mirrored}</span>
      <span>مسحوب من زودكس: {view.pulled}</span>
      {view.pull && <span data-testid="shipping-scrape-stopped">{view.pull}</span>}
      {view.error && <span className="text-destructive">آخر خطأ: {view.error}</span>}
    </div>
  );
}

export default function ShippingModule() {
  const { roles, user, profile } = useAuth();
  const location = useLocation();
  const courierOnly = isShippingCourierOnly(roles);
  const printRoute = location.pathname.startsWith("/shipping/print/");
  const aiBlocked = ["/shipping/add-ai", "/shipping/excel-ai", "/shipping/no-area-ai"].includes(location.pathname) && !canSeeShippingAi(user?.email, profile?.full_name, user?.id);
  const body = (
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">جاري التحميل…</div>}>
        <Routes>
          <Route path="print/label/:waybill" element={<WaybillPrintPage />} />
          <Route path="print/labels" element={<LabelsPrintPage />} />
          <Route path="print/dispatch/:sheetId" element={<DispatchPrintPage />} />
          <Route path="print/sheets" element={<SheetsPrintPage />} />
          <Route path="print/report/:reportId" element={<ReportPrintPage />} />
          <Route path="print/pickup" element={<PickupPrintPage />} />
          <Route path="print/returns" element={<ReturnsPrintPage />} />
          <Route path="print/scan" element={<ScanPrintPage />} />
          <Route path="print/receive" element={<ReceivePrintPage />} />
          <Route path="print/inventory" element={<InventoryPrintPage />} />
          <Route index element={courierOnly ? <Navigate to="/shipping/courier" replace /> : <AllShipmentsPage title="كافة الشحنات" />} />
          <Route path="new" element={<NewShipmentPage />} />
          <Route path="pickup" element={<PickupPage />} />
          <Route path="scan" element={<ScanPage />} />
          <Route path="check" element={<CheckPage />} />
          <Route path="deleted" element={<DeletedShipmentsPage />} />
          <Route path="sheets/new" element={<AddSheetPage />} />
          <Route path="courier-shipments" element={<CourierShipmentsPage />} />
          <Route path="add-ai" element={<AiNeededPage title="اضافة شحنة بالذكاء الاصطناعي" />} />
          <Route path="no-area-ai" element={<AiNeededPage title="شحنات بدون مناطق بالذكاء الاصطناعي" />} />
          <Route path="missing/:slug" element={<MissingPage />} />
          <Route path="shipper-shipments" element={<ShipperShipmentsPage />} />
          <Route path="operating" element={<OperatingShipmentsPage />} />
          <Route path="overdue-operating" element={<OverdueOperatingPage />} />
          <Route path="stores-operating" element={<StoreOperatingPage />} />
          <Route path="no-area" element={<NoAreaShipmentsPage />} />
          <Route path="export" element={<ExportShipmentsPage />} />
          <Route path="excel-ai" element={<ExcelUploadPage ai />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="shipper-accounts" element={<ShipperAccountsPage />} />
          <Route path="deleted-fin" element={<DeletedFinOpsPage />} />
          <Route path="cash-sheets" element={<CashSheetsPage />} />
          <Route path="export-fin" element={<ExportFinPage />} />
          <Route path="branches/new" element={<AddBranchPage />} />
          <Route path="branch-kpis" element={<BranchKpisPage />} />
          <Route path="inventory-log" element={<InventoryLogPage />} />
          <Route path="branch-dashboard" element={<BranchDashboardPage />} />
          <Route path="branch-shipments" element={<BranchShipmentsPage />} />
          <Route path="branch-timings" element={<BranchTimingsPage />} />
          <Route path="seller-app" element={<SellerAppPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="postponed" element={<DelayedPage />} />
          <Route path="failed" element={<AllShipmentsPage title="فشل التسليم" status={13} />} />
          <Route path="returns" element={<ReturnsPage />} />
          <Route path="sheets" element={<SheetsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="branches" element={<SimpleTablePage table="shipping_branches" title="الفروع" cols={["name", "zodex_id", "is_agouza_alias"]} />} />
          <Route path="areas" element={<AreasPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="members/new" element={<MemberFormPage />} />
          <Route path="members/:id" element={<MemberFormPage />} />
          <Route path="dispatch" element={<DispatchPage />} />
          <Route path="dispatch/:sheetId" element={<DispatchSheetPage />} />
          <Route path="receive-couriers" element={<ReceiveFromCouriersPage />} />
          <Route path="kpis" element={<CourierKpisPage />} />
          <Route path="courier-stats" element={<CourierDailyStatsPage />} />
          <Route path="courier-turnover" element={<Navigate to="/shipping/reports/courier-turnover" replace />} />
          <Route path="locations" element={<CourierLocationsPage />} />
          <Route path="staff" element={<StaffRolesPage />} />
          <Route path="accounts" element={<FinOpsPage />} />
          <Route path="accounts/safes" element={<SafesPage />} />
          <Route path="accounts/collections" element={<CollectionReportsPage />} />
          <Route path="accounts/collections/:id" element={<CollectionReportDetailPage />} />
          <Route path="accounts/supply" element={<SupplyReportsPage />} />
          <Route path="accounts/supply/:id" element={<SupplyReportDetailPage />} />
          <Route path="accounts/expenses" element={<ExpensesPage />} />
          <Route path="accounts/cash" element={<CashReportPage />} />
          <Route path="accounts/cash-pl" element={<CashProfitPage />} />
          <Route path="accounts/branches" element={<BranchCostsPage />} />
          <Route path="accounts/review" element={<FinReviewPage />} />
          <Route path="accounts/import" element={<AccountsImportPage />} />
          <Route path="reports" element={<ReportsIndexPage />} />
          <Route path="reports/:reportId" element={<ReportPage />} />
          <Route path="dashboard" element={<SummaryDashboardPage />} />
          <Route path="home" element={<HomePage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="chats" element={<ChatsPage />} />
          <Route path="requests" element={<ClientRequestsPage />} />
          <Route path="complaints" element={<ComplaintsPage />} />
          <Route path="whatsapp" element={<WhatsappPage />} />
          <Route path="stock" element={<MerchantStockPage />} />
          <Route path="courier" element={<CourierHomePage />} />
          <Route path="courier/:waybill" element={<CourierShipmentPage />} />
          <Route path=":waybill" element={courierOnly ? <Navigate to="/shipping/courier" replace /> : <DetailPage />} />
        </Routes>
      </Suspense>
  );
  if (printRoute) return <div dir="rtl">{body}</div>;
  const blocked = clerkRouteBlocked(location.pathname, roles);
  return (
    <ZodexShippingShell>
      {blocked || aiBlocked ? <div className="p-6">هذه الشاشة غير متاحة لحسابك.</div> : body}
      {!courierOnly && !location.pathname.startsWith("/shipping/home") && <ShippingSyncIndicator />}
    </ZodexShippingShell>
  );
}
