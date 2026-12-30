import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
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
import { maskShippingPhone, shippingCan } from "@/lib/shipping/permissions";
import { visibleForShippingScope } from "@/lib/shipping/employeeRoles";
import { normalizeImportPhone } from "@/lib/shipping/importNormalize";
import { orderCod } from "@/lib/shipping/liveSync";
import { parseWaybillList } from "@/lib/shipping/print";
import { cairoDay, cairoStamp, prepaidOf, productTextFromItems } from "@/lib/shipping/display";
import { useShippingLookups } from "@/lib/shipping/lookups";
import { downloadZodexExcelTemplate, mapExcelRows, type ExcelShipmentRow } from "@/lib/shipping/excelImport";
import { COC_TERMS_SECTIONS, COC_TERMS_TITLE } from "./cocTerms";
import * as XLSX from "xlsx";

type Shipment = {
  id: string;
  waybill: string;
  recipient_name: string | null;
  phone1: string | null;
  phone2?: string | null;
  address: string | null;
  status_code: number;
  cod: number | null;
  shipping_fee: number | null;
  return_fee?: number | null;
  product_text: string | null;
  notes: string | null;
  postpone_date: string | null;
  created_at: string;
  updated_at?: string;
  branch_id: string | null;
  courier_id?: string | null;
  sender_name?: string | null;
  area_id?: string | null;
  governorate_id?: string | null;
  service_type_id?: number | null;
  order_id?: string | null;
  pieces?: number | null;
};

type Filters = {
  waybill: string; order: string; sender: string; courier: string; status: string;
  phone: string; consignee: string; product: string; from: string; to: string;
  gov: string; area: string; service: string; branch: string;
};

const EMPTY_FILTERS: Filters = {
  waybill: "", order: "", sender: "", courier: "", status: "", phone: "", consignee: "",
  product: "", from: "", to: "", gov: "", area: "", service: "", branch: "",
};

const ALL_COLUMNS = [
  "رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "المنطقة", "مبلغ التحصيل",
  "موبايل 1", "حالة الشحنة", "عهدة العضو", "اسم المنتج", "الملاحظات",
] as const;

function applyFilters(q: any, filters: Filters, search: string) {
  if (filters.waybill.trim()) q = q.ilike("waybill", `%${filters.waybill.trim()}%`);
  if (filters.phone.trim()) q = q.ilike("phone1", `%${filters.phone.trim()}%`);
  if (filters.consignee.trim()) q = q.ilike("recipient_name", `%${filters.consignee.trim()}%`);
  if (filters.product.trim()) q = q.ilike("product_text", `%${filters.product.trim()}%`);
  if (filters.sender) q = q.eq("sender_name", filters.sender);
  if (filters.courier) q = q.eq("courier_id", filters.courier);
  if (filters.status) q = q.eq("status_code", Number(filters.status));
  if (filters.gov) q = q.eq("governorate_id", filters.gov);
  if (filters.area) q = q.eq("area_id", filters.area);
  if (filters.service) q = q.eq("service_type_id", Number(filters.service));
  if (filters.branch) q = q.eq("branch_id", filters.branch);
  if (filters.from) q = q.gte("created_at", `${filters.from}T00:00:00`);
  if (filters.to) q = q.lte("created_at", `${filters.to}T23:59:59`);
  const term = search.trim();
  if (term) q = q.or(`waybill.ilike.%${term}%,phone1.ilike.%${term}%,recipient_name.ilike.%${term}%`);
  return q;
}

