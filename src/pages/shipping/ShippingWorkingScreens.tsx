import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { shippingCan } from "@/lib/shipping/permissions";
import { cairoDay, cairoStamp } from "@/lib/shipping/display";
import { statusLabel } from "@/lib/shipping/statusModel";
import { parseWaybillList } from "@/lib/shipping/print";
import { downloadShipmentCsv, fetchAllShipmentRows } from "@/lib/shipping/exportShipments";

type Row = Record<string, any>;

function downloadCsv(name: string, rows: Row[], cols: string[]) {
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))];
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function ShipmentList({ title, apply }: { title: string; apply: (q: any) => any }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void (async () => {
      let q = (supabase as any).from("shipping_shipments").select("id, waybill, recipient_name, phone1, address, status_code, cod, created_at, sender_name, area_id, branch_id").order("created_at", { ascending: false }).limit(50);
      q = apply(q);
      const { data, error: err } = await q;
      if (cancelled) return;
      if (err) setError(err.message);
      setRows(data || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [title]);
  return (
    <div className="zx-card">
      <h2>{title}</h2>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="zx-actions">
        <button type="button" className="zx-btn" onClick={() => downloadCsv(`${title}.csv`, rows, ["waybill", "recipient_name", "phone1", "status_code", "cod", "created_at"])}>تصدير</button>
      </div>
      {loading && <p>جاري التحميل…</p>}
      {!loading && <table className="table table-striped table-bordered table-condensed">
        <thead><tr>{["البوليصة", "التاريخ", "المستلم", "موبايل", "الحالة", "التحصيل"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link></td>
              <td>{cairoDay(r.created_at)}</td>
              <td>{r.recipient_name || "—"}</td>
              <td dir="ltr">{r.phone1 || "—"}</td>
              <td>{statusLabel(r.status_code)}</td>
              <td>{r.cod ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>}
      {!loading && !rows.length && !error && <p>لا توجد شحنات مطابقة.</p>}
    </div>
  );
}

export function ShipperShipmentsPage() {
  return <ShipmentList title="شحنات الراسلين" apply={(q) => q.eq("sender_zodex_id", 215)} />;
}
export function OperatingShipmentsPage() {
  return <ShipmentList title="شحنات قيد التشغيل" apply={(q) => q.in("status_code", [3, 4, 6, 16])} />;
}
export function OverdueOperatingPage() {
  const cutoff = new Date(Date.now() - 3 * 86400000).toISOString();
  return <ShipmentList title="شحنات تجاوزت ايام التشغيل" apply={(q) => q.in("status_code", [3, 4, 16]).lt("created_at", cutoff)} />;
}
export function StoreOperatingPage() {
  return <ShipmentList title="شحنات قيد التشغيل" apply={(q) => q.in("status_code", [3, 4, 16]).not("branch_id", "is", null)} />;
}
export function NoAreaShipmentsPage() {
  return <ShipmentList title="شحنات بدون مناطق" apply={(q) => q.is("area_id", null)} />;
}
export function BranchShipmentsPage() {
  return <ShipmentList title="شحنات الفروع" apply={(q) => q.not("branch_id", "is", null)} />;
}

export function ExportShipmentsPage() {
  const [msg, setMsg] = useState("");
  const run = async () => {
    try {
      const data = await fetchAllShipmentRows((query) => query, "waybill, recipient_name, phone1, address, status_code, cod, created_at");
      downloadShipmentCsv("shipments.csv", data, ["waybill", "recipient_name", "phone1", "address", "status_code", "cod", "created_at"]);
      setMsg(`تم تصدير ${data.length} شحنة.`);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "تعذر التصدير");
    }
  };
  return <div className="zx-card"><h2>تصدير الشحنات</h2><button type="button" className="zx-btn" onClick={() => void run()}>تصدير</button>{msg && <p>{msg}</p>}</div>;
}

export function NotesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  useEffect(() => {
    void (supabase as any).from("shipping_notes").select("id, body, created_at, shipment_id").order("created_at", { ascending: false }).limit(50).then(({ data }: any) => {
      setRows(data || []);
      setLoadingNotes(false);
    });
  }, []);
  return (
    <div className="zx-card">
      <h2>الملاحظات</h2>
      {loadingNotes && <p>جاري التحميل…</p>}
      {!loadingNotes && <table className="table table-striped table-bordered table-condensed">
        <thead><tr><th>التاريخ</th><th>الملاحظة</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{cairoStamp(r.created_at)}</td><td>{r.body}</td></tr>)}</tbody>
      </table>}
    </div>
  );
}

export function InventoryLogPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_inventory_counts").select("*").order("created_at", { ascending: false }).limit(50).then(({ data }: any) => setRows(data || []));
  }, []);
  return (
    <div className="zx-card">
      <h2>عمليات جرد الشحنات</h2>
      {!rows.length && <p>لا توجد عمليات جرد مسجّلة.</p>}
      {rows.map((r) => <div key={r.id}>{cairoStamp(r.created_at)} — ممسوح {(r.scanned_waybills || []).length} — ناقص {(r.missing_waybills || []).length} — زيادة {(r.extra_waybills || []).length}</div>)}
    </div>
  );
}

