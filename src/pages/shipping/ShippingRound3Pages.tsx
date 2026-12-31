import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ClipboardList, Forward, MessageCircle, MessageCircleMore, Package, Phone,
  Printer, ScanBarcode, SquarePen, Truck, Wallet,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  canTransition, childWaybill, FAILURE_REASONS, returnCostAllowed,
  SERVICE_TYPES, SHIPPING_STATUSES, STATUS_BY_CODE, statusLabel,
} from "@/lib/shipping/statusModel";
import { maskShippingPhone, shippingCan } from "@/lib/shipping/permissions";
import { visibleForShippingScope } from "@/lib/shipping/employeeRoles";
import { openZodexDatePicker, ZodexDateInput } from "@/components/shipping/ZodexDateInput";
import { normalizeImportPhone } from "@/lib/shipping/importNormalize";
import { orderCod, parseManualWaybill } from "@/lib/shipping/liveSync";
import { parseWaybillList } from "@/lib/shipping/print";
import { cairoDay, cairoStamp, prepaidOf, productTextFromItems } from "@/lib/shipping/display";
import { useShippingLookups, type LookupOption } from "@/lib/shipping/lookups";
import { takeFirstShipmentsPage } from "@/lib/shipping/prefetch";
import { downloadShipmentCsv, fetchAllShipmentRows } from "@/lib/shipping/exportShipments";
import { canSeeShippingAi } from "@/lib/shipping/aiAccess";
import { downloadZodexExcelTemplate, mapExcelRows, type ExcelShipmentRow } from "@/lib/shipping/excelImport";

const ACTION_ICON = { size: 24, strokeWidth: 1.8, "aria-hidden": true } as const;

function ThermalPrinterIcon() {
  return (
    <svg aria-hidden="true" className="shipping-action-icon" fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="24">
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 9V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" />
      <rect height="9" rx="1" width="12" x="6" y="13" />
      <line x1="9" x2="9" y1="16" y2="19" />
      <line x1="11" x2="11" y1="16" y2="19" />
      <line x1="13" x2="13" y1="16" y2="19" />
      <line x1="15" x2="15" y1="16" y2="19" />
      <circle cx="18" cy="11.5" fill="currentColor" r=".75" />
    </svg>
  );
}

function NetworkIcon() {
  return (
    <svg aria-hidden="true" className="shipping-action-icon" fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="24">
      <rect height="6" rx="1" width="6" x="16" y="16" />
      <rect height="6" rx="1" width="6" x="2" y="16" />
      <rect height="6" rx="1" width="6" x="9" y="2" />
      <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
      <path d="M12 12V8" />
    </svg>
  );
}

function statusPill(code: number | null | undefined) {
  const color = STATUS_BY_CODE.get(code ?? 0)?.color || "#6b7280";
  const darkText = color === "#e1ff00" || color === "#01dad7" || color === "#999100";
  return <span className="status-pill" style={{ background: color, color: darkText ? "#111" : "#fff" }}>{statusLabel(code)}</span>;
}
import { COC_TERMS_SECTIONS, COC_TERMS_TITLE } from "./cocTerms";
import { IconTile, Pager, Portlet } from "@/components/shipping/zodexUi";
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
  created_by?: string | null;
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
  statusFrom: string; statusTo: string; reason: string; branchMembers: string; branchAreas: string;
  clientCode: string; flyer: string; sheet: string; pickupArea: string; sales: string; agent: string;
  directed: string; delivery: string; size: string; senderArea: string;
};

const EMPTY_FILTERS: Filters = {
  waybill: "", order: "", sender: "", courier: "", status: "", phone: "", consignee: "",
  product: "", from: "", to: "", gov: "", area: "", service: "", branch: "",
  statusFrom: "", statusTo: "", reason: "", branchMembers: "", branchAreas: "",
  clientCode: "", flyer: "", sheet: "", pickupArea: "", sales: "", agent: "",
  directed: "", delivery: "", size: "", senderArea: "",
};

const ALL_COLUMNS = [
  "رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "عدد القطع", "المنطقة", "مبلغ التحصيل",
  "موبايل 1", "حالة الشحنة", "عهدة العضو", "اخر تغيير بالحالة", "WhatsApp",
] as const;

const ALL_HEAD_WIDTHS: Record<string, string> = {
  "": "13px",
  "رقم البوليصة": "71px",
  "التاريخ": "107px",
  "الراسل": "55px",
  "المرسل اليه": "127px",
  "عدد القطع": "51px",
  "المنطقة": "89px",
  "مبلغ التحصيل": "65px",
  "موبايل 1": "69px",
  "حالة الشحنة": "211px",
  "عهدة العضو": "106px",
  "اخر تغيير بالحالة": "114px",
  "WhatsApp": "59px",
};

const EXTRA_COLUMNS = [
  "منطقة الراسل الفرعى", "العنوان", "اسم المنتج", "كود العميل", "رقم الطلب", "الملاحظات",
  "فرع", "المحافظة", "نوع الخدمة", "موعد التأجيل", "موبايل 2",
] as const;

async function nextWaybill() {
  const { data } = await (supabase as any).from("shipping_shipments").select("waybill").ilike("waybill", "ZX%").order("created_at", { ascending: false }).limit(200);
  let max = 800000000;
  for (const row of data || []) {
    const n = Number(String(row.waybill || "").replace(/^ZX/i, "").replace(/[PR]$/i, ""));
    if (Number.isFinite(n) && n > max) max = n;
  }
  for (let i = 1; i < 8; i++) {
    const candidate = `ZX${max + i}`;
    const exists = await (supabase as any).from("shipping_shipments").select("id").eq("waybill", candidate).maybeSingle();
    if (!exists.data) return candidate;
  }
  return `ZX${Date.now()}`;
}

function waybillClause(term: string) {
  const value = term.trim();
  if (!value) return null;
  if (/^ZX[0-9]+[PR]?$/i.test(value)) return { exact: value.toUpperCase() };
  if (/^ZX/i.test(value) || /^[0-9]{4,}$/.test(value)) return { prefix: `${value}%` };
  return { contains: `%${value}%` };
}

function applyFilters(q: any, filters: Filters, search: string) {
  const waybill = waybillClause(filters.waybill);
  if (waybill?.exact) q = q.eq("waybill", waybill.exact);
  else if (waybill?.prefix) q = q.ilike("waybill", waybill.prefix);
  else if (waybill?.contains) q = q.ilike("waybill", waybill.contains);
  if (filters.phone.trim()) q = q.ilike("phone1", `${filters.phone.trim()}%`);
  if (filters.consignee.trim()) q = q.ilike("recipient_name", `%${filters.consignee.trim()}%`);
  if (filters.product.trim()) q = q.ilike("product_text", `%${filters.product.trim()}%`);
  if (filters.sender) q = q.eq("sender_name", filters.sender);
  if (filters.courier) q = q.eq("courier_id", filters.courier);
  if (filters.status) {
    const codes = filters.status.split(",").map((code) => Number(code)).filter((code) => Number.isFinite(code));
    q = codes.length > 1 ? q.in("status_code", codes) : q.eq("status_code", codes[0]);
  }
  if (filters.gov) q = q.eq("governorate_id", filters.gov);
  if (filters.area) q = q.eq("area_id", filters.area);
  if (filters.service) q = q.eq("service_type_id", Number(filters.service));
  if (filters.branch) q = q.eq("branch_id", filters.branch);
  if (filters.branchMembers) q = q.eq("branch_id", filters.branchMembers);
  if (filters.branchAreas) q = q.eq("branch_id", filters.branchAreas);
  if (filters.reason) q = q.eq("failure_reason_id", Number(filters.reason));
  if (filters.clientCode.trim()) q = q.ilike("recipient_name", `%${filters.clientCode.trim()}%`);
  if (filters.from) q = q.gte("created_at", `${filters.from}T00:00:00`);
  if (filters.to) q = q.lte("created_at", `${filters.to}T23:59:59`);
  if (filters.statusFrom) q = q.gte("updated_at", `${filters.statusFrom}T00:00:00`);
  if (filters.statusTo) q = q.lte("updated_at", `${filters.statusTo}T23:59:59`);
  const term = search.trim();
  if (term) {
    const clause = waybillClause(term);
    if (clause?.exact) q = q.eq("waybill", clause.exact);
    else if (/^[0-9]{8,}$/.test(term)) q = q.or(`phone1.eq.${term},waybill.ilike.${term}%`);
    else q = q.or(`waybill.ilike.${term}%,phone1.ilike.${term}%,recipient_name.ilike.%${term}%`);
  }
  return q;
}

