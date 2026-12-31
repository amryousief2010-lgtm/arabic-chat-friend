import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { openPrintWindow, escapeHtml, fmtNum } from "@/lib/printPdf";
import { resolveCommission } from "@/lib/shipping/commissions";
import {
  ACCOUNTANT_REVIEW_FLAGS, collectionLine, FIN_OP_TYPES, paymentMethodForType,
  supplyLine, supplyReportTotals,
} from "@/lib/shipping/accounts";
import { returnCostAllowed, statusLabel } from "@/lib/shipping/statusModel";
import { openZodexDatePicker, ZodexDateInput } from "@/components/shipping/ZodexDateInput";
import { useAuth } from "@/hooks/useAuth";

function canWriteShippingAccounts(roles: readonly string[] | null | undefined) {
  return !!roles?.some((role) => ["accountant", "shipping_ops_manager", "general_manager", "executive_manager"].includes(role));
}

function money(n: number | null | undefined) {
  return Number(n || 0).toLocaleString("en-US");
}

function when(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { timeZone: "Africa/Cairo" });
}

export function FinOpsPage() {
  const { roles } = useAuth();
  const canWrite = canWriteShippingAccounts(roles);
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ op_type: "كاش", amount: "", from_name: "", to_name: "", waybill: "", notes: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).from("shipping_fin_ops").select("id, op_type, amount, from_name, to_name, waybill, notes, confirmed, created_at, payment_method, reverse_of, blank_source").order("created_at", { ascending: false }).limit(300);
    if (error) setMsg(error.message);
    setRows(data || []);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    const method = paymentMethodForType(form.op_type);
    const { error } = await (supabase as any).from("shipping_fin_ops").insert({
      op_type: form.op_type, payment_method: method, amount: Number(form.amount) || 0,
      from_name: form.from_name || null, to_name: form.to_name || null,
      waybill: form.waybill || null, notes: form.notes || null, confirmed: false,
    });
    if (error) { setMsg(error.message); return; }
    setMsg(null);
    void load();
  };
  const reverse = async (id: string) => {
    const { error } = await (supabase as any).rpc("shipping_reverse_fin_op", { p_op_id: id, p_note: "قيد عكسي" });
    if (error) setMsg(error.message);
    void load();
  };
  return (
    <div className="space-y-3">
      {canWrite && <Card>
        <CardHeader><CardTitle>اضافة عملية مالية</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2">
          <select className="border rounded h-10 px-2" value={form.op_type} onChange={(e) => setForm({ ...form, op_type: e.target.value })}>
            {FIN_OP_TYPES.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          </select>
          <Input placeholder="القيمة" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <Input placeholder="من" value={form.from_name} onChange={(e) => setForm({ ...form, from_name: e.target.value })} />
          <Input placeholder="إلى" value={form.to_name} onChange={(e) => setForm({ ...form, to_name: e.target.value })} />
          <Input placeholder="البوليصة" value={form.waybill} onChange={(e) => setForm({ ...form, waybill: e.target.value })} />
          <Input placeholder="ملاحظات" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <p className="text-xs text-muted-foreground sm:col-span-2">طريقة الدفع تتبع نوع العملية. التصحيح بقيد عكسي فقط، بلا حذف.</p>
          {canWrite && <Button onClick={() => void save()}>حفظ</Button>}
          {msg && <div className="text-sm text-destructive">{msg}</div>}
        </CardContent>
      </Card>}
      <Card>
        <CardHeader><CardTitle>كافة العمليات المالية</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {loading && <p>جاري التحميل…</p>}
          {!loading && <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["التاريخ", "النوع", "من", "إلى", "القيمة", "البوليصة", "المصدر", "تأكيد", ""].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2 whitespace-nowrap">{when(r.created_at)}</td>
                  <td className="p-2">{r.op_type}{r.reverse_of ? " — عكسي" : ""}</td>
                  <td className="p-2">{r.from_name || "—"}</td>
                  <td className="p-2">{r.to_name || "—"}</td>
                  <td className="p-2">{money(r.amount)}</td>
                  <td className="p-2 font-mono">{r.waybill || "—"}</td>
                  <td className="p-2">{r.blank_source ? "بلا مصدر" : "ظاهر"}</td>
                  <td className="p-2">{r.confirmed ? "نعم" : "لا"}</td>
                  <td className="p-2">{canWrite && !r.reverse_of && <Button size="sm" variant="outline" onClick={() => void reverse(r.id)}>قيد عكسي</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>}
        </CardContent>
      </Card>
    </div>
  );
}

export function SafesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const load = () => (supabase as any).from("shipping_safes").select("*").order("kind").then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const transfer = async () => {
    if (!from || !to || !amount) return;
    const { data: op } = await (supabase as any).from("shipping_fin_ops").insert({
      op_type: "كاش", payment_method: "كاش", amount: Number(amount),
      from_name: rows.find((r) => r.id === from)?.display_name, to_name: rows.find((r) => r.id === to)?.display_name,
      notes: "تحويل بين الخزن", confirmed: true,
    }).select("id").maybeSingle();
    await (supabase as any).from("shipping_safe_transfers").insert({
      from_safe_id: from, to_safe_id: to, amount: Number(amount), fin_op_id: op?.id, notes: "تسديد",
    });
    setAmount("");
    void load();
  };
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader><CardTitle>خزن الأعضاء والمديرين والمناديب</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["العضو", "النوع", "الفرع", "الرصيد", "السلف", "العمولات"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.display_name}</td>
                  <td className="p-2">{r.kind}</td>
                  <td className="p-2">{r.branch_name || "—"}</td>
                  <td className="p-2">{money(r.imported_balance)}</td>
                  <td className="p-2">{money(r.imported_advances)}</td>
                  <td className="p-2">{money(r.imported_commissions)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>تسديد / تحويل بين الخزن</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">من</option>{rows.map((r) => <option key={r.id} value={r.id}>{r.display_name}</option>)}</select>
          <select className="border rounded h-10 px-2" value={to} onChange={(e) => setTo(e.target.value)}><option value="">إلى</option>{rows.map((r) => <option key={r.id} value={r.id}>{r.display_name}</option>)}</select>
          <Input className="max-w-[140px]" placeholder="القيمة" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Button onClick={() => void transfer()}>تسديد</Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function CollectionReportsPage() {
  const { roles } = useAuth();
  const canWrite = canWriteShippingAccounts(roles);
  const [reports, setReports] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    const r = await (supabase as any).from("shipping_collection_reports").select("*").order("created_at", { ascending: false }).limit(200);
    const c = await (supabase as any).from("shipping_cod_collections").select("*, shipping_shipments(waybill, status_code, shipping_fee, courier_id)").eq("settled", false).limit(300);
    setReports(r.data || []);
    setPending(c.data || []);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const build = async () => {
    if (!pending.length) return;
    const courierId = pending[0].courier_id;
    const mine = pending.filter((p) => p.courier_id === courierId);
    let cod = 0; let commission = 0; let shipping = 0;
    const items = mine.map((p) => {
      const status = p.shipping_shipments?.status_code || 5;
      const split = resolveCommission({ statusCode: status });
      const line = collectionLine(Number(p.amount) || 0, split.courier, Number(p.shipping_shipments?.shipping_fee) || 0);
      cod += line.cod; commission += line.commission; shipping += line.shipping;
      return { waybill: p.shipping_shipments?.waybill || p.shipment_id, shipment_id: p.shipment_id, cod: line.cod, shipping: line.shipping, commission: line.commission };
    });
    const { data: report } = await (supabase as any).from("shipping_collection_reports").insert({
      courier_id: courierId, total_cod: cod, total_shipping: shipping, total_commission: commission, notes: "تحصيل من عهدة المرحلة 2",
    }).select("*").maybeSingle();
    if (!report) return;
    for (const item of items) {
      await (supabase as any).from("shipping_collection_items").insert({ report_id: report.id, ...item });
    }
    for (const p of mine) {
      await (supabase as any).from("shipping_cod_collections").update({ settled: true }).eq("id", p.id);
    }
    void load();
  };
  if (loading) return <div className="p-6">جاري التحميل…</div>;
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader><CardTitle>تقارير التحصيل</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="flex gap-2 items-center">
            <Badge>{pending.length} تحصيل غير مسوّى</Badge>
            {canWrite && <Button onClick={() => void build()}>انشاء تقرير تحصيل</Button>}
          </div>
          {reports.map((r) => (
            <div key={r.id} className="border rounded p-2 text-sm flex justify-between gap-2">
              <span>{r.zodex_report_no || "محلي"} — {r.courier_name || "مندوب"} — {money(r.total_cod)} — عمولة {money(r.total_commission)}</span>
              <Link className="text-primary underline" to={`/shipping/accounts/collections/${r.id}`}>عرض / طباعة</Link>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function CollectionReportDetailPage() {
  const { id = "" } = useParams();
  const [report, setReport] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const r = await (supabase as any).from("shipping_collection_reports").select("*").eq("id", id).maybeSingle();
      const i = await (supabase as any).from("shipping_collection_items").select("*").eq("report_id", id);
      setReport(r.data);
      setItems(i.data || []);
    })();
  }, [id]);
  const print = () => {
    const rows = items.map((r) => `<tr><td>${escapeHtml(r.waybill)}</td><td>${fmtNum(r.cod)}</td><td>${fmtNum(r.shipping)}</td><td>${fmtNum(r.commission)}</td></tr>`).join("");
    openPrintWindow("تقرير تحصيل", `<header><h1>تقرير التحصيل</h1><div class="meta">${escapeHtml(report?.courier_name || "")}<br>الإجمالي ${fmtNum(report?.total_cod)}</div></header><table><thead><tr><th>البوليصة</th><th>التحصيل</th><th>الشحن</th><th>العمولة</th></tr></thead><tbody>${rows}</tbody></table>`);
  };
  if (!report) return <div className="p-6">التقرير غير موجود</div>;
  return (
    <Card>
      <CardHeader><CardTitle>تقرير تحصيل {report.zodex_report_no || ""}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <Button onClick={print}>طباعة</Button>
        <div className="text-sm">المندوب: {report.courier_name || "—"} — الإجمالي {money(report.total_cod)} — العمولة {money(report.total_commission)} — الشحن {money(report.total_shipping)}</div>
        {items.map((r) => <div key={r.waybill} className="text-sm border-t py-1">{r.waybill} — تحصيل {money(r.cod)} — عمولة {money(r.commission)}</div>)}
      </CardContent>
    </Card>
  );
}

export function SupplyReportsPage() {
  const { roles } = useAuth();
  const canWrite = canWriteShippingAccounts(roles);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => (supabase as any).from("shipping_supply_reports").select("*").order("created_at", { ascending: false }).limit(400).then(({ data }: any) => {
    setReports(data || []);
    setLoading(false);
  });
  useEffect(() => { void load(); }, []);
  const build = async () => {
    const { data: ships } = await (supabase as any).from("shipping_shipments").select("*").in("status_code", [5, 8, 18]).limit(500);
    const lines = (ships || []).map((s: any) => {
      const line = supplyLine({
        cod: Number(s.cod) || 0,
        shipping: Number(s.shipping_fee) || 0,
        statusCode: s.status_code,
        returnFee: returnCostAllowed(s.status_code) ? s.return_fee : 0,
      });
      return { waybill: s.waybill, shipment_id: s.id, cod: line.cod, shipping: line.shipping, return_cost: line.returnCost, net: line.net };
    });
    const totals = supplyReportTotals(lines.map((l: any) => ({ cod: l.cod, shipping: l.shipping, returnCost: l.return_cost })));
    const { data: report } = await (supabase as any).from("shipping_supply_reports").insert({
      header_amount: totals.headerGross, row_cod: totals.cod, row_shipping: totals.shipping, row_net: totals.net,
      notes: "تسليم لا يعني استلام النقد", cash_received: false,
    }).select("*").maybeSingle();
    if (!report) return;
    for (const line of lines) await (supabase as any).from("shipping_supply_items").insert({ report_id: report.id, ...line });
    void load();
  };
  if (loading) return <div className="p-6">جاري التحميل…</div>;
  return (
    <Card>
      <CardHeader><CardTitle>تقارير التوريد للراسل</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">التسليم لا يعني استلام النقد. تكلفة المرتجع تُسجل فقط بعد تقفيل المرتجع. صافي التقرير من مجموع الصفوف وليس من رأس الصفحة.</p>
        {canWrite && <Button onClick={() => void build()}>انشاء تقرير توريد</Button>}
        {reports.map((r) => (
          <div key={r.id} className="border rounded p-2 text-sm flex justify-between gap-2">
            <span>تقرير {r.zodex_report_no || "محلي"} — رأس {money(r.header_amount)} — صافي الصفوف {money(r.row_net)} — {r.cash_received ? "نقد مستلم" : "لم يُستلم النقد"}</span>
            <Link className="text-primary underline" to={`/shipping/accounts/supply/${r.id}`}>عرض / طباعة</Link>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function SupplyReportDetailPage() {
  const { id = "" } = useParams();
  const [report, setReport] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const r = await (supabase as any).from("shipping_supply_reports").select("*").eq("id", id).maybeSingle();
      const i = await (supabase as any).from("shipping_supply_items").select("*").eq("report_id", id);
      setReport(r.data);
      setItems(i.data || []);
    })();
  }, [id]);
  const totals = supplyReportTotals(items.map((r) => ({ cod: Number(r.cod) || 0, shipping: Number(r.shipping) || 0, returnCost: Number(r.return_cost) || 0 })));
  const print = (accountant: boolean) => {
    const rows = items.map((r) => `<tr${Number(r.cod) === 0 ? ' style="background:#a5f3fc"' : ""}><td>${escapeHtml(r.waybill)}</td><td>${fmtNum(r.cod)}</td><td>${fmtNum(r.shipping)}</td><td>${fmtNum(r.return_cost)}</td><td>${fmtNum(r.net)}</td></tr>`).join("");
    const title = accountant ? "كشف أوردرات التسوية — محمد شعلة" : "تقرير التوريد";
    openPrintWindow(title, `<header><h1>${title}</h1><div class="meta">تقرير ${escapeHtml(report?.zodex_report_no || "")}<br>مجموع التحصيل ${fmtNum(totals.cod)}<br>الرسوم ${fmtNum(totals.shipping)}<br>الصافي ${fmtNum(totals.net)}<br>رأس الصفحة كان يعرض ${fmtNum(report?.header_amount)} ولا يُعتمد</div></header><table><thead><tr><th>البوليصة</th><th>التحصيل</th><th>الشحن</th><th>مرتجع</th><th>الصافي</th></tr></thead><tbody>${rows}</tbody></table><p>التسليم لا يعني أن النقد وصل.</p>`, "@page { size: A4 landscape; }");
  };
  if (!report) return <div className="p-6">التقرير غير موجود</div>;
  return (
    <Card>
      <CardHeader><CardTitle>تقرير توريد {report.zodex_report_no || ""}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex gap-2">
          <Button onClick={() => print(false)}>طباعة زودكس</Button>
          <Button variant="outline" onClick={() => print(true)}>PDF المحاسب محمد شعلة</Button>
        </div>
        <div className="text-sm">مجموع التحصيل {money(totals.cod || report.row_cod)} — الرسوم {money(totals.shipping || report.row_shipping)} — الصافي {money(totals.net || report.row_net)}</div>
        <div className="text-xs text-muted-foreground">رأس التقرير {money(report.header_amount)} قد يعرض الإجمالي وليس الصافي. مثال 1242: تحصيل 189,180.</div>
        {items.map((r) => <div key={r.waybill} className={`text-sm border-t py-1 ${Number(r.cod) === 0 ? "bg-cyan-100" : ""}`}>{r.waybill} — {statusLabel(5)} — صافي {money(r.net)}</div>)}
      </CardContent>
    </Card>
  );
}

export function ExpensesPage() {
  const pageSize = 50;
  const [rows, setRows] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [form, setForm] = useState({ op_type: "مصروفات اخرى", amount: "", notes: "", expense_branch: "فرع المهندسين" });
  const load = async (nextPage = page) => {
    const listed = await (supabase as any).rpc("shipping_list_expenses", { p_limit: pageSize, p_offset: nextPage * pageSize });
    const types = await (supabase as any).from("shipping_expense_categories").select("*");
    setCats(types.data || []);
    setRows(listed.data?.rows || []);
    setTotal(Number(listed.data?.total) || 0);
  };
  useEffect(() => { void load(page); }, [page]);
  const save = async () => {
    await (supabase as any).from("shipping_fin_ops").insert({
      op_type: form.op_type, amount: Number(form.amount) || 0, notes: form.notes, expense_branch: form.expense_branch, source_dataset: "expenses",
    });
    setPage(0);
    void load(0);
  };
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <Card>
      <CardHeader><CardTitle>المصروفات</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={form.op_type} onChange={(e) => setForm({ ...form, op_type: e.target.value })}>
            {cats.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <Input className="max-w-[140px]" placeholder="القيمة" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <Input placeholder="ملاحظات" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <Button onClick={() => void save()}>اضافة مصروف</Button>
        </div>
        <div className="text-sm text-muted-foreground">{total} مصروف — صفحة {page + 1} من {pages}</div>
        {rows.map((r) => <div key={r.id} className="text-sm border-t py-1">{when(r.created_at)} — {r.op_type} — {money(r.amount)} — {r.expense_branch || "—"} — {r.notes || ""}</div>)}
        <div className="flex gap-2">
          <Button variant="outline" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>السابق</Button>
          <Button variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>التالي</Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function CashReportPage() {
  const [report, setReport] = useState<any>(null);
  const [safes, setSafes] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [branch, setBranch] = useState("");
  const [to, setTo] = useState("");
  const [shown, setShown] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    const [{ data: cash }, { data: safeRows }, { data: branchRows }] = await Promise.all([
      (supabase as any).rpc("shipping_cash_report"),
      (supabase as any).from("shipping_safes").select("id, display_name, imported_balance, imported_advances, branch_name").order("display_name"),
      (supabase as any).from("shipping_branches").select("id, name").order("name"),
    ]);
    setReport(cash || null);
    setSafes(safeRows || []);
    setBranches(branchRows || []);
    const branchName = (branchRows || []).find((b: any) => b.id === branch)?.name;
    setShown((safeRows || []).filter((s: any) => !branchName || s.branch_name === branchName || !s.branch_name));
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);
  const revenue = Number(report?.revenue) || 0;
  const expenses = Number(report?.expenses) || 0;
  const net = Number(report?.net_profit) || 0;
  const history = report?.history_source === "zodex_cash_report";
  const safeTotal = shown.reduce((s, r) => s + (Number(r.imported_balance) || 0), 0);
  const exportExcel = () => {
    const lines = ["عضو إدارة,الرصيد,السلف", ...shown.map((s) => `${s.display_name},${s.imported_balance ?? ""},${s.imported_advances ?? ""}`), `الإجمالي,${safeTotal},`, `ايراد,${revenue},`, `مصروفات,${expenses},`, `صافي,${net},`];
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "cash-report.csv"; a.click();
    URL.revokeObjectURL(url);
  };
  if (loading) return <div className="p-6">جاري التحميل…</div>;
  return (
    <>
      <div className="row" style={{ margin: 0 }}><div className="error_message" /></div>
      <div className="portlet-body" style={{ paddingTop: 0 }}>
        <div className="clearfix">
          <div className="cash-report-wrapper hidden-print" id="Filter_section">
            <div className="report-header-toolbar">
              <h3 className="report-header-title"><i className="fa fa-filter" /><span>خيارات وتصفية التقرير</span></h3>
            </div>
            <form id="cash_report_form" onSubmit={(e) => { e.preventDefault(); void load(); }}>
              <input type="hidden" name="type" />
              <div className="filter-fields-row">
                <div className="filter-field-group filter-search">
                  <label>فرع</label>
                  <select className="inputs" id="store" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">اختار فرع</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div className="filter-field-group filter-search" style={{ zIndex: 1 }}>
                  <label>إلي التاريخ</label>
                  <div className="input-group date form_datetime custom-date-group">
                    <ZodexDateInput className="inputs form-control" id="to" value={to} onChange={setTo} />
                    <span className="input-group-btn"><button type="button" className="btn default date-set" onClick={openZodexDatePicker}><i className="fa fa-calendar" /></button></span>
                  </div>
                </div>
                <div className="filter-actions-group">
                  <button type="submit" className="btnSubmit btn-modern-primary"><i className="fa fa-search" /><span>بحث</span></button>
                  <button type="button" className="btn-modern-export" onClick={exportExcel}><i className="fa fa-file-excel-o" /><span>تحويل للأكسيل</span></button>
                  <span className="load-msg" style={{ display: "inline-flex", alignItems: "center", gap: 6 }} />
                </div>
              </div>
            </form>
          </div>
          <div className="cash-report-wrapper">
            <div className="report-header-toolbar">
              <h3 className="report-header-title"><i className="fa fa-users" /><span>اجمالي الارصدة مع اعضاء الادارة</span></h3>
            </div>
            <div className="report-total-banner">
              <div className="report-total-item">
                <div className="report-total-label"><i className="fa fa-calculator" /><span>اجمالي الارصدة مع اعضاء الادارة:</span></div>
                <div className="report-total-badge"><i className="fa fa-money" style={{ fontSize: 16, opacity: 0.95 }} /><span>{money(safeTotal)}</span><small>EGP</small></div>
              </div>
            </div>
            <div className="table-scroll">
              <table className="table modern-status-table js-table-sortable">
                <thead>
                  <tr>
                    <th style={{ textAlign: "start", paddingInlineStart: 24 }}>عضو إدارة</th>
                    <th style={{ width: 170, textAlign: "center" }}>الرصيد</th>
                    <th style={{ width: 170, textAlign: "center" }}>السلف</th>
                    <th style={{ width: 200, textAlign: "center" }}>حسابات الموظف</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.id}>
                      <td style={{ textAlign: "start", paddingInlineStart: 24 }}><div className="user-name-cell">{s.display_name}</div></td>
                      <td style={{ textAlign: "center" }}><span className="cash-pill">{s.imported_balance ?? "—"}</span></td>
                      <td style={{ textAlign: "center" }}><span className="cash-pill">{s.imported_advances ?? "—"}</span></td>
                      <td style={{ textAlign: "center" }}><Link className="btn-account-link" to="/shipping/accounts">عرض حسابات العضو</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sr-only">الإيراد {money(revenue)} المصروفات {money(expenses)} الصافي {money(net)} {history ? "zodex" : "coc"}</div>
          </div>
        </div>
      </div>
    </>
  );
}

export function CashProfitPage() {
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void (supabase as any).rpc("shipping_cash_report").then(({ data, error: err }: any) => {
      if (err) setError(err.message);
      else setReport(data || {});
    });
  }, []);
  if (error) return <div className="p-6">{error}</div>;
  if (!report) return <div className="p-6">جاري التحميل…</div>;
  return (
    <Card>
      <CardHeader><CardTitle>تقرير الكاش و الارباح و الخسائر</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div>الإيراد: {money(report.revenue)}</div>
        <div>المصروفات: {money(report.expenses)}</div>
        <div>صافي الربح: {money(report.net_profit)}</div>
      </CardContent>
    </Card>
  );
}

export function BranchCostsPage() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void (supabase as any).rpc("shipping_report_snapshot", { p_report: "branch-cost-ops" }).then(({ data, error: err }: any) => {
      if (err) setError(err.message);
      else setRows(Array.isArray(data) ? data : []);
    });
  }, []);
  if (error) return <div className="p-6">{error}</div>;
  if (!rows) return <div className="p-6">جاري التحميل…</div>;
  return (
    <Card>
      <CardHeader><CardTitle>تكاليف الفروع</CardTitle></CardHeader>
      <CardContent>
        {rows.map((r) => <div key={r["الفرع"]} className="text-sm border-t py-1">{r["الفرع"]}: {money(r["القيمة"])}</div>)}
      </CardContent>
    </Card>
  );
}

