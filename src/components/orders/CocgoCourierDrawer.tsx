import { useCallback, useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cocgoApi } from "@/lib/cocgo/api";
import { CocgoSalesQueuePanel } from "@/components/orders/CocgoSalesQueuePanel";
import { CocgoAreaPriceRequestsPanel } from "@/components/orders/CocgoAreaPriceRequestsPanel";

/**
 * Light gate + badge for the toolbar button. ONE small request on mount (+ every 60s): the same RPC the old top panel used
 * (cocgo_sales_fee_queue, role-gated on the server) and a 1-row peek at the price log. Heavy content loads only when the drawer opens.
 * allowed = same visibility as the old panels: they showed only when the server returned something for this user.
 */
export function useCocgoDrawerGate() {
  const [state, setState] = useState<{ allowed: boolean; pending: number }>({ allowed: false, pending: 0 });
  const refresh = useCallback(async () => {
    let queue: Awaited<ReturnType<typeof cocgoApi.salesQueue>> = [];
    let hist: Awaited<ReturnType<typeof cocgoApi.areaPriceHistory>> = [];
    try { queue = (await cocgoApi.salesQueue()) ?? []; } catch { queue = []; }
    try { hist = (await cocgoApi.areaPriceHistory(1)) ?? []; } catch { hist = []; }
    // قرار مطلوب = بوكس لسه ما اتقررش فيه (العادي وكتابة المندوب للمعرفة فقط)
    const pending = queue.filter((r) => r.fee_status !== "confirmed" && r.fee_is_box).length;
    setState({ allowed: queue.length > 0 || hist.length > 0, pending });
  }, []);
  useEffect(() => {
    void refresh();
    const iv = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(iv);
  }, [refresh]);
  return { ...state, refresh };
}

/** Toolbar button «المندوب الخاص» + RTL side drawer (3 tabs). Nothing renders for users who had no private-courier panels before. */
export default function CocgoCourierDrawer({ cocgoOrdersCount, cocgoOnly, onShowCocgoOrders }: {
  cocgoOrdersCount: number;
  cocgoOnly: boolean;
  /** applies / clears the existing «طلبات المندوب الخاص» filter chip */
  onShowCocgoOrders: (on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const { allowed, pending, refresh } = useCocgoDrawerGate();
  if (!allowed) return null;
  return (
    <>
      <Button type="button" variant="outline" className="gap-2" data-testid="cocgo-drawer-button" onClick={() => setOpen(true)}
        style={{ borderColor: "#A4288A", color: "#662D8C" }}>
        <Truck className="w-4 h-4" style={{ color: "#A4288A" }} />
        المندوب الخاص
        {pending > 0 && (
          <span className="rounded-full text-white text-xs px-2 font-bold" style={{ background: "#F37346" }} data-testid="cocgo-drawer-badge">{pending}</span>
        )}
      </Button>
      <Sheet open={open} onOpenChange={(v) => { setOpen(v); if (!v) void refresh(); }}>
        <SheetContent side="right" dir="rtl" className="w-full sm:max-w-2xl overflow-y-auto" style={{ fontFamily: "Cairo, sans-serif" }}>
          <SheetHeader className="text-right">
            <SheetTitle style={{ color: "#662D8C" }}>المندوب الخاص</SheetTitle>
            <SheetDescription>طلبات المندوب، مبالغ التوصيل، وسجل أسعار الشحن.</SheetDescription>
          </SheetHeader>
          <Tabs defaultValue="orders" className="mt-4" dir="rtl">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="orders">طلبات المندوب الخاص</TabsTrigger>
              <TabsTrigger value="fees">
                مبالغ التوصيل
                {pending > 0 && <span className="mr-1 rounded-full text-white text-[10px] px-1.5" style={{ background: "#F37346" }}>{pending}</span>}
              </TabsTrigger>
              <TabsTrigger value="prices">سجل أسعار الشحن</TabsTrigger>
            </TabsList>
            {/* Radix unmounts inactive tabs, so each tab's data loads only when it is opened */}
            <TabsContent value="orders" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                طلبات المندوب الخاص في الصفحة: {cocgoOrdersCount}. الزر ده بيطبّق فلتر «طلبات المندوب الخاص» على قائمة الطلبات.
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button type="button" style={{ background: "#A4288A", color: "#fff" }}
                  onClick={() => { onShowCocgoOrders(true); setOpen(false); }}>
                  {cocgoOnly ? "الفلتر شغّال — عرض القائمة" : "عرض طلبات المندوب الخاص في القائمة"}
                </Button>
                {cocgoOnly && (
                  <Button type="button" variant="outline" onClick={() => { onShowCocgoOrders(false); setOpen(false); }}>إلغاء الفلتر</Button>
                )}
              </div>
            </TabsContent>
            <TabsContent value="fees">
              <h3 className="font-bold mb-2 text-sm" style={{ color: "#662D8C" }}>مبالغ توصيل المندوب الخاص (البوكسات للقرار — العادي للمعرفة فقط)</h3>
              <CocgoSalesQueuePanel embedded onChanged={() => void refresh()} />
            </TabsContent>
            <TabsContent value="prices">
              <h3 className="font-bold mb-2 text-sm" style={{ color: "#662D8C" }}>أسعار شحن المندوب الخاص — سجل التغييرات (للمعرفة فقط)</h3>
              <CocgoAreaPriceRequestsPanel embedded />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </>
  );
}