function FilterBar({ filters, setFilters, onSearch, onReset }: {
  filters: Filters; setFilters: (next: Filters) => void; onSearch: () => void; onReset: () => void;
}) {
  const lookups = useShippingLookups();
  const set = (key: keyof Filters, value: string) => setFilters({ ...filters, [key]: value });
  return (
    <div className="zx-filter-bar">
      <div className="zx-filter-grid">
        <label>رقم البوليصة<input value={filters.waybill} onChange={(e) => set("waybill", e.target.value)} /></label>
        <label>رقم الطلب<input value={filters.order} onChange={(e) => set("order", e.target.value)} /></label>
        <label>الراسل
          <select value={filters.sender} onChange={(e) => set("sender", e.target.value)}>
            <option value="">اختار</option>
            {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>عهدة العضو
          <select value={filters.courier} onChange={(e) => set("courier", e.target.value)}>
            <option value="">اختار</option>
            {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>حالة الشحنة
          <select value={filters.status} onChange={(e) => set("status", e.target.value)}>
            <option value="">اختار</option>
            {SHIPPING_STATUSES.filter((s) => s.code !== 0).map((s) => <option key={s.code} value={s.code}>{s.nameAr}</option>)}
          </select>
        </label>
        <label>هاتف المرسل اليه<input value={filters.phone} onChange={(e) => set("phone", e.target.value)} /></label>
        <label>اسم المرسل اليه<input value={filters.consignee} onChange={(e) => set("consignee", e.target.value)} /></label>
        <label>اسم المنتج<input value={filters.product} onChange={(e) => set("product", e.target.value)} /></label>
        <label>المدينة
          <select value={filters.gov} onChange={(e) => set("gov", e.target.value)}>
            <option value="">اختار المدينة</option>
            {lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label>المنطقة
          <select value={filters.area} onChange={(e) => set("area", e.target.value)}>
            <option value="">اختار المنطقة</option>
            {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label>نوع الخدمة
          <select value={filters.service} onChange={(e) => set("service", e.target.value)}>
            <option value="">اختار نوع الخدمة</option>
            {(lookups.services.length ? lookups.services : SERVICE_TYPES).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>الفرع
          <select value={filters.branch} onChange={(e) => set("branch", e.target.value)}>
            <option value="">اختار الفرع</option>
            {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>تاريخ انشاء الشحنة (من)<input type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} /></label>
        <label>تاريخ انشاء الشحنة (الى)<input type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} /></label>
      </div>
      <div className="zx-actions">
        <button type="button" className="zx-btn" onClick={onSearch}>بحث</button>
        <button type="button" className="zx-btn" onClick={onReset}>إزالة الفلاتر</button>
      </div>
    </div>
  );
}

function useShipmentQuery(status?: number | number[]) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Shipment[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const search = new URLSearchParams(useLocation().search).get("q") || "";
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    const from = page * 50;
    let q = (supabase as any).from("shipping_shipments")
      .select("id, waybill, recipient_name, phone1, phone2, address, status_code, cod, shipping_fee, product_text, notes, created_at, updated_at, branch_id, courier_id, sender_name, order_id, area_id, governorate_id, service_type_id, postpone_date, pieces", { count: "planned" })
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + 49);
    if (typeof status === "number") q = q.eq("status_code", status);
    if (Array.isArray(status)) q = q.in("status_code", status);
    q = applyFilters(q, applied, search);
    if (applied.order.trim()) {
      const { data: order } = await (supabase as any).from("orders").select("id").eq("order_number", applied.order.trim()).maybeSingle();
      q = q.eq("order_id", order?.id || "00000000-0000-0000-0000-000000000000");
    }
    const { data, error: err, count } = await q;
    if (id !== seq.current) return;
    setTotal(count ?? 0);
    if (err) setError(err.message); else setError(null);
    let scopeBranch: string | null = null;
    if (user?.id) {
      const scope = await (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.id).maybeSingle();
      scopeBranch = scope.data?.branch_id ?? null;
    }
    if (id !== seq.current) return;
    setRows(((data || []) as Shipment[]).filter((r) => visibleForShippingScope(r.branch_id, scopeBranch)));
  }, [status, user?.id, page, applied, search]);
  useEffect(() => { void load(); }, [load]);
  return { rows, total, error, page, setPage, filters, setFilters, applied, setApplied, load };
}

function BulkBar({ rows, onDone }: { rows: Shipment[]; onDone: () => void }) {
  const { roles } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [next, setNext] = useState("");
  const [colsOpen, setColsOpen] = useState(false);
  const cod = rows.reduce((s, r) => s + (Number(r.cod) || 0), 0);
  const exportRows = () => {
    const chosen = rows.filter((r) => selected.includes(r.id));
    const list = chosen.length ? chosen : rows;
    const csv = ["waybill,recipient,cod,status", ...list.map((r) => `${r.waybill},${r.recipient_name || ""},${r.cod ?? ""},${r.status_code}`)].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "shipments.csv"; a.click();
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
    onDone();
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
      <button type="button" className="zx-btn" onClick={() => setColsOpen((v) => !v)}>أعمدة إضافية</button>
      {colsOpen && <span className="text-sm">الأعمدة الظاهرة: {ALL_COLUMNS.join("، ")}</span>}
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

export function AllShipmentsPage({ status, title }: { status?: number | number[]; title: string }) {
  const { roles } = useAuth();
  const q = useShipmentQuery(status);
  const [visible, setVisible] = useState<string[]>([...ALL_COLUMNS]);
  const [colQuery, setColQuery] = useState("");
  const fullPhone = shippingCan(roles, "view_shipment");
  const lookups = useShippingLookups();
  const areaName = (id?: string | null) => lookups.areas.find((a) => a.id === id)?.name;
  return (
    <div>
      <h2>{title}</h2>
      <FilterBar
        filters={q.filters}
        setFilters={q.setFilters}
        onSearch={() => { q.setPage(0); q.setApplied(q.filters); }}
        onReset={() => { q.setFilters(EMPTY_FILTERS); q.setApplied(EMPTY_FILTERS); q.setPage(0); }}
      />
      <BulkBar rows={q.rows} onDone={() => void q.load()} />
      <div className="zx-card">
        <div className="zx-actions">
          <button type="button" className="zx-btn" onClick={() => setVisible([...ALL_COLUMNS])}>اظهار الكل</button>
          <button type="button" className="zx-btn" onClick={() => setVisible(["رقم البوليصة"])}>إخفاء الكل</button>
          <button type="button" className="zx-btn" onClick={() => setVisible([...ALL_COLUMNS])}>الافتراضي</button>
          <input placeholder="بحث عن عمود..." value={colQuery} onChange={(e) => setColQuery(e.target.value)} />
        </div>
        {ALL_COLUMNS.filter((c) => !colQuery || c.includes(colQuery)).map((col) => (
          <label key={col} className="text-sm" style={{ marginInlineEnd: 8 }}>
            <input type="checkbox" checked={visible.includes(col)} onChange={(e) => setVisible((prev) => e.target.checked ? [...prev, col] : prev.filter((c) => c !== col))} /> {col}
          </label>
        ))}
      </div>
      {q.error && <div className="text-destructive text-sm mb-2">{q.error}</div>}
      <div className="text-sm mb-2">العدد الكلي: {q.total} — الصفحة {q.page + 1} من {Math.max(1, Math.ceil(q.total / 50))}</div>
      <table className="zx-table">
        <thead><tr>{visible.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {q.rows.map((r) => (
            <tr key={r.id}>
              {visible.includes("رقم البوليصة") && <td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>}
              {visible.includes("التاريخ") && <td>{cairoDay(r.created_at)}</td>}
              {visible.includes("الراسل") && <td>{r.sender_name || "نعام العاصمة"}</td>}
              {visible.includes("المرسل اليه") && <td>{r.recipient_name || "—"}</td>}
              {visible.includes("المنطقة") && <td>{areaName(r.area_id) || r.address || "—"}</td>}
              {visible.includes("مبلغ التحصيل") && <td>{r.cod ?? "—"}</td>}
              {visible.includes("موبايل 1") && <td dir="ltr">{maskShippingPhone(r.phone1, fullPhone)}</td>}
              {visible.includes("حالة الشحنة") && <td><Badge style={{ background: SHIPPING_STATUSES.find((s) => s.code === r.status_code)?.color, color: "#fff" }}>{statusLabel(r.status_code)}</Badge></td>}
              {visible.includes("عهدة العضو") && <td>{lookups.couriers.find((c) => c.id === r.courier_id)?.name || "—"}</td>}
              {visible.includes("اسم المنتج") && <td>{r.product_text || "—"}</td>}
              {visible.includes("الملاحظات") && <td>{r.notes || "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!q.rows.length && <div className="p-6 text-center">لا توجد شحنات</div>}
      <div className="zx-actions">
        <button type="button" className="zx-btn" disabled={q.page === 0} onClick={() => q.setPage((p) => Math.max(0, p - 1))}>السابق</button>
        <button type="button" className="zx-btn" disabled={(q.page + 1) * 50 >= q.total} onClick={() => q.setPage((p) => p + 1)}>التالي</button>
      </div>
    </div>
  );
}

export function NewShipmentPage() {
  const nav = useNavigate();
  const lookups = useShippingLookups();
  const [form, setForm] = useState({
    waybill: "", sender_name: "نعام العاصمة", sender_phone: "", sender_address: "", sender_area: "",
    recipient_name: "", phone1: "", phone2: "", client_code: "", address: "", area: "",
    shipping_fee: "", location: "", product_text: "", cod: "", service_type_id: "1",
    description: "", order_number: "", flyer: "", notes: "", weight: "", size: "", quantity: "",
    print_type: "label", received: false,
  });
  const [err, setErr] = useState<string | null>(null);
  const [prefillMsg, setPrefillMsg] = useState<string | null>(null);
  const set = (key: keyof typeof form, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));

  const lookupPhone = async () => {
    if (!form.phone1.trim()) { setPrefillMsg("اكتب رقم الموبايل أولاً"); return; }
    const { data } = await (supabase as any).from("shipping_shipments").select("recipient_name, phone2, address, area_id").eq("phone1", normalizeImportPhone(form.phone1)).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!data) { setPrefillMsg("لا توجد شحنة سابقة لهذا الرقم"); return; }
    setForm((prev) => ({ ...prev, recipient_name: data.recipient_name || prev.recipient_name, phone2: data.phone2 || prev.phone2, address: data.address || prev.address, area: data.area_id || prev.area }));
    setPrefillMsg("تم ملء بيانات المستلم من آخر شحنة.");
  };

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
    if (!/^ZX[0-9]+[PR]?$/.test(waybill) || !form.phone1 || !form.recipient_name || !form.address || !form.cod || !form.area) {
      setErr("البوليصة واسم المستلم والموبايل والعنوان والمنطقة والتحصيل مطلوبة");
      return;
    }
    const { data: user } = await supabase.auth.getUser();
    let orderId: string | null = null;
    if (form.order_number.trim()) {
      const { data: order } = await (supabase as any).from("orders").select("id").eq("order_number", form.order_number.trim()).maybeSingle();
      orderId = order?.id ?? null;
    }
    const area = lookups.areas.find((a) => a.id === form.area);
    const { error } = await (supabase as any).from("shipping_shipments").insert({
      waybill, recipient_name: form.recipient_name, phone1: normalizeImportPhone(form.phone1), phone2: form.phone2 || null,
      address: form.address, area_id: form.area, cod: Number(form.cod), shipping_fee: form.shipping_fee ? Number(form.shipping_fee) : null,
      product_text: form.product_text, notes: form.notes || null, service_type_id: Number(form.service_type_id),
      status_code: form.received ? 3 : 1, sender_name: form.sender_name || "نعام العاصمة", sender_zodex_id: 215, created_by: user.user?.id,
      order_id: orderId, pieces: form.quantity && Number.isInteger(Number(form.quantity)) ? Number(form.quantity) : null,
    });
    if (error) { setErr(error.message); return; }
    nav(form.print_type === "label" ? `/shipping/print/label/${waybill}` : `/shipping/${waybill}`);
    void area;
  };

  return (
    <div className="zx-card">
      <h2>اضافة شحنة</h2>
      <div className="zx-grid">
        <label>الراسل *
          <select value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)}>
            <option value="">اختار الراسل</option>
            {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>اسم الراسل الفرعى<Input value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)} /></label>
        <label>رقم الراسل الفرعى<Input value={form.sender_phone} onChange={(e) => set("sender_phone", e.target.value)} /></label>
        <label>عنوان الراسل الفرعى<Input value={form.sender_address} onChange={(e) => set("sender_address", e.target.value)} /></label>
        <label>منطقة الراسل الفرعى
          <select value={form.sender_area} onChange={(e) => set("sender_area", e.target.value)}>
            <option value="">--اختار المنطقة--</option>
            {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>
      <h2>بيانات المستلم (المرسل اليه)</h2>
      <div className="zx-grid">
        <label>موبايل 1 *
          <div className="flex gap-2">
            <Input value={form.phone1} onChange={(e) => set("phone1", e.target.value)} placeholder="اكتب رقم الموبايل ثم أضغط Enter" />
            <Button type="button" variant="outline" onClick={() => void lookupPhone()}>بحث برقم الهاتف</Button>
            <Button type="button" variant="outline" onClick={() => void lookupPhone()}>استعلام</Button>
          </div>
        </label>
        <label>الاسم *<Input value={form.recipient_name} onChange={(e) => set("recipient_name", e.target.value)} /></label>
        <label>موبايل 2<Input value={form.phone2} onChange={(e) => set("phone2", e.target.value)} /></label>
        <label>كود العميل<Input value={form.client_code} onChange={(e) => set("client_code", e.target.value)} /></label>
        <label>العنوان *<Input value={form.address} onChange={(e) => set("address", e.target.value)} /></label>
        <label>المنطقة *
          <select value={form.area} onChange={(e) => set("area", e.target.value)}>
            <option value="">--اختار المنطقة--</option>
            {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label>تكلفة الشحن<Input value={form.shipping_fee} onChange={(e) => set("shipping_fee", e.target.value)} /></label>
        <label>رابط الموقع كاملاً<Input value={form.location} onChange={(e) => set("location", e.target.value)} /></label>
      </div>
      <h2>بيانات الشحنة</h2>
      <div className="zx-grid">
        <label>اسم المنتج<textarea value={form.product_text} onChange={(e) => set("product_text", e.target.value)} /></label>
        <label>مبلغ التحصيل *<Input value={form.cod} onChange={(e) => set("cod", e.target.value)} /></label>
        <label>نوع الخدمة
          <select value={form.service_type_id} onChange={(e) => set("service_type_id", e.target.value)}>
            <option value="">اختار نوع الخدمة</option>
            {(lookups.services.length ? lookups.services : SERVICE_TYPES).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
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
        <label>تم الاستلام فى المخزن<input type="checkbox" checked={form.received} onChange={(e) => set("received", e.target.checked)} /></label>
        <label>رقم البوليصة ZX<Input value={form.waybill} onChange={(e) => set("waybill", e.target.value)} /></label>
        <label>طباعة
          <select value={form.print_type} onChange={(e) => set("print_type", e.target.value)}>
            <option value="label">ليبل 4*6 سم (التصميم الجديد)</option>
            <option value="landscape">بوليصة أفقية</option>
            <option value="none">بدون طباعة</option>
          </select>
        </label>
      </div>
      {prefillMsg && <p className="text-sm mt-2">{prefillMsg}</p>}
      {err && <div className="text-destructive text-sm">{err}</div>}
      <div className="zx-actions"><button type="button" className="zx-btn" onClick={() => void save()}>أضافة</button></div>
    </div>
  );
}

export function DetailPage() {
  const { waybill = "" } = useParams();
  const { roles } = useAuth();
  const lookups = useShippingLookups();
  const [row, setRow] = useState<Shipment | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [sheets, setSheets] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [postpone, setPostpone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({ history: true });

  const load = useCallback(async () => {
    const { data } = await (supabase as any).from("shipping_shipments").select("*").eq("waybill", waybill.toUpperCase()).maybeSingle();
    setRow(data);
    if (!data) return;
    const h = await (supabase as any).from("shipping_status_history").select("*").eq("shipment_id", data.id).order("created_at", { ascending: false });
    const n = await (supabase as any).from("shipping_notes").select("*").eq("shipment_id", data.id).order("created_at", { ascending: false });
    const items = await (supabase as any).from("shipping_sheet_items").select("sheet_id").eq("shipment_id", data.id);
    const sheetIds = (items.data || []).map((r: any) => r.sheet_id);
    const sh = sheetIds.length ? await (supabase as any).from("shipping_sheets").select("id, sheet_no, sheet_type, status").in("id", sheetIds) : { data: [] };
    setHistory(h.data || []);
    setNotes(n.data || []);
    setSheets(sh.data || []);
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
  const section = (key: string, title: string, body: ReactNode) => (
    <div className="zx-collapse">
      <button type="button" onClick={() => setOpen((prev) => ({ ...prev, [key]: !prev[key] }))}>{title}</button>
      {open[key] && <div className="zx-card">{body}</div>}
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="zx-actions" style={{ background: "#111", padding: 8, borderRadius: 8 }}>
        {row.phone1 && <a className="zx-btn" href={`tel:${row.phone1}`}>اتصال بالمرسل اليه</a>}
        <Link className="zx-btn" to="/shipping/members">اتصال بالتاجر</Link>
        <Link className="zx-btn" to="/shipping/scan">عدد مرات الفحص</Link>
        <Link className="zx-btn" to="/shipping/inventory">عدد مرات الجرد</Link>
        <Link className="zx-btn" to="/shipping/whatsapp">ارسال رسالة</Link>
        <Link className="zx-btn" to={`/shipping/print/label/${row.waybill}?size=landscape`}>طباعة</Link>
        <Link className="zx-btn" to={`/shipping/print/label/${row.waybill}`}>طباعة ملصق</Link>
        <span className="zx-btn">تكاليف الشحن: {row.shipping_fee ?? "—"}</span>
        <Link className="zx-btn" to="/shipping/tasks">اضافة تاسك</Link>
        <Link className="zx-btn" to="/shipping/whatsapp">ارسال واتسأب للتاجر</Link>
      </div>
      <Card>
        <CardHeader><CardTitle className="font-mono">{row.waybill}</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2 text-sm">
          <div>المنطقة: {lookups.areas.find((a) => a.id === row.area_id)?.name || "—"}</div>
          <div>تكلفة الشحن: {row.shipping_fee ?? "—"}</div>
          <div>مبلغ التحصيل: {row.cod}</div>
          <div>الحالة: {statusLabel(row.status_code)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>بيانات المرسل اليه</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2 text-sm">
          <div>المرسل اليه: {row.recipient_name}</div>
          <div>موبايل 1: <span dir="ltr">{maskShippingPhone(row.phone1, true)}</span></div>
          <div>موبايل 2: {row.phone2 || "—"}</div>
          <div>العنوان: {row.address}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>بيانات الشحنة</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2 text-sm">
          <div>اسم المنتج: {row.product_text}</div>
          <div>الملاحظات: {row.notes || "—"}</div>
          <div>العدد: {row.pieces ?? "—"}</div>
          <div>نوع الخدمة: {SERVICE_TYPES.find((s) => s.id === row.service_type_id)?.name || "—"}</div>
          <div>التاريخ: {cairoStamp(row.created_at)}</div>
          <div>تكلفة المرتجع: {returnCostAllowed(row.status_code) ? (row.return_fee ?? "—") : "تُسجل بعد تقفيل المرتجع"}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>بيانات الراسل الفرعى</CardTitle></CardHeader>
        <CardContent className="text-sm">الراسل: {row.sender_name || "نعام العاصمة"}</CardContent>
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
          {msg && <div className="text-destructive text-sm w-full">{msg}</div>}
        </CardContent>
      </Card>
      {section("history", `حالات الشحن ${history.length}`, history.map((h) => <div key={h.id}>{cairoStamp(h.created_at)} — {h.from_code == null ? "—" : statusLabel(h.from_code)} ← {h.note || statusLabel(h.to_code)}</div>))}
      {section("notes", `الملاحظات على الشحنة ${notes.length}`, (
        <>
          <div className="flex gap-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="اكتب ملاحظتك ..." />
            <Button onClick={() => void addNote()}>اضافة ملاحظة</Button>
          </div>
          {notes.map((n) => <div key={n.id} className="border rounded p-2 text-sm">{n.body}</div>)}
        </>
      ))}
      {section("sheets", `الشيتات التى توجد بها الشحنة ${sheets.length}`, sheets.map((s) => <div key={s.id}>شيت {s.sheet_no} — {s.sheet_type} — {s.status}</div>))}
      {section("sender", "بيانات الراسل", <div>فرع الراسل: فرع المهندسين — {row.sender_name || "نعام العاصمة"}</div>)}
      {section("chats", "المحادثات المتعلقة بالشحنة 0", <div>لا توجد محادثات محفوظة لهذه البوليصة.</div>)}
      {section("complaints", "الشكاوى بخصوص الشحنة", <Link to="/shipping/complaints">اضافة شكوى</Link>)}
      {section("calls", "سجل المكالمات بين المندوب والمرسل إليه 0", <div>لا يوجد سجل مكالمات.</div>)}
      {section("admin-calls", "سجل المكالمات بين أعضاء الادارة والمرسل اليه", <div>لا يوجد سجل مكالمات.</div>)}
      {section("wa", "رسائل WhatsApp من الإدارة 0", <div>لا توجد رسائل.</div>)}
      {section("wa-official", "المحادثة الرسمية (WhatsApp Official) 0", <div>لا توجد رسائل.</div>)}
      {section("wa-auto", "رسائل WhatsApp (Automated) 0", <div>لا توجد رسائل.</div>)}
      {section("courier-msg", "رسائل من موبايل المندوب 0", <div>لا توجد رسائل.</div>)}
    </div>
  );
}

export function ScanPage() {
  const [text, setText] = useState("");
  const [byPhone, setByPhone] = useState(false);
  const [result, setResult] = useState<string>("");
  const [found, setFound] = useState<Shipment[]>([]);
  const receive = async () => {
    const tokens = [...new Set(text.split(/\s+/).map((s) => s.trim()).filter(Boolean))];
    let ok = 0;
    const rows: Shipment[] = [];
    for (const token of tokens) {
      let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, phone1, address, status_code, cod, product_text, notes, created_at, branch_id, sender_name");
      q = byPhone ? q.eq("phone1", normalizeImportPhone(token)) : q.eq("waybill", token.toUpperCase());
      const { data } = await q.limit(1).maybeSingle();
      if (!data) continue;
      rows.push(data);
      if (!canTransition(data.status_code, 3) && data.status_code !== 3) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: 3, updated_at: new Date().toISOString() }).eq("id", data.id);
      await (supabase as any).from("shipping_status_history").insert({ shipment_id: data.id, from_code: data.status_code, to_code: 3, note: "استلام مخزن بالباركود" });
      ok++;
    }
    setFound(rows);
    setResult(`تم استلام ${ok} من ${tokens.length}`);
  };
  return (
    <div className="grid md:grid-cols-[280px_1fr] gap-3">
      <div className="zx-card">
        <h2>قراءة الباركود</h2>
        <button type="button" className={`zx-chip${byPhone ? " is-on" : ""}`} onClick={() => setByPhone((v) => !v)}>رقم الموبيل</button>
        <textarea className="w-full min-h-[160px] border rounded p-2 font-mono mt-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={byPhone ? "رقم الموبيل..." : "رقم البوليصة..."} />
        <button type="button" className="zx-green mt-2" onClick={() => void receive()}>تنفيذ</button>
        {result && <div className="mt-2">{result}</div>}
      </div>
      <div className="zx-card">
        <div className="zx-actions">
          <span>عدد الشحنات تحت الفحص: {found.length}</span>
          <span>عدد كافة الشحنات: {parseWaybillList(text).length}</span>
          <button type="button" className="zx-btn" onClick={() => { setText(""); setResult(""); setFound([]); }}>ازالة شحنات الفحص</button>
        </div>
        <h2>كافة الشحنات</h2>
        <table className="zx-table">
          <thead><tr>{["رقم البوليصة", "المرسل اليه", "الراسل", "حالة الشحنة", "المنطقة", "مبلغ التحصيل"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{found.map((r) => <tr key={r.id}><td>{r.waybill}</td><td>{r.recipient_name}</td><td>{r.sender_name}</td><td>{statusLabel(r.status_code)}</td><td>{r.address}</td><td>{r.cod}</td></tr>)}</tbody>
        </table>
        {!found.length && <p>لا يوجد نتائج</p>}
        <Link to={`/shipping/print/scan?bills=${encodeURIComponent(parseWaybillList(text).join(","))}`}>طباعة إيصال الاستلام</Link>
      </div>
    </div>
  );
}

export function CheckPage() {
  const q = useShipmentQuery();
  return (
    <div>
      <FilterBar filters={q.filters} setFilters={q.setFilters} onSearch={() => { q.setPage(0); q.setApplied(q.filters); }} onReset={() => { q.setFilters(EMPTY_FILTERS); q.setApplied(EMPTY_FILTERS); }} />
      <BulkBar rows={q.rows} onDone={() => void q.load()} />
      <table className="zx-table">
        <thead><tr>{["رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "المنطقة", "مبلغ التحصيل", "موبايل 1", "حالة الشحنة"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {q.rows.map((r) => (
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
      {!q.rows.length && <p>لا يوجد نتائج</p>}
    </div>
  );
}

export function PickupPage() {
  const lookups = useShippingLookups();
  const [rows, setRows] = useState<any[]>([]);
  const [branch, setBranch] = useState("");
  const [gov, setGov] = useState("");
  const [area, setArea] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, address, recipient_name, area_id, governorate_id, branch_id, created_at").in("status_code", [1, 2, 32]).limit(200);
    if (branch) q = q.eq("branch_id", branch);
    if (gov) q = q.eq("governorate_id", gov);
    if (area) q = q.eq("area_id", area);
    if (from) q = q.gte("created_at", `${from}T00:00:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59`);
    const { data } = await q;
    setRows(data || []);
  };
  useEffect(() => { void load(); }, []);
  const groups = new Map<string, any[]>();
  for (const row of rows) {
    const key = row.sender_name || "نعام العاصمة";
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  return (
    <div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>الفرع<select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">اختار الفرع</option>{lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label>المدينة<select value={gov} onChange={(e) => setGov(e.target.value)}><option value="">اختار المدينة</option>{lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>المنطقة<select value={area} onChange={(e) => setArea(e.target.value)}><option value="">اختار المنطقة</option>{lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>من<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>إلي<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <button type="button" className="zx-btn mt-2" onClick={() => void load()}>بحث</button>
      </div>
      <div className="zx-actions">
        <Link className="zx-btn" to="/shipping/check">فحص الشحنات</Link>
        <Link className="zx-btn" to="/shipping/sheets/new">اضف شيت</Link>
        <Link className="zx-btn" to="/shipping/print/pickup">طباعة</Link>
        <Link className="zx-btn" to="/shipping/print/sheets">طباعة ملصق</Link>
        <Link className="zx-btn" to="/shipping/dispatch">توجيه البيك أب للمناديب</Link>
      </div>
      <table className="zx-table">
        <thead><tr>{["", "الراسل", "المنطقة", "العنوان", "عدد الشحنات", "الربط بطلبات العملاء"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {[...groups.entries()].map(([sender, list]) => (
            <tr key={sender}>
              <td><input type="checkbox" /></td>
              <td>{sender}</td>
              <td>{lookups.areas.find((a) => a.id === list[0]?.area_id)?.name || "—"}</td>
              <td>{list[0]?.address || "—"}</td>
              <td><Link to={`/shipping?q=${encodeURIComponent(sender)}`}>{list.length}</Link></td>
              <td><Link to="/shipping/requests">الربط بطلبات العملاء</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReturnsPage() {
  const { roles } = useAuth();
  const lookups = useShippingLookups();
  const [rows, setRows] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sender, setSender] = useState("");
  const [branch, setBranch] = useState("");
  const [gov, setGov] = useState("");
  const [courier, setCourier] = useState("");
  const [msg, setMsg] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, recipient_name, status_code, updated_at, address, branch_id, courier_id, governorate_id").in("status_code", [7, 14, 19, 20, 21, 22, 24, 25, 27, 28, 31]).order("updated_at", { ascending: false }).limit(50);
    if (sender) q = q.eq("sender_name", sender);
    if (branch) q = q.eq("branch_id", branch);
    if (gov) q = q.eq("governorate_id", gov);
    if (courier) q = q.eq("courier_id", courier);
    const { data } = await q;
    setRows(data || []);
  };
  useEffect(() => { void load(); }, []);
  const bulk = async (to: number, label: string) => {
    if (!shippingCan(roles, "change_status")) { setMsg("ليست لديك صلاحية تعديل الحالة"); return; }
    if (!selected.length) { setMsg("حدد شحنات أولاً"); return; }
    if (!window.confirm(`تأكيد ${label} لعدد ${selected.length} شحنة؟`)) return;
    let ok = 0;
    for (const id of selected) {
      const row = rows.find((r) => r.id === id);
      if (!row || !canTransition(row.status_code, to)) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: to, updated_at: new Date().toISOString() }).eq("id", id);
      await (supabase as any).from("shipping_status_history").insert({ shipment_id: id, from_code: row.status_code, to_code: to, note: label });
      ok++;
    }
    setMsg(`تم تحديث ${ok} شحنة`);
    void load();
  };
  return (
    <div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>الراسل<select value={sender} onChange={(e) => setSender(e.target.value)}><option value="">اختار الراسل</option>{lookups.senders.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>فرع<select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">اختار الفرع</option>{lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label>المحاولة<select><option>كل المحاولات</option></select></label>
          <label>المحافظة<select value={gov} onChange={(e) => setGov(e.target.value)}><option value="">اختار المحافظة</option>{lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>المندوب<select value={courier} onChange={(e) => setCourier(e.target.value)}><option value="">اختار المندوب</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        </div>
        <button type="button" className="zx-btn mt-2" onClick={() => void load()}>بحث</button>
      </div>
      <div className="zx-actions">
        <button type="button" className="zx-btn" onClick={() => { void navigator.clipboard.writeText(rows.filter((r) => selected.includes(r.id)).map((r) => r.waybill).join("\n")); setMsg("تم نسخ الشحنات"); }}>نسخ الشحنات</button>
        <button type="button" className="zx-btn" onClick={() => void bulk(20, "رفض الاستلام و تم دفع الشحن")}>رفض الاستلام و تم دفع الشحن</button>
        <button type="button" className="zx-btn" onClick={() => void bulk(25, "رفض الاستلام و رفض الدفع")}>رفض الاستلام و رفض الدفع</button>
      </div>
      {msg && <p>{msg}</p>}
      <table className="zx-table">
        <thead><tr>{["", "رقم البوليصة", "الراسل", "المنطقة", "العميل", "حالة الشحنة الحالية", "اخر تغيير بالحالة"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td><input type="checkbox" checked={selected.includes(r.id)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))} /></td>
            <td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
            <td>{r.sender_name || "نعام العاصمة"}</td>
            <td>{r.address}</td>
            <td>{r.recipient_name}</td>
            <td>{statusLabel(r.status_code)}</td>
            <td>{cairoStamp(r.updated_at)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function DelayedPage() {
  const lookups = useShippingLookups();
  const [rows, setRows] = useState<any[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [branch, setBranch] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_shipments").select("postpone_date, waybill, branch_id").in("status_code", [6, 800]).limit(500);
    if (from) q = q.gte("postpone_date", from);
    if (to) q = q.lte("postpone_date", to);
    if (branch) q = q.eq("branch_id", branch);
    const { data } = await q;
    setRows(data || []);
  };
  useEffect(() => { void load(); }, []);
  const groups = new Map<string, number>();
  for (const row of rows) {
    const day = row.postpone_date || "بدون تاريخ";
    groups.set(day, (groups.get(day) || 0) + 1);
  }
  return (
    <div>
      <div className="zx-card">
        <div className="zx-form-row">
          <label>من التاريخ</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <label>إلي التاريخ</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <label>الفرع</label>
          <select value={branch} onChange={(e) => setBranch(e.target.value)}>
            <option value="">اختار</option>
            {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <button type="button" className="zx-btn" onClick={() => void load()}>بحث</button>
      </div>
      <table className="zx-table">
        <thead><tr><th>تاريخ التأجيل</th><th>عدد كافة الشحنات</th></tr></thead>
        <tbody>{[...groups.entries()].map(([day, count]) => <tr key={day}><td>{day}</td><td>{count}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function CourierShipmentsPage() {
  const lookups = useShippingLookups();
  const [courier, setCourier] = useState("");
  const [sender, setSender] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sheet, setSheet] = useState("");
  const [sheets, setSheets] = useState<any[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    void (supabase as any).from("shipping_sheets").select("id, sheet_no").eq("sheet_type", "courier").order("sheet_no", { ascending: false }).limit(50).then(({ data }: any) => setSheets(data || []));
  }, []);
  const show = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, status_code, cod, created_at, courier_id, sender_name").eq("status_code", 4).order("created_at", { ascending: false }).limit(50);
    if (courier) q = q.eq("courier_id", courier);
    if (sender) q = q.eq("sender_name", sender);
    if (from) q = q.gte("created_at", `${from}T00:00:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59`);
    if (sheet) {
      const items = await (supabase as any).from("shipping_sheet_items").select("shipment_id").eq("sheet_id", sheet);
      const ids = (items.data || []).map((r: any) => r.shipment_id);
      q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    }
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
          {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label>الراسل</label>
        <select value={sender} onChange={(e) => setSender(e.target.value)}>
          <option value="">اختار الراسل</option>
          {lookups.senders.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label>من</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <label>إلي</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <label>شيت</label>
        <select value={sheet} onChange={(e) => setSheet(e.target.value)}>
          <option value="">من فضلك اختار</option>
          {sheets.map((s) => <option key={s.id} value={s.id}>{s.sheet_no}</option>)}
        </select>
      </div>
      <button type="button" className="zx-btn" onClick={() => void show()}>بحث</button>
      {shown && (
        <table className="zx-table">
          <thead><tr>{["البوليصة", "المستلم", "الحالة", "التحصيل", "التاريخ"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td><td>{r.recipient_name}</td><td>{statusLabel(r.status_code)}</td><td>{r.cod}</td><td>{cairoDay(r.created_at)}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

export function SheetsPage() {
  const lookups = useShippingLookups();
  const type = new URLSearchParams(useLocation().search).get("type") || "pickup";
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [waybill, setWaybill] = useState("");
  const [sender, setSender] = useState("");
  const [courier, setCourier] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sheetNo, setSheetNo] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_sheets").select("*").eq("sheet_type", type).order("created_at", { ascending: false });
    if (sender) q = q.eq("sender_name", sender);
    if (courier) q = q.eq("courier_id", courier);
    if (from) q = q.gte("created_at", `${from}T00:00:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59`);
    if (sheetNo) q = q.eq("sheet_no", Number(sheetNo));
    const { data } = await q;
    let list = data || [];
    if (waybill.trim()) {
      const ship = await (supabase as any).from("shipping_shipments").select("id").ilike("waybill", `%${waybill.trim()}%`).limit(20);
      const ids = (ship.data || []).map((r: any) => r.id);
      const items = ids.length ? await (supabase as any).from("shipping_sheet_items").select("sheet_id").in("shipment_id", ids) : { data: [] };
      const sheetIds = new Set((items.data || []).map((r: any) => r.sheet_id));
      list = list.filter((r: any) => sheetIds.has(r.id));
    }
    setRows(list);
  };
  useEffect(() => { void load(); }, [type]);
  return (
    <div>
      <h2>شيتات {type}</h2>
      <div className="zx-actions">{Array.from({ length: Math.max(1, Math.ceil(rows.length / 20) || 1) }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={n === page ? "zx-btn orange" : "zx-btn"} onClick={() => setPage(n)}>{n}</button>
      ))}</div>
      <div className="zx-filter-bar">
        <div className="zx-filter-grid">
          <label>رقم البوليصة<input value={waybill} onChange={(e) => setWaybill(e.target.value)} /></label>
          <label>الراسل<select value={sender} onChange={(e) => setSender(e.target.value)}><option value="">اختار</option>{lookups.senders.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>المندوب<select value={courier} onChange={(e) => setCourier(e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>من<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>إلي<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <label>رقم الشيت<input value={sheetNo} onChange={(e) => setSheetNo(e.target.value)} /></label>
        </div>
        <button type="button" className="zx-btn mt-2" onClick={() => void load()}>بحث</button>
      </div>
      <div className="zx-actions">
        <Link className="zx-btn" to="/shipping/sheets/new">اضافة شيت</Link>
        <Link className="zx-btn" to="/shipping/print/sheets">تصدير</Link>
      </div>
      {rows.slice((page - 1) * 20, page * 20).map((r) => (
        <div key={r.id} className="zx-card">شيت رقم {r.sheet_no} — {r.sender_name || "—"} — {r.status} <Link to={`/shipping/print/dispatch/${r.id}`}>طباعة الشيت</Link></div>
      ))}
      {!rows.length && <p>لا توجد شيتات مطابقة.</p>}
    </div>
  );
}

export function AddSheetPage() {
  const lookups = useShippingLookups();
  const [waybills, setWaybills] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [courier, setCourier] = useState("");
  const [sender, setSender] = useState("نعام العاصمة");
  const [mode, setMode] = useState<"waybill" | "order" | "client" | "phone">("waybill");
  const find = async () => {
    const tokens = waybills.split(/\s+/).map((s) => s.trim()).filter(Boolean);
    if (!tokens.length) { setRows([]); return; }
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, status_code, cod, sender_name, phone1, order_id");
    if (mode === "waybill") q = q.in("waybill", tokens.map((t) => t.toUpperCase()));
    if (mode === "phone") q = q.in("phone1", tokens.map((t) => normalizeImportPhone(t)));
    if (mode === "order") {
      const orders = await (supabase as any).from("orders").select("id").in("order_number", tokens);
      q = q.in("order_id", (orders.data || []).map((r: any) => r.id));
    }
    if (mode === "client") q = q.in("recipient_name", tokens);
    const { data } = await q;
    setRows(data || []);
  };
  const save = async () => {
    if (!rows.length) { setMsg("أضف بوالص قبل إنشاء الشيت"); return; }
    if (!courier || !sender) { setMsg("المندوب والراسل مطلوبان"); return; }
    if (!window.confirm("تأكيد إنشاء الشيت؟")) return;
    const { data, error } = await (supabase as any).from("shipping_sheets").insert({ sheet_type: "pickup", courier_id: courier, sender_name: sender }).select("id").maybeSingle();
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
        <label>المندوب</label>
        <select value={courier} onChange={(e) => setCourier(e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label>الراسل</label>
        <select value={sender} onChange={(e) => setSender(e.target.value)}><option value="">اختار</option>{lookups.senders.map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <div className="zx-actions">
        <label><input type="radio" name="sheet-search" checked={mode === "waybill"} onChange={() => setMode("waybill")} /> رقم البوليصة</label>
        <label><input type="radio" name="sheet-search" checked={mode === "order"} onChange={() => setMode("order")} /> رقم الطلب</label>
        <label><input type="radio" name="sheet-search" checked={mode === "client"} onChange={() => setMode("client")} /> كود العميل</label>
        <label><input type="radio" name="sheet-search" checked={mode === "phone"} onChange={() => setMode("phone")} /> رقم الهاتف</label>
      </div>
      <textarea className="w-full min-h-[100px] border rounded p-2" value={waybills} onChange={(e) => setWaybills(e.target.value)} />
      <div>عدد الشحنات: {rows.length}</div>
      <button type="button" className="zx-btn" onClick={() => void find()}>بحث</button>
      <table className="zx-table">
        <thead><tr>{["رقم البوليصة", "الراسل", "المرسل اليه", "حالة الشحنة", "مبلغ التحصيل"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.waybill}</td><td>{r.sender_name || "نعام العاصمة"}</td><td>{r.recipient_name}</td><td>{statusLabel(r.status_code)}</td><td>{r.cod}</td></tr>)}</tbody>
      </table>
      <button type="button" className="zx-btn" onClick={() => void save()}>اضافة</button>
      {msg && <p>{msg}</p>}
    </div>
  );
}

export function InventoryPage() {
  const lookups = useShippingLookups();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [branch, setBranch] = useState("");
  const [openBranch, setOpenBranch] = useState(true);
  const [openScan, setOpenScan] = useState(true);
  const run = async () => {
    if (!branch) { setMsg("اختار الفرع أولاً"); return; }
    const scanned = [...new Set(text.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    const { data } = await (supabase as any).from("shipping_shipments").select("waybill").in("status_code", [3, 6, 7, 16]).eq("branch_id", branch);
    const expected = new Set((data || []).map((r: any) => r.waybill));
    const missing = [...expected].filter((w) => !scanned.includes(String(w)));
    const extra = scanned.filter((w) => !expected.has(w));
    await (supabase as any).from("shipping_inventory_counts").insert({ scanned_waybills: scanned, missing_waybills: missing, extra_waybills: extra });
    setMsg(`مطابق ${scanned.length - extra.length} — ناقص ${missing.length} — زيادة ${extra.length}`);
  };
  return (
    <div>
      <div className="zx-collapse">
        <button type="button" onClick={() => setOpenBranch((v) => !v)}>فرع</button>
        {openBranch && (
          <div className="zx-card">
            <label>فرع: <select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">اختار فرع</option>{lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <button type="button" className="zx-btn" onClick={() => void run()}>بدء مطابقة الشحنات</button>
          </div>
        )}
      </div>
      <div className="zx-collapse">
        <button type="button" onClick={() => setOpenScan((v) => !v)}>سكان ارقام البوالص الموجودة فعلياً في الفرع</button>
        {openScan && (
          <div className="zx-card">
            <textarea className="w-full min-h-[140px] border rounded p-2 font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder="ضع المؤشر هنا وقم بمسح البوالص بالباركود مباشرة (كل بوليصة في سطر)..." />
            <div>سكان ارقام البوالص الموجودة فعلياً في الفرع: {parseWaybillList(text).length} بوليصة مدخلة</div>
            <Link to="/shipping/print/inventory">طباعة تقرير الجرد</Link>
            {msg && <div>{msg}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

export function HomePage() {
  return (
    <div>
      <div className="zx-actions">
        <Link className="zx-home-btn" to="/shipping/new">اضافة شحنة</Link>
        <Link className="zx-home-btn" to="/shipping/excel-ai">رفع شيت اكسيل</Link>
      </div>
      <div className="zx-home-split">
        <div className="zx-home-actions">
          <Link className="zx-home-btn" to="/shipping/courier">تطبيق المندوب</Link>
          <Link className="zx-home-btn" to="/shipping/seller-app">تطبيق البائع</Link>
          <button type="button" className="zx-home-btn is-excel" onClick={() => downloadZodexExcelTemplate()}>تنزيل فورم الاكسيل</button>
        </div>
        <div className="zx-home-actions">
          <Link className="zx-home-btn is-primary" to="/shipping/new">اضف طلب</Link>
          <Link className="zx-home-btn" to="/shipping/complaints">اضافة شكوى</Link>
          <Link className="zx-home-btn" to="/shipping/terms">الشروط والأحكام</Link>
        </div>
      </div>
      <div className="zx-stat mt-4">
        <div>الإحصائيات</div>
        <Link to="/shipping/dashboard" className="text-white underline">الذهاب للإحصائيات</Link>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="zx-card">
      <h2>{COC_TERMS_TITLE}</h2>
      <p>نص الشروط مأخوذ من صفحة زودكس العامة ثم عُدّل ليخص COC Express داخل مصر.</p>
      {COC_TERMS_SECTIONS.map((s) => (
        <section key={s.title} className="mb-3">
          <h3>{s.title}</h3>
          <p>{s.body}</p>
        </section>
      ))}
    </div>
  );
}

export function SellerAppPage() {
  return (
    <div className="zx-card">
      <h2>تطبيق البائع</h2>
      <p>التطبيق قيد الإطلاق. الرابط غير مفعّل بعد، كما في بوابة زودكس.</p>
    </div>
  );
}

export function AiNeededPage({ title }: { title: string }) {
  return (
    <div className="zx-card">
      <h2>{title}</h2>
      <p>needs an AI model — هذه الشاشة تحتاج نموذج ذكاء اصطناعي غير مربوط حالياً.</p>
    </div>
  );
}

export function ExcelUploadPage({ ai }: { ai?: boolean }) {
  const [preview, setPreview] = useState<ExcelShipmentRow[]>([]);
  const [msg, setMsg] = useState("");
  const onFile = async (file: File | null) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    setPreview(mapExcelRows(json));
    setMsg(`تمت قراءة ${json.length} صف. راجع المعاينة ثم أكّد الاستيراد.`);
  };
  const confirm = async () => {
    const valid = preview.filter((r) => !r.errors.length);
    if (!valid.length) { setMsg("لا توجد صفوف صالحة"); return; }
    if (!window.confirm(`تأكيد استيراد ${valid.length} شحنة؟`)) return;
    const { data: user } = await supabase.auth.getUser();
    let ok = 0;
    for (const row of valid) {
      const { error } = await (supabase as any).from("shipping_shipments").insert({
        waybill: row.waybill, recipient_name: row.recipient_name, phone1: normalizeImportPhone(row.phone1),
        phone2: row.phone2 || null, address: row.address, cod: Number(row.cod),
        shipping_fee: row.shipping_fee ? Number(row.shipping_fee) : null, product_text: row.product_text || null,
        notes: row.notes || null, status_code: 1, sender_name: "نعام العاصمة", sender_zodex_id: 215,
        created_by: user.user?.id, pieces: row.quantity && Number.isInteger(Number(row.quantity)) ? Number(row.quantity) : null,
      });
      if (!error) ok++;
    }
    setMsg(`تم استيراد ${ok} شحنة`);
  };
  return (
    <div className="zx-card">
      <h2>{ai ? "رفع شيت اكسيل" : "رفع شيت اكسيل"}</h2>
      <p>الاستيراد يتم من قالب زودكس بعد المعاينة والتأكيد. المطابقة الذكية للأعمدة غير المسمّاة تحتاج نموذج ذكاء اصطناعي.</p>
      <button type="button" className="zx-btn" onClick={() => downloadZodexExcelTemplate()}>تنزيل فورم الاكسيل</button>
      <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => void onFile(e.target.files?.[0] || null)} />
      {msg && <p>{msg}</p>}
      <table className="zx-table">
        <thead><tr>{["البوليصة", "المستلم", "موبايل", "التحصيل", "أخطاء"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{preview.map((r) => <tr key={r.waybill + r.phone1}><td>{r.waybill}</td><td>{r.recipient_name}</td><td>{r.phone1}</td><td>{r.cod}</td><td>{r.errors.join("، ") || "—"}</td></tr>)}</tbody>
      </table>
      <button type="button" className="zx-btn" onClick={() => void confirm()}>تأكيد الاستيراد</button>
    </div>
  );
}

export function BranchTimingsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const load = async () => {
    const { data } = await (supabase as any).from("shipping_branch_timings").select("id, weekday, opens_at, closes_at, is_closed, branch_id, shipping_branches(name)").order("weekday");
    setRows(data || []);
  };
  useEffect(() => { void load(); }, []);
  const save = async (row: any) => {
    await (supabase as any).from("shipping_branch_timings").update({ opens_at: row.opens_at, closes_at: row.closes_at, is_closed: row.is_closed, updated_at: new Date().toISOString() }).eq("id", row.id);
  };
  return (
    <div className="zx-card">
      <h2>تحديد الوقت للفروع</h2>
      <table className="zx-table">
        <thead><tr>{["الفرع", "اليوم", "من", "إلى", "مغلق", ""].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.shipping_branches?.name || r.branch_id}</td>
              <td>{days[r.weekday]}</td>
              <td><input type="time" value={r.opens_at || ""} onChange={(e) => setRows((prev) => prev.map((x) => x.id === r.id ? { ...x, opens_at: e.target.value } : x))} /></td>
              <td><input type="time" value={r.closes_at || ""} onChange={(e) => setRows((prev) => prev.map((x) => x.id === r.id ? { ...x, closes_at: e.target.value } : x))} /></td>
              <td><input type="checkbox" checked={!!r.is_closed} onChange={(e) => setRows((prev) => prev.map((x) => x.id === r.id ? { ...x, is_closed: e.target.checked } : x))} /></td>
              <td><button type="button" className="zx-btn" onClick={() => void save(r)}>حفظ</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
