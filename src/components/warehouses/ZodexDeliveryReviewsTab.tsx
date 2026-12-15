import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { ZodexReviewOrderState as OrderState, ZodexReviewRow as ReviewRow } from "@/lib/zodexDeliveryReview";
import { ZodexReviewConfirmRow, ZodexReviewDetails } from "./ZodexReviewParts";

// «قيد المراجعة» — deliveries whose Zodex amount / items differ from the coc order, plus open waybill sync conflicts.
// Confirmation goes through the RPC confirm_zodex_delivery_review (sales manager / general / executive manager).
// The card body and the confirm action are shared with the Orders page (filter «محتاج مراجعة تسليم»): see ZodexReviewParts.

export function ZodexDeliveryReviewsTab({ onCount }: { onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDone, setShowDone] = useState(false);
  const [orderStates, setOrderStates] = useState<Record<string, OrderState>>({});

  const load = useCallback(async () => {
    setLoading(true);
    let q = (supabase as any).from("zodex_delivery_reviews").select("*").order("created_at", { ascending: false }).limit(300);
    if (!showDone) q = q.eq("status", "pending");
    const { data, error } = await q;
    setLoading(false);
    if (error) { toast.error("تعذر تحميل مراجعات التسليم: " + error.message); return; }
    const list = (data || []) as ReviewRow[];
    setRows(list);
    onCount?.(list.filter((r) => r.status === "pending").length);
    // حالة الأوردر في coc + التحصيل (قراءة واحدة بمعرّفات الأوردرات؛ لو فشلت الكارت يفضل زي ما هو)
    const ids = [...new Set(list.map((r) => r.order_id).filter((x): x is string => !!x))];
    if (ids.length) {
      const { data: ords, error: oErr } = await (supabase as any).from("orders").select("id, status, collection_status").in("id", ids);
      if (!oErr && ords) {
        const m: Record<string, OrderState> = {};
        for (const o of ords as ({ id: string } & OrderState)[]) m[o.id] = { status: o.status, collection_status: o.collection_status };
        setOrderStates(m);
      }
    }
  }, [showDone, onCount]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div dir="rtl" className="space-y-3" style={{ fontFamily: "Cairo, sans-serif" }}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">
          تسليمات زودكس اللي المبلغ أو الأصناف فيها مختلفة عن الأوردر — مش هتتحسب «تم التحصيل» غير بعد التأكيد.
        </p>
        <Button size="sm" variant="outline" onClick={() => setShowDone((v) => !v)}>
          {showDone ? "المعلّق بس" : "عرض المؤكَّد كمان"}
        </Button>
      </div>
      {loading && <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>}
      {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">مفيش تسليمات قيد المراجعة.</p>}
      {rows.map((r) => (
        <Card key={r.id} className="border-r-4" style={{ borderRightColor: r.status === "pending" ? "#F37346" : "#662D8C" }}>
          <CardContent className="p-3 space-y-2 text-sm">
            <ZodexReviewDetails r={r} orderState={r.order_id ? orderStates[r.order_id] : null} />
            {r.status === "pending" && <ZodexReviewConfirmRow r={r} onConfirmed={() => void load()} />}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default ZodexDeliveryReviewsTab;
