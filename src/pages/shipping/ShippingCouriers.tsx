import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FAILURE_REASONS, SHIPPING_STATUSES, statusLabel } from "@/lib/shipping/statusModel";
import { maskShippingPhone, shippingCan } from "@/lib/shipping/permissions";
import {
  COMMISSION_OUTCOMES, DEFAULT_COMPANY_SHARE, DEFAULT_COURIER_SHARE, DEFAULT_DELIVERY_FEE,
  resolveCommission, sheetTotals, successRate, turnoverRate,
} from "@/lib/shipping/commissions";
import {
  COURIER_TODAY_STATUSES, courierNextStatuses, STAFF_ROLE_MAP, telLink, whatsappLink,
} from "@/lib/shipping/courierFlow";
import { visibleForShippingScope } from "@/lib/shipping/employeeRoles";

async function currentScopeBranch(userId: string | undefined): Promise<string | null> {
  if (!userId) return null;
  const scope = await (supabase as any).from("shipping_user_scopes").select("branch_id").eq("user_id", userId).maybeSingle();
  return scope.data?.branch_id ?? null;
}

type Courier = {
  id: string;
  display_name: string;
  branch_id: string | null;
  phone: string | null;
  phone2: string | null;
  email: string | null;
  address: string | null;
  area_text: string | null;
  courier_type: string;
  company_name: string | null;
  active: boolean;
  commission_delivery: number;
  company_share_delivery: number;
  commission_override: number | null;
  max_out_for_delivery: number | null;
  delivery_hours: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  notes: string | null;
};

type Branch = { id: string; name: string };
type Shipment = {
  id: string;
  waybill: string;
  recipient_name: string | null;
  phone1: string | null;
  address: string | null;
  status_code: number;
  cod: number | null;
  product_text: string | null;
  courier_id: string | null;
  area_id: string | null;
};

const TYPE_LABEL: Record<string, string> = {
  delivery: "مندوب توصيل",
  integration: "مندوب انتجريشن",
  external_company: "شركة شحن خارجية",
};

function useBranches() {
  const [rows, setRows] = useState<Branch[]>([]);
  useEffect(() => {
    void (supabase as any).from("shipping_branches").select("id, name").order("name").then(({ data }: any) => setRows(data || []));
  }, []);
  return rows;
}

export function MembersPage() {
  const routedIds = new URLSearchParams(useLocation().search).get("ids") || "";
  const { roles, user } = useAuth();
  const branches = useBranches();
  const [rows, setRows] = useState<Courier[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [branch, setBranch] = useState("");
  const [active, setActive] = useState("all");
  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await (supabase as any).from("shipping_couriers").select("*").order("display_name");
    const scopeBranch = await currentScopeBranch(user?.id);
    setRows(((data || []) as Courier[]).filter((r) => visibleForShippingScope(r.branch_id, scopeBranch)));
    setLoading(false);
  }, [user?.id]);
  useEffect(() => { void load(); }, [load]);
  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name || "—";
  const filtered = rows.filter((r) => {
    if (branch && r.branch_id !== branch) return false;
    if (active === "active" && !r.active) return false;
    if (active === "inactive" && r.active) return false;
    const hay = [r.display_name, r.phone, r.company_name, TYPE_LABEL[r.courier_type]].join(" ");
    return !q || hay.includes(q);
  });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>الأعضاء — المناديب</CardTitle>
        {routedIds && <div className="text-sm">شحنات محددة للتوجيه: {routedIds.split(",").filter(Boolean).length}</div>}
        {shippingCan(roles, "add_member") && <Button asChild><Link to="/shipping/members/new">اضافة عضو</Link></Button>}
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Input className="max-w-xs" placeholder="بحث: اسم / موبايل / شركة" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="border rounded h-10 px-2" value={branch} onChange={(e) => setBranch(e.target.value)}>
            <option value="">كل الفروع</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="border rounded h-10 px-2" value={active} onChange={(e) => setActive(e.target.value)}>
            <option value="all">الكل</option>
            <option value="active">نشط</option>
            <option value="inactive">غير نشط</option>
          </select>
          <Badge variant="secondary">{loading ? "جاري التحميل…" : `${filtered.length} مندوب`}</Badge>
        </div>
        <div className="overflow-x-auto border rounded-md">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>{["الاسم", "النوع", "الفرع", "موبايل", "عمولة التسليم", "حصة الشركة", "الحالة"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2"><Link className="text-primary underline" to={`/shipping/members/${r.id}`}>{r.display_name}</Link></td>
                  <td className="p-2">{TYPE_LABEL[r.courier_type] || r.courier_type}</td>
                  <td className="p-2">{branchName(r.branch_id)}</td>
                  <td className="p-2 font-mono" dir="ltr">{r.phone || "—"}</td>
                  <td className="p-2">{r.commission_override ?? r.commission_delivery}</td>
                  <td className="p-2">{r.company_share_delivery}</td>
                  <td className="p-2">{r.active ? "نشط" : "غير نشط"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="p-6 text-center text-muted-foreground">جاري التحميل…</div>}
          {!loading && !filtered.length && <div className="p-6 text-center text-muted-foreground">لا يوجد أعضاء</div>}
        </div>
      </CardContent>
    </Card>
  );
}

