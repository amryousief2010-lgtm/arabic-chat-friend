import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  COMPLAINT_STATUSES, COMPLAINT_TYPES, MERCHANT_CATEGORIES, REQUEST_STATUSES, REQUEST_TRANSPORTS,
  REQUEST_TYPES, TASK_STATUSES, TASK_TYPES, type ZodexLookup,
} from "@/lib/shipping/reports";

function labelOf(list: ZodexLookup[], id: number | null | undefined) {
  return list.find((item) => item.id === id)?.label || "—";
}

function SimpleCrud({ table, title, fields, empty }: {
  table: string;
  title: string;
  fields: { key: string; label: string }[];
  empty: Record<string, string>;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(empty);
  const load = () => (supabase as any).from(table).select("*").order("created_at", { ascending: false }).limit(200).then(({ data }: any) => {
    setRows(data || []);
    setLoading(false);
  });
  useEffect(() => { void load(); }, [table]);
  const save = async () => {
    await (supabase as any).from(table).insert(form);
    setForm(empty);
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {fields.map((f) => <Input key={f.key} placeholder={f.label} value={form[f.key] || ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />)}
          <Button onClick={() => void save()}>حفظ</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{fields.map((f) => <th key={f.key} className="p-2 text-right">{f.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  {fields.map((f) => <td key={f.key} className="p-2">{r[f.key] ?? "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <p>جاري التحميل…</p>}
        {!loading && !rows.length && <p className="text-sm text-muted-foreground">{table === "shipping_chats" ? "لا يوجد نتائج" : "لا توجد سجلات."}</p>}
      </CardContent>
    </Card>
  );
}

export function TasksPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [client, setClient] = useState("");
  const [assignee, setAssignee] = useState("");
  const [waybill, setWaybill] = useState("");
  const [notes, setNotes] = useState("");
  const [typeId, setTypeId] = useState("1");
  const load = () => (supabase as any).from("shipping_tasks").select("*").order("created_at", { ascending: false }).then(({ data }: any) => { setRows(data || []); setLoading(false); });
  useEffect(() => { void load(); }, []);
  const save = async () => {
    if (!content.trim()) return;
    await (supabase as any).from("shipping_tasks").insert({
      title: content.trim(), content: content.trim(), client_name: client || null, assignee: assignee || null,
      waybill: waybill || null, notes: notes || null, type_id: Number(typeId), status_id: 1,
    });
    setContent("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>التاسكات</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {TASK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <Input placeholder="العميل" value={client} onChange={(e) => setClient(e.target.value)} />
          <Input placeholder="إلي الأعضاء" value={assignee} onChange={(e) => setAssignee(e.target.value)} />
          <Input placeholder="محتوى التاسك" value={content} onChange={(e) => setContent(e.target.value)} />
          <Input placeholder="رقم البوليصة" value={waybill} onChange={(e) => setWaybill(e.target.value)} />
          <Input placeholder="الملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button onClick={() => void save()}>اضافة تاسك</Button>
        </div>
        <div className="text-xs text-muted-foreground">حالة التاسك: {TASK_STATUSES.map((s) => s.label).join("، ")}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["تاريخ الأضافة", "نوع التاسك", "العميل", "إلي الأعضاء", "محتوى التاسك", "رقم البوليصة", "حالة التاسك", "الملاحظات"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="p-3">جاري التحميل…</td></tr>}
              {!loading && rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.created_at?.slice(0, 16)}</td>
                  <td className="p-2">{labelOf(TASK_TYPES, r.type_id)}</td>
                  <td className="p-2">{r.client_name || "—"}</td>
                  <td className="p-2">{r.assignee || "—"}</td>
                  <td className="p-2">{r.content || r.title}</td>
                  <td className="p-2">{r.waybill || "—"}</td>
                  <td className="p-2">{labelOf(TASK_STATUSES, r.status_id)}</td>
                  <td className="p-2">{r.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function ChatsPage() {
  return (
    <SimpleCrud
      table="shipping_chats"
      title="المحادثات"
      fields={[
        { key: "waybill", label: "رقم البوليصة" },
        { key: "party_one", label: "الطرف الأول" },
        { key: "party_two", label: "الطرف الثاني" },
        { key: "sender_name", label: "المرسل" },
        { key: "last_message", label: "الرسالة" },
      ]}
      empty={{ waybill: "", party_one: "", party_two: "", sender_name: "", last_message: "", subject: "محادثة" }}
    />
  );
}

export function ClientRequestsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [body, setBody] = useState("");
  const [typeId, setTypeId] = useState("1");
  const [statusId, setStatusId] = useState("1");
  const [transportId, setTransportId] = useState("");
  const load = () => (supabase as any).from("shipping_client_requests").select("*").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const save = async () => {
    await (supabase as any).from("shipping_client_requests").insert({
      body, type_id: Number(typeId), status_id: Number(statusId),
      status: labelOf(REQUEST_STATUSES, Number(statusId)),
      transport_id: transportId ? Number(transportId) : null,
    });
    setBody("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>طلبات العملاء</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {REQUEST_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <select className="border rounded h-10 px-2" value={statusId} onChange={(e) => setStatusId(e.target.value)}>
            {REQUEST_STATUSES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <select className="border rounded h-10 px-2" value={transportId} onChange={(e) => setTransportId(e.target.value)}>
            <option value="">وسيلة النقل</option>
            {REQUEST_TRANSPORTS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <Input placeholder="الطلب" value={body} onChange={(e) => setBody(e.target.value)} />
          <Button onClick={() => void save()}>اضافة طلب</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["الراسل", "الطلب", "نوع الطلب", "وسيلة النقل", "الحالة", "تاريخ الأضافة"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.sender_name}</td>
                  <td className="p-2">{r.body || "—"}</td>
                  <td className="p-2">{labelOf(REQUEST_TYPES, r.type_id)}</td>
                  <td className="p-2">{labelOf(REQUEST_TRANSPORTS, r.transport_id)}</td>
                  <td className="p-2">{labelOf(REQUEST_STATUSES, r.status_id) || r.status}</td>
                  <td className="p-2">{r.created_at?.slice(0, 16)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function ComplaintsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [body, setBody] = useState("");
  const [waybill, setWaybill] = useState("");
  const [complainant, setComplainant] = useState("");
  const [typeId, setTypeId] = useState("1");
  const load = () => (supabase as any).from("shipping_complaints").select("*").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const save = async () => {
    await (supabase as any).from("shipping_complaints").insert({
      body, waybill: waybill || null, complainant: complainant || null, type_id: Number(typeId), status_id: 1,
    });
    setBody("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>الشكاوي</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {COMPLAINT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <Input placeholder="الشاكي" value={complainant} onChange={(e) => setComplainant(e.target.value)} />
          <Input placeholder="رقم البوليصة" value={waybill} onChange={(e) => setWaybill(e.target.value)} />
          <Input placeholder="المحتوى" value={body} onChange={(e) => setBody(e.target.value)} />
          <Button onClick={() => void save()}>اضافة شكوى</Button>
        </div>
        <div className="text-xs text-muted-foreground">حالة الشكوى: {COMPLAINT_STATUSES.map((s) => s.label).join("، ")}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["الشاكي", "رقم البوليصة", "المحتوى", "نوع الشكوى", "تاريخ الأضافة", "حالة الشكوى"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.complainant || "—"}</td>
                  <td className="p-2">{r.waybill || "—"}</td>
                  <td className="p-2">{r.body || "—"}</td>
                  <td className="p-2">{labelOf(COMPLAINT_TYPES, r.type_id)}</td>
                  <td className="p-2">{r.created_at?.slice(0, 16)}</td>
                  <td className="p-2">{labelOf(COMPLAINT_STATUSES, r.status_id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function WhatsappPage() {
  return (
    <div className="space-y-3">
      <SimpleCrud table="shipping_whatsapp_campaigns" title="حملات الواتس اب" fields={[
        { key: "name", label: "اسم الحملة" },
        { key: "sender_number", label: "الرقم الراسل" },
        { key: "body", label: "محتوى الرسالة" },
        { key: "status", label: "الحالة" },
      ]} empty={{ name: "", sender_number: "", body: "", status: "مسودة" }} />
      <SimpleCrud table="shipping_whatsapp_bots" title="الشات بوت" fields={[
        { key: "name", label: "الاسم" },
        { key: "keywords", label: "الكلمات الدلالية" },
        { key: "message", label: "محتوى الرسالة" },
        { key: "search_type", label: "نوع البحث عن الكلمه" },
        { key: "send_to", label: "ارسال الى" },
      ]} empty={{ name: "", keywords: "", message: "", search_type: "1", send_to: "1" }} />
      <SimpleCrud table="shipping_whatsapp_templates" title="نصوص الواتس المحفوظة" fields={[
        { key: "sms", label: "نص الرسالة" },
      ]} empty={{ name: "نص واتس", sms: "", body: "" }} />
      <SimpleCrud table="shipping_whatsapp_devices" title="أجهزه واتساب الأعضاء" fields={[
        { key: "user_name", label: "اسم المستخدم" },
        { key: "name", label: "الاسم" },
        { key: "phone", label: "رقم الهاتف" },
        { key: "device_status", label: "حالة الجهاز" },
      ]} empty={{ user_name: "", name: "", phone: "", device_status: "" }} />
      <SimpleCrud table="shipping_whatsapp_points" title="عمليات نقاط الواتساب" fields={[
        { key: "admin_name", label: "الأدمن" },
        { key: "member_name", label: "العضو" },
        { key: "management_name", label: "إدارة" },
        { key: "op_type", label: "نوع العملية" },
        { key: "note", label: "ملاحظة" },
      ]} empty={{ admin_name: "", member_name: "", management_name: "", op_type: "add points", note: "" }} />
    </div>
  );
}

export function MerchantStockPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [tx, setTx] = useState<any[]>([]);
  const load = async () => {
    const p = await (supabase as any).from("shipping_merchant_products").select("*, shipping_merchant_categories(name, sender_name)").order("zodex_product_id", { ascending: false });
    const c = await (supabase as any).from("shipping_merchant_categories").select("*").order("zodex_category_id");
    const t = await (supabase as any).from("shipping_merchant_stock_tx").select("*").order("created_at", { ascending: false }).limit(100);
    setRows(p.data || []);
    setCategories(c.data || []);
    setTx(t.data || []);
  };
  useEffect(() => { void load(); }, []);
  const adjust = async (id: string, qty: number) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    await (supabase as any).from("shipping_merchant_products").update({ stock: Number(row.stock) + qty }).eq("id", id);
    await (supabase as any).from("shipping_merchant_stock_tx").insert({
      product_id: id, qty, op_type: qty > 0 ? "add" : "deduct", reason: qty > 0 ? "اضافة" : "خصم",
    });
    void load();
  };
  const shownCategories = categories.length ? categories : MERCHANT_CATEGORIES.map((c) => ({ id: c.id, name: c.name, sender_name: c.sender, zodex_category_id: c.id }));
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader><CardTitle>تصنيفات منتجات المستودع</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr>{["الاسم", "الراسل", "التصميف الرئيسي"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {shownCategories.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="p-2">{c.name}</td>
                  <td className="p-2">{c.sender_name || "—"}</td>
                  <td className="p-2">{c.parent_name || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>أصناف المخزن</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-muted-foreground">منتجات نعام العاصمة كما صُدّرت. الـ SKU فاضي ولا يُستبدل بباركود.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50"><tr>{["الراسل", "الاسم", "التصنيف", "الوصف", "السعر", "SKU", "العدد", "رقم الرف", "باندل", ""].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.shipping_merchant_categories?.sender_name || "نعام العاصمة"}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.shipping_merchant_categories?.name || "—"}</td>
                    <td className="p-2">{r.description || "—"}</td>
                    <td className="p-2">{r.price ?? "—"}</td>
                    <td className="p-2">{r.sku || ""}</td>
                    <td className="p-2">{r.stock}</td>
                    <td className="p-2">{r.shelf || "—"}</td>
                    <td className="p-2">{r.is_bundle ? "نعم" : "لا"}</td>
                    <td className="p-2 flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => void adjust(r.id, 1)}>+1</Button>
                      <Button size="sm" variant="outline" onClick={() => void adjust(r.id, -1)}>-1</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-sm font-medium pt-2">عمليات مخزن الراسلين</div>
          {tx.map((t) => <div key={t.id} className="text-xs border-t py-1">{t.created_at?.slice(0, 16)} — {t.op_type || t.reason} — {t.qty} — {t.waybill || "—"} — {t.notes || ""}</div>)}
        </CardContent>
      </Card>
    </div>
  );
}
