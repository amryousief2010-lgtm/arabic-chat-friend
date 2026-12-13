import { useState } from "react";
import { toast } from "sonner";
import { Wallet, Clock, CheckCircle2 } from "lucide-react";
import { type CocgoOrder, type CocgoSummary } from "@/lib/cocgo/api";
import { cocgoApi } from "@/lib/cocgo/goApi";
import { COCGO_COLORS as C, GOLDEN as G, formatEGP, rpcErrorMessage, toLatinDigits } from "@/lib/cocgo/format";
import { Btn, Field, inputCls, inputStyle, fmtDateTime } from "./ui";
import { prepaidSummary } from "@/lib/cocgo/prepaid";

const METHOD_LABEL: Record<string, string> = {
  cash: "كاش", vodafone_cash: "فودافون كاش (للشركة)", instapay: "إنستاباي (للشركة)", prepaid: "مدفوع مسبقاً", none: "بدون تحصيل",
};

function DueRow({ o }: { o: CocgoOrder }) {
  const cash = o.payment_method === "cash";
  const pp = prepaidSummary(o);
  return (
    <div className="bg-white rounded-xl" style={{ padding: G.sm + 2, marginBottom: G.sm, borderInlineStart: `4px solid ${o.handover_id ? C.orange : C.magenta}` }}>
      <div className="flex items-center justify-between">
        <span className="font-bold" dir="ltr" style={{ fontSize: 14, color: "#6b5b78" }}>{o.order_number}</span>
        <span dir="ltr" style={{ fontSize: 12, color: "#8a7a96" }}>{fmtDateTime(o.delivered_at)}</span>
      </div>
      <div className="font-bold" style={{ fontSize: G.md, color: C.purple }}>{o.customer_name || "عميل"}</div>
      {(o.area || o.area_governorate) && <div style={{ fontSize: 13, color: "#4b3d57" }}>{[o.area, o.area_governorate].filter(Boolean).join(" — ")}</div>}
      {pp.hasPrepaid && (
        <div data-testid="due-prepaid" style={{ fontSize: 12, color: C.orange, marginTop: 2 }}>
          مدفوع مقدماً للشركة {formatEGP(pp.prepaid)} من إجمالي {formatEGP(pp.total)} — مش ضمن المستحق عليك
        </div>
      )}
      <div className="grid grid-cols-3 gap-1 text-center" style={{ marginTop: G.xs, fontSize: 12 }}>
        <div className="rounded-lg" style={{ background: "#F7F2FA", padding: G.xs }}>
          <div style={{ color: "#6b5b78" }}>المحصَّل</div>
          <b style={{ fontSize: 14 }}>{formatEGP(o.amount_collected ?? 0)}</b>
          <div style={{ color: "#8a7a96" }}>{METHOD_LABEL[o.payment_method ?? ""] ?? "—"}</div>
        </div>
        <div className="rounded-lg" style={{ background: "#F7F2FA", padding: G.xs }}>
          <div style={{ color: "#6b5b78" }}>شحن احتفظت به</div>
          <b style={{ fontSize: 14 }}>{formatEGP(o.shipping_kept)}</b>
        </div>
        <div className="rounded-lg" style={{ background: "#FDE7DD", padding: G.xs }}>
          <div style={{ color: C.orange }}>الصافي للشركة</div>
          <b style={{ fontSize: 14, color: C.purple }}>{formatEGP(o.net_due)}</b>
          {!cash && <div style={{ color: "#8a7a96" }}>لا نقدية معك</div>}
        </div>
      </div>
    </div>
  );
}