const emptyForm = {
  display_name: "", phone: "", phone2: "", email: "", address: "", area_text: "",
  branch_id: "", courier_type: "delivery", company_name: "", active: true,
  commission_delivery: String(DEFAULT_COURIER_SHARE), company_share_delivery: String(DEFAULT_COMPANY_SHARE),
  commission_override: "", max_out_for_delivery: "", delivery_hours: "", notes: "",
};

export function MemberFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { roles } = useAuth();
  const branches = useBranches();
  const [form, setForm] = useState(emptyForm);
  const [areas, setAreas] = useState<any[]>([]);
  const [govs, setGovs] = useState<any[]>([]);
  const [work, setWork] = useState<any[]>([]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const editing = !!id && id !== "new";

  useEffect(() => {
    void (supabase as any).from("shipping_governorates").select("id, name").order("name").then(({ data }: any) => setGovs(data || []));
    void (supabase as any).from("shipping_areas").select("id, name, governorate_id").limit(500).then(({ data }: any) => setAreas(data || []));
  }, []);

  useEffect(() => {
    if (!editing) return;
    void (async () => {
      const { data } = await (supabase as any).from("shipping_couriers").select("*").eq("id", id).maybeSingle();
      if (!data) return;
      setForm({
        display_name: data.display_name || "", phone: data.phone || "", phone2: data.phone2 || "",
        email: data.email || "", address: data.address || "", area_text: data.area_text || "",
        branch_id: data.branch_id || "", courier_type: data.courier_type || "delivery",
        company_name: data.company_name || "", active: !!data.active,
        commission_delivery: String(data.commission_delivery ?? DEFAULT_COURIER_SHARE),
        company_share_delivery: String(data.company_share_delivery ?? DEFAULT_COMPANY_SHARE),
        commission_override: data.commission_override == null ? "" : String(data.commission_override),
        max_out_for_delivery: data.max_out_for_delivery == null ? "" : String(data.max_out_for_delivery),
        delivery_hours: data.delivery_hours || "", notes: data.notes || "",
      });
      const w = await (supabase as any).from("shipping_courier_work_areas").select("*").eq("courier_id", id);
      setWork(w.data || []);
      const o = await (supabase as any).from("shipping_courier_commission_overrides").select("*").eq("courier_id", id);
      const map: Record<string, string> = {};
      for (const row of o.data || []) map[row.outcome] = row.courier_amount == null ? "" : String(row.courier_amount);
      setOverrides(map);
    })();
  }, [editing, id]);

  const save = async () => {
    if (!shippingCan(roles, editing ? "edit_member" : "add_member")) { setMsg("لا توجد صلاحية"); return; }
    if (!form.display_name.trim()) { setMsg("الاسم مطلوب"); return; }
    const payload = {
      display_name: form.display_name.trim(),
      phone: form.phone.trim() || null,
      phone2: form.phone2.trim() || null,
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      area_text: form.area_text.trim() || null,
      branch_id: form.branch_id || null,
      courier_type: form.courier_type,
      company_name: form.courier_type === "external_company" ? (form.company_name.trim() || form.display_name.trim()) : null,
      active: form.active,
      commission_delivery: Number(form.commission_delivery) || DEFAULT_COURIER_SHARE,
      company_share_delivery: Number(form.company_share_delivery) || DEFAULT_COMPANY_SHARE,
      commission_override: form.commission_override === "" ? null : Number(form.commission_override),
      max_out_for_delivery: form.max_out_for_delivery === "" ? null : Number(form.max_out_for_delivery),
      delivery_hours: form.delivery_hours.trim() || null,
      notes: form.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };
    if (editing) {
      const { error } = await (supabase as any).from("shipping_couriers").update(payload).eq("id", id);
      if (error) { setMsg(error.message); return; }
      for (const outcome of COMMISSION_OUTCOMES) {
        const raw = overrides[outcome.id];
        if (raw === undefined || raw === "") continue;
        await (supabase as any).from("shipping_courier_commission_overrides").upsert({
          courier_id: id, outcome: outcome.id, courier_amount: Number(raw),
          company_amount: outcome.id === "delivery" ? Number(form.company_share_delivery) || DEFAULT_COMPANY_SHARE : null,
        });
      }
      nav(`/shipping/members/${id}`);
      return;
    }
    const { data, error } = await (supabase as any).from("shipping_couriers").insert(payload).select("id").maybeSingle();
    if (error) { setMsg(error.message); return; }
    nav(`/shipping/members/${data.id}`);
  };

  const addWorkArea = async (governorate_id: string) => {
    if (!editing || !governorate_id) return;
    await (supabase as any).from("shipping_courier_work_areas").insert({
      courier_id: id, governorate_id, commission_delivery: Number(form.commission_delivery) || DEFAULT_COURIER_SHARE,
      company_delivery: Number(form.company_share_delivery) || DEFAULT_COMPANY_SHARE,
    });
    const w = await (supabase as any).from("shipping_courier_work_areas").select("*").eq("courier_id", id);
    setWork(w.data || []);
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader><CardTitle>{editing ? "تعديل عضو" : "اضافة عضو"}</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2 max-w-3xl">
          <Input placeholder="الاسم *" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          <select className="border rounded h-10 px-2" value={form.courier_type} onChange={(e) => setForm({ ...form, courier_type: e.target.value })}>
            <option value="delivery">مندوب توصيل</option>
            <option value="integration">مندوب انتجريشن</option>
            <option value="external_company">شركة شحن خارجية</option>
          </select>
          {form.courier_type === "external_company" && (
            <Input placeholder="اسم الشركة (وان اكسبريس / ايجل الصعيد / دهب للشحن)" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          )}
          <select className="border rounded h-10 px-2" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
            <option value="">الفرع</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <Input placeholder="موبايل" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input placeholder="موبايل إضافي" value={form.phone2} onChange={(e) => setForm({ ...form, phone2: e.target.value })} />
          <Input placeholder="البريد" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input placeholder="المنطقة" value={form.area_text} onChange={(e) => setForm({ ...form, area_text: e.target.value })} />
          <Input placeholder="العنوان" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <Input placeholder="عمولة التسليم للمندوب" value={form.commission_delivery} onChange={(e) => setForm({ ...form, commission_delivery: e.target.value })} />
          <Input placeholder="حصة الشركة" value={form.company_share_delivery} onChange={(e) => setForm({ ...form, company_share_delivery: e.target.value })} />
          <Input placeholder="تجاوز عمولة المندوب" value={form.commission_override} onChange={(e) => setForm({ ...form, commission_override: e.target.value })} />
          <Input placeholder="حد أقصى قيد التوصيل" value={form.max_out_for_delivery} onChange={(e) => setForm({ ...form, max_out_for_delivery: e.target.value })} />
          <Input placeholder="ساعات التوصيل" value={form.delivery_hours} onChange={(e) => setForm({ ...form, delivery_hours: e.target.value })} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> نشط</label>
          <Input className="sm:col-span-2" placeholder="ملاحظات" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <p className="sm:col-span-2 text-xs text-muted-foreground">رسوم التوصيل الافتراضية {DEFAULT_DELIVERY_FEE} = {DEFAULT_COURIER_SHARE} للمندوب و {DEFAULT_COMPANY_SHARE} للشركة.</p>
          {msg && <div className="text-destructive text-sm sm:col-span-2">{msg}</div>}
          <Button onClick={() => void save()}>حفظ</Button>
        </CardContent>
      </Card>
      {editing && (
        <>
          <Card>
            <CardHeader><CardTitle>عمولات الحالات</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-2">
              {COMMISSION_OUTCOMES.map((o) => (
                <label key={o.id} className="text-sm flex items-center gap-2">
                  <span className="w-40">{o.name}</span>
                  <Input placeholder="عمولة المندوب" value={overrides[o.id] || ""} onChange={(e) => setOverrides({ ...overrides, [o.id]: e.target.value })} />
                </label>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>مناطق عمل المندوب</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <select className="border rounded h-10 px-2" defaultValue="" onChange={(e) => { void addWorkArea(e.target.value); e.target.value = ""; }}>
                <option value="">اضافة محافظة</option>
                {govs.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              {work.map((w) => (
                <div key={w.id} className="border rounded p-2 text-sm">
                  {govs.find((g) => g.id === w.governorate_id)?.name || "—"}
                  {w.area_id ? ` / ${areas.find((a) => a.id === w.area_id)?.name || ""}` : " — كل الأحياء"}
                  {" — تسليم "}{w.commission_delivery ?? "—"}
                </div>
              ))}
              {!work.length && <p className="text-sm text-muted-foreground">لا توجد مناطق عمل بعد. جداول العمولة حسب الحي كانت فارغة في زودكس.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export function DispatchPage() {
  const { roles, user } = useAuth();
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [ready, setReady] = useState<Shipment[]>([]);
  const [courierId, setCourierId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [scan, setScan] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [sheets, setSheets] = useState<any[]>([]);
  const requestedIds = new URLSearchParams(useLocation().search).get("ids") || "";

  const load = useCallback(async () => {
    const c = await (supabase as any).from("shipping_couriers").select("*").eq("active", true).order("display_name");
    const s = await (supabase as any).from("shipping_shipments").select("*").eq("status_code", 3).order("created_at", { ascending: false }).limit(300);
    const requested = requestedIds.split(",").map((id) => id.trim()).filter(Boolean);
    const extra = requested.length
      ? await (supabase as any).from("shipping_shipments").select("*").in("id", requested)
      : { data: [] };
    const sh = await (supabase as any).from("shipping_sheets").select("*").eq("sheet_type", "courier").order("created_at", { ascending: false }).limit(50);
    const scopeBranch = await currentScopeBranch(user?.id);
    setCouriers(((c.data || []) as Courier[]).filter((r) => visibleForShippingScope(r.branch_id, scopeBranch)));
    const readyRows = [...((s.data || []) as Shipment[]), ...((extra.data || []) as Shipment[])];
    const uniqueReady = [...new Map(readyRows.map((row) => [row.id, row])).values()];
    setReady(uniqueReady.filter((r: any) => visibleForShippingScope(r.branch_id, scopeBranch)));
    setSheets((sh.data || []).filter((r: any) => visibleForShippingScope(r.branch_id, scopeBranch)));
  }, [user?.id, requestedIds]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ids = requestedIds.split(",").map((id) => id.trim()).filter(Boolean);
    if (!ids.length || !ready.length) return;
    const present = ids.filter((id) => ready.some((row) => row.id === id));
    setPicked(present.filter((id) => ready.find((row) => row.id === id)?.status_code === 3));
    const blocked = ready.filter((row) => present.includes(row.id) && row.status_code !== 3);
    if (blocked.length) setMsg("الشحنة المحددة ليست في المخزن، لذلك لم يتم توجيهها");
  }, [requestedIds, ready]);

  const toggle = (id: string) => setPicked((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const dispatch = async () => {
    if (!shippingCan(roles, "dispatch_shipments")) { setMsg("لا توجد صلاحية توجيه"); return; }
    if (!courierId || !picked.length) { setMsg("اختر المندوب والشحنات"); return; }
    const courier = couriers.find((c) => c.id === courierId);
    if (courier?.max_out_for_delivery) {
      const { count } = await (supabase as any).from("shipping_shipments").select("id", { count: "exact", head: true }).eq("courier_id", courierId).eq("status_code", 4);
      if ((count || 0) + picked.length > courier.max_out_for_delivery) {
        setMsg("تجاوز حد الشحنات قيد التوصيل لهذا المندوب");
        return;
      }
    }
    const { data: user } = await supabase.auth.getUser();
    const { data: sheet, error: sheetErr } = await (supabase as any).from("shipping_sheets").insert({
      sheet_type: "courier", courier_id: courierId, status: "open", created_by: user.user?.id,
    }).select("*").maybeSingle();
    if (sheetErr || !sheet) { setMsg(sheetErr?.message || "تعذر إنشاء الشيت"); return; }
    for (const shipmentId of picked) {
      const row = ready.find((r) => r.id === shipmentId);
      if (!row || row.status_code !== 3) continue;
      await (supabase as any).from("shipping_sheet_items").insert({ sheet_id: sheet.id, shipment_id: shipmentId });
      await (supabase as any).from("shipping_dispatch_assignments").insert({
        shipment_id: shipmentId, courier_id: courierId, sheet_id: sheet.id, status: "assigned", assigned_by: user.user?.id,
      });
      await (supabase as any).from("shipping_shipments").update({
        courier_id: courierId, status_code: 4, updated_at: new Date().toISOString(),
      }).eq("id", shipmentId);
      await (supabase as any).from("shipping_status_history").insert({
        shipment_id: shipmentId, from_code: 3, to_code: 4, note: "تسليم للمندوب / شيت التوزيع", actor_id: user.user?.id,
      });
    }
    setMsg(`تم إنشاء شيت المندوب رقم ${sheet.sheet_no}`);
    setPicked([]);
    void load();
  };

  const scanAssign = () => {
    const bills = scan.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    const ids = ready.filter((r) => bills.includes(r.waybill)).map((r) => r.id);
    setPicked((prev) => [...new Set([...prev, ...ids])]);
  };

  const totals = sheetTotals(ready.filter((r) => picked.includes(r.id)));
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader><CardTitle>تسليم الشحنات للأعضاء — شيت التوزيع</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <select className="border rounded h-10 px-2" value={courierId} onChange={(e) => setCourierId(e.target.value)}>
              <option value="">المندوب</option>
              {couriers.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
            </select>
            <Input className="max-w-xs" placeholder="مسح بوليصة" value={scan} onChange={(e) => setScan(e.target.value)} />
            <Button variant="outline" onClick={scanAssign}>اضافة بالمسح</Button>
            <Button onClick={() => void dispatch()}>انشاء شيت وتسليم</Button>
            <Badge>محدد {totals.count} — تحصيل {totals.cod}</Badge>
          </div>
          {msg && <div className="text-sm">{msg}</div>}
          <div className="overflow-x-auto border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-muted/50"><tr>{["", "البوليصة", "المستلم", "العنوان", "التحصيل", "المنتج"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
              <tbody>
                {ready.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2"><input type="checkbox" checked={picked.includes(r.id)} onChange={() => toggle(r.id)} /></td>
                    <td className="p-2 font-mono">{r.waybill}</td>
                    <td className="p-2">{r.recipient_name}</td>
                    <td className="p-2">{r.address}</td>
                    <td className="p-2">{r.cod}</td>
                    <td className="p-2">{r.product_text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!ready.length && <div className="p-6 text-center text-muted-foreground">لا توجد شحنات في المخزن جاهزة للتوزيع</div>}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>شيتات المناديب</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {sheets.map((s) => (
            <div key={s.id} className="flex justify-between border rounded p-2">
              <span>شيت المندوب رقم {s.sheet_no} — {s.status}</span>
              <Link className="text-primary underline" to={`/shipping/dispatch/${s.id}`}>عرض / طباعة</Link>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function DispatchSheetPage() {
  const { sheetId = "" } = useParams();
  const [sheet, setSheet] = useState<any>(null);
  const [courier, setCourier] = useState<Courier | null>(null);
  const [rows, setRows] = useState<Shipment[]>([]);
  useEffect(() => {
    void (async () => {
      const { data } = await (supabase as any).from("shipping_sheets").select("*").eq("id", sheetId).maybeSingle();
      setSheet(data);
      if (!data) return;
      if (data.courier_id) {
        const c = await (supabase as any).from("shipping_couriers").select("*").eq("id", data.courier_id).maybeSingle();
        setCourier(c.data);
      }
      const items = await (supabase as any).from("shipping_sheet_items").select("shipment_id").eq("sheet_id", sheetId);
      const ids = (items.data || []).map((i: any) => i.shipment_id);
      if (!ids.length) { setRows([]); return; }
      const ships = await (supabase as any).from("shipping_shipments").select("*").in("id", ids);
      setRows(ships.data || []);
    })();
  }, [sheetId]);
  const totals = sheetTotals(rows);
  if (!sheet) return <div className="p-6">الشيت غير موجود</div>;
  return (
    <div className="space-y-3 print:p-0">
      <div className="flex gap-2 print:hidden">
        <Button asChild><Link to={`/shipping/print/dispatch/${sheet.id}`}>طباعة شيت التوزيع</Link></Button>
        <Button variant="outline" asChild><Link to="/shipping/dispatch">رجوع</Link></Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>شيت المندوب - رقم {sheet.sheet_no}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>CAPITAL Express</div>
          <div>المندوب: {courier?.display_name || "—"}</div>
          <div>العدد: {totals.count} — القيمة: {totals.cod}</div>
          <div>التاريخ: {sheet.created_at?.slice(0, 10)}</div>
          <div className="overflow-x-auto border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>{["البوليصة", "المستلم", "موبايل 1", "العنوان", "العدد", "المنتج", "القيمة", "ملاحظات"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2 font-mono">{r.waybill}</td>
                    <td className="p-2">{r.recipient_name}</td>
                    <td className="p-2" dir="ltr">{r.phone1}</td>
                    <td className="p-2">{r.address}</td>
                    <td className="p-2">1</td>
                    <td className="p-2">{r.product_text}</td>
                    <td className="p-2">{r.cod}</td>
                    <td className="p-2">{statusLabel(r.status_code)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pt-8">توقيع المستلم / المندوب: _______________</div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ReceiveFromCouriersPage() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const receive = async () => {
    const bills = [...new Set(text.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    let ok = 0;
    for (const bill of bills) {
      const { data } = await (supabase as any).from("shipping_shipments").select("id, status_code, courier_id").eq("waybill", bill).maybeSingle();
      if (!data) continue;
      await (supabase as any).from("shipping_shipments").update({ status_code: 7, updated_at: new Date().toISOString() }).eq("id", data.id);
      await (supabase as any).from("shipping_status_history").insert({
        shipment_id: data.id, from_code: data.status_code, to_code: 7, note: "استلام مرتجع من المندوب",
      });
      if (data.courier_id) {
        await (supabase as any).from("shipping_dispatch_assignments").update({
          status: "returned", returned_at: new Date().toISOString(),
        }).eq("shipment_id", data.id).eq("courier_id", data.courier_id);
      }
      ok++;
    }
    setMsg(`تم استلام ${ok} مرتجع من المناديب`);
  };
  return (
    <Card>
      <CardHeader><CardTitle>الاستلام من المناديب — مرتجع غير مسلَّم</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <textarea className="w-full min-h-[140px] border rounded p-2 font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder="امسح بوالص المرتجع غير المسلَّم" />
        <Button onClick={() => void receive()}>ارتجاع للمخزن</Button>
        <Button variant="outline" asChild>
          <Link to={`/shipping/print/receive?bills=${encodeURIComponent(text.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean).join(","))}`}>طباعة إيصال المرتجع</Link>
        </Button>
        {msg && <div>{msg}</div>}
      </CardContent>
    </Card>
  );
}

export function CourierHomePage() {
  const { user } = useAuth();
  const [courier, setCourier] = useState<Courier | null>(null);
  const [rows, setRows] = useState<Shipment[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!user?.id) return;
    const c = await (supabase as any).from("shipping_couriers").select("*").eq("user_id", user.id).maybeSingle();
    setCourier(c.data);
    if (!c.data) { setRows([]); setMsg("لا يوجد حساب مندوب مربوط بهذا المستخدم"); return; }
    const s = await (supabase as any).from("shipping_shipments").select("*").eq("courier_id", c.data.id).in("status_code", [...COURIER_TODAY_STATUSES]).order("updated_at", { ascending: false });
    setRows(s.data || []);
    setMsg(null);
  }, [user?.id]);
  useEffect(() => { void load(); }, [load]);

  const confirmReceipt = async (shipment: Shipment) => {
    if (!courier) return;
    await (supabase as any).from("shipping_dispatch_assignments").update({
      status: "received", received_at: new Date().toISOString(),
    }).eq("shipment_id", shipment.id).eq("courier_id", courier.id);
    setMsg(`تم تأكيد استلام ${shipment.waybill}`);
  };

  return (
    <div className="space-y-3 max-w-lg mx-auto">
      <Card>
        <CardHeader><CardTitle>شحناتي اليوم</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="text-sm text-muted-foreground">{courier?.display_name || "—"}</div>
          {msg && <div className="text-sm">{msg}</div>}
          {rows.map((r) => (
            <div key={r.id} className="border rounded-lg p-3 space-y-1">
              <div className="flex justify-between gap-2">
                <Link className="font-mono text-primary underline" to={`/shipping/courier/${r.waybill}`}>{r.waybill}</Link>
                <Badge>{statusLabel(r.status_code)}</Badge>
              </div>
              <div className="text-sm">{r.recipient_name}</div>
              <div className="text-sm">{r.address}</div>
              <div className="text-sm">تحصيل {r.cod ?? "—"}</div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => void confirmReceipt(r)}>تأكيد الاستلام</Button>
                <Button size="sm" asChild><Link to={`/shipping/courier/${r.waybill}`}>تحديث الحالة</Link></Button>
              </div>
            </div>
          ))}
          {!rows.length && <div className="text-center text-muted-foreground py-6">لا توجد شحنات اليوم</div>}
        </CardContent>
      </Card>
    </div>
  );
}

export function CourierShipmentPage() {
  const { waybill = "" } = useParams();
  const { user } = useAuth();
  const [row, setRow] = useState<Shipment | null>(null);
  const [courier, setCourier] = useState<Courier | null>(null);
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [postpone, setPostpone] = useState("");
  const [note, setNote] = useState("");
  const [cod, setCod] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const c = await (supabase as any).from("shipping_couriers").select("*").eq("user_id", user.id).maybeSingle();
    setCourier(c.data);
    const { data } = await (supabase as any).from("shipping_shipments").select("*").eq("waybill", waybill.toUpperCase()).maybeSingle();
    if (!data || !c.data || data.courier_id !== c.data.id) { setRow(null); return; }
    setRow(data);
    setCod(data.cod == null ? "" : String(data.cod));
  }, [user?.id, waybill]);
  useEffect(() => { void load(); }, [load]);

  const captureLocation = async (shipmentId: string) => {
    if (!courier || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await (supabase as any).from("shipping_courier_locations").insert({
        courier_id: courier.id, shipment_id: shipmentId, lat: pos.coords.latitude, lng: pos.coords.longitude,
      });
    });
  };

  const changeStatus = async () => {
    if (!row || !courier) return;
    const next = Number(to);
    const allowed = courierNextStatuses(row.status_code, SHIPPING_STATUSES.find((s) => s.code === row.status_code)?.next || []);
    if (!allowed.includes(next)) { setMsg("الانتقال غير مسموح للمندوب"); return; }
    if (next === 13 && !reason) { setMsg("فشل التسليم يحتاج سبب"); return; }
    if ((next === 6 || next === 800) && !postpone) { setMsg("التأجيل يحتاج تاريخ"); return; }
    const patch: any = { status_code: next, updated_at: new Date().toISOString() };
    if (reason) patch.failure_reason_id = Number(reason);
    if (postpone) patch.postpone_date = postpone;
    const { error } = await (supabase as any).from("shipping_shipments").update(patch).eq("id", row.id);
    if (error) { setMsg(error.message); return; }
    await (supabase as any).from("shipping_status_history").insert({
      shipment_id: row.id, from_code: row.status_code, to_code: next,
      reason_id: reason ? Number(reason) : null, postpone_date: postpone || null, note: note || null, actor_id: user?.id,
    });
    if (note.trim()) {
      await (supabase as any).from("shipping_notes").insert({ shipment_id: row.id, body: note.trim(), created_by: user?.id });
    }
    if (next === 5 || next === 18 || next === 20) {
      await (supabase as any).from("shipping_cod_collections").insert({
        shipment_id: row.id, courier_id: courier.id, amount: Number(cod) || 0, created_by: user?.id,
        note: "تحصيل عند الحالة — التسوية في المرحلة 3",
      });
      await (supabase as any).from("shipping_dispatch_assignments").update({ status: "delivered" }).eq("shipment_id", row.id).eq("courier_id", courier.id);
    }
    await captureLocation(row.id);
    setMsg("تم حفظ الحالة");
    void load();
  };

  if (!row) return <div className="p-6">الشحنة غير موجودة أو ليست بعهدتك</div>;
  const nexts = courierNextStatuses(row.status_code, SHIPPING_STATUSES.find((s) => s.code === row.status_code)?.next || []);
  const call = telLink(row.phone1);
  const wa = whatsappLink(row.phone1);
  return (
    <div className="space-y-3 max-w-lg mx-auto">
      <Card>
        <CardHeader><CardTitle className="font-mono">{row.waybill}</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>المستلم: {row.recipient_name}</div>
          <div>موبايل: <span dir="ltr">{maskShippingPhone(row.phone1, false)}</span></div>
          <div>العنوان: {row.address}</div>
          <div>الحالة: {statusLabel(row.status_code)}</div>
          <div>التحصيل: {row.cod}</div>
          <div className="flex flex-wrap gap-2">
            {call && <Button asChild variant="outline"><a href={call}>اتصال</a></Button>}
            {wa && <Button asChild variant="outline"><a href={wa} target="_blank" rel="noreferrer">واتساب</a></Button>}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>تحديث الحالة</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <select className="border rounded h-10 px-2 w-full" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">الحالة التالية</option>
            {nexts.map((c) => <option key={c} value={c}>{statusLabel(c)}</option>)}
          </select>
          {Number(to) === 13 && (
            <select className="border rounded h-10 px-2 w-full" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">سبب الفشل</option>
              {FAILURE_REASONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          {(Number(to) === 6 || Number(to) === 800) && <Input type="date" value={postpone} onChange={(e) => setPostpone(e.target.value)} />}
          <Input placeholder="مبلغ التحصيل" value={cod} onChange={(e) => setCod(e.target.value)} />
          <Input placeholder="ملاحظة" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button className="w-full" onClick={() => void changeStatus()}>حفظ</Button>
          {msg && <div className="text-sm">{msg}</div>}
        </CardContent>
      </Card>
    </div>
  );
}

export function CourierKpisPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const c = await (supabase as any).from("shipping_couriers").select("*").order("display_name");
      const s = await (supabase as any).from("shipping_shipments").select("courier_id, status_code, cod");
      const cod = await (supabase as any).from("shipping_cod_collections").select("courier_id, amount, settled, collected_at");
      const ships = s.data || [];
      const collections = cod.data || [];
      setRows((c.data || []).map((courier: Courier) => {
        const mine = ships.filter((x: any) => x.courier_id === courier.id);
        const delivered = mine.filter((x: any) => x.status_code === 5 || x.status_code === 18).length;
        const inDelivery = mine.filter((x: any) => x.status_code === 4).length;
        const attempted = mine.filter((x: any) => [5, 6, 13, 18, 19, 20, 25].includes(x.status_code)).length;
        const custody = collections.filter((x: any) => x.courier_id === courier.id && !x.settled).reduce((n: number, x: any) => n + (Number(x.amount) || 0), 0);
        const last = collections.filter((x: any) => x.courier_id === courier.id).map((x: any) => x.collected_at).sort().at(-1);
        const split = resolveCommission({
          statusCode: 5,
          courierOverride: courier.commission_override,
          ruleCourier: courier.commission_delivery,
          ruleCompany: courier.company_share_delivery,
        });
        return {
          ...courier,
          current: mine.length,
          inDelivery,
          delivered,
          success: successRate(delivered, attempted),
          custody,
          commission: delivered * split.courier,
          last,
        };
      }));
    })();
  }, []);
  return (
    <Card>
      <CardHeader><CardTitle>مؤشرات أداء المناديب</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>{["المندوب", "التقييم", "عهدة نقدية", "حالي", "قيد التوصيل", "تم التسليم", "نسبة النجاح", "صافي العمولة", "آخر تحصيل"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2"><Link className="text-primary underline" to={`/shipping/members/${r.id}`}>{r.display_name}</Link></td>
                <td className="p-2">{r.rating ?? "—"}</td>
                <td className="p-2">{r.custody}</td>
                <td className="p-2">{r.current}</td>
                <td className="p-2">{r.inDelivery}</td>
                <td className="p-2">{r.delivered}</td>
                <td className="p-2">{r.success}%</td>
                <td className="p-2">{r.commission}</td>
                <td className="p-2">{r.last?.slice(0, 10) || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export function CourierDailyStatsPage() {
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const c = await (supabase as any).from("shipping_couriers").select("id, display_name");
      const h = await (supabase as any).from("shipping_status_history").select("shipment_id, to_code, created_at").gte("created_at", `${day}T00:00:00`).lt("created_at", `${day}T23:59:59`);
      const s = await (supabase as any).from("shipping_shipments").select("id, courier_id, cod");
      const byShip = new Map<string, { courier_id: string | null; cod: number | string | null }>((s.data || []).map((x: any) => [x.id, x]));
      setRows((c.data || []).map((courier: any) => {
        const events = (h.data || []).filter((e: any) => byShip.get(e.shipment_id)?.courier_id === courier.id);
        const delivered = events.filter((e: any) => e.to_code === 5 || e.to_code === 18);
        return {
          id: courier.id,
          name: courier.display_name,
          delivered: delivered.length,
          failed: events.filter((e: any) => e.to_code === 13).length,
          postponed: events.filter((e: any) => e.to_code === 6 || e.to_code === 800).length,
          cod: delivered.reduce((n: number, e: any) => n + (Number(byShip.get(e.shipment_id)?.cod) || 0), 0),
        };
      }).filter((r: any) => r.delivered || r.failed || r.postponed));
    })();
  }, [day]);
  return (
    <Card>
      <CardHeader><CardTitle>إحصائيات المندوب اليومية</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <Input type="date" className="max-w-xs" value={day} onChange={(e) => setDay(e.target.value)} />
        <table className="w-full text-sm">
          <thead className="bg-muted/50"><tr>{["المندوب", "تسليم", "فشل", "مؤجل", "تحصيل"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.name}</td>
                <td className="p-2">{r.delivered}</td>
                <td className="p-2">{r.failed}</td>
                <td className="p-2">{r.postponed}</td>
                <td className="p-2">{r.cod}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="text-sm text-muted-foreground">لا توجد حركة في هذا اليوم</div>}
      </CardContent>
    </Card>
  );
}

export function CourierTurnoverPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    void (async () => {
      const c = await (supabase as any).from("shipping_couriers").select("id, display_name");
      const s = await (supabase as any).from("shipping_shipments").select("courier_id, status_code, cod");
      setRows((c.data || []).map((courier: any) => {
        const mine = (s.data || []).filter((x: any) => x.courier_id === courier.id);
        const delivered = mine.filter((x: any) => x.status_code === 5 || x.status_code === 18);
        return {
          id: courier.id,
          name: courier.display_name,
          assigned: mine.length,
          delivered: delivered.length,
          value: delivered.reduce((n: number, x: any) => n + (Number(x.cod) || 0), 0),
          rate: turnoverRate(delivered.length, mine.length),
        };
      }).sort((a: any, b: any) => b.delivered - a.delivered));
    })();
  }, []);
  return (
    <Card>
      <CardHeader><CardTitle>دوران المندوب</CardTitle></CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground mb-2">نسخة خفيفة من تقرير زودكس. التقارير الكاملة في المرحلة 4.</p>
        <table className="w-full text-sm">
          <thead className="bg-muted/50"><tr>{["المندوب", "مسند", "مسلَّم", "قيمة التحصيل", "معدل الدوران"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.name}</td>
                <td className="p-2">{r.assigned}</td>
                <td className="p-2">{r.delivered}</td>
                <td className="p-2">{r.value}</td>
                <td className="p-2">{r.rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export function CourierLocationsPage() {
  const [rows, setRows] = useState<{ id: string; name: string; lat: number | null; lng: number | null }[]>([]);
  useEffect(() => {
    void (async () => {
      const c = await (supabase as any).from("shipping_couriers").select("id, display_name").order("display_name");
      const loc = await (supabase as any).from("shipping_courier_locations").select("courier_id, lat, lng, captured_at").order("captured_at", { ascending: false });
      const latest = new Map<string, { lat: number; lng: number }>();
      for (const row of loc.data || []) {
        if (!latest.has(row.courier_id)) latest.set(row.courier_id, { lat: row.lat, lng: row.lng });
      }
      setRows((c.data || []).map((r: any) => ({
        id: r.id, name: r.display_name, lat: latest.get(r.id)?.lat ?? null, lng: latest.get(r.id)?.lng ?? null,
      })));
    })();
  }, []);
  return (
    <Card>
      <CardHeader><CardTitle>لوكيشن المناديب</CardTitle></CardHeader>
      <CardContent className="space-y-1 text-sm">
        {rows.map((r) => (
          <div key={r.id} className="border rounded p-2 flex justify-between gap-2">
            <span>{r.name}</span>
            <span dir="ltr">{r.lat != null && r.lng != null ? `${r.lat}, ${r.lng}` : "لا يوجد موقع"}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function StaffRolesPage() {
  const rows = useMemo(() => STAFF_ROLE_MAP, []);
  return (
    <Card>
      <CardHeader><CardTitle>مستويات الإدارة — مقابل أدوار COC</CardTitle></CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <thead className="bg-muted/50"><tr>{["مستوى زودكس", "دور COC", "الاسم"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.zodex} className="border-t">
                <td className="p-2">{r.zodex}</td>
                <td className="p-2 font-mono">{r.coc}</td>
                <td className="p-2">{r.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground mt-2">فاطمه كامل = متابعة، فاطمة أحمد عبدالحميد = Operations Manager، الحسابات = محاسب، احمد الجمل = Admin، Help Desk أسيوط = مكتب المساعدة.</p>
      </CardContent>
    </Card>
  );
}