function FilterBar({ filters, setFilters, onSearch, onReset }: {
  filters: Filters; setFilters: (next: Filters) => void; onSearch: () => void; onReset: () => void;
}) {
  const lookups = useShippingLookups();
  const set = (key: keyof Filters, value: string) => setFilters({ ...filters, [key]: value });
  const branchOptions = lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>);
  const field = (label: string, control: ReactNode) => (
    <div className="col-md-3 filter-search">
      <label className="col-md-4">{label}</label>
      <div className="col-md-8" style={{ padding: 0 }}>{control}</div>
    </div>
  );
  return (
    <div className="innerLR clearfix">
      <div className="accordion panel-group" id="accordion_1" style={{ marginTop: 12 }}>
        <div className="panel panel-default system-accordion-panel">
          <div className="panel-heading system-accordion-heading">
            <h4 className="panel-title system-accordion-title">
              <a className="accordion-toggle accordion-toggle-styled system-accordion-toggle" href="#collapse_3_1">أدوات البحث</a>
            </h4>
          </div>
          <div className="panel-collapse in" id="collapse_3_1">
            <div className="panel-body hidden-print" id="Filter_section">
              <div className="form-group clearfix">
                <div className="row">
                  {field("رقم البوليصة", <input className="inputs form-control input-circle" id="waybill" value={filters.waybill} onChange={(e) => set("waybill", e.target.value)} placeholder="رقم البوليصة" />)}
                  {field("رقم الطلب", <input className="inputs form-control input-circle" value={filters.order} onChange={(e) => set("order", e.target.value)} placeholder="رقم الطلب" />)}
                  {field("الراسل", <select className="inputs form-control" value={filters.sender} onChange={(e) => set("sender", e.target.value)}><option value="">اختار</option>{lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}</select>)}
                  {field("عهدة العضو", <select className="inputs form-control" value={filters.courier} onChange={(e) => set("courier", e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
                  {field("حالة الشحنة", <select className="filter-multi form-control inputs" id="status" value={filters.status} onChange={(e) => set("status", e.target.value)}><option value="">اختار</option>{SHIPPING_STATUSES.filter((s) => s.code !== 0).filter((s, index, all) => all.findIndex((other) => other.nameAr === s.nameAr) === index).map((s) => <option key={s.nameAr} value={SHIPPING_STATUSES.filter((other) => other.nameAr === s.nameAr).map((other) => other.code).join(",")}>{s.nameAr}</option>)}</select>)}
                  {field("الحالة من", <ZodexDateInput className="inputs form-control input-circle" id="date_from_status" value={filters.statusFrom} onChange={(value) => set("statusFrom", value)} placeholder="تاريخ الحالة" title="تاريخ الحالة" />)}
                  {field("الحالة الى", <ZodexDateInput className="inputs form-control input-circle" id="date_to_status" value={filters.statusTo} onChange={(value) => set("statusTo", value)} placeholder="تاريخ الحالة" title="تاريخ الحالة" />)}
                </div>
                <div className="row">
                  {field("المدينة", <select className="form-control filter-multi inputs" id="govID" value={filters.gov} onChange={(e) => set("gov", e.target.value)}><option value="">اختار المدينة</option>{lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>)}
                  {field("المنطقة", <select className="inputs form-control filter-multi" id="sectors" value={filters.area} onChange={(e) => set("area", e.target.value)} disabled={!filters.gov}><option value="">{filters.gov ? "اختار المنطقة" : "يرجى اختيار المدينة اولا"}</option>{lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>)}
                  {field("نوع الخدمة", <select className="inputs form-control input-circle" id="service_type" value={filters.service} onChange={(e) => set("service", e.target.value)}><option value="">اختار</option>{(lookups.services.length ? lookups.services : SERVICE_TYPES).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>)}
                  {field("اسباب فشل التسليم", <select className="filter-multi form-control inputs" id="reasons" value={filters.reason} onChange={(e) => set("reason", e.target.value)}><option value="">اختار</option>{FAILURE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>)}
                  {field("الفرع (اعضاء)", <select className="inputs form-control input-circle" id="stores1" value={filters.branchMembers} onChange={(e) => set("branchMembers", e.target.value)}><option value="">اختار الفرع</option>{branchOptions}</select>)}
                  {field("الفرع (مناطق)", <select className="inputs form-control input-circle" id="stores5" value={filters.branchAreas} onChange={(e) => set("branchAreas", e.target.value)}><option value="">اختار الفرع</option>{branchOptions}</select>)}
                  {field("الفرع (حالات)", <select className="inputs form-control input-circle" id="stores2" value={filters.branch} onChange={(e) => set("branch", e.target.value)}><option value="">اختار الفرع</option>{branchOptions}</select>)}
                </div>
                <div className="row">
                  {field("هاتف المرسل اليه", <input className="inputs form-control input-circle" value={filters.phone} onChange={(e) => set("phone", e.target.value)} placeholder="هاتف المرسل اليه" />)}
                  {field("اسم المرسل اليه", <input className="inputs form-control input-circle" value={filters.consignee} onChange={(e) => set("consignee", e.target.value)} placeholder="اسم المرسل اليه" />)}
                  {field("كود المرسل اليه", <input className="inputs form-control input-circle" value={filters.clientCode} onChange={(e) => set("clientCode", e.target.value)} placeholder="كود المرسل اليه" />)}
                  {field("اسم المنتج", <input className="inputs form-control input-circle" value={filters.product} onChange={(e) => set("product", e.target.value)} placeholder="اسم المنتج" />)}
                  {field("رقم الفلاير", <input className="inputs form-control input-circle" value={filters.flyer} onChange={(e) => set("flyer", e.target.value)} placeholder="رقم الفلاير" />)}
                  {field("رقم شيت", <input className="inputs form-control input-circle" value={filters.sheet} onChange={(e) => set("sheet", e.target.value)} placeholder="رقم شيت" />)}
                  {field("منطقة البيك أب", <select className="inputs form-control input-circle" id="pickup_area_select" value={filters.pickupArea} onChange={(e) => set("pickupArea", e.target.value)}><option value="">اختار</option>{lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>)}
                </div>
                <div className="row">
                  {field("تاريخ انشاء الشحنة (من)", <ZodexDateInput className="inputs form-control input-circle" id="date_from" value={filters.from} onChange={(value) => set("from", value)} placeholder="تاريخ انشاء الشحنة (من)" />)}
                  {field("تاريخ انشاء الشحنة (الى)", <ZodexDateInput className="inputs form-control input-circle" id="date_to" value={filters.to} onChange={(value) => set("to", value)} placeholder="تاريخ انشاء الشحنة (الى)" />)}
                  {field("موظف المبيعات", <select className="inputs form-control" value={filters.sales} onChange={(e) => set("sales", e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
                  {field("موظف خدمة العملاء", <select className="inputs form-control" value={filters.agent} onChange={(e) => set("agent", e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
                  {field("موجهة الى", <select className="inputs form-control" value={filters.directed} onChange={(e) => set("directed", e.target.value)}><option value="">اختار</option>{lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
                  {field("زمن التوصيل", <select className="inputs form-control input-circle" value={filters.delivery} onChange={(e) => set("delivery", e.target.value)}><option value="">الكل</option><option value="in24Hour">خلال 24 ساعة</option><option value="later24Hour">شحنات متأخرة</option></select>)}
                  {field("الحجم", <input className="inputs form-control input-circle" value={filters.size} onChange={(e) => set("size", e.target.value)} placeholder="الحجم" />)}
                </div>
                <div className="col-md-3 filter-search">
                  <label className="col-md-4">منطقة الراسل الفرعى</label>
                  <div className="col-md-8" id="place_1" style={{ padding: 0 }}>
                    <select className="inputs form-control input-circle" id="sender_sector" value={filters.senderArea} onChange={(e) => set("senderArea", e.target.value)}>
                      <option value="">اختار منطقة الراسل الفرعى</option>
                      {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="col-md-12 shipping-filter-actions">
                  <button type="button" className="btn btn-default shipping-filter-reset border-secondary" onClick={onReset}>إزالة الفلاتر</button>
                  <button type="button" className="btn blue btn-delete-ok" onClick={onSearch}>بحث</button>
                  <span className="load-msg" style={{ marginInlineStart: 10 }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function useShipmentQuery(status?: number | number[]) {
  const [rows, setRows] = useState<Shipment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const search = new URLSearchParams(useLocation().search).get("q") || "";
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    const from = page * pageSize;
    const columns = "id, waybill, recipient_name, phone1, phone2, address, status_code, cod, shipping_fee, product_text, notes, created_at, updated_at, branch_id, courier_id, sender_name, order_id, area_id, governorate_id, service_type_id, postpone_date, pieces, failure_reason_id";
    const narrow = (query: any) => {
      let q = query;
      if (typeof status === "number") q = q.eq("status_code", status);
      if (Array.isArray(status)) q = q.in("status_code", status);
      return applyFilters(q, applied, search);
    };
    const prefetched = page === 0 && pageSize === 50 && !status && !search && !applied.order.trim() && !applied.sheet.trim() && applied === EMPTY_FILTERS
      ? takeFirstShipmentsPage()
      : null;
    let q = narrow((supabase as any).from("shipping_shipments").select(columns))
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + pageSize - 1);
    let orderId: string | null = null;
    let sheetIds: string[] | null = null;
    if (applied.order.trim()) {
      const { data: order } = await (supabase as any).from("orders").select("id").eq("order_number", applied.order.trim()).maybeSingle();
      orderId = order?.id || "00000000-0000-0000-0000-000000000000";
      q = q.eq("order_id", orderId);
    }
    if (applied.sheet.trim()) {
      const sheet = await (supabase as any).from("shipping_sheets").select("id").eq("sheet_no", Number(applied.sheet.trim())).maybeSingle();
      const items = sheet.data?.id ? await (supabase as any).from("shipping_sheet_items").select("shipment_id").eq("sheet_id", sheet.data.id) : { data: [] };
      sheetIds = (items.data || []).map((r: any) => r.shipment_id);
      q = q.in("id", sheetIds.length ? sheetIds : ["00000000-0000-0000-0000-000000000000"]);
    }
    const { data, error: err } = prefetched ? await prefetched : await q;
    if (id !== seq.current) return;
    if (err) setError(err.message); else setError(null);
    if (id !== seq.current) return;
    const scoped = (data || []) as Shipment[];
    setRows(scoped);
    setTotal(scoped.length);
    setLoading(false);
    const scopeBranch = null;
    if (!scopeBranch) {
      let countQuery = narrow((supabase as any).from("shipping_shipments").select("id", { count: "exact", head: true }));
      if (orderId) countQuery = countQuery.eq("order_id", orderId);
      if (sheetIds) countQuery = countQuery.in("id", sheetIds.length ? sheetIds : ["00000000-0000-0000-0000-000000000000"]);
      void countQuery.then(({ count }: { count: number | null }) => {
        if (id !== seq.current) return;
        if (typeof count === "number") setTotal(count);
      });
    }
  }, [status, page, pageSize, applied, search]);
  useEffect(() => { void load(); }, [load]);
  return { rows, total, error, loading, page, setPage, pageSize, setPageSize, filters, setFilters, applied, setApplied, load };
}

function BulkBar({ rows, selected, onDone, status, filters }: {
  rows: Shipment[];
  selected: string[];
  onDone: () => void;
  status?: number | number[];
  filters: Filters;
}) {
  const { roles } = useAuth();
  const navigate = useNavigate();
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [codOpen, setCodOpen] = useState(false);
  const [codValue, setCodValue] = useState("");
  const [statusOpen, setStatusOpen] = useState(false);
  const chosen = rows.filter((r) => selected.includes(r.id));
  const cod = chosen.reduce((s, r) => s + (Number(r.cod) || 0), 0);
  const bills = chosen.map((r) => r.waybill).join(",");
  const requireSelection = () => {
    if (chosen.length) { setMsg(""); return true; }
    setMsg("حدد شحنة واحدة على الأقل");
    return false;
  };
  const exportRows = () => {
    void (async () => {
      try {
        const search = new URLSearchParams(window.location.search).get("q") || "";
        const data = await fetchAllShipmentRows((query) => {
          let next = query;
          if (typeof status === "number") next = next.eq("status_code", status);
          if (Array.isArray(status)) next = next.in("status_code", status);
          return applyFilters(next, filters, search);
        }, "waybill, recipient_name, cod, status_code");
        downloadShipmentCsv("shipments.csv", data, ["waybill", "recipient_name", "cod", "status_code"]);
        setMsg(`تم تصدير ${data.length} شحنة`);
      } catch (error) {
        setMsg(error instanceof Error ? error.message : "تعذر التصدير");
      }
    })();
  };
  const openCod = () => {
    if (!requireSelection()) return;
    if (!shippingCan(roles, "edit_cod")) { setMsg("ليست لديك صلاحية تعديل المحصل"); return; }
    if (chosen.length !== 1) { setMsg("تعديل المحصل يتم لشحنة واحدة"); return; }
    setCodValue(String(chosen[0].cod ?? ""));
    setCodOpen(true);
  };
  const saveCod = async () => {
    const row = chosen[0];
    if (!row) return;
    const value = codValue.trim() === "" ? null : Number(codValue);
    if (value != null && !Number.isFinite(value)) { setMsg("مبلغ التحصيل غير صالح"); return; }
    const { error } = await (supabase as any).from("shipping_shipments").update({ cod: value, updated_at: new Date().toISOString() }).eq("id", row.id);
    if (error) { setMsg(error.message); return; }
    setCodOpen(false);
    setMsg(`تم تعديل محصل ${row.waybill}`);
    onDone();
  };
  const applyStatus = async () => {
    if (!shippingCan(roles, "change_status")) return;
    if (!requireSelection() || !next) { setMsg("اختر الحالة والشحنات"); return; }
    const targets = next.split(",").map((code) => Number(code)).filter((code) => Number.isFinite(code));
    if (!window.confirm(`تأكيد تعديل حالة ${chosen.length} شحنة إلى ${statusLabel(targets[0])}؟`)) return;
    let changed = 0;
    for (const row of chosen) {
      const target = targets.find((code) => canTransition(row.status_code, code));
      if (target == null) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: target, updated_at: new Date().toISOString() }).eq("id", row.id);
      await (supabase as any).from("shipping_status_history").insert({ shipment_id: row.id, from_code: row.status_code, to_code: target, note: "تعديل جماعي" });
      changed += 1;
    }
    setMsg(changed ? `تم تعديل حالة ${changed} شحنة` : "لا يمكن نقل الشحنات المحددة إلى هذه الحالة");
    onDone();
  };
  const go = (path: string) => {
    if (!requireSelection()) return;
    navigate(path);
  };
  return (
    <form id="makeActions" onSubmit={(e) => e.preventDefault()}>
      <span id="msg-notSelect" style={{ color: "red" }}>{msg}</span>
      <div className="tools shipping-actions">
        <input className="counter-select" type="hidden" value={chosen.length} />
        <button type="button" className="icons-actions" title="عدد" onClick={() => setMsg(chosen.length ? `المحدد ${chosen.length} من ${rows.length}` : "حدد شحنة واحدة على الأقل")}>
          <Package {...ACTION_ICON} />
          <span className="shipping-action__label">عدد<span className="shipping-action__value" id="shippingsCounter">{chosen.length}</span></span>
        </button>
        <button type="button" className="icons-actions" title="مبلغ التحصيل" onClick={openCod}>
          <Wallet {...ACTION_ICON} />
          <span className="shipping-action__label">مبلغ التحصيل<span className="shipping-action__value" id="shippingsPriceCount">{cod}</span></span>
        </button>
        <button type="button" className="icons-actions hidden-print change-target" title="توجيه البيك أب للمناديب" onClick={() => go(`/shipping/dispatch?ids=${chosen.map((r) => r.id).join(",")}`)}>
          <Forward {...ACTION_ICON} />
          <span className="shipping-action__label">توجيه البيك أب للمناديب</span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="التوجيه لوكلاء ميجا" onClick={() => go(`/shipping/sheets?type=travel&waybills=${encodeURIComponent(bills)}`)}>
          <Truck {...ACTION_ICON} />
          <span className="shipping-action__label">التوجيه لوكلاء ميجا</span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="توجيه الشحنات إلى شبكة الوكلاء" onClick={() => go(`/shipping/members?ids=${chosen.map((r) => r.id).join(",")}`)}>
          <NetworkIcon />
          <span className="shipping-action__label">توجيه الشحنات إلى شبكة الوكلاء</span>
        </button>
        <button type="button" className="icons-actions hidden-print change-target getstatus" title="تعديل حالة الشحنات" onClick={() => { if (statusOpen) { setStatusOpen(false); return; } if (requireSelection()) setStatusOpen(true); }}>
          <SquarePen {...ACTION_ICON} />
          <span className="shipping-action__label">تعديل حالة الشحنات</span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="Scan" onClick={() => go(`/shipping/scan?waybills=${encodeURIComponent(bills)}`)}>
          <ScanBarcode {...ACTION_ICON} />
          <span className="shipping-action__label">Scan</span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="طباعة" onClick={() => go(`/shipping/print/labels?waybills=${encodeURIComponent(bills)}`)}>
          <Printer {...ACTION_ICON} />
          <span className="btn-print"><span className="shipping-action__label">طباعة</span></span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="تصدير شيت" onClick={exportRows}>
          <ClipboardList {...ACTION_ICON} />
          <span className="shipping-action__label">تصدير شيت</span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="طباعة ملصق" onClick={() => go(`/shipping/print/labels?waybills=${encodeURIComponent(bills)}`)}>
          <ThermalPrinterIcon />
          <span className="btn-print"><span className="shipping-action__label">طباعة ملصق</span></span>
        </button>
        <button type="button" className="icons-actions hidden-print" title="WhatsApp" onClick={() => {
          if (!requireSelection()) return;
          const phone = chosen[0]?.phone1;
          if (!phone) { setMsg("لا يوجد موبايل للشحنة المحددة"); return; }
          window.open(`https://wa.me/2${phone}`, "_blank", "noopener,noreferrer");
          setMsg(`تم فتح واتساب ${chosen[0].waybill}`);
        }}>
          <MessageCircle {...ACTION_ICON} />
          <span className="btn-print"><span className="shipping-action__label">WhatsApp</span></span>
        </button>
      </div>
      {codOpen && chosen[0] && (
        <div className="shipping-cod-edit" id="cod-edit" role="dialog" aria-label="تعديل المحصل">
          <label>تعديل المحصل {chosen[0].waybill}
            <input className="form-control input-circle" value={codValue} onChange={(e) => setCodValue(e.target.value)} />
          </label>
          <button type="button" className="btn blue" onClick={() => void saveCod()}>حفظ المحصل</button>
          <button type="button" className="btn btn-default" onClick={() => setCodOpen(false)}>إلغاء</button>
        </div>
      )}
      {shippingCan(roles, "change_status") && statusOpen && (
        <div className="row">
          <div className="col-md-3 hidden-print" style={{ width: "auto", float: "right" }}>
            <div className="d-flex my-3">
              <select className="input-small input-circle" id="action" style={{ width: 200 }} value={next} onChange={(e) => setNext(e.target.value)}>
                <option value="">-- من فضلك  اختار--</option>
                {SHIPPING_STATUSES.filter((s, index, all) => all.findIndex((other) => other.nameAr === s.nameAr) === index).map((s) => <option key={s.nameAr} value={SHIPPING_STATUSES.filter((other) => other.nameAr === s.nameAr).map((other) => other.code).join(",")}>{s.nameAr}</option>)}
              </select>
              <button type="button" className="btn btn-default btn-delete-ok btn-confirm mx-3" onClick={() => void applyStatus()}>تنفيذ</button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export function AllShipmentsPage({ status, title }: { status?: number | number[]; title: string }) {
  const { roles } = useAuth();
  const q = useShipmentQuery(status);
  const [visible, setVisible] = useState<string[]>([...ALL_COLUMNS]);
  const [colQuery, setColQuery] = useState("");
  const [colsOpen, setColsOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(() => {
    try { return JSON.parse(sessionStorage.getItem("shipping-selected-ids") || "[]"); } catch { return []; }
  });
  useEffect(() => { sessionStorage.setItem("shipping-selected-ids", JSON.stringify(selected)); }, [selected]);
  const fullPhone = shippingCan(roles, "view_shipment");
  const lookups = useShippingLookups();
  const areaName = (id?: string | null) => lookups.areas.find((a) => a.id === id)?.name;
  const columns = [...ALL_COLUMNS, ...EXTRA_COLUMNS];
  const cell = (r: Shipment, col: string) => {
    if (col === "رقم البوليصة") return <Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link>;
    if (col === "التاريخ") return cairoDay(r.created_at);
    if (col === "الراسل") return r.sender_name || "نعام العاصمة";
    if (col === "المرسل اليه") return r.recipient_name || "—";
    if (col === "عدد القطع") return r.pieces ?? "—";
    if (col === "المنطقة") return areaName(r.area_id) || r.address || "—";
    if (col === "مبلغ التحصيل") return r.cod ?? "—";
    if (col === "موبايل 1") return <span dir="ltr">{maskShippingPhone(r.phone1, fullPhone)}</span>;
    if (col === "موبايل 2") return <span dir="ltr">{maskShippingPhone(r.phone2, fullPhone)}</span>;
    if (col === "حالة الشحنة") return statusPill(r.status_code);
    if (col === "عهدة العضو") return lookups.couriers.find((c) => c.id === r.courier_id)?.name || "—";
    if (col === "اخر تغيير بالحالة") return r.updated_at ? cairoStamp(r.updated_at) : "—";
    if (col === "WhatsApp") return r.phone1 ? <a className="wa-icon" href={`https://wa.me/2${r.phone1}`} aria-label="WhatsApp"><i className="fa-brands fa-whatsapp" /></a> : "";
    if (col === "العنوان") return r.address || "—";
    if (col === "اسم المنتج") return r.product_text || "—";
    if (col === "الملاحظات") return r.notes || "—";
    if (col === "موعد التأجيل") return r.postpone_date || "—";
    if (col === "نوع الخدمة") return SERVICE_TYPES.find((s) => s.id === r.service_type_id)?.name || "—";
    return "—";
  };
  return (
    <div>
      <FilterBar
        filters={q.filters}
        setFilters={q.setFilters}
        onSearch={() => { q.setPage(0); q.setApplied(q.filters); }}
        onReset={() => { q.setFilters(EMPTY_FILTERS); q.setApplied(EMPTY_FILTERS); q.setPage(0); }}
      />
      <BulkBar rows={q.rows} selected={selected} onDone={() => void q.load()} status={status} filters={q.applied} />
      <div className="colvis-wrapper hidden-print">
        <div className="dropdown colvis-dropdown-group">
          <button type="button" className="btn btn-default dropdown-toggle colvis-toggle-btn" onClick={() => setColsOpen((v) => !v)}>
            <i className="fa fa-columns" />
            <span>أعمدة إضافية : </span>
            <span className="badge colvis-count-badge">{visible.length}</span>
            <span className="caret" />
          </button>
          {colsOpen && (
            <div className="dropdown-menu colvis-menu-panel" id="colvis-menu-panel" style={{ display: "block" }}>
              <div className="colvis-actions">
                <a id="colvis-act-all" href="#/" onClick={(e) => { e.preventDefault(); setVisible([...columns]); }}>اظهار الكل</a>
                <a id="colvis-act-none" href="#/" onClick={(e) => { e.preventDefault(); setVisible(["رقم البوليصة"]); }}>إخفاء الكل</a>
                <a id="colvis-act-reset" href="#/" onClick={(e) => { e.preventDefault(); setVisible([...ALL_COLUMNS]); }}>الافتراضي</a>
              </div>
              <div className="colvis-search-box">
                <input id="colvis-search-box-input" placeholder="بحث عن عمود..." value={colQuery} onChange={(e) => setColQuery(e.target.value)} />
              </div>
              <div className="colvis-items-list" id="colvis-items-list-container">
                {columns.filter((c) => !colQuery || c.includes(colQuery)).map((col) => (
                  <label key={col} className="colvis-item">
                    <input type="checkbox" checked={visible.includes(col)} onChange={(e) => setVisible((prev) => e.target.checked ? [...prev, col] : prev.filter((c) => c !== col))} />
                    <span className="colvis-title">{col}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {q.error && <div className="text-destructive text-sm mb-2">{q.error}</div>}
      {q.loading && <div className="p-3">جاري التحميل…</div>}
      <div className="table-scroll zx-all-shipments-scroll">
        <div className="dataTables_wrapper no-footer" id="example_wrapper">
          <div className="row"><div className="col-md-6 col-sm-12" /><div className="col-md-6 col-sm-12" /></div>
          <div className="table-scrollable">
            <table id="example" className="table table-striped table-bordered table-condensed dataTable table-vertical-center checkboxs js-table-sortable zx-all-shipments" style={{ background: "#fff", width: 1619 }}>
              <thead className="not-fixedHead">
                <tr>
                  <th className="uniformjs sorting_asc" style={{ width: ALL_HEAD_WIDTHS[""] }}><input type="checkbox" checked={q.rows.length > 0 && selected.length === q.rows.length} onChange={(e) => setSelected(e.target.checked ? q.rows.map((r) => r.id) : [])} /></th>
                  {visible.map((h) => <th key={h} className={h === "التاريخ" || h === "عدد القطع" || h === "حالة الشحنة" || h === "عهدة العضو" || h === "اخر تغيير بالحالة" || h === "WhatsApp" ? "hidden-print sorting" : "sorting"} style={{ width: ALL_HEAD_WIDTHS[h] }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {!q.loading && q.rows.map((r) => (
                  <tr key={r.id} className="selectable shipments">
                    <td className="center uniformjs"><input type="checkbox" checked={selected.includes(r.id)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))} /></td>
                    {visible.map((col) => <td key={col}>{cell(r, col)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row">
            <div className="col-md-5 col-sm-12"><div className="dataTables_info" id="example_info">Showing {q.total === 0 ? 0 : q.page * q.pageSize + 1} to {Math.min(q.total, (q.page + 1) * q.pageSize)} of {q.total} entries</div></div>
            <div className="col-md-7 col-sm-12" />
          </div>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 35 }}>
        <div className="col-md-3 pull-left">
          <select className="form-control input-circle inputs" id="itemss" value={q.pageSize} onChange={(e) => { q.setPageSize(Number(e.target.value)); q.setPage(0); }}>
            {[10, 20, 25, 50, 100].map((n) => <option key={n} value={n}>{n} عنصر</option>)}
          </select>
        </div>
      </div>
      <span className="sr-only">{title}</span>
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
    branch: "", print_type: "printLabel4x6", received: false,
  });
  const [err, setErr] = useState<string | null>(null);
  const [prefillMsg, setPrefillMsg] = useState<string | null>(null);
  const [branchChoices, setBranchChoices] = useState<LookupOption[]>([]);
  const set = (key: keyof typeof form, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    void (async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;
      const scope = await (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", user.user.id).maybeSingle();
      const scoped = scope.data?.branch_id as string | null;
      if (scoped) {
        setForm((prev) => ({ ...prev, branch: scoped }));
        setBranchChoices(lookups.branches.filter((b) => b.id === scoped));
        return;
      }
      setBranchChoices(lookups.branches);
      if (lookups.branches.length === 1) setForm((prev) => ({ ...prev, branch: lookups.branches[0].id }));
    })();
  }, [lookups.branches]);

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
    if (!form.phone1 || !form.recipient_name || !form.address || !form.cod || !form.area) {
      setErr("اسم المستلم والموبايل والعنوان والمنطقة والتحصيل مطلوبة");
      return;
    }
    const parsed = parseManualWaybill(form.waybill);
    if (parsed.ok === false) { setErr(parsed.reason); return; }
    let waybill = parsed.waybill;
    if (waybill) {
      const exists = await (supabase as any).from("shipping_shipments").select("id").eq("waybill", waybill).maybeSingle();
      if (exists.data) { setErr("رقم البوليصة موجود بالفعل"); return; }
    } else {
      waybill = await nextWaybill();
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
      branch_id: form.branch || null, source: parsed.waybill ? "zodex_sync" : "coc",
    });
    if (error) { setErr(error.code === "23505" ? "رقم البوليصة موجود بالفعل" : error.message); return; }
    nav(form.print_type !== "none" ? `/shipping/print/label/${waybill}` : `/shipping/${waybill}`);
    void area;
  };

  return (
    <form id="add_shipment_form" className="form-horizontal" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="section">
        <div className="row">
          <div className="row" style={{ marginTop: 10 }}>
            <div className="col-lg-6 col-xs-12">
              <label className="col-md-3">الراسل <span className="text-danger">*</span></label>
              <div className="col-md-9">
                <select className="form-control dashed-border-green" value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)}>
                  <option value="">اختار الراسل</option>
                  {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <div className="col-lg-6">
              <label className="col-md-3">اسم الراسل الفرعى</label>
              <div className="col-md-9"><input className="form-control" value={form.sender_name} onChange={(e) => set("sender_name", e.target.value)} /></div>
            </div>
            <div className="col-lg-6">
              <label className="col-md-3">رقم الراسل الفرعى</label>
              <div className="col-md-9"><input className="form-control fixNumbers" value={form.sender_phone} onChange={(e) => set("sender_phone", e.target.value)} /></div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <div className="col-lg-6">
              <label className="col-md-3">عنوان الراسل الفرعى</label>
              <div className="col-md-9"><textarea className="form-control" rows={1} value={form.sender_address} onChange={(e) => set("sender_address", e.target.value)} /></div>
            </div>
            <div className="col-lg-6">
              <label className="col-md-3">منطقة الراسل الفرعى</label>
              <div className="col-md-9">
                <select className="form-control" value={form.sender_area} onChange={(e) => set("sender_area", e.target.value)}>
                  <option value="">--اختار المنطقة--</option>
                  {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="section">
        <div className="row"><h3>بيانات المستلم (المرسل اليه)</h3></div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">موبايل 1 <span className="text-danger">*</span></label>
            <div className="col-md-9" style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              <input className="form-control dashed-border-green fixNumbers" value={form.phone1} onChange={(e) => set("phone1", e.target.value)} placeholder="اكتب رقم الموبايل ثم أضغط Enter" style={{ flex: "1 1 145px", minWidth: 135 }} />
              <button type="button" className="btn blue search_phone" onClick={() => void lookupPhone()}>بحث برقم الهاتف</button>
              <button type="button" className="btn blue" title="عرض نسبة التسليم لهذا الرقم" onClick={() => void lookupPhone()}>استعلام</button>
              <button type="button" className="btn blue" style={{ display: "none" }} onClick={() => void lookupPhone()}>عرض الشحنات السابقة</button>
            </div>
          </div>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-2">الاسم <span className="text-danger">*</span></label>
            <div className="col-md-10"><input className="form-control dashed-border-green" value={form.recipient_name} onChange={(e) => set("recipient_name", e.target.value)} /></div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">موبايل 2</label>
            <div className="col-md-9"><input className="form-control fixNumbers" value={form.phone2} onChange={(e) => set("phone2", e.target.value)} /></div>
          </div>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-2">كود العميل</label>
            <div className="col-md-10"><input className="form-control" value={form.client_code} onChange={(e) => set("client_code", e.target.value)} /></div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">العنوان <span className="text-danger">*</span></label>
            <div className="col-md-9"><textarea className="form-control dashed-border-green" rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          </div>
          <div className="col-lg-3 col-xs-12">
            <label className="col-md-4">المنطقة <span className="text-danger">*</span></label>
            <div className="col-md-8">
              <select className="form-control dashed-border-green" value={form.area} onChange={(e) => set("area", e.target.value)}>
                <option value="">--اختار المنطقة--</option>
                {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="col-lg-3 col-xs-12">
            <label className="col-md-4">تكلفة الشحن</label>
            <div className="col-md-8"><input className="form-control" value={form.shipping_fee} onChange={(e) => set("shipping_fee", e.target.value)} /></div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">رابط الموقع كاملاً</label>
            <div className="col-md-8"><input className="form-control fixNumbers" value={form.location} onChange={(e) => set("location", e.target.value)} /></div>
          </div>
        </div>
      </div>
      <div className="section">
        <div className="row"><h3>بيانات الشحنة</h3></div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">رقم البوليصة</label>
            <div className="col-md-9">
              <input className="form-control fixNumbers" id="manual_waybill" value={form.waybill} onChange={(e) => set("waybill", e.target.value)} placeholder="ZX... لو الشحنة اتسجلت على زودكس" />
            </div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3 col-xs-2">اسم المنتج</label>
            <div className="col-md-9 col-xs-10"><textarea className="form-control" rows={2} value={form.product_text} onChange={(e) => set("product_text", e.target.value)} /></div>
          </div>
          <div className="col-md-3 col-xs-12">
            <label className="col-md-4">مبلغ التحصيل <span className="text-danger">*</span></label>
            <div className="col-md-8"><input className="form-control dashed-border-green fixNumbers" value={form.cod} onChange={(e) => set("cod", e.target.value)} /></div>
          </div>
          <div className="col-lg-3 col-xs-12">
            <label className="col-lg-4">نوع الخدمة</label>
            <div className="col-lg-8">
              <select className="form-control" value={form.service_type_id} onChange={(e) => set("service_type_id", e.target.value)}>
                <option value="">اختار نوع الخدمة</option>
                {(lookups.services.length ? lookups.services : SERVICE_TYPES).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-lg-3">الوصف</label>
            <div className="col-lg-6" style={{ paddingLeft: 10 }}><textarea className="form-control" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} /></div>
            <a className="btn col-md-3 blue" id="items_modal_btn" style={{ padding: "15px 0" }} onClick={() => void prefillFromOrder()}>سحب من المخزون</a>
          </div>
          <div className="col-lg-6 col-xs-12">
            <div className="col-md-6">
              <label className="col-md-4">رقم الطلب</label>
              <div className="col-md-8"><input className="form-control" value={form.order_number} onChange={(e) => set("order_number", e.target.value)} /></div>
            </div>
            <div className="col-md-6">
              <label className="col-md-4">رقم الفلاير</label>
              <div className="col-md-8"><input className="form-control" value={form.flyer} onChange={(e) => set("flyer", e.target.value)} /></div>
            </div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div className="col-lg-6 col-xs-12">
            <label className="col-md-3">الملاحظات</label>
            <div className="col-md-9"><textarea className="form-control" rows={1} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></div>
          </div>
          <div className="col-lg-6 col-xs-12">
            <div className="col-md-4"><label className="col-md-4">الوزن</label><div className="col-md-8"><input className="form-control" value={form.weight} onChange={(e) => set("weight", e.target.value)} /></div></div>
            <div className="col-md-4"><label className="col-md-4">الحجم</label><div className="col-md-8"><input className="form-control" value={form.size} onChange={(e) => set("size", e.target.value)} /></div></div>
            <div className="col-md-4"><label className="col-md-4">العدد</label><div className="col-md-8"><input className="form-control" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} /></div></div>
          </div>
        </div>
        {branchChoices.length > 1 && (
          <div className="row" id="store_div" style={{ marginTop: 10 }}>
            <div className="col-lg-6 col-xs-12">
              <label className="col-md-3">فرع</label>
              <div className="col-md-9">
                <select className="form-control dashed-border-green" value={form.branch} onChange={(e) => set("branch", e.target.value)}>
                  <option value="">اختار الفرع</option>
                  {branchChoices.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}
        <div className="row mt-3">
          <div className="col-12">
            <div className="d-inline-flex align-items-center p-3 border border-success rounded">
              <input id="received_warehouse" type="checkbox" checked={form.received} onChange={(e) => set("received", e.target.checked)} />
              <label className="me-1 my-2" style={{ fontWeight: 100 }}>تم الاستلام فى المخزن</label>
            </div>
            <div className="d-inline-flex mx-2 p-3 border border-success rounded">
              <div className="d-inline-flex align-items-center">
                <input id="printCheckBox" type="checkbox" checked={form.print_type !== "none"} onChange={(e) => set("print_type", e.target.checked ? "printLabel4x6" : "none")} />
                <span>طباعة</span>
              </div>
              <select className="me-3" id="printSelect" value={form.print_type === "none" ? "printLabel4x6" : form.print_type} onChange={(e) => set("print_type", e.target.value)} disabled={form.print_type === "none"}>
                <option value="printLabel4x6">ليبل 4*6 سم (التصميم الجديد)</option>
                <option value="printLabel">ليبل صغير  4*6 سم</option>
                <option value="printLabelNew">ليبل كبير  8*13 سم</option>
                <option value="printLabelSmall">ليبل صغير 2*4  سم</option>
                <option value="printLabel10"> ليبل كبير مقاس 10*10</option>
                <option value="printLabel10_V2"> ليبل كبير مقاس 10*10 إصدار جديد</option>
                <option value="printLabel5x6">ليبل متوسط مقاس 6*5 سم</option>
              </select>
            </div>
            <button className="btn blue submit-btn" style={{ width: 120 }} type="submit">أضافة</button>
          </div>
        </div>
        {prefillMsg && <p>{prefillMsg}</p>}
        {err && <div>{err}</div>}
      </div>
    </form>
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
  const [people, setPeople] = useState<Record<string, string>>({});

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
    const ids = [...new Set([data.created_by, ...(h.data || []).map((row: any) => row.actor_id)].filter(Boolean))];
    if (ids.length) {
      const profiles = await (supabase as any).from("profiles").select("id, full_name").in("id", ids);
      const map: Record<string, string> = {};
      for (const row of profiles.data || []) map[row.id] = row.full_name;
      setPeople(map);
    } else setPeople({});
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
      {open[key] && <div className="zx-portlet-body">{body}</div>}
    </div>
  );
  const saveField = async (patch: Record<string, unknown>) => {
    if (!row) return;
    await (supabase as any).from("shipping_shipments").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", row.id);
    void load();
  };
  const field = (label: ReactNode, control: ReactNode, hidden = false) => (
    <div className="col-md-3" style={{ marginBottom: 8, display: hidden ? "none" : undefined }}>
      <label className="col-md-4" style={{ padding: 0 }}>{label}</label>
      <div className="col-md-8" style={{ padding: 0 }}>{control}</div>
    </div>
  );
  return (
    <>
      <div className="sticky-shipment-header hidden-print">
        <div className="info-group">
          <div className="info-item"><span className="info-label">رقم البوليصة:</span><span className="info-value waybill-value" style={{ background: "yellow", color: "#000" }}>{row.waybill}<i className="fa fa-eye" id="shipmentTasksBtn" style={{ fontSize: 15, cursor: "pointer", marginRight: 6, color: "#000" }} title="عرض التاسكات" /></span></div>
          <div className="info-item"><span className="info-label">الراسل:</span><span className="info-value shipper-value">{row.sender_name || ""}</span></div>
          <div className="info-item"><span className="info-label">نوع الإضافة:</span><span className="info-value shipper-value">shippers_integration</span></div>
        </div>
        <div className="info-item"><span className="info-label">حالة الشحنة:</span><span className="info-value status-value" style={{ background: "#c800ff", color: "#fff" }}>{statusLabel(row.status_code)}</span></div>
      </div>
      <form className="form-horizontal" id="add-shipment" onSubmit={(e) => e.preventDefault()}>
        <div className="clearfix">
          <div className="widget-body">
            <div className="section">
              <div className="row">
                {field(<>الراسل<span className="requied">*</span></>, <input className="form-control input-circle" readOnly value={row.sender_name || ""} />, true)}
                {field(<>المنطقة<span className="requied">*</span></>, (
                  <select className="form-control input-circle area" id="sector_id" value={row.area_id || ""} onChange={(e) => void saveField({ area_id: e.target.value || null })}>
                    <option value="">--اختار المنطقة--</option>
                    {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                ))}
                {field("المدينة", <input className="gov_name form-control input-circle" readOnly value={lookups.governorates.find((g) => g.id === row.governorate_id)?.name || ""} />)}
                {field("تكلفة الشحن", <input className="form-control input-circle delivery_cost" defaultValue={row.shipping_fee ?? ""} onBlur={(e) => void saveField({ shipping_fee: e.target.value ? Number(e.target.value) : null })} placeholder="تكلفة الشحن" />)}
                {field("رقم البوليصة", <input className="form-control input-circle" readOnly value={row.waybill} style={{ background: "yellow" }} />, true)}
                {field("مبلغ التحصيل", <input className="form-control input-circle fixNumbers price" defaultValue={row.cod ?? ""} onBlur={(e) => void saveField({ cod: e.target.value ? Number(e.target.value) : null })} placeholder="أدخل مبلغ التحصيل" />)}
                {field("حالة الشحنة", <input className="form-control input-circle" disabled value={statusLabel(row.status_code)} />, true)}
                {field("السماح بفتح الشحنة ", <input className="form-control input-circle" defaultValue="" />)}
                <div className="col-md-12"><input className="btn blue pull-right zx-detail-edit" type="submit" value="" aria-label="تعديل" title="تعديل" /></div>
              </div>
            </div>
            <div className="section">
              <div className="row">
                <h3 className="col-md-12" style={{ marginTop: "auto" }}> بيانات المرسل اليه</h3>
                {field(<>المرسل اليه<span className="requied">*</span></>, <input className="form-control input-circle" id="consignee" defaultValue={row.recipient_name || ""} onBlur={(e) => void saveField({ recipient_name: e.target.value })} />)}
                {field(<>موبايل 1<span className="requied">*</span></>, <input className="form-control input-circle fixNumbers" id="phone_1" defaultValue={row.phone1 || ""} onBlur={(e) => void saveField({ phone1: e.target.value })} />)}
                {field("موبايل 2", <input className="form-control input-circle fixNumbers" id="phone_2" defaultValue={row.phone2 || ""} onBlur={(e) => void saveField({ phone2: e.target.value || null })} />)}
                {field("كود العميل", <input className="form-control input-circle" defaultValue="" readOnly />)}
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label className="col-md-2" style={{ padding: 0 }}>العنوان<span className="requied">*</span></label>
                  <div className="col-md-10" style={{ padding: 0 }}><textarea className="form-control input-circle" defaultValue={row.address || ""} onBlur={(e) => void saveField({ address: e.target.value })} /></div>
                </div>
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label className="col-md-2" style={{ padding: 0 }}> رابط الموقع كاملاً </label>
                  <div className="col-md-6" style={{ padding: 0, position: "relative" }}>
                    <input className="form-control input-circle text-start fixNumbers mt-3" id="location" placeholder=" رابط الموقع " style={{ direction: "ltr" }} defaultValue="" readOnly />
                  </div>
                  <div className="col-md-1 mt-3">
                    <a href="https://www.google.com/maps" target="_blank" rel="noreferrer"><img height={30} width={30} alt="الموقع" src="https://cdn-icons-png.flaticon.com/512/1865/1865269.png" style={{ cursor: "pointer" }} /></a>
                  </div>
                </div>
              </div>
            </div>
            <div className="section">
              <div className="row">
                <h3 className="col-md-12" style={{ marginTop: "auto" }}>بيانات الشحنة</h3>
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label style={{ margin: 0, fontWeight: "bold" }}>اسم المنتج</label>
                  <textarea className="form-control input-circle product_name" defaultValue={row.product_text || ""} onBlur={(e) => void saveField({ product_text: e.target.value })} />
                </div>
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label className="col-md-2" style={{ padding: 0 }}>الوصف</label>
                  <div className="col-md-10" style={{ padding: 0 }}><textarea className="form-control input-circle" defaultValue="" readOnly /></div>
                </div>
                {field("رقم الطلب", <input className="form-control input-circle" readOnly value={row.order_id || ""} />)}
                {field("الوزن", <input className="form-control input-circle fixNumbers" id="weight" defaultValue="" readOnly />)}
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label className="col-md-2" style={{ padding: 0 }}>الملاحظات</label>
                  <div className="col-md-10" style={{ padding: 0 }}><textarea className="form-control input-circle" defaultValue={row.notes || ""} onBlur={(e) => void saveField({ notes: e.target.value })} /></div>
                </div>
                {field("الحجم", <input className="form-control input-circle" defaultValue="" readOnly />)}
                {field("العدد", <input className="form-control input-circle quantity" defaultValue={row.pieces ?? ""} onBlur={(e) => void saveField({ pieces: e.target.value ? Number(e.target.value) : null })} />)}
                {field("رقم الفلاير", <input className="form-control input-circle" defaultValue="" readOnly />)}
                {field("نوع الخدمة", (
                  <select className="form-control input-circle" id="service_type" value={row.service_type_id || ""} onChange={(e) => void saveField({ service_type_id: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">اختار نوع الخدمة</option>
                    {(lookups.services.length ? lookups.services : SERVICE_TYPES).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                ))}
              </div>
            </div>
            <div className="section">
              <div className="row">
                <h3 className="col-md-12" style={{ marginTop: "auto" }}>بيانات الراسل الفرعى</h3>
                {field("اسم الراسل الفرعى", <input className="form-control input-circle" defaultValue="" readOnly />)}
                {field("رقم الراسل الفرعى", <input className="form-control input-circle" defaultValue="" readOnly />)}
                {field("منطقة الراسل الفرعى", (
                  <select className="form-control input-circle sender_sector" defaultValue="">
                    <option value="">--اختار المنطقة--</option>
                    {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                ))}
                <div className="col-md-6" style={{ marginBottom: 8 }}>
                  <label className="col-md-2" style={{ padding: 0 }}> عنوان الراسل الفرعى </label>
                  <div className="col-md-10" style={{ padding: 0 }}><textarea className="form-control input-circle" placeholder=" عنوان الراسل الفرعى " defaultValue="" readOnly /></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
      <div className="tools shipping-actions">
        <div className="icons-actions hidden-print" id="call_api" title="اتصال بالمرسل اليه"><Phone {...ACTION_ICON} />{row.phone1 ? <a href={`tel:${row.phone1}`}><span className="shipping-action__label">اتصال بالمرسل اليه</span></a> : <span className="shipping-action__label">اتصال بالمرسل اليه</span>}</div>
        <div className="icons-actions hidden-print call_api" title="اتصال بالتاجر"><Phone {...ACTION_ICON} /><Link to="/shipping/members"><span className="shipping-action__label">اتصال بالتاجر</span></Link></div>
        <Link className="icons-actions hidden-print" id="check_shippings_btn" to="/shipping/scan" title="عدد مرات الفحص"><ScanBarcode {...ACTION_ICON} /><span className="shipping-action__label">عدد مرات الفحص</span></Link>
        <Link className="icons-actions hidden-print" id="inventory_btn" to="/shipping/inventory" title="عدد مرات الجرد"><ClipboardList {...ACTION_ICON} /><span className="shipping-action__label">عدد مرات الجرد</span></Link>
        <Link className="icons-actions hidden-print" to="/shipping/whatsapp" title="ارسال رسالة"><MessageCircleMore {...ACTION_ICON} /><span className="shipping-action__label">ارسال رسالة</span></Link>
        <button type="button" className="icons-actions hidden-print change-target getstatus" title="تعديل حالة الشحنات" onClick={() => setOpen((prev) => ({ ...prev, status: true }))}><SquarePen {...ACTION_ICON} /><span className="shipping-action__label">تعديل حالة الشحنات</span></button>
        <Link className="icons-actions hidden-print" to="/shipping/whatsapp" title="اختر احد النماذج "><MessageCircle {...ACTION_ICON} /><span className="shipping-action__label">اختر احد النماذج </span></Link>
        <Link className="icons-actions hidden-print" to={`/shipping/print/label/${row.waybill}?size=landscape`} title="طباعة"><Printer {...ACTION_ICON} /><span className="btn-print"><span className="shipping-action__label">طباعة</span></span></Link>
        <Link className="icons-actions hidden-print" to={`/shipping/print/label/${row.waybill}`} title="طباعة ملصق"><ThermalPrinterIcon /><span className="btn-print"><span className="shipping-action__label">طباعة ملصق</span></span></Link>
        <button type="button" className="icons-actions hidden-print" title="تكاليف الشحن" onClick={() => setMsg(`تكاليف الشحن: ${row.shipping_fee ?? "—"}`)}><Wallet {...ACTION_ICON} /><span className="btn-print"><span className="shipping-action__label">تكاليف الشحن</span></span></button>
        <Link className="icons-actions hidden-print" to="/shipping/tasks" title="اضافة تاسك"><ClipboardList {...ACTION_ICON} /><span className="btn-print"><span className="shipping-action__label">اضافة تاسك</span></span></Link>
        <div className="icons-actions hidden-print" title="ارسال واتسأب للتاجر"><MessageCircle {...ACTION_ICON} /><a href={row.phone1 ? `https://wa.me/2${row.phone1}` : "/shipping/whatsapp"} target="_blank" rel="noreferrer"><span className="shipping-action__label">ارسال واتسأب للتاجر</span></a></div>
      </div>
      {open.status && (
        <div className="section">
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">الحالة التالية</option>
            {nexts.map((c) => <option key={c} value={c}>{statusLabel(c)}</option>)}
          </select>
          {Number(to) === 13 && (
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">سبب الفشل</option>
              {FAILURE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          {(Number(to) === 6 || Number(to) === 800) && <input type="date" value={postpone} onChange={(e) => setPostpone(e.target.value)} />}
          <button type="button" className="btn blue" onClick={() => { if (window.confirm("تأكيد تعديل حالة الشحنة؟")) void changeStatus(); }}>حفظ الحالة</button>
          {msg && <div>{msg}</div>}
        </div>
      )}
      <div className="accordion panel-group shipment-history-accordion" id="accordion_1" style={{ margin: "15px 10px" }}>
        <div className="panel panel-default system-accordion-panel">
          <div className="panel-heading system-accordion-heading">
            <h4 className="panel-title system-accordion-title">
              <button type="button" className="accordion-toggle shipment-accordion-toggle system-accordion-toggle" onClick={() => setOpen((prev) => ({ ...prev, history: !prev.history }))}>
                <span className="shipment-accordion-title">حالات الشحن</span>
                <span className="shipment-accordion-count badgeTap system-accordion-count">{history.length || 1}</span>
              </button>
            </h4>
          </div>
          {open.history && (
            <div className="panel-collapse collapse in" id="collapse_1_1">
              <div className="panel-body">
                <table className="table table-bordered table-condensed table-striped table-vertical-center checkboxs js-table-sortable">
                  <thead>
                    <tr>
                      <th>رقم</th><th>الأدمن</th><th>تاريخ الحالة</th><th>حالة الشحنة</th><th>العهدة الحالية</th><th> سبب فشل التسليم</th><th>لوكيشن الحالة</th><th>موعد التأجيل </th><th>الملاحظات</th><th>حذف</th><th>الصورة</th><th>رفع الصور</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(history.length ? history : [{ id: row.id, created_at: row.updated_at || row.created_at, actor_id: row.created_by, to_code: row.status_code, note: row.notes }]).map((h, i) => {
                      const stamp = h.created_at ? new Date(h.created_at) : null;
                      const date = stamp && !Number.isNaN(stamp.getTime()) ? stamp.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }) : "";
                      return <tr key={h.id} className="selectable"><td className="center">{i + 1}</td><td className="center">{people[h.actor_id] || ""}</td><td>{date}</td><td>{statusLabel(h.to_code)}</td><td /><td /><td /><td>{row.postpone_date || ""}</td><td>{h.note || ""}</td><td /><td /><td /></tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="accordion panel-group" id="accordion_4" style={{ margin: "15px 10px" }}>
        <div className="panel panel-default system-accordion-panel">
          <div className="panel-heading system-accordion-heading">
            <h4 className="panel-title system-accordion-title">
              <button type="button" className="accordion-toggle accordion-toggle-styled system-accordion-toggle" onClick={() => setOpen((prev) => ({ ...prev, notes: !prev.notes }))}>
                الملاحظات على الشحنة
                <span className="badgeTap system-accordion-count">{notes.length}</span>
              </button>
            </h4>
          </div>
          {open.notes && (
            <div className="panel-collapse collapse in" id="collapse_3_4">
              <div className="panel-body">
                <div className="col-md-12">
                  <ul className="comments-list" id="comments-list" style={{ marginTop: 0, padding: 0, listStyle: "none" }}>
                    <li>
                      <div className="comment-main-level row" style={{ marginBottom: 10 }}>
                        <div className="col-md-6">
                          <textarea className="form-control input-circle" id="recordNots" placeholder=" اكتب ملاحظتك  ..." rows={5} value={note} onChange={(e) => setNote(e.target.value)} style={{ borderRadius: 3, background: "#ececec" }} />
                        </div>
                        <div className="col-md-6">
                          <div className="pull-left" style={{ marginTop: 3 }}>
                            <button type="button" className="btn default" onClick={() => void addNote()} style={{ backgroundColor: "#c0cad8", marginTop: 16 }}><i className="fa fa-plus-circle" /> اضافة ملاحظة</button>
                          </div>
                        </div>
                      </div>
                    </li>
                  </ul>
                  {notes.map((n) => <div key={n.id}>{n.body}</div>)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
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
    </>
  );
}

export function ScanPage() {
  const incomingWaybills = new URLSearchParams(useLocation().search).get("waybills") || "";
  const [text, setText] = useState(incomingWaybills.split(",").filter(Boolean).join("\n"));
  const [byPhone, setByPhone] = useState(false);
  const [result, setResult] = useState<string>("");
  const [found, setFound] = useState<Shipment[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (supabase as any).from("shipping_sync_state").select("id").eq("id", true).maybeSingle().then(() => {
      if (!cancelled) setReady(true);
    });
    return () => { cancelled = true; };
  }, []);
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
    <>
      <div className="alert alert-success" style={{ display: result ? "block" : "none", borderRadius: 10 }}>
        <button type="button" className="close" onClick={() => setResult("")}>×</button>
        {result || "تم ازالة شحنات الفحص بنجاح"}
      </div>
      <div className="portlet-body scan-shippings-page">
        <div className="scan-header-card">
          <div className="scan-stats-group">
            <div className="scan-stat-pill">
              <span className="scan-stat-label">عدد الشحنات تحت الفحص</span>
              <span className="scan-stat-value checked-count">{found.length}</span>
            </div>
            <div className="scan-stat-pill is-scanned">
              <span className="scan-stat-label">عدد  كافة الشحنات</span>
              <span className="scan-stat-value text-count">{parseWaybillList(text).length}</span>
            </div>
          </div>
          <button type="button" className="btn btn-danger scan-clear-btn" onClick={() => { setText(""); setResult("تم ازالة شحنات الفحص بنجاح"); setFound([]); }}>
            <i className="fa fa-trash-o" />
            <span>ازالة شحنات الفحص</span>
          </button>
        </div>
        <input className="input-count" type="hidden" />
        <div className="msg-scan" />
        <div className="scan-grid">
          <div className="scan-card">
            <div className="scan-card-header">
              <h4 className="scan-card-title"><i className="fa fa-barcode" /><span>قراءة الباركود</span></h4>
            </div>
            <div className="scan-card-body">
              <form onSubmit={(e) => { e.preventDefault(); void receive(); }}>
                <label className="scan-mode-toggle">
                  <input id="search_field" type="checkbox" checked={byPhone} onChange={() => setByPhone((v) => !v)} />
                  <span>رقم الموبيل</span>
                </label>
                <textarea className="form-control scan-textarea" id="check-textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={byPhone ? "رقم الموبيل..." : "رقم البوليصة..."} />
                <div className="scan-card-footer">
                  <button type="submit" className="btn btn-success scan-submit-btn">تنفيذ</button>
                </div>
              </form>
            </div>
          </div>
          <div className="scan-card">
            <div className="scan-card-header">
              <h4 className="scan-card-title"><i className="fa fa-list-alt" /><span>كافة الشحنات</span></h4>
            </div>
            <div className="scan-card-body">
              <form onSubmit={(e) => { e.preventDefault(); void receive(); }}>
                <div className="scan-table-wrap">
                  <table className="table table-bordered table-hover table-condensed dataTable table-vertical-center checkboxs" id="myTable">
                    <thead>
                      <tr>
                        <th>رقم البوليصة</th>
                        <th>رقم الطلب</th>
                        <th>المرسل اليه</th>
                        <th>الراسل</th>
                        <th>حالة الشحنة</th>
                        <th>المنطقة</th>
                        <th>مبلغ التحصيل</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {!ready ? (
                        <tr className="scan-empty-row"><td colSpan={8}>جاري التحميل…</td></tr>
                      ) : found.length ? found.map((r) => (
                        <tr key={r.id}>
                          <td>{r.waybill}</td>
                          <td>{r.order_id || ""}</td>
                          <td>{r.recipient_name}</td>
                          <td>{r.sender_name}</td>
                          <td>{statusLabel(r.status_code)}</td>
                          <td>{r.address}</td>
                          <td>{r.cod}</td>
                          <td />
                        </tr>
                      )) : (
                        <tr className="scan-empty-row"><td colSpan={8}>لا يوجد نتائج</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="scan-card-footer">
                  <button type="submit" className="btn blue scan-submit-btn" id="check-shippings-text">تنفيذ</button>
                  <Link to={`/shipping/print/scan?bills=${encodeURIComponent(parseWaybillList(text).join(","))}`}>طباعة إيصال الاستلام</Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function CheckPage() {
  const q = useShipmentQuery();
  const lookups = useShippingLookups();
  const headers = ["رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "منطقة الراسل الفرعى", "العنوان", "عدد مرات الاتصال", "رسائل المندوب", "رسائل الإدارة", "رسائل المشاركة", "اسم المنتج", "عدد القطع", "كود العميل", "رقم الطلب", "الملاحظات", "تعليمات الشحنة", "فرع", "تقارير التوريد النقدي", "تقرير التحصيل", "نوع التاسك", "حالة التاسك", "المحافظة", "المنطقة", "مبلغ التحصيل", "موبايل 1", "حالة الشحنة", "عهدة العضو", "نوع الخدمة", "اخر تغيير بالحالة", "موعد التأجيل", "موجهة الى", "WhatsApp"];
  return (
    <div className="innerLR clearfix zx-check-page">
      <div className="row">
        <div className="col-md-12">
          <button type="button" className="pull-right btn blue" onClick={() => { q.setFilters(EMPTY_FILTERS); q.setApplied(EMPTY_FILTERS); }}>ازالة شحنات الفحص</button>
        </div>
      </div>
      <FilterBar filters={q.filters} setFilters={q.setFilters} onSearch={() => { q.setPage(0); q.setApplied(q.filters); }} onReset={() => { q.setFilters(EMPTY_FILTERS); q.setApplied(EMPTY_FILTERS); }} />
      <BulkBar rows={q.rows} selected={[]} onDone={() => void q.load()} filters={q.applied} />
      <div className="colvis-wrapper hidden-print">
        <button type="button" className="btn btn-default dropdown-toggle colvis-toggle-btn">
          <i className="fa fa-columns" />
          <span>أعمدة إضافية : </span>
          <span className="badge colvis-count-badge">0</span>
        </button>
      </div>
      <div className="table-scroll">
        <table className="table table-striped table-bordered table-condensed dataTable table-vertical-center checkboxs" id="example" style={{ background: "#fff" }}>
          <thead className="not-fixedHead">
            <tr>
              <th className="uniformjs" style={{ width: "1%" }}><input className="all-checks hidden-print" type="checkbox" /></th>
              {headers.filter((h) => ["رقم البوليصة", "التاريخ", "الراسل", "المرسل اليه", "عدد القطع", "المنطقة", "مبلغ التحصيل", "موبايل 1", "حالة الشحنة", "عهدة العضو", "اخر تغيير بالحالة", "WhatsApp"].includes(h)).map((h) => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {q.rows.map((r) => (
              <tr key={r.id} className="selectable shipments">
                <td className="center uniformjs"><input className="check-ids hidden-print" type="checkbox" /></td>
                <td style={{ direction: "ltr" }}><Link className="hidden-print" to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
                <td className="date-td">{cairoDay(r.created_at)}</td>
                <td>{r.sender_name || "نعام العاصمة"}</td>
                <td>{r.recipient_name}</td>
                <td>{r.pieces ?? ""}</td>
                <td>{lookups.areas.find((a) => a.id === r.area_id)?.name || ""}</td>
                <td>{r.cod}</td>
                <td dir="ltr">{r.phone1}</td>
                <td>{statusPill(r.status_code)}</td>
                <td>{lookups.couriers.find((c) => c.id === r.courier_id)?.name || ""}</td>
                <td className="date-td">{r.updated_at ? cairoStamp(r.updated_at) : ""}</td>
                <td className="text-center">{r.phone1 ? <a className="wa-icon" href={`https://wa.me/2${r.phone1}`} aria-label="WhatsApp"><i className="fa-brands fa-whatsapp" /></a> : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {q.loading && <p>جاري التحميل…</p>}
      {!q.loading && !q.rows.length && <p>لا يوجد نتائج</p>}
    </div>
  );
}

export function PickupPage() {
  const lookups = useShippingLookups();
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState("");
  const [gov, setGov] = useState("");
  const [area, setArea] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, address, recipient_name, area_id, governorate_id, branch_id, created_at").in("status_code", [1, 2, 32]).limit(200);
    if (branch) q = q.eq("branch_id", branch);
    if (gov) q = q.eq("governorate_id", gov);
    if (area) q = q.eq("area_id", area);
    if (from) q = q.gte("created_at", `${from}T00:00:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59`);
    const { data } = await q;
    setRows(data || []);
    setLoading(false);
  };
  useEffect(() => { setLoading(true); void load(); }, [branch, gov, area, from, to]);
  const groups = new Map<string, any[]>();
  for (const row of rows) {
    const key = row.sender_name || "نعام العاصمة";
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  const groupKeys = [...groups.keys()];
  const chosen = selected.length ? selected : [];
  const chosenRows = rows.filter((row) => chosen.includes(row.sender_name || "نعام العاصمة"));
  const requireSelection = () => {
    if (chosen.length) { setMsg(""); return true; }
    setMsg("من فضلك اختار شحنة");
    return false;
  };
  return (
    <div className="innerLR clearfix">
      <div className="accordion panel-group" id="accordion_1" style={{ marginTop: 30 }}>
        <div className="panel panel-default system-accordion-panel">
          <div className="panel-heading system-accordion-heading" style={{ position: "relative", opacity: 0.9, backgroundColor: "#a4b4ca" }}>
            <h4 className="panel-title system-accordion-title" style={{ fontWeight: "bold", paddingTop: 5, zIndex: 99 }}>
              <a className="accordion-toggle accordion-toggle-styled system-accordion-toggle" href="#collapse_3_1">أدوات البحث</a>
            </h4>
          </div>
          <div className="panel-collapse in" id="collapse_3_1">
            <div className="panel-body hidden-print">
              <div className="form-group clearfix">
                <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
                  <label className="col-md-4" style={{ padding: 0 }}>الفرع</label>
                  <div className="col-md-8" style={{ padding: 0 }}>
                    <select className="inputs form-control input-circle" id="stores1" value={branch} onChange={(e) => setBranch(e.target.value)}>
                      <option value="">اختار الفرع</option>
                      {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
                  <label className="col-md-4" style={{ padding: 0 }}>المدينة</label>
                  <div className="col-md-8" id="place_0" style={{ padding: 0 }}>
                    <select className="form-control input-circle inputs" id="placeID" value={gov} onChange={(e) => setGov(e.target.value)}>
                      <option value="">اختار المدينة</option>
                      {lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
                  <label className="col-md-4" style={{ padding: 0 }}>المنطقة</label>
                  <div className="col-md-8" id="secTorID" style={{ padding: 0 }}>
                    <select className="inputs form-control input-circle" id="sectors" value={area} onChange={(e) => setArea(e.target.value)}>
                      <option value="">اختار المنطقة</option>
                      {lookups.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
                  <label className="col-md-4" style={{ padding: 0 }}>من</label>
                  <div className="col-md-8 input-group date form_advance_datetime" style={{ padding: 0 }}>
                    <ZodexDateInput className="inputs form-control input-circle" id="date_from" value={from} onChange={setFrom} />
                  </div>
                </div>
                <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
                  <label className="col-md-4" style={{ padding: 0 }}>إلي</label>
                  <div className="col-md-8 input-group date form_advance_datetime" style={{ padding: 0 }}>
                    <ZodexDateInput className="inputs form-control input-circle" id="date_to" value={to} onChange={setTo} />
                  </div>
                </div>
                <div className="col-md-12" style={{ padding: "2px 15px", marginTop: -10 }}>
                  <button type="button" className="btn blue btn-delete-ok pull-right mgt-10" onClick={() => void load()}>بحث</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <form id="makeActions" onSubmit={(e) => e.preventDefault()}>
        <span id="msg-notSelect" style={{ color: "red" }}>{msg}</span>
        <div className="tools shipping-actions pickup-actions">
          <input className="counter-select" type="hidden" value={selected.length} />
          <button type="button" className="icons-actions hidden-print check-shipments" title="فحص الشحنات" aria-label="فحص الشحنات" onClick={() => navigate("/shipping/check")}><ScanBarcode {...ACTION_ICON} /></button>
          <button type="button" className="icons-actions hidden-print" title="اضف شيت" aria-label="اضف شيت" onClick={() => navigate("/shipping/sheets/new")}><Package {...ACTION_ICON} /></button>
          <button type="button" className="icons-actions hidden-print print" title="طباعة" aria-label="طباعة" onClick={() => { if (requireSelection()) window.print(); }}><Printer {...ACTION_ICON} /></button>
          <button type="button" className="icons-actions hidden-print print-label" title="طباعة ملصق" aria-label="طباعة ملصق" onClick={() => { if (!requireSelection()) return; const waybill = chosenRows[0]?.waybill; navigate(waybill ? `/shipping/print/label/${waybill}` : "/shipping/print/sheets"); }}><ThermalPrinterIcon /></button>
          <button type="button" className="icons-actions hidden-print change-target" title="توجيه البيك أب للمناديب" aria-label="توجيه البيك أب للمناديب" onClick={() => { if (requireSelection()) navigate("/shipping/dispatch"); }}><Forward {...ACTION_ICON} /></button>
        </div>
        <div className="table-scroll">
          <table className="table table-bordered table-condensed dataTable table-vertical-center checkboxs js-table-sortable" id="example" style={{ background: "#fff" }}>
            <thead>
              <tr>
                <th className="uniformjs" style={{ width: "1%" }}><input className="all-checks" type="checkbox" checked={groupKeys.length > 0 && selected.length === groupKeys.length} onChange={(e) => setSelected(e.target.checked ? groupKeys : [])} /></th>
                <th>الراسل</th>
                <th>المنطقة</th>
                <th>العنوان</th>
                <th>عدد الشحنات</th>
                <th>الربط بطلبات العملاء</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6}>جاري التحميل…</td></tr>}
              {!loading && [...groups.entries()].map(([sender, list]) => (
                <tr key={sender} className="selectable shipments">
                  <td className="center uniformjs"><input className="check-ids hidden-print" type="checkbox" checked={selected.includes(sender)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, sender] : prev.filter((key) => key !== sender))} /></td>
                  <td><Link className="hidden-print" to={`/shipping?q=${encodeURIComponent(sender)}`}>{sender}</Link></td>
                  <td>{lookups.areas.find((a) => a.id === list[0]?.area_id)?.name || "—"}</td>
                  <td>{list[0]?.address || "—"}</td>
                  <td><Link to={`/shipping?q=${encodeURIComponent(sender)}`}>{list.length}</Link></td>
                  <td><Link to="/shipping/requests">الربط بطلبات العملاء</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row pickup-pager" style={{ marginBottom: 35 }}>
          <div className="col-md-3 pull-left">
            <select className="form-control input-circle inputs" defaultValue="50">
              <option value="20">20 عنصر</option>
              <option value="50">50 عنصر</option>
              <option value="250">250 عنصر</option>
            </select>
          </div>
        </div>
        <div className="col-md-4 hidden-print" style={{ width: "auto", float: "left" }}><span>الكل  {groups.size}</span></div>
      </form>
    </div>
  );
}

export function ReturnsPage() {
  const { roles } = useAuth();
  const lookups = useShippingLookups();
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<Record<string, { attempts: number; employee: string; lastNote: string }>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [sender, setSender] = useState("");
  const [branch, setBranch] = useState("");
  const [gov, setGov] = useState("");
  const [courier, setCourier] = useState("");
  const [attempt, setAttempt] = useState("");
  const [msg, setMsg] = useState("");
  const load = async () => {
    let q = (supabase as any).from("shipping_shipments").select("id, waybill, sender_name, recipient_name, status_code, updated_at, address, branch_id, courier_id, governorate_id, notes, failure_reason_id, area_id, created_by").in("status_code", [7, 14, 19, 20, 21, 22, 24, 25, 27, 28, 31]).order("updated_at", { ascending: false }).limit(50);
    if (sender) q = q.eq("sender_name", sender);
    if (branch) q = q.eq("branch_id", branch);
    if (gov) q = q.eq("governorate_id", gov);
    if (courier) q = q.eq("courier_id", courier);
    const { data } = await q;
    let list = data || [];
    const ids = list.map((r: any) => r.id);
    const hist = ids.length ? await (supabase as any).from("shipping_status_history").select("shipment_id, actor_id, note, created_at, to_code").in("shipment_id", ids).order("created_at", { ascending: false }) : { data: [] };
    const counts = new Map<string, number>();
    const last = new Map<string, any>();
    for (const row of hist.data || []) {
      counts.set(row.shipment_id, (counts.get(row.shipment_id) || 0) + 1);
      if (!last.has(row.shipment_id)) last.set(row.shipment_id, row);
    }
    const actorIds = [...new Set([
      ...list.map((r: any) => r.created_by),
      ...[...last.values()].map((row) => row.actor_id),
    ].filter(Boolean))];
    const profiles = actorIds.length ? await (supabase as any).from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
    const names = new Map<string, string>((profiles.data || []).map((row: any) => [row.id, row.full_name]));
    const nextMeta: Record<string, { attempts: number; employee: string; lastNote: string }> = {};
    for (const row of list) {
      const latest = last.get(row.id);
      nextMeta[row.id] = {
        attempts: counts.get(row.id) || 0,
        employee: names.get(latest?.actor_id) || names.get(row.created_by) || "",
        lastNote: latest?.note || row.notes || "",
      };
    }
    if (attempt) list = list.filter((r: any) => attempt === "4" ? (counts.get(r.id) || 0) >= 4 : String(counts.get(r.id) || 0) === attempt);
    setMeta(nextMeta);
    setRows(list);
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
  const countStatus = (code: number) => rows.filter((r) => r.status_code === code).length;
  return (
    <div className="portlet-body">
      <div className="separator bottom" />
      <div className="clearfix" style={{ padding: 10, background: "white" }}>
        <form id="returned_data" onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <div className="row" style={{ padding: 10 }}>
            <div className="col-md-3 filter-search" style={{ padding: "2px 15px", zIndex: 1 }}>
              <label className="col-md-4" style={{ padding: 0 }}>الراسل</label>
              <div className="col-md-8" style={{ padding: 0 }}>
                <select className="inputs form-control input-circle" value={sender} onChange={(e) => setSender(e.target.value)}>
                  <option value="">اختار الراسل</option>
                  {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
              <label className="col-md-4" style={{ padding: 0 }}>فرع</label>
              <div className="col-md-8" style={{ padding: 0 }}>
                <select className="inputs form-control input-circle" id="store_sectors" value={branch} onChange={(e) => setBranch(e.target.value)}>
                  <option value="">اختار الفرع</option>
                  {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
            <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
              <label className="col-md-4" style={{ padding: 0 }}>المحاولة</label>
              <div className="col-md-8" style={{ padding: 0 }}>
                <select className="inputs form-control input-circle" value={attempt} onChange={(e) => setAttempt(e.target.value)}>
                  <option value="">كل المحاولات</option>
                  <option value="0">0</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4+</option>
                </select>
              </div>
            </div>
          </div>
          <div className="row" style={{ padding: 5 }}>
            <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
              <label className="col-md-4" style={{ padding: 0 }}>المحافظة</label>
              <div className="col-md-8" style={{ padding: 0 }}>
                <select className="inputs form-control input-circle" id="gov" value={gov} onChange={(e) => setGov(e.target.value)}>
                  <option value="">اختار المحافظة</option>
                  {lookups.governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
            </div>
            <div className="col-md-3 filter-search" style={{ padding: "2px 15px" }}>
              <label className="col-md-4" style={{ padding: 0 }}>المندوب</label>
              <div className="col-md-8" style={{ padding: 0 }}>
                <select className="inputs form-control input-circle" id="couriers" value={courier} onChange={(e) => setCourier(e.target.value)}>
                  <option value="">اختار المندوب</option>
                  {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="col-md-12">
              <button type="submit" className="btn blue pull-right get_returned_data" style={{ marginLeft: 10 }}>بحث</button>
            </div>
          </div>
        </form>
        <div className="buttons" style={{ marginTop: 10, height: "fit-content" }}>
          <button type="button" className="copy_shipments" title="نسخ الشحنات" aria-label="نسخ الشحنات" style={{ marginRight: 10, marginLeft: 10, border: 0, background: "transparent", padding: 0 }} onClick={() => { void navigator.clipboard.writeText(rows.filter((r) => selected.includes(r.id)).map((r) => r.waybill).join("\n")); setMsg("تم نسخ الشحنات"); }}><ScanBarcode {...ACTION_ICON} /></button>
          <div className="btn blue status_count" style={{ display: "grid", borderRadius: 12 }}>فشل التسليم<span>{countStatus(13) || rows.filter((r) => r.status_code === 7).length}</span></div>
          <button type="button" className="btn blue status_count" style={{ display: "grid", borderRadius: 12 }} onClick={() => void bulk(20, "رفض الاستلام و تم دفع الشحن")}>رفض الاستلام و تم دفع الشحن<span>{countStatus(20)}</span></button>
          <button type="button" className="btn blue status_count" style={{ display: "grid", borderRadius: 12 }} onClick={() => void bulk(25, "رفض الاستلام و رفض الدفع")}>رفض الاستلام و رفض والدفع<span>{countStatus(25)}</span></button>
        </div>
        {msg && <p>{msg}</p>}
        <div className="table-scroll hide_part" style={{ marginTop: 12, background: "white", padding: 10 }}>
          <div className="dataTables_wrapper no-footer" id="table_wrapper">
            <div className="row"><div className="col-md-6 col-sm-12" /><div className="col-md-6 col-sm-12" /></div>
            <div className="table-scrollable">
              <table className="table table-bordered table-condensed dataTable table-vertical-center checkboxs js-table-sortable" id="table">
                <thead className="not-fixedHead">
                  <tr>
                    <th className="uniformjs sorting" style={{ width: 13 }}><input type="checkbox" checked={rows.length > 0 && selected.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} /></th>
                    <th className="sorting" style={{ width: 64 }}>رقم البوليصة</th>
                    <th className="sorting" style={{ width: 45 }}>الراسل</th>
                    <th className="sorting" style={{ width: 43 }}>المنطقة</th>
                    <th className="sorting" style={{ width: 49 }}>العميل</th>
                    <th className="sorting" style={{ width: 73 }}>محاولة الاتصال</th>
                    <th className="sorting" style={{ width: 57 }}>سبب الحالة</th>
                    <th className="sorting" style={{ width: 95 }}>حالة الشحنة الحالية</th>
                    <th className="sorting" style={{ width: 85 }}>اخر تغيير بالحالة</th>
                    <th className="sorting" style={{ width: 71 }}>عدد المحاولات</th>
                    <th className="sorting" style={{ width: 82 }}>الحالة النهائية</th>
                    <th className="sorting" style={{ width: 104 }}>تاريخ  استلام البيك أب</th>
                    <th className="sorting" style={{ width: 75 }}>موظف المتابعة</th>
                    <th className="sorting" style={{ width: 160 }}>اخر ملاحظة</th>
                    <th className="sorting" style={{ width: 28 }}>تعديل</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="center uniformjs"><input type="checkbox" checked={selected.includes(r.id)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))} /></td>
                      <td><Link className="hidden-print" to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
                      <td><Link className="hidden-print" to="/shipping/members">{r.sender_name || "نعام العاصمة"}</Link></td>
                      <td>{lookups.areas.find((a) => a.id === r.area_id)?.name || r.address || ""}</td>
                      <td>{r.recipient_name || ""}{r.phone1 ? <a className="call_api" href={`tel:${r.phone1}`} style={{ marginRight: 5 }}><i className="fa fa-phone font-lg" style={{ color: "#28a745", marginRight: 3 }} /></a> : null}</td>
                      <td><span style={{ color: "#ccc" }}>{meta[r.id]?.attempts ? String(meta[r.id].attempts) : ""}</span></td>
                      <td>{FAILURE_REASONS.find((f) => f.id === r.failure_reason_id)?.name || ""}</td>
                      <td className="shipment_status" style={{ width: "8%" }}>{statusLabel(r.status_code)}</td>
                      <td style={{ direction: "ltr" }}>{r.updated_at ? cairoStamp(r.updated_at) : ""}</td>
                      <td>{meta[r.id] ? String(meta[r.id].attempts) : ""}</td>
                      <td>{statusLabel(r.status_code)}</td>
                      <td style={{ direction: "ltr" }} />
                      <td><Link className="hidden-print" to="/shipping/members">{meta[r.id]?.employee || ""}</Link></td>
                      <td>{meta[r.id]?.lastNote || ""}</td>
                      <td><Link to={`/shipping/${r.waybill}`}><span className="edit" style={{ cursor: "pointer" }}><i className="fa fa-pencil" /></span></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row">
              <div className="col-md-5 col-sm-12"><div className="dataTables_info" id="table_info">Showing 1 to {rows.length} of {rows.length} entries</div></div>
              <div className="col-md-7 col-sm-12" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DelayedPage() {
  const lookups = useShippingLookups();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [branch, setBranch] = useState("");
  const load = async () => {
    setLoading(true);
    let q = (supabase as any).from("shipping_shipments").select("postpone_date, waybill, branch_id, status_code").or("status_code.in.(6,800),postpone_date.not.is.null").limit(1000);
    if (from) q = q.gte("postpone_date", from);
    if (to) q = q.lte("postpone_date", to);
    if (branch) q = q.eq("branch_id", branch);
    const { data } = await q;
    setRows(data || []);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);
  const groups = new Map<string, number>();
  for (const row of rows) {
    const day = row.postpone_date || "بدون تاريخ";
    groups.set(day, (groups.get(day) || 0) + 1);
  }
  const grouped = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <div className="delayed-page">
      <div className="delayed-card">
        <form onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <div className="portlet-body form">
            <div className="delayed-filter-grid">
              <div className="delayed-field">
                <label className="hidden-print">من التاريخ</label>
                <div className="input-group date form_advance_datetime">
                  <ZodexDateInput className="inputs form-control" value={from} onChange={setFrom} />
                  <span className="input-group-btn"><button type="button" className="btn default date-set" onClick={openZodexDatePicker}><i className="fa fa-calendar" /></button></span>
                </div>
              </div>
              <div className="delayed-field">
                <label className="hidden-print">إلي التاريخ</label>
                <div className="input-group date form_advance_datetime">
                  <ZodexDateInput className="inputs form-control" value={to} onChange={setTo} />
                  <span className="input-group-btn"><button type="button" className="btn default date-set" onClick={openZodexDatePicker}><i className="fa fa-calendar" /></button></span>
                </div>
              </div>
              <div className="delayed-field">
                <label className="hidden-print">الفرع</label>
                <div>
                  <select className="inputs form-control filter-multi" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">اختار</option>
                    {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="delayed-actions">
              <button type="submit" className="btn blue delayed-search-btn"><span>بحث</span><i className="fa fa-search" /></button>
            </div>
          </div>
        </form>
      </div>
      <div className="delayed-table-card">
        <table className="table table-bordered table-condensed table-striped table-vertical-center checkboxs js-table-sortable" id="table">
          <thead>
            <tr>
              <th>تاريخ التأجيل</th>
              <th>عدد  كافة الشحنات</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={2}>جاري التحميل…</td></tr>}
            {!loading && grouped.map(([day, count]) => (
              <tr key={day}>
                <td style={{ width: 200, fontWeight: 600 }}>{day}</td>
                <td><Link className="delayed-count-badge" to={`/shipping?q=${encodeURIComponent(day)}`}>{count}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
    void (supabase as any).from("shipping_sheets").select("id, sheet_no, sheet_type, sender_name").order("sheet_no", { ascending: false }).limit(80).then(({ data }: any) => {
      const rows = data || [];
      setSheets(rows.filter((s: any) => !s.sheet_type || ["courier", "pickup", "delivery", "مندوب", "بيك أب"].includes(s.sheet_type)));
    });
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
    <>
      <div className="search no-print">
        <div className="row align-center">
          <form className="col-md-10" id="search_form" onSubmit={(e) => { e.preventDefault(); void show(); }}>
            <input type="hidden" name="filter" />
            <input type="hidden" id="day" name="day" />
            <input type="hidden" name="sheet_type" />
            <div className="row" style={{ marginBottom: 20 }}>
              <div className="col-md-4">
                <label className="col-md-3">المندوب</label>
                <div className="col-md-9" style={{ padding: 0 }}>
                  <select className="col-md-8" id="courier" aria-label="المندوب" value={courier} onChange={(e) => setCourier(e.target.value)}>
                    <option value="">من فضلك  اختار</option>
                    {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="col-md-4">
                <label className="col-md-3">شيت</label>
                <div className="col-md-9" style={{ padding: 0 }}>
                  <select className="col-md-8 sheetSelect" id="sheet" aria-label="شيت" value={sheet} onChange={(e) => setSheet(e.target.value)} style={{ display: courier ? "inline-block" : "none" }}>
                    <option value="">من فضلك  اختار</option>
                    {sheets.map((s) => <option key={s.id} value={s.id}>{s.sheet_no} — {s.sheet_type}{s.sender_name ? ` — ${s.sender_name}` : ""}</option>)}
                  </select>
                </div>
              </div>
              <input className="col-md-2 btn blue search-btn" type="submit" value="" aria-label="بحث" title="بحث" />
            </div>
          </form>
          <div className="courier_info col-md-2" style={{ display: "none", marginRight: -75, textAlign: "center" }} />
        </div>
      </div>
      <div className="balance_info" style={{ display: shown ? "block" : "none" }} />
      <div className="buttons" style={{ display: shown ? "block" : "none" }} />
      <div className="messages" style={{ display: "none" }} />
      <div className="errors" style={{ display: "none" }} />
      <div className="sheet_messages" style={{ display: "none" }} />
      <div className="shipments" style={{ display: shown ? "block" : "none" }}>
        {shown && (
          <table className="table table-bordered table-condensed dataTable table-vertical-center checkboxs js-table-sortable" id="example" style={{ tableLayout: "fixed", width: "100%" }}>
            <thead>
              <tr>
                <th>رقم البوليصة</th>
                <th>المرسل اليه</th>
                <th>حالة الشحنة</th>
                <th>مبلغ التحصيل</th>
                <th>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
                  <td>{r.recipient_name}</td>
                  <td>{statusLabel(r.status_code)}</td>
                  <td>{r.cod}</td>
                  <td>{cairoDay(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export function SheetsPage() {
  const lookups = useShippingLookups();
  const sheetParams = new URLSearchParams(useLocation().search);
  const type = sheetParams.get("type") || "pickup";
  const incomingWaybills = sheetParams.get("waybills") || "";
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [day, setDay] = useState<number | null>(null);
  const [waybill, setWaybill] = useState("");
  const [sender, setSender] = useState("");
  const [courier, setCourier] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sheetNo, setSheetNo] = useState("");
  const [seenType, setSeenType] = useState(type);
  if (seenType !== type) {
    setSeenType(type);
    setLoading(true);
    setRows([]);
  }
  const load = async () => {
    setLoading(true);
    let q = (supabase as any).from("shipping_sheets").select("*").eq("sheet_type", type).order("created_at", { ascending: false });
    if (sender) q = q.eq("sender_name", sender);
    if (courier) q = q.eq("courier_id", courier);
    if (from) q = q.gte("created_at", `${from}T00:00:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59`);
    if (sheetNo) q = q.eq("sheet_no", Number(sheetNo));
    const { data } = await q;
    let list = data || [];
    const billFilter = waybill.trim();
    if (billFilter) {
      const ship = await (supabase as any).from("shipping_shipments").select("id").ilike("waybill", `%${billFilter}%`).limit(20);
      const ids = (ship.data || []).map((r: any) => r.id);
      const items = ids.length ? await (supabase as any).from("shipping_sheet_items").select("sheet_id").in("shipment_id", ids) : { data: [] };
      const sheetIds = new Set((items.data || []).map((r: any) => r.sheet_id));
      list = list.filter((r: any) => sheetIds.has(r.id));
    }
    setRows(list);
    setLoading(false);
  };
  useEffect(() => { void load(); }, [type, incomingWaybills]);
  const shown = rows.filter((r) => !day || new Date(r.created_at).getDate() === day);
  return (
    <>
      {incomingWaybills && <div className="alert alert-info">شحنات محددة للتوجيه: {incomingWaybills}</div>}
      <div className="days days_filter" id="days" style={{ marginTop: 15 }}>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
          <a key={n} href="#/" className={n === day ? "active" : n === new Date().getDate() ? "active_current" : ""} onClick={(e) => { e.preventDefault(); setDay((prev) => prev === n ? null : n); }}>{n}</a>
        ))}
      </div>
      <div className="search">
        <h1>أدوات البحث</h1>
        <form id="search_form" onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <input type="hidden" name="filter" />
          <input type="hidden" id="day" name="day" value={day ?? ""} />
          <input type="hidden" name="sheet_type" value={type} />
          <div className="row" style={{ marginBottom: 20 }}>
            <div className="col-md-4">
              <label className="col-md-3">رقم البوليصة</label>
              <div className="col-md-9" style={{ padding: 0 }}>
                <input className="inputs form-control" id="waybill" style={{ borderRadius: 25 }} value={waybill} onChange={(e) => setWaybill(e.target.value)} />
              </div>
            </div>
            <div className="col-md-4">
              <label className="col-md-3">الراسل</label>
              <div className="col-md-9" style={{ padding: 0 }}>
                <select className="col-md-8" id="shipper" aria-label="الراسل" value={sender} onChange={(e) => setSender(e.target.value)}>
                  <option value="">اختار</option>
                  {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="col-md-4">
              <label className="col-md-3">المندوب</label>
              <div className="col-md-9" style={{ padding: 0 }}>
                <select className="col-md-8" id="courier" aria-label="المندوب" value={courier} onChange={(e) => setCourier(e.target.value)}>
                  <option value="">اختار</option>
                  {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="row">
            <div className="col-md-4 filter-search mb-4">
              <label className="col-md-3">من</label>
              <div className="col-md-9 input-group date form_advance_datetime">
                <ZodexDateInput className="inputs form-control" id="date_from" value={from} onChange={setFrom} />
                <span className="input-group-btn"><button type="button" className="btn date-set" onClick={openZodexDatePicker}><i className="fa fa-calendar" /></button></span>
              </div>
            </div>
            <div className="col-md-4 filter-search mb-4">
              <label className="col-md-3">إلي</label>
              <div className="col-md-9 input-group date form_advance_datetime">
                <ZodexDateInput className="inputs form-control" id="date_to" value={to} onChange={setTo} />
                <span className="input-group-btn"><button type="button" className="btn date-set" onClick={openZodexDatePicker}><i className="fa fa-calendar" /></button></span>
              </div>
            </div>
            <div className="col-md-4 mb-4">
              <label className="col-md-3">رقم الشيت</label>
              <div className="col-md-9" style={{ padding: 0 }}>
                <input className="inputs form-control" id="sheet_num" style={{ borderRadius: 25 }} type="number" value={sheetNo} onChange={(e) => setSheetNo(e.target.value)} />
              </div>
            </div>
          </div>
          <div className="row">
            <div className="col-md-12">
              <button className="btn blue pull-right search-btn sheets-search-btn ms-0 mt-0" type="submit" aria-label="بحث" title="بحث"><i className="fa fa-search" aria-hidden="true" /> بحث</button>
            </div>
          </div>
          <div style={{ display: "flex" }}><ul className="filters" /></div>
        </form>
      </div>
      <div className="icons sheet-icon-actions">
        <Link to="/shipping/sheets/new" title="اضافة شيت" aria-label="اضافة شيت"><i className="fa fa-plus-square" aria-hidden="true" /></Link>
        <Link className="is-excel" to="/shipping/print/sheets" title="تصدير" aria-label="تصدير"><i className="fa fa-file-excel" aria-hidden="true" /></Link>
      </div>
      <div className="messages" style={{ display: "none" }} />
      <div className="row" style={{ marginTop: 20, marginBottom: 10 }}>
        <div className="col-md-12 table-scroll">
          <table className="table table-bordered table-condensed" id="sheet_table">
            <thead>
              <tr>
                <th>رقم الشيت</th>
                <th>الراسل</th>
                <th>الحالة</th>
                <th>طباعة</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.sheet_no}</td>
                  <td>{r.sender_name || "—"}</td>
                  <td>{r.status}</td>
                  <td><Link to={`/shipping/print/dispatch/${r.id}`}>طباعة الشيت</Link></td>
                </tr>
              ))}
              {loading && <tr><td colSpan={4}>جاري التحميل…</td></tr>}
              {!loading && !shown.length && <tr><td colSpan={4}>لا توجد شيتات مطابقة.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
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
    <>
      <div className="row"><div id="success">{msg}</div></div>
      <form id="sheet_form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input type="hidden" name="store_sheet" />
        <input type="hidden" id="shipments_input" name="shipments" />
        <div className="row">
          <input type="hidden" id="sheet_type" name="sheet_type" value="pickup" />
          <div className="col-md-4">
            <label className="col-md-4">المندوب</label>
            <div className="col-md-8" style={{ padding: 0 }}>
              <select className="col-md-8" id="courier" value={courier} onChange={(e) => setCourier(e.target.value)}>
                <option value="">اختار</option>
                {lookups.couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="col-md-4" id="shipper_name">
            <label className="col-md-4">الراسل</label>
            <div className="col-md-8" style={{ padding: 0 }}>
              <select className="col-md-8" id="shipper_id" value={sender} onChange={(e) => setSender(e.target.value)}>
                <option value="">اختار</option>
                {lookups.senders.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <input type="hidden" id="sheet_status_select" name="status_id" />
        </div>
        <div className="row">
          <div className="col-md-4" style={{ marginTop: 20 }}>
            <div className="col-md-12" style={{ padding: 0 }}>
              <label className="col-md-3" style={{ marginTop: 10, fontSize: 16, width: "31%" }}>
                رقم البوليصة
                <input id="waybills" type="checkbox" checked={mode === "waybill"} onChange={() => setMode("waybill")} />
              </label>
              <label className="col-md-3" style={{ marginTop: 10, fontSize: 16, width: "31%" }}>
                رقم الطلب
                <input id="orders" type="checkbox" checked={mode === "order"} onChange={() => setMode("order")} />
              </label>
              <label className="col-md-3" style={{ marginTop: 10, fontSize: 16, width: "31%" }}>
                كود العميل
                <input id="clients" type="checkbox" checked={mode === "client"} onChange={() => setMode("client")} />
              </label>
              <textarea className="col-md-12" id="shipments" style={{ height: 150 }} value={waybills} onChange={(e) => setWaybills(e.target.value)} onBlur={() => void find()} />
              <label className="col-md-6" style={{ marginTop: 10, fontSize: 16 }}>
                رقم الهاتف
                <input id="search_field" type="checkbox" checked={mode === "phone"} onChange={() => setMode("phone")} />
              </label>
            </div>
          </div>
          <div className="col-md-8" style={{ marginTop: 25 }}>
            <label className="col-md-6" style={{ fontSize: 20, fontWeight: 600 }}>عدد الشحنات: <span id="shipments_count">{rows.length}</span></label>
            <table className="table table-bordered table-condensed dataTable table-vertical-center checkboxs js-table-sortable" id="example" style={{ background: "#fff" }}>
              <thead style={{ backgroundColor: "white" }}>
                <tr>
                  <th>رقم البوليصة</th>
                  <th>رقم الطلب</th>
                  <th>الراسل</th>
                  <th>المرسل اليه</th>
                  <th>المنطقة</th>
                  <th>حالة الشحنة</th>
                  <th>مبلغ التحصيل</th>
                  <th>حذف</th>
                </tr>
              </thead>
              <tbody id="table_body">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.waybill}</td>
                    <td>{r.order_id || ""}</td>
                    <td>{r.sender_name || "نعام العاصمة"}</td>
                    <td>{r.recipient_name}</td>
                    <td />
                    <td>{statusLabel(r.status_code)}</td>
                    <td>{r.cod}</td>
                    <td><button type="button" onClick={() => setRows((prev) => prev.filter((row) => row.id !== r.id))}>حذف</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="row">
          <div className="col-md-12">
            <input className="btn blue pull-left col-md-3 add-btn" style={{ width: 26, height: 34, marginTop: 18, borderRadius: 33, padding: 0 }} type="submit" value="" aria-label="اضافة" title="اضافة" />
          </div>
        </div>
      </form>
    </>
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
  void openBranch; void openScan; void setOpenBranch; void setOpenScan;
  const scanned = parseWaybillList(text).length;
  return (
    <div className="search no-print">
      <form id="compare_form" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <input type="hidden" id="shipments" name="shipments" value={text} />
        <div className="row" style={{ paddingBottom: 8 }}>
          <div className="col-md-4 col-sm-12">
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 700, marginBottom: 8, fontSize: 14, color: "#2c3e50" }}>
                <i className="fa fa-building text-primary" style={{ marginLeft: 5 }} />
                فرع:
              </label>
              <select className="col-md-12" id="storeSelect" value={branch} onChange={(e) => setBranch(e.target.value)}>
                <option value="">اختار فرع</option>
                {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary btn-block compare" style={{ padding: "10px 18px", fontSize: 15, fontWeight: 700, borderRadius: 6 }}>
                <i className="fa fa-barcode" style={{ marginLeft: 6 }} />
                بدء مطابقة الشحنات
              </button>
              <div style={{ marginTop: 7, fontSize: 12, color: "#888", textAlign: "center" }}>
                <i className="fa fa-info-circle" /> اختر الفرع وامسح البوالص ثم اضغط مطابقة
              </div>
            </div>
          </div>
          <div className="col-md-8 col-sm-12">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontWeight: 700, marginBottom: 8, fontSize: 14, color: "#2c3e50", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <ScanBarcode width={22} height={22} aria-label="عمل سكان بالباركود" />
                  <span>سكان ارقام البوالص الموجودة فعلياً في الفرع:</span>
                </span>
                <span className="badge" id="scanned_badge" style={{ backgroundColor: "#3598dc", fontSize: 12, fontWeight: 600 }}>
                  <span id="scanned_count">{scanned}</span> بوليصة مدخلة
                </span>
              </label>
              <textarea className="form-control" id="shipments_scan" name="shipments_waybills" style={{ width: "100%", height: 120, border: "2px dashed #3598dc", borderRadius: 8 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="ضع المؤشر هنا وقم بمسح البوالص بالباركود مباشرة (كل بوليصة في سطر)..." />
              <small className="text-muted" style={{ display: "block", marginTop: 6, color: "#777", fontSize: 12 }}>* قم بمسح بوالص الشحن باستخدام جهاز قارئ الباركود، وسيتم إدراج كل بوليصة تلقائيا</small>
              {msg && <div>{msg}</div>}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export function HomePage() {
  return (
    <>
      <div className="row">
        <div className="col-md-12">
          <div className="index_btns">
            <div className="index_btns-group">
              <Link className="ship-home-btn" to="/shipping/courier"><i className="fa-solid fa-motorcycle" /><span>تطبيق المندوب</span></Link>
              <Link className="ship-home-btn" to="/shipping/seller-app"><i className="fa-solid fa-store" /><span>تطبيق البائع</span></Link>
              <a className="ship-home-btn is-excel" href="#/" onClick={(e) => { e.preventDefault(); downloadZodexExcelTemplate(); }}><i className="fa-solid fa-file-excel" /><span>تنزيل فورم الاكسيل</span></a>
            </div>
            <div className="index_btns-group">
              <Link className="ship-home-btn is-primary" to="/shipping/new"><i className="fa-solid fa-plus" /><span>اضف طلب</span></Link>
              <Link className="ship-home-btn" to="/shipping/complaints"><i className="fa-solid fa-triangle-exclamation" /><span>اضافة شكوى</span></Link>
              <Link className="ship-home-btn" to="/shipping/terms"><i className="fa-solid fa-file-contract" /><span>الشروط والأحكام</span></Link>
            </div>
          </div>
        </div>
      </div>
      <div className="row">
        <div className="col-md-4 col-sm-6 col-xs-12 mt-2">
          <Link className="ship-stat-hero" to="/shipping/dashboard">
            <div className="ship-stat-hero-top">
              <h3 className="ship-stat-hero-title">الإحصائيات</h3>
              <span className="ship-stat-hero-icon"><i className="fa-solid fa-chart-line" /></span>
            </div>
            <div className="ship-stat-hero-foot">
              <span>الذهاب للإحصائيات</span>
              <ArrowLeft {...ACTION_ICON} className="ship-stat-hero-arrow" />
            </div>
          </Link>
        </div>
      </div>
    </>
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
  const { user, profile } = useAuth();
  if (!canSeeShippingAi(user?.email, profile?.full_name, user?.id)) {
    return (
      <div className="zx-card">
        <h2>{title}</h2>
        <p>هذه الشاشة غير متاحة لحسابك.</p>
      </div>
    );
  }
  return (
    <div className="zx-card">
      <h2>{title}</h2>
      <p>هذه الشاشة غير مفعّلة: نموذج الذكاء الاصطناعي غير مربوط حالياً، لذلك لا يمكن إنشاء شحنات أو مطابقة مناطق منه.</p>
      <button type="button" className="btn blue" disabled>غير متاح حالياً</button>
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
      <table className="table table-striped table-bordered table-condensed">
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
      <table className="table table-striped table-bordered table-condensed">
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
