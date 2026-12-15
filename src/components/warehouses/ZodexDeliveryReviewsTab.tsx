import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ordersPageHref } from "@/lib/ordersPageLink";

// «قيد المراجعة» — deliveries whose Zodex amount / items differ from the coc order, plus open waybill sync conflicts.
// Confirmation goes through the RPC confirm_zodex_delivery_review (sales manager / general / executive manager).

interface ReviewRow {
  id: string;
  kind: "delivery" | "sync_conflict";
  order_id: string | null;
  bill_no: string | null;
  status: "pending" | "confirmed";
  reasons: string[];
  order_number: string | null;
  customer_name: string | null;
  moderator_name: string | null;
  original_amount: number | null;
  delivered_amount: number | null;
  original_items: string | null;
  delivered_items: string | null;
  zodex_status_ar: string | null;
  created_at: string;
  confirmed_at: string | null;
}

const REASON_AR: Record<string, string> = {
  partial_delivery: "تسليم جزئي على زودكس",
  partial_return: "مرتجع جزئي على زودكس",
  amount_unknown: "مبلغ التحصيل مش متاح من زودكس",
  amount_differs: "المبلغ المحصّل مختلف",
  cod_changed_by_zodex: "زودكس غيّر مبلغ التحصيل",
  replacement_or_partial_service: "استبدال / جزئي",
  order_total_missing: "إجمالي الأوردر غير مسجل",
  coc_cancelled_but_zodex_delivered: "ملغي في coc ومُسلَّم في زودكس",
  manual_waybill: "بوليصة يدوي",
};
const reasonLabel = (r: string) => r.startsWith("waybill_sync_conflict") ? "تعارض بوليصة (" + r.split(":")[1] + ")" : (REASON_AR[r] || r);
/** coc order state shown on the card so the reviewer sees at a glance whether it was already handled. */
interface OrderState { status: string | null; collection_status: string | null }
const ORDER_STATUS_AR: Record<string, string> = {
  pending: "قيد الانتظار", processing: "جاري التجهيز", shipped: "تم الشحن", delivered: "تم التوصيل", cancelled: "مرتجع",
};
const ORDER_STATUS_COLOR: Record<string, string> = {
  pending: "#F37346", processing: "#662D8C", shipped: "#662D8C", delivered: "#15803D", cancelled: "#B42318",
};

const fmt = (n: number | null) => (n == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(n)));

export function ZodexDeliveryReviewsTab({ onCount }: { onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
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

  const confirm = async (r: ReviewRow) => {
    setBusy(r.id);
    const { error } = await (supabase as any).rpc("confirm_zodex_delivery_review", { p_review_id: r.id, p_note: notes[r.id] || null });
    setBusy(null);
    if (error) { toast.error("تعذر التأكيد: " + error.message); return; }
    toast.success(r.kind === "delivery" ? "تم تأكيد الاستلام رغم الاختلاف" : "تم إغلاق التعارض");
    void load();
  };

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
            <div className="flex items-center gap-2 flex-wrap">
              <Badge style={{ background: r.status === "pending" ? "#F37346" : "#662D8C", color: "#fff" }}>
                {r.status === "pending" ? "قيد المراجعة" : "تم التأكيد"}
              </Badge>
              <span className="font-bold" dir="ltr">{r.bill_no || "—"}</span>
              {r.order_id && r.order_number && (
                <Link to={ordersPageHref(r.order_number)} className="underline" style={{ color: "#A4288A" }} dir="ltr"
                  title="فتح الأوردر في صفحة الطلبات">{r.order_number}</Link>
              )}
              {r.zodex_status_ar && <span className="text-muted-foreground">زودكس: {r.zodex_status_ar}</span>}
            </div>
            {r.order_id && orderStates[r.order_id] && (() => {
              const st = orderStates[r.order_id!];
              const collected = st.collection_status === "collected";
              return (
                <div className="flex items-center gap-2 flex-wrap text-xs" data-testid={"order-state-" + (r.order_number || r.id)}>
                  <span className="text-muted-foreground">حالة الأوردر في coc:</span>
                  <Badge variant="outline" style={{ borderColor: ORDER_STATUS_COLOR[st.status || ""] || "#662D8C", color: ORDER_STATUS_COLOR[st.status || ""] || "#662D8C" }}>
                    {ORDER_STATUS_AR[st.status || ""] || st.status || "—"}
                  </Badge>
                  <Badge variant="outline" style={{ borderColor: collected ? "#15803D" : "#9CA3AF", color: collected ? "#15803D" : "#6B7280" }}>
                    {collected ? "تم التحصيل" : "لم يتم التحصيل"}
                  </Badge>
                </div>
              );
            })()}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              <div>العميل: <b>{r.customer_name || "—"}</b></div>
              <div>الموديريتور: <b>{r.moderator_name || "—"}</b></div>
              {r.kind === "delivery" && (
                <div>المبلغ: الأصلي <b dir="ltr">{fmt(r.original_amount)}</b> ← المحصّل <b dir="ltr" style={{ color: "#A4288A" }}>{fmt(r.delivered_amount)}</b> ج</div>
              )}
              <div>السبب: {(r.reasons || []).map(reasonLabel).join("، ") || "—"}</div>
            </div>
            {r.kind === "delivery" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
                <div>الأصناف الأصلية: {r.original_items || "—"}</div>
                <div>الأصناف على زودكس: {r.delivered_items || "غير متاحة من زودكس"}</div>
              </div>
            )}
            {r.status === "pending" && (
              <div className="flex gap-2 items-center">
                <Input className="h-8 text-xs" placeholder="ملاحظة (اختياري)" value={notes[r.id] || ""}
                  onChange={(e) => setNotes((m) => ({ ...m, [r.id]: e.target.value }))} />
                <Button size="sm" disabled={busy === r.id} onClick={() => confirm(r)} style={{ background: "#A4288A", color: "#fff" }}>
                  {busy === r.id ? "جارٍ..." : r.kind === "delivery" ? "تأكيد الاستلام رغم الاختلاف" : "تمت المراجعة"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default ZodexDeliveryReviewsTab;
