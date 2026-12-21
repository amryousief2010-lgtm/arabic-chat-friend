import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Wand2, RefreshCw, Link2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useProductAdmin } from "@/hooks/useProductAdmin";
import { formatMoney2, PRODUCT_ADMIN_HINT } from "@/lib/productMaster";

type Yield = {
  id: string;
  cut_name_ar: string;
  category: string | null;
  is_active: boolean;
  product_id: string | null;
  internal_transfer_price: number | null;
};
type Product = { id: string; name: string; cost_price: number | null; price: number | null };

export default function SlaughterProductMapping() {
  const [yields, setYields] = useState<Yield[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pending, setPending] = useState<Record<string, string | null>>({});
  // سعر التحويل الداخلي (اختياري) لكل صنف ذبح — لو فاضي بيتاخد سعر بيع المنتج المربوط
  const [pendingPrice, setPendingPrice] = useState<Record<string, string>>({});
  const { isProductAdmin } = useProductAdmin();
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unmappedOutputCount, setUnmappedOutputCount] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      const [ys, pr, out] = await Promise.all([
        supabase.from("slaughter_yield_standards" as any)
          .select("id,cut_name_ar,category,is_active,product_id,internal_transfer_price")
          .order("display_order", { ascending: true }),
        supabase.from("products").select("id,name,cost_price,price").eq("is_active", true).order("name"),
        supabase.from("slaughter_batch_outputs" as any)
          .select("id", { count: "exact", head: true }).is("product_id", null),
      ]);
      setYields((ys.data as any[]) ?? []);
      setProducts((pr.data as any[]) ?? []);
      setUnmappedOutputCount((out as any).count ?? 0);
      setPending({});
      setPendingPrice({});
    } catch (e: any) {
      toast.error("فشل التحميل: " + (e.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return yields;
    return yields.filter(y =>
      y.cut_name_ar.toLowerCase().includes(q) ||
      products.find(p => p.id === (pending[y.id] ?? y.product_id))?.name?.toLowerCase().includes(q),
    );
  }, [yields, search, pending, products]);

  const stats = useMemo(() => {
    const mapped = yields.filter(y => (pending[y.id] !== undefined ? pending[y.id] : y.product_id)).length;
    return { mapped, total: yields.length, unmapped: yields.length - mapped };
  }, [yields, pending]);

  const productMap = useMemo(() =>
    new Map(products.map(p => [p.id, p])), [products]);

  // Auto-suggest by exact name match
  const autoSuggest = () => {
    const byName = new Map(products.map(p => [p.name.trim().toLowerCase(), p.id]));
    const next = { ...pending };
    let n = 0;
    for (const y of yields) {
      if (y.product_id) continue;
      if (pending[y.id]) continue;
      const hit = byName.get(y.cut_name_ar.trim().toLowerCase());
      if (hit) { next[y.id] = hit; n++; }
    }
    setPending(next);
    toast.success(`اقتراح تلقائي: تم إيجاد ${n} ربط مطابق بالاسم — راجع ثم اضغط حفظ`);
  };

  const parsePrice = (s: string): number | null | "bad" => {
    const t = s.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : "bad";
  };

  const saveAll = async () => {
    if (!isProductAdmin) { toast.error(PRODUCT_ADMIN_HINT); return; }
    const ids = new Set([...Object.keys(pending), ...Object.keys(pendingPrice)]);
    const changes: { id: string; patch: Record<string, unknown> }[] = [];
    for (const id of ids) {
      const y = yields.find(x => x.id === id);
      if (!y) continue;
      const patch: Record<string, unknown> = {};
      if (pending[id] !== undefined && pending[id] !== y.product_id) patch.product_id = pending[id];
      if (pendingPrice[id] !== undefined) {
        const v = parsePrice(pendingPrice[id]);
        if (v === "bad") { toast.error(`سعر التحويل غير صحيح لـ «${y.cut_name_ar}»`); return; }
        if (v !== (y.internal_transfer_price ?? null)) patch.internal_transfer_price = v;
      }
      if (Object.keys(patch).length) changes.push({ id, patch });
    }
    if (changes.length === 0) {
      toast.info("لا توجد تغييرات للحفظ");
      return;
    }
    setSaving(true);
    try {
      for (const { id, patch } of changes) {
        const { error } = await supabase
          .from("slaughter_yield_standards" as any)
          .update(patch as any)
          .eq("id", id);
        if (error) throw error;
      }
      toast.success(`تم حفظ ${changes.length} تعديل`);
      await load();
    } catch (e: any) {
      toast.error("فشل الحفظ: " + (e.message || e));
    } finally {
      setSaving(false);
    }
  };

  const backfillHistorical = async () => {
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc(
        "slaughter_outputs_backfill_product_ids" as any,
      );
      if (error) throw error;
      toast.success(`تم تحديث ${data ?? 0} ناتج ذبح سابق`);
      await load();
    } catch (e: any) {
      toast.error("فشل التحديث: " + (e.message || e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto p-4 space-y-4" dir="rtl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Link2 className="h-6 w-6 text-primary" /> ربط نواتج الذبح بالمنتجات
          </h1>
          <p className="text-sm text-muted-foreground">
            عند ربط كل صنف ذبح بمنتج من الكتالوج، شاشة تقييم الذبح بتاخد سعر البيع من المنتج نفسه (بالـ ID مش بالاسم)،
            إلا لو حددت «سعر تحويل داخلي» للصنف. الربط والأسعار لمسؤولي المنتجات فقط.
          </p>
          {!isProductAdmin && <p className="text-xs text-[#F37346] mt-1">{PRODUCT_ADMIN_HINT}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={autoSuggest} disabled={!isProductAdmin}>
            <Wand2 className="h-4 w-4 ml-1" /> اقتراح تلقائي
          </Button>
          <Button size="sm" onClick={saveAll} disabled={!isProductAdmin || saving || (Object.keys(pending).length === 0 && Object.keys(pendingPrice).length === 0)}>
            <Save className="h-4 w-4 ml-1" /> حفظ التعديلات
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">إجمالي الأصناف</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">مربوطة</div>
          <div className="text-2xl font-bold text-green-700">{stats.mapped}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">غير مربوطة</div>
          <div className="text-2xl font-bold text-amber-700">{stats.unmapped}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">نواتج ذبح سابقة بدون منتج</div>
          <div className="text-2xl font-bold text-rose-700">{unmappedOutputCount}</div>
          {unmappedOutputCount > 0 && isProductAdmin && (
            <Button variant="link" size="sm" className="p-0 h-auto mt-1" onClick={backfillHistorical}>
              تحديث النواتج السابقة من الربط الحالي
            </Button>
          )}
        </CardContent></Card>
      </div>

      {unmappedOutputCount > 0 && (
        <div className="rounded-md p-3 bg-amber-50 border border-amber-200 text-sm flex gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            يوجد {unmappedOutputCount} ناتج ذبح غير مربوط بمنتج، وسيتم استخدام تكلفة ثابتة من cost_price بدل تكلفة الذبح الفعلية.
            بعد ربط الأصناف هنا، اضغط "تحديث النواتج السابقة".
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span>أصناف الذبح</span>
            <Input
              placeholder="بحث..." value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>اسم الناتج</TableHead>
                  <TableHead>الفئة</TableHead>
                  <TableHead className="w-72">المنتج المرتبط</TableHead>
                  <TableHead>التكلفة</TableHead>
                  <TableHead>سعر البيع (المنتج)</TableHead>
                  <TableHead className="w-36">سعر تحويل داخلي/كجم (اختياري)</TableHead>
                  <TableHead>الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(y => {
                  const selected = pending[y.id] !== undefined ? pending[y.id] : y.product_id;
                  const product = selected ? productMap.get(selected) : null;
                  const priceRaw = pendingPrice[y.id] ?? (y.internal_transfer_price != null ? String(y.internal_transfer_price) : "");
                  const dirty = (pending[y.id] !== undefined && pending[y.id] !== y.product_id) || pendingPrice[y.id] !== undefined;
                  const effective = Number(priceRaw) > 0 ? Number(priceRaw) : Number(product?.price ?? 0);
                  return (
                    <TableRow key={y.id} className={dirty ? "bg-amber-50/50" : ""}>
                      <TableCell className="font-medium">{y.cut_name_ar}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{y.category ?? "—"}</TableCell>
                      <TableCell>
                        <Select
                          value={selected ?? "__none"}
                          disabled={!isProductAdmin}
                          onValueChange={(v) =>
                            setPending(prev => ({ ...prev, [y.id]: v === "__none" ? null : v }))
                          }
                        >
                          <SelectTrigger><SelectValue placeholder="اختر منتج..." /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none">— غير مربوط —</SelectItem>
                            {products.map(p => (
                              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {product?.cost_price ? formatMoney2(product.cost_price) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {product ? (Number(product.price) > 0 ? formatMoney2(product.price) : <span className="text-[#F37346]">0 ⚠</span>) : "—"}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number" step="0.01" min={0} dir="ltr" className="w-28"
                          value={priceRaw}
                          disabled={!isProductAdmin}
                          placeholder="سعر المنتج"
                          onChange={(e) => setPendingPrice(prev => ({ ...prev, [y.id]: e.target.value }))}
                        />
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          المستخدم في التقييم: {effective > 0 ? formatMoney2(effective) : "—"}
                        </div>
                      </TableCell>
                      <TableCell>
                        {selected
                          ? <Badge className="bg-green-600">مربوط{dirty ? " (غير محفوظ)" : ""}</Badge>
                          : <Badge variant="outline" className="text-amber-700 border-amber-300">غير مربوط</Badge>}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">لا توجد نتائج</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
