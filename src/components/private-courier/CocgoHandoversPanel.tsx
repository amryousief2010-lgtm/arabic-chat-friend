import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cocgoApi, type CocgoStaffHandover } from "@/lib/cocgo/api";
import { formatEGP, rpcErrorMessage } from "@/lib/cocgo/format";

const egp = (n: number | null | undefined) => formatEGP(Number(n ?? 0));
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("en-GB", { timeZone: "Africa/Cairo" }) : "—");
const STATUS: Record<CocgoStaffHandover["status"], { label: string; cls: string }> = {
  pending: { label: "بانتظار تأكيد المحاسب", cls: "bg-[#FDE7DD] text-[#F37346] border-[#F37346]" },
  confirmed: { label: "مؤكَّد", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  rejected: { label: "مرفوض", cls: "bg-red-50 text-red-700 border-red-300" },
};

export const COCGO_TREASURY_POST_LINE = "المبلغ هيتسجّل وارد في خزنة المخزن الرئيسي — توريد مندوب";
export const COCGO_ZERO_AMOUNT_HINT = "لا يمكن تأكيد توريد بمبلغ صفر — ارفض التوريد أو اكتب المبلغ المستلم فعلاً";

export function cocgoConfirmAmountBlocked(raw: string) {
  const trimmed = raw.trim();
  if (trimmed === "") return true;
  const amt = Number(trimmed);
  return Number.isNaN(amt) || amt <= 0;
}

export function cocgoTreasuryReference(handoverId: string) {
  return `cocgo:${handoverId}`;
}

/**
 * «توريدات المندوب الخاص (cocgo)» — the accountant confirms (or rejects) the cash the private courier
 * declared in /go, from inside coceg («تقرير التحصيل»). Confirming marks the orders collected
 * and always posts the received amount into the main warehouse treasury.
 */
export function CocgoHandoversPanel() {
  const [rows, setRows] = useState<CocgoStaffHandover[]>([]);
  const [received, setReceived] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try { setRows((await cocgoApi.staffHandovers(null)) ?? []); } catch { setRows([]); }
    finally { setLoaded(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel("cocgo-handovers")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) void load();
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [load]);

  if (!loaded || rows.length === 0) return null;
  const pending = rows.filter((r) => r.status === "pending").length;

  const confirm = async (h: CocgoStaffHandover) => {
    const val = received[h.handover_id] ?? String(h.expected_cash ?? 0);
    const amt = Number(val);
    const note = (notes[h.handover_id] ?? "").trim();
    if (cocgoConfirmAmountBlocked(val)) { toast.error(COCGO_ZERO_AMOUNT_HINT); return; }
    if (Math.abs(amt - Number(h.expected_cash)) > 0.01 && !note) { toast.error("يوجد فرق — اكتب ملاحظة"); return; }
    if (!window.confirm(`تأكيد استلام ${egp(amt)} من المندوب ${h.courier_name}؟\n${COCGO_TREASURY_POST_LINE}`)) return;
    setBusy(h.handover_id);
    try { await cocgoApi.confirmHandover(h.handover_id, amt, note || null, true); toast.success("تم تأكيد استلام النقدية"); await load(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(null); }
  };
  const reject = async (h: CocgoStaffHandover) => {
    const reason = (notes[h.handover_id] ?? "").trim();
    if (!reason) { toast.error("اكتب سبب الرفض في خانة الملاحظة"); return; }
    setBusy(h.handover_id);
    try { await cocgoApi.rejectHandover(h.handover_id, reason); toast.success("تم رفض التوريد — المندوب هيعيد التوريد"); await load(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(null); }
  };

  return (
    <Card className="border-2" style={{ borderColor: "#662D8C" }} dir="rtl">
      <CardContent className="p-3 space-y-3">
        <div className="flex items-center gap-2 font-bold" style={{ color: "#662D8C" }}>
          <Wallet className="w-5 h-5" style={{ color: "#A4288A" }} />
          توريدات المندوب الخاص (cocgo)
          {pending > 0 && <span className="rounded-full text-white text-xs px-2" style={{ background: "#F37346" }}>{pending}</span>}
        </div>
        {rows.map((h) => {
          const st = STATUS[h.status];
          const val = received[h.handover_id] ?? String(h.expected_cash ?? 0);
          const treasuryRef = cocgoTreasuryReference(h.handover_id);
          const confirmBlocked = cocgoConfirmAmountBlocked(val);
          return (
            <div key={h.handover_id} className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <b>{h.courier_name}</b>
                <Badge variant="outline" className={st.cls}>{st.label}</Badge>
                <span className="text-xs text-muted-foreground" dir="ltr">{dt(h.declared_at)}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                <div><div className="text-xs text-muted-foreground">المبلغ المعلن</div><b>{egp(h.declared_amount)}</b></div>
                <div><div className="text-xs text-muted-foreground">كاش محصّل</div><b>{egp(h.cash_collected)}</b></div>
                <div><div className="text-xs text-muted-foreground">شحن احتفظ به المندوب</div><b>{egp(h.shipping_kept)}</b></div>
                <div><div className="text-xs text-muted-foreground">المستحق للشركة</div><b style={{ color: "#662D8C" }}>{egp(h.expected_cash)}</b></div>
              </div>
              <div className="text-xs text-muted-foreground">الطلبات ({h.orders_count}): <span dir="ltr">{h.order_numbers ?? "—"}</span></div>
              {h.declare_note && <div className="text-xs">ملاحظة المندوب: {h.declare_note}</div>}
              {h.status === "confirmed" && (
                <div className="text-xs text-emerald-800">
                  المستلم: {egp(h.received_amount)} — الفرق: {egp(h.variance)} — {dt(h.confirmed_at)}
                  {h.posted_to_treasury ? (
                    <>
                      {" — مضاف لخزينة المخزن الرئيسي — "}
                      <span dir="ltr" data-testid={`cocgo-treasury-ref-${h.handover_id}`}>{treasuryRef}</span>
                    </>
                  ) : ""}
                  {h.confirm_note ? ` — ${h.confirm_note}` : ""}
                </div>
              )}
              {h.status === "rejected" && <div className="text-xs text-red-700">سبب الرفض: {h.rejection_reason}</div>}
              {h.status === "pending" && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <label className="text-sm">المبلغ المستلم فعلاً
                      <input className="w-full rounded-md border px-2 py-1" dir="ltr" inputMode="decimal" value={val}
                        onChange={(e) => setReceived((r) => ({ ...r, [h.handover_id]: e.target.value }))} />
                    </label>
                    <label className="text-sm">ملاحظة (إجبارية لو فيه فرق، وسبب الرفض)
                      <input className="w-full rounded-md border px-2 py-1" value={notes[h.handover_id] ?? ""}
                        onChange={(e) => setNotes((r) => ({ ...r, [h.handover_id]: e.target.value }))} />
                    </label>
                  </div>
                  <p className="text-xs font-medium" style={{ color: "#662D8C" }} data-testid={`cocgo-treasury-line-${h.handover_id}`}>
                    {COCGO_TREASURY_POST_LINE}
                  </p>
                  {confirmBlocked && (
                    <p className="text-xs text-red-700" data-testid={`cocgo-zero-amount-hint-${h.handover_id}`}>
                      {COCGO_ZERO_AMOUNT_HINT}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy === h.handover_id || confirmBlocked} onClick={() => confirm(h)}>تأكيد الاستلام</Button>
                    <Button size="sm" variant="outline" disabled={busy === h.handover_id} onClick={() => reject(h)}>رفض</Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default CocgoHandoversPanel;
