import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cocgoApi, type CocgoSalesQueueRow } from "@/lib/cocgo/api";
import { formatEGP, rpcErrorMessage } from "@/lib/cocgo/format";

const egp = (n: number | null | undefined) => formatEGP(Number(n ?? 0));

/**
 * «اقتراحات المندوب الخاص» — sales sees, inside coceg «الطلبات», every delivery-fee proposal the
 * private courier made in /go, and decides here. Non-box: accept / reject. Box: customer agreed
 * (separate line «فرق توصيل مندوب خاص») / customer refused. Renders nothing when there is nothing to decide
 * or the user cannot decide.
 * `embedded`: shown inside the «المندوب الخاص» drawer on the Orders page (no outer frame / collapse; says so when empty).
 */
export function CocgoSalesQueuePanel({ onChanged, embedded = false }: { onChanged?: () => void; embedded?: boolean }) {
  const [rows, setRows] = useState<CocgoSalesQueueRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  const load = useCallback(async () => {
    try { setRows((await cocgoApi.salesQueue()) ?? []); } catch { setRows([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel("cocgo-sales-queue")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) void load();
      })
      .subscribe();
    const iv = window.setInterval(() => void load(), 60_000);
    return () => { void supabase.removeChannel(ch); window.clearInterval(iv); };
  }, [load]);

  if (rows.length === 0) return embedded ? <p className="text-sm text-muted-foreground" dir="rtl">مفيش مبالغ توصيل محتاجة قرار دلوقتي.</p> : null;

  /** t750u: مبلغ كتبه المندوب بنفسه (مفيش مبلغ مسجّل) — مؤكَّد للتسليم، والمبيعات تراجعه بس */
  const review = async (r: CocgoSalesQueueRow) => {
    setBusy(r.assignment_id);
    try {
      await cocgoApi.reviewCourierFee(r.assignment_id, (notes[r.assignment_id] ?? "").trim() || null);
      toast.success("تمت المراجعة");
      await load(); onChanged?.();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(null); }
  };

  const decide = async (r: CocgoSalesQueueRow, d: "accept" | "reject" | "customer_agreed" | "customer_refused") => {
    const note = (notes[r.assignment_id] ?? "").trim();
    if ((d === "reject" || d === "customer_refused") && !note) { toast.error("اكتب السبب / رد العميل أولاً"); return; }
    setBusy(r.assignment_id);
    try {
      await cocgoApi.decideFee(r.assignment_id, d, note || null);
      toast.success("تم تسجيل القرار — وصل للمندوب");
      await load(); onChanged?.();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(null); }
  };

  return (
    <div className={embedded ? "" : "rounded-xl border-2 mb-4"} style={embedded ? undefined : { borderColor: "#A4288A", background: "#FBF7FD" }} dir="rtl">
      {!embedded && <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between p-3">
        <span className="flex items-center gap-2 font-bold" style={{ color: "#662D8C" }}>
          <Truck className="w-5 h-5" style={{ color: "#A4288A" }} />
          مبالغ توصيل المندوب الخاص (البوكسات للقرار — العادي للمعرفة فقط)
          <span className="rounded-full text-white text-xs px-2" style={{ background: "#F37346" }}>{rows.length}</span>
        </span>
        <span className="text-xs text-muted-foreground">{open ? "إخفاء" : "عرض"}</span>
      </button>}
      {(open || embedded) && (
        <div className={embedded ? "space-y-2" : "px-3 pb-3 space-y-2"}>
          {rows.map((r) => {
            const diff = Number(r.difference ?? 0);
            const note = notes[r.assignment_id] ?? "";
            const entered = r.fee_status === "confirmed"; // المندوب كتب المبلغ بنفسه — للمراجعة
            if (entered) return (
              <div key={r.assignment_id} className="rounded-lg bg-white border p-3 space-y-2" data-testid="queue-courier-entered">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link to={"/orders/" + r.order_id} className="font-mono font-bold underline" dir="ltr">{r.order_number}</Link>
                  <Badge variant="outline" className="bg-[#F3E3EF] text-[#A4288A] border-[#A4288A]">{r.badge}</Badge>
                  {r.area && <span className="text-muted-foreground">{r.area}</span>}
                  <span className="text-xs text-muted-foreground">المندوب: {r.courier_name}</span>
                </div>
                <div className="text-sm">
                  مفيش مبلغ توصيل مسجّل — المندوب كتب: <b>{Number(r.fee_proposed ?? 0) > 0 ? egp(r.fee_proposed) : "بدون مصاريف توصيل"}</b>
                  {r.fee_note && <div className="text-xs text-muted-foreground">ملاحظة المندوب: {r.fee_note}</div>}
                  <div className="text-xs text-muted-foreground">
                    {Number(r.fee_proposed ?? 0) > 0
                      ? "المبلغ ده بيتحصّل من العميل فوق إجمالي الطلب ويفضل مع المندوب. الطلب نفسه ماتغيّرش."
                      : "المندوب سجّل التسليم من غير مصاريف توصيل — ماتحصّلش شحن من العميل. الطلب نفسه ماتغيّرش."}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground" data-testid="queue-info-only">للمعرفة فقط — مفيش موافقة مطلوبة.</div>
              </div>
            );
            return (
              <div key={r.assignment_id} className="rounded-lg bg-white border p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link to={`/orders/${r.order_id}`} className="font-mono font-bold underline" dir="ltr">{r.order_number}</Link>
                  <Badge variant="outline" className="bg-[#FDE7DD] text-[#F37346] border-[#F37346]">{r.badge}</Badge>
                  {r.area && <span className="text-muted-foreground">{r.area}</span>}
                  <span className="text-xs text-muted-foreground">المندوب: {r.courier_name}</span>
                </div>
                <div className="text-sm">
                  {r.fee_is_box
                    ? <>شحن البوكس (ثابت): {egp(r.fee_base)} — المندوب حدد: <b>{egp(r.fee_proposed)}</b> — <b>الفرق: {egp(diff)}</b></>
                    : <>المسجّل: {egp(r.fee_base)} — المندوب اقترح: <b>{egp(r.fee_proposed)}</b></>}
                  {r.fee_note && <div className="text-xs text-muted-foreground">ملاحظة المندوب: {r.fee_note}</div>}
                </div>
                {r.fee_is_box && (
                  <div className="text-xs" style={{ color: "#F37346" }}>
                    بلّغي العميل بالفرق. لو وافق بيتضاف سطر منفصل «فرق توصيل مندوب خاص» على المطلوب تحصيله، وشحن البوكس مايتغيرش.
                  </div>
                )}
                <input className="w-full rounded-md border px-2 py-1 text-sm" value={note}
                  onChange={(e) => setNotes((n) => ({ ...n, [r.assignment_id]: e.target.value }))}
                  placeholder={r.fee_is_box ? "رد العميل (إجباري عند الرفض): إلغاء أم استمرار بسعر البوكس؟" : "ملاحظة (إجبارية عند الرفض)"} />
                <div className="flex flex-wrap gap-2">
                  {r.fee_is_box ? (
                    <>
                      <Button size="sm" disabled={busy === r.assignment_id} onClick={() => decide(r, "customer_agreed")}>العميل وافق (+{egp(diff)})</Button>
                      <Button size="sm" variant="outline" disabled={busy === r.assignment_id || !note.trim()} onClick={() => decide(r, "customer_refused")}>العميل رفض</Button>
                    </>
                  ) : (
                    <div className="text-xs text-muted-foreground" data-testid="queue-regular-info">
                      اقتراح قديم لطلب عادي — للمعرفة فقط. المندوب بيسجّل مبلغ الشحن حسب سعر المنطقة بنفسه من غير موافقة المبيعات.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CocgoSalesQueuePanel;