export function DeletedFinOpsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_fin_ops").select("id, op_type, amount, waybill, reverse_of, created_at").not("reverse_of", "is", null).order("created_at", { ascending: false }).limit(50).then(({ data }: any) => setRows(data || []));
  }, []);
  return (
    <div className="zx-card">
      <h2>العمليات المالية المحذوفة</h2>
      <p>لا يوجد جدول حذف مستقل. المعروض هو القيود العكسية المسجّلة، بلا حذف للتاريخ.</p>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr><th>التاريخ</th><th>النوع</th><th>القيمة</th><th>البوليصة</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{cairoStamp(r.created_at)}</td><td>{r.op_type}</td><td>{r.amount}</td><td>{r.waybill || "—"}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function ExportFinPage() {
  const [msg, setMsg] = useState("");
  const run = async () => {
    const { data, error } = await (supabase as any).from("shipping_fin_ops").select("created_at, op_type, amount, waybill, notes").order("created_at", { ascending: false }).limit(1000);
    if (error) { setMsg(error.message); return; }
    downloadCsv("fin-ops.csv", data || [], ["created_at", "op_type", "amount", "waybill", "notes"]);
    setMsg(`تم تصدير ${(data || []).length} عملية.`);
  };
  return <div className="zx-card"><h2>تصدير العمليات المالية</h2><button type="button" className="zx-btn" onClick={() => void run()}>تصدير</button>{msg && <p>{msg}</p>}</div>;
}

export function ShipperAccountsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    void (supabase as any).rpc("shipping_report_snapshot", { p_report: "sender-revenue" }).then(({ data }: any) => {
      const row = Array.isArray(data) ? data[0] : null;
      setRows(row ? [{ sender: row["الراسل"], shipments: row["الشحنات"], cod: row["التحصيل"], delivered: row["المسلم"] }] : []);
    });
  }, []);
  if (!rows) return <div className="p-6">جاري التحميل…</div>;
  return (
    <div className="zx-card">
      <h2>تقرير حسابات العملاء</h2>
      <p>الأرقام من كل الشحنات الظاهرة لحسابك.</p>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr><th>الراسل</th><th>الشحنات</th><th>التحصيل</th><th>تسليم ناجح</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.sender}><td>{r.sender}</td><td>{r.shipments}</td><td>{r.cod}</td><td>{r.delivered}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function CashSheetsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void (supabase as any).from("shipping_supply_reports").select("*").order("created_at", { ascending: false }).limit(50).then(({ data }: any) => {
      setRows(data || []);
      setLoading(false);
    });
  }, []);
  return (
    <div className="zx-card">
      <h2>شيتات التوريد النقدي</h2>
      {loading && <p>جاري التحميل…</p>}
      {!loading && !rows.length && <p>لا توجد شيتات توريد.</p>}
      {rows.map((r) => <div key={r.id}>{r.zodex_report_no || r.id} — {r.sender_name || "—"} — {r.row_net ?? r.header_amount ?? "—"} — {cairoStamp(r.created_at)}</div>)}
    </div>
  );
}

export function AggregateSupplyPage() {
  return <CashSheetsPage />;
}

