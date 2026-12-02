import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Header from "@/components/layout/Header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import ProductCosts from "@/pages/ProductCosts";
import BoxCosts from "@/pages/BoxCosts";
import MeatCostVariance from "@/pages/MeatCostVariance";
import {
  COSTS_AND_MARGINS_LABEL,
  COSTS_AND_MARGINS_TABS,
  resolveCostsAndMarginsTab,
  visibleCostsAndMarginsTabs,
} from "@/config/costsAndMargins";

const CostsAndMargins = () => {
  const { role, roles } = useAuth();
  const userRoles = roles && roles.length > 0 ? roles : role ? [role] : [];
  const [searchParams, setSearchParams] = useSearchParams();
  const visible = useMemo(() => visibleCostsAndMarginsTabs(userRoles), [userRoles]);
  const resolved = resolveCostsAndMarginsTab(searchParams.get("tab"), userRoles);

  useEffect(() => {
    if (!resolved) return;
    const current = searchParams.get("tab");
    if (current === resolved) return;
    const next = new URLSearchParams(searchParams);
    next.set("tab", resolved);
    if (resolved !== "variance") next.delete("product");
    setSearchParams(next, { replace: true });
  }, [resolved, searchParams, setSearchParams]);

  const onTabChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    if (value !== "variance") next.delete("product");
    setSearchParams(next, { replace: true });
  };

  if (!resolved) {
    return (
      <DashboardLayout>
        <Header title={COSTS_AND_MARGINS_LABEL} subtitle="غير مصرح" />
      </DashboardLayout>
    );
  }

  const colsClass =
    visible.length === 3 ? "grid-cols-3" : visible.length === 2 ? "grid-cols-2" : "grid-cols-1";

  return (
    <DashboardLayout>
      <Header
        title={COSTS_AND_MARGINS_LABEL}
        subtitle="تكاليف المنتجات والبوكسات وفروقات الصنف التام"
      />
      <Tabs value={resolved} onValueChange={onTabChange} className="w-full" dir="rtl">
        <TabsList className={`grid h-auto w-full max-w-3xl mb-4 ${colsClass}`}>
          {visible.map((id) => (
            <TabsTrigger key={id} value={id} className="py-2 text-sm">
              {COSTS_AND_MARGINS_TABS[id].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {visible.includes("products") && (
          <TabsContent value="products" className="mt-0">
            <ProductCosts embedded />
          </TabsContent>
        )}
        {visible.includes("boxes") && (
          <TabsContent value="boxes" className="mt-0">
            <BoxCosts embedded />
          </TabsContent>
        )}
        {visible.includes("variance") && (
          <TabsContent value="variance" className="mt-0">
            <MeatCostVariance embedded />
          </TabsContent>
        )}
      </Tabs>
    </DashboardLayout>
  );
};

export default CostsAndMargins;
