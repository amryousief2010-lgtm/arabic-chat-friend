import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { DEPOSIT_METHOD_LABEL, type DepositMethod, remainingAfterPrepaid, validateDeposit } from "@/lib/orders/deposit";

const BRAND = { magenta: "#A4288A", purple: "#662D8C", orange: "#F37346" };
const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٫,]/g, ".");
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";

/** تسجيل عربون (مدفوع مقدماً) على طلب قبل التسليم — بيكلّم order_set_prepaid_deposit. */
export default function OrderDepositDialog({ open, onOpenChange, order, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  order: { id: string; order_number: string; total: number; deposit_amount?: number | null; deposit_method?: string | null; instapay_amount?: number | null; vodafone_cash_amount?: number | null; bank_transfer_amount?: number | null; payment_status?: string | null };
  onSaved: () => void;
}) {
  // الأب بيعيد تركيب الحوار مع كل فتح (key) → القيم الابتدائية تتقري من الطلب من غير useEffect
  const [amount, setAmount] = useState(order.deposit_amount ? String(order.deposit_amount) : "");
  const savedMethod = order.deposit_method && order.deposit_method in DEPOSIT_METHOD_LABEL ? order.deposit_method as DepositMethod : "";
  const [method, setMethod] = useState<DepositMethod | "">(savedMethod);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const amt = Number(amount || 0);
  const remaining = remainingAfterPrepaid({ ...order, deposit_amount: Number.isFinite(amt) ? amt : 0 });
  const err = validateDeposit({ amount, total: order.total, method, note });

  const save = async () => {
    if (err || busy) return;
    setBusy(true);
    try {
      const rpc = supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
      const { error } = await rpc.call(supabase, "order_set_prepaid_deposit", {
        p_order_id: order.id, p_amount: amt, p_method: method, p_note: note.trim() || null,
      });
      if (error) throw error;
      toast.success("تم تسجيل العربون — المندوب هيحصّل الباقي " + fmt(remaining));
      onOpenChange(false);
      onSaved();
    } catch (e: unknown) {
      toast.error((e as { message?: string } | null)?.message || "تعذّر تسجيل العربون");
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent dir="rtl" className="max-w-md" style={{ fontFamily: "Cairo, sans-serif" }} data-testid="deposit-dialog">
        <DialogHeader>
          <DialogTitle style={{ color: BRAND.purple }}>🧾 تسجيل عربون — <span dir="ltr">{order.order_number}</span></DialogTitle>
          <DialogDescription>العربون يتسجّل قبل التسليم فقط. المندوب هيحصّل الباقي بس، وهيشوف المدفوع مقدماً على كارت الطلب.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>مبلغ العربون (ج.م)</Label>
            <Input dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(toLatin(e.target.value))} placeholder="0" data-testid="deposit-amount" />
          </div>
          <div>
            <Label>طريقة دفع العربون</Label>
            <select className="w-full rounded-md border px-3 py-2 text-sm bg-background" value={method} onChange={(e) => setMethod(e.target.value as DepositMethod | "")} data-testid="deposit-method">
              <option value="">اختر الطريقة</option>
              {(Object.keys(DEPOSIT_METHOD_LABEL) as DepositMethod[]).map((k) => <option key={k} value={k}>{DEPOSIT_METHOD_LABEL[k]}</option>)}
            </select>
          </div>
          <div>
            <Label>ملاحظة / رقم مرجع التحويل {method === "other" ? "(إجباري)" : "(اختياري)"}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="rounded-lg p-3 text-sm space-y-1" style={{ background: "#F6EEF9", border: "1px solid " + BRAND.magenta }}>
            <div className="flex justify-between"><span>إجمالي الطلب</span><b dir="ltr">{fmt(order.total)}</b></div>
            <div className="flex justify-between" style={{ color: BRAND.orange }}><span>مدفوع مقدماً</span><b dir="ltr">- {fmt(order.total - remaining)}</b></div>
            <div className="flex justify-between" style={{ color: BRAND.purple }}><span className="font-bold">الباقي مع المندوب</span><b dir="ltr">{fmt(remaining)}</b></div>
          </div>
          {err && amount !== "" && <p className="text-sm" style={{ color: "#B42318" }}>{err}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button onClick={save} disabled={!!err || busy} style={{ background: BRAND.magenta }} data-testid="deposit-save">{busy ? "جارِ الحفظ…" : "حفظ العربون"}</Button>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