export function FinReviewPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_fin_review").select("*").then(({ data }: any) => setRows(data || []));
  }, []);
  const shown = rows.length ? rows : ACCOUNTANT_REVIEW_FLAGS.map((f) => ({ flag: f.flag, label: f.label, amount: f.count, detail: "بانتظار الاستيراد" }));
  return (
    <Card>
      <CardHeader><CardTitle>مراجعة المحاسب محمد شعلة</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">الفروق ظاهرة كما هي. لا يتم تصحيحها تلقائيًا.</p>
        {shown.map((r) => (
          <div key={r.flag} className="border rounded p-2 text-sm">
            <div className="font-medium">{r.label}</div>
            <div>{r.detail}</div>
            <div>القيمة الظاهرة: {r.amount == null ? "—" : money(r.amount)}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function AccountsImportPage() {
  const [msg, setMsg] = useState("الاستيراد يتم بدالة service_role من جداول التجهيز، مع الإبقاء على أرقام زودكس.");
  return (
    <Card>
      <CardHeader><CardTitle>استيراد الحسابات</CardTitle></CardHeader>
      <CardContent className="text-sm space-y-2">
        <p>{msg}</p>
        <p>المجموعات: fin_ops_from_215، fin_ops_to_215، supply_reports_215، collection_reports_all، courier_balances، manager_balances، expenses، cash_totals.</p>
        <Button variant="outline" onClick={() => setMsg("شغّل shipping_import_accounts_from_staging على التجربة بعد تطبيق الهجرة. الشاشة لا تعدّل الفروق.")}>تعليمات التشغيل</Button>
      </CardContent>
    </Card>
  );
}
