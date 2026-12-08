import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cocgoApi, type CocgoFeeBadge as FeeBadge } from "@/lib/cocgo/api";
import { CocgoReturnDecision, RETURN_PENDING_LABEL } from "@/components/orders/CocgoReturnRequestsPanel";
import { formatEGP, rpcErrorMessage } from "@/lib/cocgo/format";

const TONE: Record<FeeBadge["tone"], string> = {
  ok: "bg-emerald-100 text-emerald-800 border-emerald-300",
  warn: "bg-orange-100 text-orange-800 border-orange-300",
  wait: "bg-purple-100 text-purple-800 border-purple-300",
  none: "bg-muted text-muted-foreground",
};

/**
 * cocgo delivery-fee badge + sales decision for one order (private courier only).
 * Non-box: accept / reject the courier's amount (accept changes the order's delivery fee — explicit action).
 * Box offer: box shipping never changes; if the customer agrees, the difference is added as a separate
 * line «فرق توصيل مندوب خاص»; if not, the refusal is recorded and sales decides to cancel or keep.
 */
export function CocgoFeeBadge({ orderId, onChanged }: { orderId: string; onChanged?: () => void }) {
  const [b, setB] = useState<FeeBadge | null>(null);
  const [ret, setRet] = useState<{ assignment_id: string; return_note: string | null } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const rows = await cocgoApi.feeBadges([orderId]); setB(rows?.[0] ?? null); } catch { setB(null); }
  }, [orderId]);
  useEffect(() => { void load(); }, [load]);
  const loadReturn = useCallback(async () => {
    try {
      const rows = await cocgoApi.salesReturnQueue();
      const hit = rows?.find((r) => r.order_id === orderId);
      setRet(hit ? { assignment_id: hit.assignment_id, return_note: hit.return_note } : null);
    } catch { setRet(null); }
  }, [orderId]);
  useEffect(() => { void loadReturn(); }, [loadReturn]);
  if (!ret && (!b || (!b.badge && !b.courier_state_label))) return null;

  const decide = async (d: "accept" | "reject" | "customer_agreed" | "customer_refused") => {
    setBusy(true);
    try { await cocgoApi.decideFee(b!.assignment_id, d, note.trim() || null); toast.success("تم تسجيل القرار"); setNote(""); await load(); onChanged?.(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  const diff = Number(b?.difference ?? 0);

  return (
    <div className="rounded-lg border p-3 space-y-2" dir="rtl">
      {b && (
        <div className="flex items-center gap-2 flex-wrap">
          <Truck className="w-4 h-4 text-primary" />
          <Badge variant="outline" className={TONE[b.tone]}>{b.badge}</Badge>
          <span className="text-xs text-muted-foreground">المندوب: {b.courier_name}</span>
        </div>
      )}
      {ret && (
        <div className="rounded-md border border-red-300 bg-red-50 p-2 space-y-2">
          <div className="text-sm font-bold text-red-700">{RETURN_PENDING_LABEL}</div>
          {ret.return_note && <div className="text-sm">ملاحظة المندوب: {ret.return_note}</div>}
          <CocgoReturnDecision assignmentId={ret.assignment_id} onDone={() => { void loadReturn(); void load(); onChanged?.(); }} />
        </div>
      )}
      {b?.courier_state_label && (
        <div className="text-sm"><span className="text-muted-foreground">حالة المندوب: </span><b style={{ color: "#662D8C" }}>{b.courier_state_label}</b></div>
      )}
      {b && b.fee_proposed != null && (
        <div className="text-sm">
          {b.fee_is_box
            ? <>شحن البوكس (ثابت): {formatEGP(b.fee_base ?? 0)} — المندوب: {formatEGP(b.fee_proposed)} — <b>الفرق: {formatEGP(diff)}</b></>
            : <>المسجّل: {formatEGP(b.fee_base ?? 0)} — المندوب اقترح: <b>{formatEGP(b.fee_proposed)}</b></>}
          {b.fee_note && <div className="text-xs text-muted-foreground">ملاحظة المندوب: {b.fee_note}</div>}
          {b.fee_decision_note && <div className="text-xs text-muted-foreground">قرار المبيعات: {b.fee_decision_note}</div>}
        </div>
      )}
      {b && b.can_decide && (
        <div className="space-y-2">
          {b.fee_is_box && <div className="text-xs text-orange-700">بلّغ العميل بالفرق. عند الموافقة يُضاف سطر منفصل «فرق توصيل مندوب خاص» على المطلوب تحصيله، وسعر شحن البوكس لا يتغير.</div>}
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={b.fee_is_box ? "رد العميل (إجباري عند الرفض): إلغاء أم استمرار بسعر البوكس؟" : "ملاحظة (إجبارية عند الرفض)"} />
          <div className="flex gap-2 flex-wrap">
            {b.fee_is_box ? (
              <>
                <Button size="sm" disabled={busy} onClick={() => decide("customer_agreed")}>العميل وافق (+{formatEGP(diff)})</Button>
                <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => decide("customer_refused")}>العميل رفض</Button>
              </>
            ) : (
              <>
                <Button size="sm" disabled={busy} onClick={() => decide("accept")}>موافقة على {formatEGP(b.fee_proposed ?? 0)}</Button>
                <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => decide("reject")}>رفض</Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CocgoFeeBadge;
