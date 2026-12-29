import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  COMPLAINT_STATUSES, COMPLAINT_TYPES, REQUEST_TYPES, TASK_STATUSES, TASK_TYPES,
} from "@/lib/shipping/reports";

function SimpleCrud({ table, title, fields, empty }: { table: string; title: string; fields: string[]; empty: Record<string, string> }) {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState(empty);
  const load = () => (supabase as any).from(table).select("*").order("created_at", { ascending: false }).limit(200).then(({ data }: any) => setRows(data || []));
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
          {fields.map((f) => <Input key={f} placeholder={f} value={form[f] || ""} onChange={(e) => setForm({ ...form, [f]: e.target.value })} />)}
          <Button onClick={() => void save()}>حفظ</Button>
        </div>
        {rows.map((r) => <div key={r.id} className="text-sm border-t py-1">{fields.map((f) => r[f]).filter(Boolean).join(" — ") || r.name || r.subject || r.title}</div>)}
        {!rows.length && <p className="text-sm text-muted-foreground">لا توجد سجلات. الوحدة جاهزة حتى لو كانت غير مستخدمة اليوم.</p>}
      </CardContent>
    </Card>
  );
}

export function TasksPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [typeId, setTypeId] = useState("1");
  const load = () => (supabase as any).from("shipping_tasks").select("*").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const save = async () => {
    if (!title.trim()) return;
    await (supabase as any).from("shipping_tasks").insert({ title: title.trim(), type_id: Number(typeId), status_id: 1 });
    setTitle("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>التاسكات</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">14 نوع و9 حالات. الوحدة غير مستخدمة في زودكس حاليًا.</p>
        <div className="flex flex-wrap gap-2">
          <Input placeholder="عنوان التاسك" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {TASK_TYPES.map((t, i) => <option key={t} value={i + 1}>{t}</option>)}
          </select>
          <Button onClick={() => void save()}>اضافة تاسك</Button>
        </div>
        <div className="text-xs text-muted-foreground">الحالات: {TASK_STATUSES.join("، ")}</div>
        {rows.map((r) => <div key={r.id} className="text-sm border-t py-1">{r.title}</div>)}
      </CardContent>
    </Card>
  );
}

export function ChatsPage() {
  return <SimpleCrud table="shipping_chats" title="المحادثات" fields={["subject", "member_name"]} empty={{ subject: "", member_name: "" }} />;
}

export function ClientRequestsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [body, setBody] = useState("");
  const [typeId, setTypeId] = useState("1");
  const load = () => (supabase as any).from("shipping_client_requests").select("*").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const save = async () => {
    await (supabase as any).from("shipping_client_requests").insert({ body, type_id: Number(typeId) });
    setBody("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>طلبات العملاء</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {REQUEST_TYPES.map((t, i) => <option key={t} value={i + 1}>{t}</option>)}
          </select>
          <Input placeholder="نص الطلب" value={body} onChange={(e) => setBody(e.target.value)} />
          <Button onClick={() => void save()}>اضافة طلب</Button>
        </div>
        {rows.map((r) => <div key={r.id} className="text-sm border-t py-1">{r.body || "—"} — {r.status}</div>)}
      </CardContent>
    </Card>
  );
}

export function ComplaintsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [body, setBody] = useState("");
  const [typeId, setTypeId] = useState("1");
  const load = () => (supabase as any).from("shipping_complaints").select("*").order("created_at", { ascending: false }).then(({ data }: any) => setRows(data || []));
  useEffect(() => { void load(); }, []);
  const save = async () => {
    await (supabase as any).from("shipping_complaints").insert({ body, type_id: Number(typeId), status_id: 1 });
    setBody("");
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>الشكاوي</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">4 أنواع و6 حالات: {COMPLAINT_TYPES.join("، ")} / {COMPLAINT_STATUSES.join("، ")}</p>
        <div className="flex flex-wrap gap-2">
          <select className="border rounded h-10 px-2" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {COMPLAINT_TYPES.map((t, i) => <option key={t} value={i + 1}>{t}</option>)}
          </select>
          <Input placeholder="نص الشكوى" value={body} onChange={(e) => setBody(e.target.value)} />
          <Button onClick={() => void save()}>اضافة شكوى</Button>
        </div>
        {rows.map((r) => <div key={r.id} className="text-sm border-t py-1">{r.body || "—"}</div>)}
      </CardContent>
    </Card>
  );
}

export function WhatsappPage() {
  return (
    <div className="space-y-3">
      <SimpleCrud table="shipping_whatsapp_campaigns" title="حملات الواتس اب" fields={["name", "body"]} empty={{ name: "", body: "" }} />
      <SimpleCrud table="shipping_whatsapp_bots" title="الشات بوت" fields={["name"]} empty={{ name: "" }} />
      <SimpleCrud table="shipping_whatsapp_templates" title="قوالب الواتس" fields={["name", "body"]} empty={{ name: "", body: "" }} />
      <SimpleCrud table="shipping_whatsapp_devices" title="أجهزة الواتس" fields={["name", "phone"]} empty={{ name: "", phone: "" }} />
      <SimpleCrud table="shipping_whatsapp_points" title="نقاط الواتس" fields={["member_name", "note"]} empty={{ member_name: "", note: "" }} />
    </div>
  );
}

export function MerchantStockPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [tx, setTx] = useState<any[]>([]);
  const load = async () => {
    const p = await (supabase as any).from("shipping_merchant_products").select("*").order("name");
    const t = await (supabase as any).from("shipping_merchant_stock_tx").select("*").order("created_at", { ascending: false }).limit(100);
    setRows(p.data || []);
    setTx(t.data || []);
  };
  useEffect(() => { void load(); }, []);
  const adjust = async (id: string, qty: number) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    await (supabase as any).from("shipping_merchant_products").update({ stock: Number(row.stock) + qty }).eq("id", id);
    await (supabase as any).from("shipping_merchant_stock_tx").insert({ product_id: id, qty, reason: qty > 0 ? "اضافة" : "خصم" });
    void load();
  };
  return (
    <Card>
      <CardHeader><CardTitle>مخزون الراسل</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">مخزون نعام فقط. الحركات لا تُحذف.</p>
        {rows.map((r) => (
          <div key={r.id} className="flex justify-between gap-2 border rounded p-2 text-sm">
            <span>{r.name} — سعر {r.price ?? "—"} — رصيد {r.stock} — محجوز {r.reserved} — متاح {Number(r.stock) - Number(r.reserved)}</span>
            <span className="flex gap-1">
              <Button size="sm" variant="outline" onClick={() => void adjust(r.id, 1)}>+1</Button>
              <Button size="sm" variant="outline" onClick={() => void adjust(r.id, -1)}>-1</Button>
            </span>
          </div>
        ))}
        <div className="text-sm font-medium pt-2">حركات المخزون</div>
        {tx.map((t) => <div key={t.id} className="text-xs border-t py-1">{t.created_at?.slice(0, 16)} — {t.qty} — {t.reason}</div>)}
      </CardContent>
    </Card>
  );
}
