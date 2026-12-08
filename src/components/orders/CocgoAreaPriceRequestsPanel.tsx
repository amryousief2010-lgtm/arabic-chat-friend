import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MapPinned } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cocgoApi, type CocgoAreaPriceQueueRow } from "@/lib/cocgo/api";
import { rpcErrorMessage } from "@/lib/cocgo/format";

const TITLE = "أسعار مناطق المندوب الخاص بانتظار الموافقة";
const money = (n: number | null | undefined) => (n == null ? "—" : Number(n).toLocaleString("en-US") + " ج.م");

/**
 * لوحة في «الطلبات»: اقتراحات أسعار المناطق من المندوب الخاص (م. عمرو — كارت t721s3521: «كيمو يقترح والمبيعات أو الإدارة توافق»).
 * الموافقة تحفظ السعر المعتمد للمنطقة (يظهر للمندوب كسعر مقترح افتراضي فقط، وتأكيد سعر كل طلب كما هو).
 * لا تكتب على orders.delivery_fee أو private_delivery_pricing أو شحن البوكسات.
 */
function Decision({ row, onDone }: { row: CocgoAreaPriceQueueRow; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (d: "approve" | "reject") => {
    if (d === "reject" && !note.trim()) { toast.error("اكتب سبب الرفض أولاً"); return; }
    setBusy(true);
    try {
      await cocgoApi.decideAreaPrice(row.proposal_id, d, note.trim() || null);
      toast.success(d === "approve" ? "تم اعتماد سعر " + row.area + " — وصل للمندوب" : "تم رفض الاقتراح — وصل السبب للمندوب");
      setNote(""); onDone();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      <input className="w-full rounded-md border px-2 py-1 text-sm" value={note} onChange={(e) => setNote(e.target.value)}
        placeholder="ملاحظة (إجبارية عند الرفض)" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => decide("approve")} style={{ background: "#662D8C" }}>اعتماد {money(row.proposed_price)}</Button>
        <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => decide("reject")}>رفض</Button>
      </div>
    </div>
  );
}

export function CocgoAreaPriceRequestsPanel({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<CocgoAreaPriceQueueRow[]>([]);
  const load = useCallback(async () => {
    try { setRows((await cocgoApi.areaPriceQueue()) ?? []); } catch { setRows([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel("cocgo-area-price-queue")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) void load();
      })
      .subscribe();
    const iv = window.setInterval(() => void load(), 60_000);
    return () => { void supabase.removeChannel(ch); window.clearInterval(iv); };
  }, [load]);

  if (rows.length === 0) return null;
  return (
    <div className="rounded-xl border-2 mb-4" style={{ borderColor: "#662D8C", background: "#FAF5FC" }} dir="rtl">
      <div className="flex items-center gap-2 p-3 font-bold" style={{ color: "#662D8C" }}>
        <MapPinned className="w-5 h-5" />
        {TITLE}
        <span className="rounded-full text-white text-xs px-2" style={{ background: "#A4288A" }}>{rows.length}</span>
      </div>
      <div className="px-3 pb-3 space-y-2">
        {rows.map((r) => (
          <div key={r.proposal_id} className="rounded-lg bg-white border p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">{r.area}</span>
              <span className="text-muted-foreground">{r.governorate}</span>
              <span className="text-xs text-muted-foreground">المندوب: {r.courier_name}</span>
              {r.open_orders > 0 && <span className="text-xs rounded-full px-2 border" style={{ borderColor: "#F37346", color: "#B54A1F" }}>{r.open_orders} طلب مفتوح</span>}
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div><div className="text-xs text-muted-foreground">السعر الحالي</div><div className="font-bold">{money(r.current_price)}</div></div>
              <div><div className="text-xs text-muted-foreground">المعتمد حالياً</div><div className="font-bold">{money(r.approved_price)}</div></div>
              <div><div className="text-xs text-muted-foreground">المقترح</div><div className="font-bold" style={{ color: "#A4288A" }}>{money(r.proposed_price)}</div></div>
            </div>
            <div className="text-sm">ملاحظة المندوب: {r.note}</div>
            <Decision row={r} onDone={() => { void load(); onChanged?.(); }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default CocgoAreaPriceRequestsPanel;