/** «المبالغ المستحقة»: every delivered order stays here until the accountant confirms the cash. */
export function CashDueView({ s, rows, onDone, feeBlockedOnRoad = 0, onOpenRoad }: {
  s: CocgoSummary | null; rows: CocgoOrder[]; onDone: () => void;
  /** طلبات في الطريق مبلغ توصيلها لسه مش مؤكَّد (بتمنع تسجيل «تم التوصيل») */
  feeBlockedOnRoad?: number; onOpenRoad?: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!s) return null;
  const unhanded = rows.filter((r) => !r.handover_id);
  const waiting = rows.filter((r) => !!r.handover_id);
  const pending = s.pending_handover;
  const submit = async () => {
    setBusy(true);
    try {
      await cocgoApi.declareHandover(Number(amount), note.trim() || null);
      toast.success("تم تسجيل التوريد — بانتظار تأكيد المحاسب"); setAmount(""); setNote(""); onDone();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <section style={{ padding: G.md }}>
      <div className="rounded-2xl text-white" style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.magenta})`, padding: G.lg }}>
        <div style={{ fontSize: 14, opacity: 0.9 }}>المبالغ المستحقة عليك للشركة</div>
        <div className="font-extrabold" style={{ fontSize: G.xl - 4 }}>{formatEGP(s.cash_due_net ?? 0)}</div>
        <div style={{ fontSize: 13, opacity: 0.9 }}>
          <span dir="ltr">{s.cash_due_unhanded_count ?? 0}</span> طلب لم يُورَّد بعد · <span dir="ltr">{s.cash_due_pending_count ?? 0}</span> بانتظار تأكيد المحاسب
        </div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: G.xs }}>الصافي = المحصَّل نقداً − مصاريف الشحن التي تحتفظ بها. الطلب يختفي من هنا بعد تأكيد المحاسب فقط.</div>
      </div>

      {pending ? (
        <div className="bg-white rounded-2xl" style={{ padding: G.md, marginTop: G.md, borderInlineStart: `6px solid ${C.orange}` }}>
          <div className="font-bold" style={{ color: C.orange }}>توريد بانتظار تأكيد المحاسب</div>
          <div style={{ fontSize: 14 }}>المبلغ المعلن: {formatEGP(pending.declared_amount)} — المستحق: {formatEGP(pending.expected_cash)}</div>
        </div>
      ) : unhanded.length > 0 ? (
        <div className="bg-white rounded-2xl" style={{ padding: G.md, marginTop: G.md }}>
          <Field label="المبلغ الذي ستسلّمه للمحاسب">
            <input className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={amount}
              onChange={(e) => setAmount(toLatinDigits(e.target.value))} placeholder={String(s.cash_in_hand)} />
          </Field>
          <Field label="ملاحظة (اختياري)">
            <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Btn tone="orange" className="w-full" disabled={busy || amount === ""} onClick={submit}>
            <span className="inline-flex items-center gap-1"><Wallet size={18} />تسليم النقدية للمحاسب</span>
          </Btn>
        </div>
      ) : null}

      <h2 className="flex items-center gap-1 font-extrabold" style={{ fontSize: G.md + 2, color: C.purple, margin: `${G.lg}px 0 ${G.sm}px` }}>
        <Wallet size={20} color={C.magenta} />لم يُورَّد بعد <span className="rounded-full text-white" dir="ltr" style={{ background: C.magenta, fontSize: 12, padding: "0 8px" }}>{unhanded.length}</span>
      </h2>
      {unhanded.length === 0 ? <p style={{ fontSize: 14, color: "#6b5b78" }}>لا توجد طلبات مسلَّمة لم تُورَّد</p> : unhanded.map((o) => <DueRow key={o.assignment_id} o={o} />)}

      <h2 className="flex items-center gap-1 font-extrabold" style={{ fontSize: G.md + 2, color: C.purple, margin: `${G.lg}px 0 ${G.sm}px` }}>
        <Clock size={20} color={C.orange} />بانتظار تأكيد المحاسب <span className="rounded-full text-white" dir="ltr" style={{ background: C.orange, fontSize: 12, padding: "0 8px" }}>{waiting.length}</span>
      </h2>
      {waiting.length === 0 ? <p style={{ fontSize: 14, color: "#6b5b78" }}>لا يوجد توريد بانتظار المحاسب</p> : waiting.map((o) => <DueRow key={o.assignment_id} o={o} />)}

      {rows.length === 0 && (
        <div data-testid="cash-empty" style={{ marginTop: G.lg }}>
          {feeBlockedOnRoad > 0 ? (
            <div className="rounded-2xl" style={{ padding: G.md, background: "#FDE7DD", border: "1.5px solid " + C.orange }}>
              <div className="font-bold" style={{ color: C.orange, fontSize: G.md }}>
                لسه ماسجّلتش «تم التوصيل» لأي طلب — عندك <span dir="ltr">{feeBlockedOnRoad}</span> طلب في الطريق مبلغ توصيلهم لسه مش مؤكَّد
              </div>
              <div style={{ fontSize: 13, color: "#4b3d57", marginTop: G.xs }}>
                الطلب بيظهر هنا بعد: «في الطريق» ← تأكيد مبلغ التوصيل ← تسجيل «تم التوصيل».
              </div>
              {onOpenRoad && <Btn tone="orange" className="w-full" style={{ marginTop: G.sm }} onClick={onOpenRoad}>افتح «في الطريق»</Btn>}
            </div>
          ) : (
            <p className="flex items-center justify-center gap-1" style={{ color: "#6b5b78", fontSize: 14 }}>
              <CheckCircle2 size={18} />لا توجد طلبات «تم التوصيل» بانتظار التوريد الآن
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default CashDueView;
