import { useState, useMemo, useEffect, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Calculator, Save, Search, TrendingUp, Package, Info, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { costsAndMarginsHref } from "@/config/costsAndMargins";
import { useProductAdmin } from "@/hooks/useProductAdmin";
import {
  formatMargin,
  formatMoney2,
  marginLevel,
  marginPercent,
  PRODUCT_ADMIN_HINT,
  type SuggestedCostRow,
} from "@/lib/productMaster";

interface ProductCost {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  price: number;
  cost_price: number | null;
}

const ProductCosts = ({ embedded = false }: { embedded?: boolean }) => {
  const { role } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isProductAdmin, minMarginPercent } = useProductAdmin();
  const [search, setSearch] = useState("");
  // Edits ONLY contain cost. Sale price is intentionally NOT editable here
  // to keep it fully decoupled from cost/margin changes.
  const [edits, setEdits] = useState<Record<string, string>>({});

  // التعديل لمسؤولي المنتجات الأربعة فقط (الداتابيز بترفض الباقي)
  const canEdit = isProductAdmin;
  const canView =
    isProductAdmin ||
    role === "accountant" ||
    role === "general_manager" ||
    role === "executive_manager" ||
    role === "financial_manager";

  const wrap = (node: ReactNode) => (embedded ? <>{node}</> : <DashboardLayout>{node}</DashboardLayout>);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products-costs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_cost_prices")
        .select("id,name,category,unit,price,cost_price")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return (data || []) as ProductCost[];
    },
  });

  // Actual cost per finished item, derived from APPROVED meat manufacturing invoices
  const { data: suggestions = [] } = useQuery({
    queryKey: ["product-suggested-costs"],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("list_product_suggested_costs");
      if (error) throw error;
      return (data ?? []) as SuggestedCostRow[];
    },
  });
  const suggestionById = useMemo(() => {
    const m = new Map<string, SuggestedCostRow>();
    suggestions.forEach((s) => m.set(s.product_id, s));
    return m;
  }, [suggestions]);
  const approveMutation = useMutation({
    mutationFn: async (v: { id: string; source: "meat_factory" | "slaughterhouse"; cost: number }) => {
      const { error } = await (supabase as any).rpc("approve_suggested_cost", {
        p_product_id: v.id, p_source: v.source, p_expected_cost: v.cost,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-costs"] });
      queryClient.invalidateQueries({ queryKey: ["product-suggested-costs"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast({ title: "تم اعتماد التكلفة المقترحة" });
    },
    onError: (err: Error) => toast({ title: "تعذر الاعتماد", description: err.message, variant: "destructive" }),
  });

  const { data: actualCosts = [] } = useQuery({
    queryKey: ["meat-actual-costs"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("v_meat_cost_variance")
        .select("product_name,actual_unit_cost,raw_per_unit,spice_per_unit,packaging_per_unit,extra_per_unit,invoices_count");
      if (error) throw error;
      return (data ?? []) as Array<{
        product_name: string;
        actual_unit_cost: number | null;
        raw_per_unit: number | null;
        spice_per_unit: number | null;
        packaging_per_unit: number | null;
        extra_per_unit: number | null;
        invoices_count: number | null;
      }>;
    },
  });

  const norm = (s: string) =>
    (s || "").replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();

  const actualByName = useMemo(() => {
    const m = new Map<string, (typeof actualCosts)[number]>();
    actualCosts.forEach((a) => m.set(norm(a.product_name), a));
    return m;
  }, [actualCosts]);


  useEffect(() => {
    if (products.length === 0) return;
    setEdits((prev) => {
      const next = { ...prev };
      products.forEach((p) => {
        if (next[p.id] === undefined) {
          next[p.id] = p.cost_price != null ? String(p.cost_price) : "";
        }
      });
      return next;
    });
  }, [products]);

  const filtered = useMemo(
    () =>
      products.filter((p) =>
        !search.trim() ? true : p.name.toLowerCase().includes(search.toLowerCase().trim())
      ),
    [products, search]
  );

  const saveMutation = useMutation({
    mutationFn: async (id: string) => {
      const raw = edits[id];
      const cost_price = raw === "" || raw === undefined ? null : parseFloat(raw);
      if (cost_price === null || isNaN(cost_price) || cost_price <= 0) {
        throw new Error("التكلفة لازم تكون أكبر من صفر");
      }
      const { error } = await (supabase as any).rpc("set_product_cost_price", {
        p_product_id: id,
        p_cost: cost_price,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-costs"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast({ title: "تم حفظ التكلفة (سعر البيع لم يتغير)" });
    },
    onError: (err: Error) => {
      toast({ title: "تعذر الحفظ", description: err.message, variant: "destructive" });
    },
  });

  const saveAllMutation = useMutation({
    mutationFn: async () => {
      const ops = products
        .filter((p) => {
          const raw = edits[p.id];
          if (raw === undefined) return false;
          const cost = raw === "" ? null : parseFloat(raw);
          const current = p.cost_price ?? null;
          return cost !== current && !(cost !== null && isNaN(cost));
        })
        .map((p) => {
          const raw = edits[p.id];
          const cost_price = raw === "" ? null : parseFloat(raw);
          return (supabase as any).rpc("set_product_cost_price", {
            p_product_id: p.id,
            p_cost: cost_price,
          });
        });
      const results = await Promise.all(ops);
      const failed = results.filter((r) => r.error).length;
      if (failed > 0) throw new Error(`${failed} منتج فشل التحديث`);
      return results.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["products-costs"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast({ title: `تم حفظ ${count} تكلفة (الأسعار لم تتغير)` });
    },
    onError: (err: Error) => {
      toast({ title: "حدث خطأ أثناء الحفظ", description: err.message, variant: "destructive" });
    },
  });

  const stats = useMemo(() => {
    const withCost = products.filter((p) => (p.cost_price ?? 0) > 0);
    const avgMargin =
      withCost.length > 0
        ? withCost.reduce((s, p) => s + (marginPercent(p.price, p.cost_price) ?? 0), 0) / withCost.length
        : 0;
    return {
      total: products.length,
      priced: withCost.length,
      missing: products.length - withCost.length,
      avgMargin,
    };
  }, [products]);

  if (!canView) {
    return wrap(
      <>
        <Header title="تكاليف المنتجات" subtitle="غير مصرح" />
        <Card className="glass-card">
          <CardContent className="py-10 text-center text-muted-foreground">
            هذه الصفحة متاحة للمحاسب والإدارة فقط.
          </CardContent>
        </Card>
      </>
    );
  }

  return wrap(
    <>
      <Header
        title="تكاليف المنتجات وهامش الربح"
        subtitle="تسجيل التكلفة الفعلية فقط — سعر البيع يُعدَّل من صفحة المنتجات"
      />

      <Card className="glass-card mb-4 border-[#662D8C]/40">
        <CardContent className="p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#662D8C] mt-0.5 shrink-0" />
          <div className="text-sm leading-relaxed">
            <div className="font-semibold mb-1">ملاحظة مهمة</div>
            التكلفة بتُدخل يدويًا من مسؤولي المنتجات. مصنع اللحوم والمجزر بيعرضوا <b>تكلفة مقترحة</b>
            هنا وزر «موافقة وتطبيق» عشان تعتمدها في كارت المنتج. <b>سعر البيع</b> ما بيتغيّرش من هنا —
            اتعدّل من صفحة <b>المنتجات</b>. هامش الربح = (السعر − التكلفة) ÷ السعر، والحد الأدنى {minMarginPercent}%.
            {!canEdit && (
              <div className="mt-2 text-xs text-[#F37346]">{PRODUCT_ADMIN_HINT}</div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Package className="w-4 h-4" /> إجمالي المنتجات
            </div>
            <div className="text-2xl font-bold mt-1">{stats.total}</div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Calculator className="w-4 h-4" /> مُسعَّرة بتكلفة
            </div>
            <div className="text-2xl font-bold mt-1 text-success">{stats.priced}</div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="text-muted-foreground text-xs">بدون تكلفة</div>
            <div className="text-2xl font-bold mt-1 text-warning">{stats.missing}</div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <TrendingUp className="w-4 h-4" /> متوسط هامش البيع
            </div>
            <div className="text-2xl font-bold mt-1 text-primary">{stats.avgMargin.toFixed(1)}%</div>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">قائمة المنتجات ({filtered.length})</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="بحث باسم المنتج..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9"
              />
            </div>
            {canEdit && (
              <Button
                onClick={() => saveAllMutation.mutate()}
                disabled={saveAllMutation.isPending}
              >
                <Save className="w-4 h-4 ml-1" />
                حفظ كل التكاليف
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">جارٍ التحميل...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">المنتج</TableHead>
                  <TableHead className="text-right">الفئة</TableHead>
                  <TableHead className="text-right">مصدر التكلفة</TableHead>
                  <TableHead className="text-right">التكلفة الفعلية</TableHead>
                  <TableHead className="text-right">سعر البيع (للعرض فقط)</TableHead>
                  <TableHead className="text-right">هامش البيع %</TableHead>
                  <TableHead className="text-right">تكلفة مقترحة</TableHead>
                  <TableHead className="text-right">صافي الربح</TableHead>
                  <TableHead className="text-right">حفظ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const actual = actualByName.get(norm(p.name));
                  const fromInvoices = !!actual && Number(actual.actual_unit_cost ?? 0) > 0;
                  const raw = edits[p.id] ?? "";
                  const cost = parseFloat(raw) || 0;
                  const price = p.price || 0;
                  const profit = price - cost;
                  const margin = marginPercent(price, cost) ?? 0;
                  const lvl = marginLevel(price, cost, minMarginPercent);
                  const hasCost = cost > 0;
                  const sg = suggestionById.get(p.id);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {p.name}
                          {!hasCost && (
                            <Badge variant="outline" className="text-xs">بدون تكلفة</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">{p.unit}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{p.category || "-"}</Badge>
                      </TableCell>
                      <TableCell>
                        {fromInvoices ? (
                          <div>
                            <Link
                              to={costsAndMarginsHref("variance", { product: p.name })}
                              className="inline-flex items-center gap-1"
                            >
                              <Badge className="text-xs cursor-pointer hover:opacity-80">
                                فواتير التصنيع
                                <ExternalLink className="w-3 h-3 mr-1" />
                              </Badge>
                            </Link>
                            <div className="text-[11px] text-muted-foreground mt-1">
                              خامات {Number(actual!.raw_per_unit ?? 0).toFixed(2)} · توابل{" "}
                              {Number(actual!.spice_per_unit ?? 0).toFixed(2)} · تغليف{" "}
                              {Number(actual!.packaging_per_unit ?? 0).toFixed(2)} · مصاريف{" "}
                              {Number(actual!.extra_per_unit ?? 0).toFixed(2)}
                            </div>
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-xs">إدخال يدوي</Badge>
                        )}

                      </TableCell>
                      <TableCell>
                        {canEdit ? (
                          <Input
                            type="number"
                            step="0.01"
                            className="w-28"
                            value={raw}
                            onChange={(ev) =>
                              setEdits((prev) => ({ ...prev, [p.id]: ev.target.value }))
                            }
                            placeholder="0.00"
                            dir="ltr"
                          />
                        ) : (
                          <span className="font-semibold" dir="ltr">{formatMoney2(cost)}</span>
                        )}
                        {fromInvoices && (
                          <div className="text-[11px] text-muted-foreground mt-1">
                            آخر متوسط تصنيع: {Number(actual!.actual_unit_cost).toFixed(2)} ج
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="font-semibold text-muted-foreground" dir="ltr">
                        {formatMoney2(price)} ج
                      </TableCell>
                      <TableCell>
                        {hasCost ? (
                          <Badge
                            variant="outline"
                            className={
                              lvl === "ok" ? "border-emerald-500 text-emerald-700"
                                : "border-[#F37346] bg-[#F37346]/10 text-[#F37346]"
                            }
                          >
                            {lvl === "loss" ? "خسارة" : formatMargin(margin)}
                            {lvl === "low" && " ⚠"}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {sg && (sg.mf_cost || sg.sh_cost) ? (
                          <div className="flex flex-col gap-1 text-xs">
                            {([["meat_factory", sg.mf_cost, sg.mf_ref, "مصنع اللحوم"], ["slaughterhouse", sg.sh_cost, sg.sh_ref, "المجزر"]] as const)
                              .filter(([, c]) => c != null)
                              .map(([src, c, ref, label]) => (
                                <div key={src} className="flex items-center gap-1 flex-wrap">
                                  <span className="text-[#662D8C]">{label}{ref ? ` · ${ref}` : ""}: <b dir="ltr">{formatMoney2(c)}</b></span>
                                  {canEdit && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 px-2 text-xs border-[#A4288A] text-[#A4288A]"
                                      disabled={approveMutation.isPending}
                                      onClick={() => {
                                        if (!window.confirm(`اعتماد تكلفة «${p.name}» = ${formatMoney2(c)}؟`)) return;
                                        approveMutation.mutate({ id: p.id, source: src, cost: Number(c) });
                                      }}
                                    >
                                      موافقة وتطبيق
                                    </Button>
                                  )}
                                </div>
                              ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell
                        className={
                          profit > 0
                            ? "text-success font-semibold"
                            : "text-muted-foreground"
                        }
                        dir="ltr"
                      >
                        {formatMoney2(profit)} ج
                      </TableCell>
                      <TableCell>
                        {canEdit ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => saveMutation.mutate(p.id)}
                            disabled={saveMutation.isPending}
                          >
                            <Save className="w-3 h-3 ml-1" /> حفظ
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">قراءة</span>
                        )}
                      </TableCell>

                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
};

export default ProductCosts;
