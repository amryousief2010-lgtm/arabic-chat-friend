import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cocgoApi, type CocgoReturnQueueRow } from "@/lib/cocgo/api";
import { rpcErrorMessage } from "@/lib/cocgo/format";

export const RETURN_PENDING_LABEL = "مرتجع من المندوب — بانتظار تأكيد المبيعات";

/**
 * Two buttons for one pending return request (م. عمرو — كارت t715s3471):
 * «تأكيد المرتجع» → orders.status = cancelled (مرتجع) through the normal path (stock returns as when sales cancels).
 * «رفض» (note required) → order stays pending, goes back to the courier with the reason.
 */
export function CocgoReturnDecision({ assignmentId, onDone }: { assignmentId: string; onDone?: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (d: "confirm" | "reject") => {
    if (d === "reject" && !note.trim()) { toast.error("اكتب سبب الرفض أولاً"); return; }
    if (d === "confirm" && !window.confirm('تأكيد المرتجع؟ الطلب هيبقى «مرتجع» في coceg والمخزون هيرجع لو كان مصروف.')) return;
    setBusy(true);
    try {
      await cocgoApi.decideReturn(assignmentId, d, note.trim() || null);
      toast.success(d === "confirm" ? "تم تأكيد المرتجع — وصل للمندوب" : "تم رفض المرتجع — الطلب رجع للمندوب");
      setNote(""); onDone?.();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-2" dir="rtl">
      <input className="w-full rounded-md border px-2 py-1 text-sm" value={note} onChange={(e) => setNote(e.target.value)}
        placeholder="ملاحظة (إجبارية عند الرفض)" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => decide("confirm")}>تأكيد المرتجع</Button>
        <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => decide("reject")}>رفض</Button>
      </div>
    </div>
  );
}

/** Panel in «الطلبات»: return requests from the private courier waiting for sales. Renders nothing when empty / not allowed. */
export function CocgoReturnRequestsPanel({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<CocgoReturnQueueRow[]>([]);
  const load = useCallback(async () => {
    try { setRows((await cocgoApi.salesReturnQueue()) ?? []); } catch { setRows([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel("cocgo-return-queue")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) void load();
      })
      .subscribe();
    const iv = window.setInterval(() => void load(), 60_000);
    return () => { void supabase.removeChannel(ch); window.clearInterval(iv); };
  }, [load]);

  if (rows.length === 0) return null;
  return (
    <div className="rounded-xl border-2 mb-4" style={{ borderColor: "#B42318", background: "#FEF7F7" }} dir="rtl">
      <div className="flex items-center gap-2 p-3 font-bold" style={{ color: "#B42318" }}>
        <Undo2 className="w-5 h-5" />
        {RETURN_PENDING_LABEL}
        <span className="rounded-full text-white text-xs px-2" style={{ background: "#B42318" }}>{rows.length}</span>
      </div>
      <div className="px-3 pb-3 space-y-2">
        {rows.map((r) => (
          <div key={r.assignment_id} className="rounded-lg bg-white border p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link to={"/orders/" + r.order_id} className="font-mono font-bold underline" dir="ltr">{r.order_number}</Link>
              <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300">{RETURN_PENDING_LABEL}</Badge>
              {r.area && <span className="text-muted-foreground">{r.area}</span>}
              <span className="text-xs text-muted-foreground">المندوب: {r.courier_name}</span>
            </div>
            {r.return_note && <div className="text-sm">ملاحظة المندوب: {r.return_note}</div>}
            <CocgoReturnDecision assignmentId={r.assignment_id} onDone={() => { void load(); onChanged?.(); }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default CocgoReturnRequestsPanel;
