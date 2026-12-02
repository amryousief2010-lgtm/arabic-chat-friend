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
  const [search, setSearch] = useState("");
  // Edits ONLY contain cost. Sale price is intentionally NOT editable here
  // to keep it fully decoupled from cost/margin changes.
  const [edits, setEdits] = useState<Record<string, string>>({});

  const canEdit =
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
      if (cost_price !== null && (isNaN(cost_price) || cost_price < 0)) {
        throw new Error("التكلفة غير صحيحة");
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
        ? withCost.reduce(
            (s, p) => s + ((p.price - (p.cost_price || 0)) / (p.cost_price || 1)) * 100,
            0
          ) / withCost.length
        : 0;
    return {
      total: products.length,
      priced: withCost.length,
      missing: products.length - withCost.length,
      avgMargin,
    };
  }, [products]);

  if (!canEdit) {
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

      <Card className="glass-card mb-4 border-warning/40">
        <CardContent className="p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-warning mt-0.5 shrink-0" />
          <div className="text-sm leading-relaxed">
            <div className="font-semibold mb-1">ملاحظة مهمة</div>
            الأصناف المصنّعة داخل مصنع اللحوم تأخذ <b>تكلفتها الفعلية تلقائيًا</b> من فواتير التصنيع
            المعتمدة (خامات + توابل + تغليف + مصاريف) ولا يمكن تعديلها يدويًا. باقي الأصناف تُدخل
            تكلفتها يدويًا هنا. <b>سعر البيع</b> لا يتغيّر من هذه الصفحة — يُعدَّل من صفحة{" "}
            <b>المنتجات</b>.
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
              <TrendingUp className="w-4 h-4" /> متوسط الربح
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
            <Button
              onClick={() => saveAllMutation.mutate()}
              disabled={saveAllMutation.isPending}
            >
              <Save className="w-4 h-4 ml-1" />
              حفظ كل التكاليف
            </Button>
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
                  <TableHead className="text-right">نسبة الربح %</TableHead>
                  <TableHead className="text-right">صافي الربح</TableHead>
                  <TableHead className="text-right">حفظ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const actual = actualByName.get(norm(p.name));
                  const fromInvoices = !!actual && Number(actual.actual_unit_cost ?? 0) > 0;
                  const raw = fromInvoices
                    ? String(actual!.actual_unit_cost)
                    : edits[p.id] ?? "";
                  const cost = parseFloat(raw) || 0;
                  const price = p.price || 0;
                  const profit = price - cost;
                  const margin = cost > 0 ? ((price - cost) / cost) * 100 : 0;
                  const hasCost = cost > 0;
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
                        {fromInvoices ? (
                          <span className="font-semibold text-primary">{cost.toFixed(2)} ج</span>
                        ) : (
                          <Input
                            type="number"
                            step="0.01"
                            className="w-28"
                            value={raw}
                            onChange={(ev) =>
                              setEdits((prev) => ({ ...prev, [p.id]: ev.target.value }))
                            }
                            placeholder="0.00"
                          />
                        )}
                      </TableCell>

                      <TableCell className="font-semibold text-muted-foreground">
                        {price.toFixed(2)} ج
                      </TableCell>
                      <TableCell>
                        {cost > 0 ? (
                          <span className={margin >= 0 ? "text-primary" : "text-destructive"}>
                            {margin.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell
                        className={
                          profit > 0
                            ? "text-success font-semibold"
                            : "text-muted-foreground"
                        }
                      >
                        {profit.toFixed(2)} ج
                      </TableCell>
                      <TableCell>
                        {fromInvoices ? (
                          <span className="text-xs text-muted-foreground">تلقائي</span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => saveMutation.mutate(p.id)}
                            disabled={saveMutation.isPending}
                          >
                            <Save className="w-3 h-3 ml-1" /> حفظ
                          </Button>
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