export function BranchKpisPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void (supabase as any).rpc("shipping_report_snapshot", { p_report: "branch-kpis" }).then(({ data, error: err }: any) => {
      if (err) setError(err.message);
      else setRows(Array.isArray(data) ? data : []);
    });
  }, []);
  if (error) return <div className="p-6">{error}</div>;
  if (!rows) return <div className="p-6">جاري التحميل…</div>;
  return (
    <div className="zx-card">
      <h2>تقرير مؤشرات الفروع</h2>
      <p className="text-sm">عمود التحصيل هنا هو إجمالي مبلغ التحصيل لكل شحنات الفرع، بما فيها غير المسلّمة والمرتجعة والتسليم الجزئي.</p>
      <table className="table table-striped table-bordered table-condensed">
        <thead><tr><th>الفرع</th><th>شحنات محمّلة</th><th>تسليم ناجح</th><th>إجمالي مبلغ التحصيل لكل الشحنات</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r["الفرع"]}><td>{r["الفرع"]}</td><td>{r["شحنات"]}</td><td>{r["تسليم ناجح"]}</td><td>{r["إجمالي مبلغ التحصيل لكل الشحنات"]}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function BranchDashboardPage() {
  return <BranchKpisPage />;
}

export function AddBranchPage() {
  const { roles } = useAuth();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const save = async () => {
    if (!shippingCan(roles, "view_branches")) { setMsg("ليست لديك صلاحية الفروع"); return; }
    if (!name.trim()) { setMsg("اسم الفرع مطلوب"); return; }
    if (!window.confirm(`تأكيد إضافة الفرع «${name.trim()}»؟`)) return;
    const { error } = await (supabase as any).from("shipping_branches").insert({ name: name.trim() });
    setMsg(error ? error.message : "تم حفظ الفرع");
  };
  return (
    <div className="zx-card">
      <h2>اضافة فرع</h2>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الفرع" />
      <button type="button" className="zx-btn" onClick={() => void save()}>اضافة</button>
      {msg && <p>{msg}</p>}
    </div>
  );
}

export function BranchTimingsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_branches").select("id, name").order("name").then(({ data }: any) => setRows(data || []));
  }, []);
  return (
    <div className="zx-card">
      <h2>تحديد الوقت للفروع</h2>
      <p>لا يوجد مصدر محفوظ لمواعيد الفروع في قاعدة COC. الفروع المعروضة حقيقية، والوقت غير مسجّل.</p>
      {rows.map((r) => <div key={r.id}>{r.name} — لا يوجد وقت محفوظ</div>)}
    </div>
  );
}

export function NoDataPage({ title, reason }: { title: string; reason: string }) {
  return <div className="zx-card"><h2>{title}</h2><p>{reason}</p></div>;
}

export function ExcelUploadPage({ ai }: { ai?: boolean }) {
  const [text, setText] = useState("");
  const bills = useMemo(() => parseWaybillList(text), [text]);
  const [found, setFound] = useState<Row[]>([]);
  const search = async () => {
    if (!bills.length) { setFound([]); return; }
    const { data } = await (supabase as any).from("shipping_shipments").select("waybill, recipient_name, status_code, cod").in("waybill", bills);
    setFound(data || []);
  };
  return (
    <div className="zx-card">
      <h2>{ai ? "رفع شيت اكسيل بالذكاء الاصطناعي" : "رفع شيت اكسيل"}</h2>
      {ai && <p>لا يوجد نموذج ذكاء اصطناعي مربوط. اللصق يُطابق البوالص الموجودة فقط، بلا إنشاء تلقائي.</p>}
      <textarea className="w-full min-h-[120px] border rounded p-2" value={text} onChange={(e) => setText(e.target.value)} placeholder="الصق أرقام البوالص" />
      <button type="button" className="zx-btn" onClick={() => void search()}>بحث</button>
      <p>بوالص ملصوقة: {bills.length} — موجودة: {found.length}</p>
      {found.map((r) => <div key={r.waybill}><Link to={`/shipping/${r.waybill}`}>{r.waybill}</Link> — {r.recipient_name} — {statusLabel(r.status_code)}</div>)}
    </div>
  );
}
