import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Phone, MapPin, Package, Truck, Wallet, LogOut, RefreshCw, Home, ArrowRight, Route as RouteIcon, UserRound } from "lucide-react";
import { cocgoSupabase } from "@/integrations/supabase/cocgoClient";
import { FEE_BLOCKS_DELIVERY, type CocgoNotice, type CocgoOrder, type CocgoStatusOption, type CocgoSummary } from "@/lib/cocgo/api";
import { cocgoApi } from "@/lib/cocgo/goApi";
import {
  COCGO_COLORS as C, GOLDEN as G, STATUS_LABEL, courierLoginEmail, normalizeEgyptMobile, formatEGP, formatKg, rpcErrorMessage, toLatinDigits,
} from "@/lib/cocgo/format";
import { Btn, Field, inputCls, inputStyle, font } from "./ui";
import { CocgoPwaBars } from "./CocgoPwaBars";
import { CocgoInstallHeaderButton, CocgoInstallRow } from "./CocgoInstall";
import { HomeView, type CocgoView } from "./CocgoHome";
import { CashDueView } from "./CocgoCashDue";
import { RoutesView } from "./CocgoRoutes";
import { OrdersView } from "./CocgoOrdersList";
import { CollapsibleNotes } from "@/components/CollapsibleNotes";
import { confirmThenDeliver, countFeeBlockedOnRoad, deliverAllowed, deliveryGate, isCourierEnteredFee } from "@/lib/cocgo/deliveryGate";
import { AREA_PRICE_SUGGESTIONS } from "@/lib/cocgo/areaPriceSuggestions";
import { prepaidSummary } from "@/lib/cocgo/prepaid";

/**
 * cocgo — بوابة المندوب الخارجي (موبايل أولاً).
 * مستقلة عن DashboardLayout. كل القراءة والكتابة عبر RPCs (بيانات العميل مُقنَّعة).
 * المقاسات من النسبة الذهبية بمرجع ارتفاع الشعار 42px: 42 → 26 → 16 → 10.
 */

// ---------------------------------------------------------------- login
function Login() {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = courierLoginEmail(id);
    if (!email) { toast.error("اكتب رقم موبايل مصري صحيح"); return; }
    setBusy(true);
    const { error } = await cocgoSupabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) toast.error("رقم الموبايل أو الرقم السري غير صحيح");
  };
  return (
    <form onSubmit={submit} className="mx-auto w-full" style={{ maxWidth: 420, padding: G.lg }}>
      <div className="text-center" style={{ marginBottom: G.lg }}>
        <img src="/coc-logo.png" alt="COC" style={{ height: G.xxl, margin: "0 auto", borderRadius: G.sm }} />
        <h1 className="font-extrabold" style={{ fontSize: G.lg, color: C.purple, marginTop: G.md }}>cocgo</h1>
        <p style={{ fontSize: 14, color: "#6b5b78" }}>بوابة مندوب التوصيل — نعام العاصمة</p>
      </div>
      <Field label="رقم الموبايل">
        <input className={inputCls} style={inputStyle} inputMode="tel" dir="ltr" autoComplete="username"
          value={id} onChange={(e) => setId(toLatinDigits(e.target.value))} placeholder="01xxxxxxxxx" />
      </Field>
      <Field label="الرقم السري">
        <input className={inputCls} style={inputStyle} type="password" dir="ltr" autoComplete="current-password"
          value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
      <Btn type="submit" tone="orange" className="w-full" disabled={busy || !id || !pw}>{busy ? "جاري الدخول..." : "دخول"}</Btn>
    </form>
  );
}

// ---------------------------------------------------------------- delivery-fee confirmation
function FeeBox({ o, onDone }: { o: CocgoOrder; onDone: () => void }) {
  const [mode, setMode] = useState<"view" | "propose">("view");
  const base = Number(o.delivery_fee || 0);
  const prefill = base > 0 ? base : Number(o.suggested_fee ?? 0);
  const [fee, setFee] = useState(prefill ? String(prefill) : "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); setMode("view"); onDone(); } catch (e) { toast.error(rpcErrorMessage(e)); } finally { setBusy(false); }
  };
  const st = o.fee_status;
  if (st === "not_required") return null;
  const wrap = (color: string, children: React.ReactNode) => (
    <div className="rounded-xl" style={{ marginTop: G.sm, padding: G.sm, background: "#FAF5FC", border: `1.5px solid ${color}` }}>{children}</div>
  );
  if (st === "proposed" && !o.fee_is_box && base <= 0) {
    // t755u: اقتراح قديم لطلب عادي — المندوب يسجّل الشحن بنفسه من «حالة الطلب» من غير موافقة المبيعات
    const g = deliveryGate(o);
    return wrap(C.magenta, <div style={{ fontSize: 14 }} data-testid="fee-old-proposal">
      <b style={{ color: C.purple }}>اقتراح قديم: {formatEGP(o.fee_proposed ?? 0)}</b> — مفيش موافقة مبيعات مطلوبة.{" "}
      {g.blocked && g.kind === "enter"
        ? <>مبلغ الشحن حسب المنطقة <b>{formatEGP(g.price)}</b> بيتسجّل مع «تم التوصيل» من «حالة الطلب».</>
        : <>اكتب سعر الشحن للمنطقة في «تم التوصيل» من «حالة الطلب» وهيتحفظ للمنطقة.</>}
    </div>);
  }
  if (st === "proposed" || st === "box_higher_proposed")
    return wrap(C.orange, <div style={{ fontSize: 14 }}>
      <b style={{ color: C.orange }}>بانتظار قرار المبيعات</b> — اقترحت {formatEGP(o.fee_proposed ?? 0)}
      {o.fee_is_box && <> (شحن البوكس {formatEGP(o.box_shipping)} + فرق {formatEGP((o.fee_proposed ?? 0) - base)})</>}
    </div>);
  if (isCourierEnteredFee(o))
    return wrap(C.purple, <div style={{ fontSize: 14, color: C.purple }} data-testid="fee-courier-entered">
      <b>مبلغ الشحن حسب المنطقة:</b> {Number(o.fee_proposed) > 0 ? formatEGP(o.fee_proposed ?? 0) : "بدون مصاريف توصيل"}
      {o.fee_note && <span> — {o.fee_note}</span>}
    </div>);
  if (st === "confirmed" || st === "accepted" || st === "customer_agreed" || st === "customer_refused")
    return wrap(C.purple, <div style={{ fontSize: 14, color: C.purple }}>
      <b>مبلغ التوصيل مؤكَّد:</b> {formatEGP(base + Number(o.courier_diff || 0))}
      {Number(o.courier_diff) > 0 && <> (شحن البوكس {formatEGP(base)} + فرق توصيل مندوب خاص {formatEGP(o.courier_diff)})</>}
      {st === "customer_refused" && <div style={{ color: C.orange }}>العميل رفض الفرق — التوصيل بسعر البوكس{o.fee_decision_note ? ` (${o.fee_decision_note})` : ""}</div>}
    </div>);
  // pending_courier | rejected
  return wrap(C.magenta, <div>
    {o.auto_assigned && st === "pending_courier" && <div className="font-extrabold" style={{ color: C.magenta, fontSize: G.md }}>طلب جديد للتوصيل</div>}
    {st === "rejected" && <div style={{ fontSize: 13, color: "#B42318" }}>المبيعات رفضت المبلغ المقترح{o.fee_decision_note ? `: ${o.fee_decision_note}` : ""}</div>}
    <div style={{ fontSize: 14 }}>
      {o.fee_is_box
        ? <>شحن البوكس ثابت: <b>{formatEGP(o.box_shipping)}</b> — يمكنك تحديد مبلغ أعلى فقط</>
        : base > 0 ? <>مبلغ التوصيل المسجّل من المبيعات: <b>{formatEGP(base)}</b></> : <>لا يوجد مبلغ توصيل مسجّل</>}
    </div>
    {o.suggested_fee != null && (
      <div style={{ fontSize: 12, color: "#6b5b78" }}>
        السعر المقترح لمنطقة {o.area}: {formatEGP(o.suggested_fee)} ({o.suggested_source === "approved" ? "سعر المنطقة المعتمد" : o.suggested_source === "cocgo" ? "من تأكيداتك السابقة" : "من أسعار قديمة"})
      </div>
    )}
    {mode === "view" ? (
      <div className="grid grid-cols-2 gap-2" style={{ marginTop: G.sm }}>
        {!o.fee_is_box && base <= 0 && o.suggested_source === "approved" && Number(o.suggested_fee) > 0 ? (
          <div data-testid="fee-enter-hint" style={{ fontSize: 13, color: C.purple, alignSelf: "center" }}>
            مبلغ الشحن حسب المنطقة <b>{formatEGP(o.suggested_fee ?? 0)}</b> — بيتسجّل مع «تم التوصيل» من «حالة الطلب»
          </div>
        ) : (o.fee_is_box || base > 0) ? (
          <Btn tone="orange" disabled={busy} onClick={() => go(() => cocgoApi.confirmFee(o.assignment_id), "تم تأكيد مبلغ التوصيل")}>
            تأكيد {formatEGP(base)}
          </Btn>
        ) : null}
        {o.fee_is_box && <Btn tone="ghost" disabled={busy} onClick={() => setMode("propose")}>مبلغ أعلى</Btn>}
        {!o.fee_is_box && base <= 0 && !(o.suggested_source === "approved" && Number(o.suggested_fee) > 0) && (
          <div data-testid="fee-set-price-hint" style={{ fontSize: 13, color: C.purple, alignSelf: "center" }}>
            منطقة {o.area} ملهاش سعر شحن لسه — اكتب سعر الشحن في «تم التوصيل» من «حالة الطلب»
          </div>
        )}
      </div>
    ) : (
      <div style={{ marginTop: G.sm }}>
        <Field label={o.fee_is_box ? "المبلغ الكلي للتوصيل (أعلى من شحن البوكس)" : "مبلغ التوصيل المقترح"}>
          <input className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={fee} onChange={(e) => setFee(toLatinDigits(e.target.value))} />
        </Field>
        {o.fee_is_box && Number(fee) > base && <div style={{ fontSize: 13, color: C.orange, marginBottom: G.xs }}>الفرق على العميل: {formatEGP(Number(fee) - base)} — المبيعات ستسأله</div>}
        <Field label="ملاحظة (إجباري)">
          <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: المكان بعيد" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Btn tone="orange" disabled={busy || !fee || !note.trim()} onClick={() => go(() => cocgoApi.proposeFee(o.assignment_id, Number(fee), note.trim()), "تم الإرسال للمبيعات")}>إرسال</Btn>
          <Btn tone="ghost" onClick={() => setMode("view")}>رجوع</Btn>
        </div>
      </div>
    )}
  </div>);
}

// ---------------------------------------------------------------- order card + status dropdown
/** Same values/labels as the sales Orders page status dropdown (src/pages/Orders.tsx statusLabels; pending = «مؤجل» for the private delivery rep). */
const FALLBACK_STATUS_OPTIONS: CocgoStatusOption[] = [
  { code: "delivered", label: "تم التوصيل", assignment_status: "delivered", requires_note: false, requires_date_or_note: false },
  { code: "pending", label: "مؤجل", assignment_status: "postponed", requires_note: false, requires_date_or_note: true },
  { code: "cancelled", label: "مرتجع", assignment_status: "cancelled", requires_note: true, requires_date_or_note: false },
];

const PAYMENT_LABEL: Record<string, string> = {
  cash: "نقدي", online: "إلكتروني", vodafone_cash: "فودافون كاش", instapay: "إنستاباي", prepaid: "مدفوع مسبقاً",
};

function waLink(phone: string): string | null {
  const core = normalizeEgyptMobile(phone);
  return core ? "https://wa.me/20" + core : null;
}

function PhoneRow({ phone, label }: { phone: string | null; label: string }) {
  if (!phone) return null;
  const wa = waLink(phone);
  return (
    <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: G.xs }}>
      <Phone size={16} color={C.purple} />
      <span style={{ fontSize: 13, color: "#6b5b78" }}>{label}</span>
      <a href={"tel:" + phone} dir="ltr" className="font-bold" style={{ fontSize: G.md, color: C.purple }}>{phone}</a>
      <a href={"tel:" + phone} className="rounded-lg font-bold" style={{ background: C.orange, color: "#fff", padding: "3px 10px", fontSize: 13 }}>اتصال</a>
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className="rounded-lg font-bold"
          style={{ background: "#25D366", color: "#fff", padding: "3px 10px", fontSize: 13 }}>واتساب</a>
      )}
    </div>
  );
}

/** المودريتور اللي سجّل الطلب: الاسم + موبايله بزر اتصال (يختفي لو مفيش بيانات). */
function ModeratorRow({ name, phone }: { name: string | null; phone: string | null }) {
  if (!name && !phone) return null;
  return (
    <div className="flex items-center gap-2 flex-wrap rounded-lg" data-testid="moderator-row"
      style={{ marginTop: G.xs, padding: G.xs + "px " + G.sm + "px", background: "#F6EEF9" }}>
      <UserRound size={16} color={C.magenta} />
      <span style={{ fontSize: 13, color: "#6b5b78" }}>سجّلت الطلب</span>
      {name && <span className="font-bold" style={{ fontSize: G.md, color: C.purple }}>{name}</span>}
      {phone && (
        <>
          <a href={"tel:" + phone} dir="ltr" className="font-bold" style={{ fontSize: 14, color: C.purple }}>{phone}</a>
          <a href={"tel:" + phone} className="rounded-lg font-bold" style={{ background: C.orange, color: "#fff", padding: "3px 10px", fontSize: 13 }}>اتصال</a>
        </>
      )}
    </div>
  );
}

function MoneyRow({ k, v, bold, color }: { k: string; v: string; bold?: boolean; color?: string }) {
  return (
    <div className={"flex justify-between" + (bold ? " font-bold" : "")} style={{ fontSize: bold ? G.md : 14, color: color ?? "#4b3d57", marginTop: 2 }}>
      <span>{k}</span><span>{v}</span>
    </div>
  );
}

function OrderCard({ o, options, onDone }: { o: CocgoOrder; options: CocgoStatusOption[]; onDone: () => void }) {
  const [choice, setChoice] = useState("");
  const [amount, setAmount] = useState(String(o.remaining_due ?? o.expected_amount ?? 0));
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  // t752u/t753u: طلب عادي من غير شحن → الشحن = سعر المنطقة المعتمد (للقراءة بس) بيتضاف على العميل
  const [feeNote, setFeeNote] = useState("");
  const gate = deliveryGate(o);
  // t755u: المنطقة ملهاش سعر → المندوب يكتب سعر الشحن هنا (بيتحفظ كسعر المنطقة). الاقتراح المبدئي من جدول الأسعار المقترحة.
  const suggestion = o.area_key ? AREA_PRICE_SUGGESTIONS[o.area_key] : undefined;
  const [areaPrice, setAreaPrice] = useState(suggestion ? String(suggestion) : "");
  const baseDue = Number(o.remaining_due ?? o.expected_amount ?? 0);
  const setPrice = gate.blocked && gate.kind === "set_price";
  const typedPrice = Number(areaPrice || 0);
  const enteredFee = gate.blocked && gate.kind === "enter" ? gate.price : setPrice && typedPrice > 0 ? typedPrice : 0;
  const dueNow = baseDue + enteredFee;
  // t755u: لو المندوب كتب سعر المنطقة بعد ما اختار «تم التوصيل»، حدّث «المبلغ المحصّل» لو كان لسه على القيمة المحسوبة القديمة
  const prevDue = useRef<number | null>(null);
  useEffect(() => {
    if (prevDue.current != null && prevDue.current !== dueNow) {
      const old = prevDue.current;
      setAmount((cur) => (Math.abs(Number(cur || 0) - old) < 0.01 ? String(dueNow) : cur));
    }
    prevDue.current = dueNow;
  }, [dueNow]);
  const differs = Math.abs(Number(amount || 0) - dueNow) > 0.01;
  const opt = options.find((s) => s.code === choice) ?? null;
  const returnPending = o.return_status === "pending_sales";
  const afterStart = (o.status === "out_for_delivery" || o.status === "postponed") && !returnPending;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); setChoice(""); onDone(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const noteRequired = !!opt?.requires_note;
  const dateOrNote = !!opt?.requires_date_or_note;
  const isDelivered = opt?.assignment_status === "delivered";
  const enterFee = isDelivered && gate.blocked && (gate.kind === "enter" || gate.kind === "set_price");
  const setPriceMissing = isDelivered && setPrice && !(typedPrice > 0);
  const feeBlocked = isDelivered && FEE_BLOCKS_DELIVERY.includes(o.fee_status);
  /** t739u: مبلغ مسجّل + pending_courier → «تم التوصيل» يأكّد المبلغ ويسلّم في خطوة واحدة */
  const oneStep = isDelivered && gate.blocked && gate.kind === "confirm" && gate.oneStep;
  const pp = prepaidSummary(o);
  const submitLock = useRef(false);
  const canSubmit = !!opt && !busy && !(isDelivered && !deliverAllowed(gate)) && !setPriceMissing
    && (!noteRequired || !!note.trim())
    && (!dateOrNote || !!until || !!note.trim())
    && (!isDelivered || (amount !== "" && (!differs || !!note.trim())));

  /** تأكيد مبلغ التوصيل من نفس مكان «تم التوصيل» ثم يفضل الاختيار زي ما هو عشان يكمّل التسجيل. */
  const confirmFeeHere = async () => {
    setBusy(true);
    try { await cocgoApi.confirmFee(o.assignment_id); toast.success("تم تأكيد مبلغ التوصيل — كمّل «تم التوصيل»"); onDone(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const submit = async () => {
    if (!opt || submitLock.current) return; // منع الضغط المزدوج
    submitLock.current = true;
    const setStatus = () => cocgoApi.setStatus(o.assignment_id, opt.code, {
      note: note.trim() || null, until: until || null,
      amount: isDelivered ? Number(amount) : null, method,
    });
    try {
      if (oneStep || enterFee) {
        setBusy(true);
        const first = enterFee
          ? () => cocgoApi.courierSetFee(o.assignment_id, enteredFee, feeNote.trim() || null)
          : () => cocgoApi.confirmFee(o.assignment_id);
        try {
          await confirmThenDeliver(true, first, setStatus);
          toast.success((enterFee ? "تم تسجيل مبلغ الشحن حسب المنطقة و«" : "تم تأكيد مبلغ التوصيل وتسجيل «") + opt.label + "»");
          setChoice(""); onDone();
        } catch (e) {
          const feeOk = !!(e && typeof e === "object" && (e as { feeConfirmed?: boolean }).feeConfirmed);
          toast.error((feeOk ? "اتأكد مبلغ التوصيل، لكن التسليم ماتسجّلش: " : "") + rpcErrorMessage(e));
          if (feeOk) onDone(); // نحدّث الحالة عشان المحاولة الجاية تسجّل التسليم بس
        } finally { setBusy(false); }
      } else {
        await run(setStatus, "تم تسجيل: " + opt.label);
      }
    } finally { submitLock.current = false; }
  };

  const date = o.order_date ? new Date(o.order_date).toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <article className="bg-white rounded-2xl shadow-sm" style={{ padding: G.md, marginBottom: G.md, borderInlineStart: "6px solid " + (o.status === "postponed" ? C.orange : C.magenta) }}>
      <header className="flex items-center justify-between" style={{ marginBottom: G.sm }}>
        <span className="font-bold" dir="ltr" style={{ fontSize: 14, color: "#6b5b78" }}>{o.order_number}</span>
        <span className="rounded-full font-semibold" style={{ fontSize: 12, padding: "2px " + G.sm + "px", background: o.status === "postponed" ? "#FDE7DD" : "#F3E3EF", color: o.status === "postponed" ? C.orange : C.magenta }}>
          {STATUS_LABEL[o.status]}
        </span>
      </header>
      {date && <div style={{ fontSize: 12, color: "#8a7a96" }} dir="ltr">{date}</div>}
      {afterStart && gate.blocked && gate.kind === "enter" && (
        <div className="rounded-lg font-bold" data-testid="fee-area-chip" style={{ marginTop: G.xs, padding: "4px " + G.sm + "px", background: "#F3E3EF", color: C.purple, fontSize: 13 }}>
          مبلغ الشحن حسب المنطقة {formatEGP(gate.price)} — بيتسجّل مع «تم التوصيل»
        </div>
      )}
      {afterStart && setPrice && (
        <div className="rounded-lg font-bold" data-testid="fee-set-price-chip" style={{ marginTop: G.xs, padding: "4px " + G.sm + "px", background: "#F3E3EF", color: C.purple, fontSize: 13 }}>
          منطقة {o.area} ملهاش سعر شحن لسه — اكتب سعر الشحن في «تم التوصيل» وهيتحفظ للمنطقة
        </div>
      )}
      {afterStart && gate.blocked && gate.kind !== "enter" && !setPrice && (
        <div className="rounded-lg font-bold" data-testid="fee-gate-chip" style={{ marginTop: G.xs, padding: "4px " + G.sm + "px", background: "#FDE7DD", color: C.orange, fontSize: 13 }}>
          ⚠ لازم تأكّد مبلغ التوصيل قبل ما تسجّل «تم التوصيل» — وإلا الطلب مش هيظهر في «المبالغ المستحقة»
        </div>
      )}

      {/* customer */}
      <div className="font-extrabold" style={{ fontSize: G.lg - 6, color: C.purple, marginTop: G.xs }}>{o.customer_name || o.customer_first_name || "عميل"}</div>
      <PhoneRow phone={o.customer_phone} label="الموبايل" />
      <PhoneRow phone={o.customer_phone2} label="موبايل آخر" />
      <ModeratorRow name={o.moderator_name} phone={o.moderator_phone} />
      {(o.area || o.governorate) && (
        <div className="flex items-center gap-1" style={{ fontSize: 14, color: "#4b3d57", marginTop: G.xs }}>
          <MapPin size={16} />{[o.area, o.governorate].filter(Boolean).join(" — ")}
        </div>
      )}
      {o.address && <div style={{ fontSize: 14, color: "#4b3d57", marginTop: G.xs }}><b>العنوان:</b> {o.address}</div>}
      {o.order_notes && <CollapsibleNotes text={o.order_notes} label="ملاحظات الطلب: " testId={"notes-" + o.order_number} className="rounded-lg" style={{ fontSize: 13, color: "#4b3d57", marginTop: G.xs, padding: G.xs, background: "#FFF7F2" }} />}
      {o.customer_notes && <CollapsibleNotes text={o.customer_notes} label="ملاحظات العميل: " testId={"cnotes-" + o.order_number} style={{ fontSize: 13, color: "#6b5b78", marginTop: G.xs }} />}

      {/* items */}
      {o.offers?.length > 0 && (
        <div style={{ fontSize: 14, color: C.magenta, marginTop: G.sm, fontWeight: 700 }}>
          {o.offers.map((f, i) => <span key={i}>{i > 0 ? "، " : ""}{f.name}{f.qty > 1 ? " × " + f.qty : ""}</span>)}
        </div>
      )}
      <table className="w-full" style={{ marginTop: G.sm, fontSize: 13, borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ color: C.purple, borderBottom: "1px solid #eee5f2" }}>
            <th className="text-right" style={{ padding: "4px 2px" }}>الصنف</th>
            <th style={{ padding: "4px 2px" }}>الكمية</th>
            <th style={{ padding: "4px 2px" }}>الوزن</th>
            <th style={{ padding: "4px 2px" }}>السعر</th>
            <th style={{ padding: "4px 2px" }}>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((it, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #f4eef7", color: it.is_diff ? C.orange : "#4b3d57" }}>
              <td style={{ padding: "4px 2px" }}>{it.name}{it.offer && !o.offers?.some((f) => f.name === it.offer) ? " (" + it.offer + ")" : ""}{it.is_gift ? " (هدية)" : ""}</td>
              <td className="text-center" dir="ltr" style={{ padding: "4px 2px" }}>{it.qty} {it.unit ?? ""}</td>
              <td className="text-center" dir="ltr" style={{ padding: "4px 2px" }}>{it.kg != null ? formatKg(it.kg) : "—"}</td>
              <td className="text-center" dir="ltr" style={{ padding: "4px 2px" }}>{formatEGP(it.unit_price)}</td>
              <td className="text-center" dir="ltr" style={{ padding: "4px 2px" }}>{formatEGP(it.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* totals */}
      <div style={{ marginTop: G.sm }}>
        <MoneyRow k="إجمالي الأصناف" v={formatEGP(Number(o.subtotal || 0) - Number(o.courier_diff || 0))} />
        {Number(o.discount) > 0 && <MoneyRow k="خصم" v={"- " + formatEGP(o.discount)} />}
        {Number(o.extra_charge) > 0 && <MoneyRow k="رسوم إضافية" v={formatEGP(o.extra_charge)} />}
        <MoneyRow k="الشحن" v={formatEGP(o.shipping_amount)} />
        {Number(o.courier_diff) > 0 && <MoneyRow k="فرق توصيل مندوب خاص" v={formatEGP(o.courier_diff)} color={C.orange} />}
        <MoneyRow k="إجمالي الطلب" v={formatEGP(o.order_total)} />
        {pp.hasPrepaid && (
          <div data-testid="prepaid-rows">
            {pp.parts.map((p) => <MoneyRow key={p.label} k={"مدفوع مقدماً — " + p.label} v={"- " + formatEGP(p.amount)} color={C.orange} />)}
          </div>
        )}
        <MoneyRow k={pp.hasPrepaid ? "الباقي المطلوب تحصيله" : "المطلوب تحصيله"} v={formatEGP(pp.remaining)} bold color={C.purple} />
        <MoneyRow k="طريقة الدفع" v={PAYMENT_LABEL[o.order_payment_method ?? ""] ?? o.order_payment_method ?? "—"} />
      </div>
      <div className="flex justify-between" style={{ fontSize: 13, color: "#6b5b78" }}>
        <span>منها مصاريف الشحن (لك)</span><span>{formatEGP(Number(o.shipping_amount || 0) + Number(o.courier_diff || 0))}</span>
      </div>

      {returnPending && (
        <div className="rounded-xl font-bold" style={{ marginTop: G.sm, padding: G.sm, background: "#FEF2F2", border: "1.5px solid #B42318", color: "#B42318", fontSize: 14 }}>
          مرتجع من المندوب — بانتظار تأكيد المبيعات
          {o.return_note && <div className="font-normal" style={{ color: "#4b3d57" }}>ملاحظتك: {o.return_note}</div>}
        </div>
      )}
      {o.return_status === "rejected" && (
        <div className="rounded-xl" style={{ marginTop: G.sm, padding: G.sm, background: "#FFF7F2", border: "1.5px solid " + C.orange, fontSize: 14 }}>
          <b style={{ color: C.orange }}>المبيعات رفضت المرتجع — الطلب رجع لك</b>
          {o.return_decision_note && <div>السبب: {o.return_decision_note}</div>}
        </div>
      )}
      {/* المرتجع بانتظار المبيعات: لا حاجة لخانة مبلغ التوصيل (قرار م. عمرو — كارت t722s3532) */}
      {!returnPending && <FeeBox o={o} onDone={onDone} />}
      {o.reason && <div style={{ fontSize: 13, color: C.orange, marginTop: G.xs }}>آخر سبب: {o.reason}{o.postponed_until ? " — حتى " + o.postponed_until : ""}</div>}

      {o.status === "assigned" && (
        <Btn tone="ghost" className="w-full" style={{ marginTop: G.md }} disabled={busy} onClick={() => run(() => cocgoApi.start(o.assignment_id), "تم: في الطريق")}>
          <span className="inline-flex items-center gap-1"><Truck size={18} />بدء التوصيل</span>
        </Btn>
      )}

      {afterStart && (
        <div style={{ marginTop: G.md }}>
          <Field label="حالة الطلب">
            <select className={inputCls} style={inputStyle} value={choice} onChange={(e) => { setChoice(e.target.value); setNote(""); setUntil(""); setAmount(String(dueNow)); }}>
              <option value="">اختر حالة الطلب</option>
              {options.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
            </select>
          </Field>

          {isDelivered && (
            <>
              {feeBlocked && gate.blocked && (
                <div className="rounded-xl" data-testid="fee-gate-box" style={{ marginBottom: G.sm, padding: G.sm, background: gate.kind === "enter" || gate.kind === "set_price" ? "#F6EEF9" : "#FEF2F2", border: "1.5px solid " + (gate.kind === "enter" || gate.kind === "set_price" ? C.magenta : "#B42318") }}>
                  <div className="font-bold" style={{ fontSize: 14, color: gate.kind === "enter" || gate.kind === "set_price" ? C.purple : "#B42318" }}>
                    {gate.kind === "waiting_sales"
                      ? "مبلغ التوصيل بانتظار قرار المبيعات — مش هتقدر تسجّل «تم التوصيل» قبل ردهم"
                      : gate.kind === "enter"
                        ? "مبلغ الشحن حسب المنطقة: " + formatEGP(gate.price)
                        : gate.kind === "set_price"
                          ? "منطقة " + (o.area || "") + " ملهاش سعر شحن لسه — اكتب سعر الشحن للمنطقة"
                        : gate.oneStep
                          ? "لازم تأكّد مبلغ التوصيل الأول"
                          : "أكّد مبلغ التوصيل أولاً، وبعدها سجّل «تم التوصيل»"}
                  </div>
                  {oneStep && gate.kind === "confirm" && (
                    <div data-testid="fee-one-step-hint" style={{ fontSize: 13, color: "#4b3d57", marginTop: G.xs }}>
                      الضغط على الزرار تحت هيأكّد مبلغ التوصيل <b dir="ltr">{formatEGP(gate.fee)}</b> ويسجّل «تم التوصيل» مرة واحدة.
                    </div>
                  )}
                  {gate.kind === "enter" && (
                    <div data-testid="fee-enter-box" style={{ marginTop: G.xs }}>
                      <Field label="مبلغ الشحن حسب المنطقة (سعر المنطقة الحالي — مينفعش يتغيّر هنا)">
                        <input data-testid="fee-enter-input" className={inputCls} style={inputStyle} dir="ltr" value={String(gate.price)} readOnly />
                      </Field>
                      <Field label="ملاحظة (اختياري)">
                        <input data-testid="fee-enter-note" className={inputCls} style={inputStyle} value={feeNote} onChange={(e) => setFeeNote(e.target.value)} />
                      </Field>
                      <div style={{ fontSize: 13, color: "#4b3d57", marginTop: G.xs }}>
                        الضغط على الزرار تحت هيسجّل الشحن ويسجّل «تم التوصيل» مرة واحدة.
                      </div>
                    </div>
                  )}
                  {gate.kind === "set_price" && (
                    <div data-testid="fee-set-price-box" style={{ marginTop: G.xs }}>
                      <Field label={"سعر الشحن لمنطقة " + (o.area || "")}>
                        <input data-testid="fee-set-price-input" className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={areaPrice}
                          onChange={(e) => setAreaPrice(toLatinDigits(e.target.value))} placeholder={suggestion ? String(suggestion) : "مثال: 110"} />
                      </Field>
                      <div style={{ fontSize: 12, color: "#6b5b78", marginBottom: G.xs }}>
                        {suggestion ? <>السعر المقترح مبدئياً: <b>{formatEGP(suggestion)}</b> — عدّله لو سعر المواصلات مختلف. </> : null}
                        السعر ده هيتحفظ كسعر شحن المنطقة، والمبيعات والإدارة هيوصلهم إشعار للمعرفة فقط.
                      </div>
                      <Field label="ملاحظة (اختياري)">
                        <input data-testid="fee-set-price-note" className={inputCls} style={inputStyle} value={feeNote} onChange={(e) => setFeeNote(e.target.value)} />
                      </Field>
                      <div style={{ fontSize: 13, color: "#4b3d57", marginTop: G.xs }}>
                        الضغط على الزرار تحت هيحفظ سعر المنطقة ويسجّل الشحن ويسجّل «تم التوصيل» مرة واحدة.
                      </div>
                    </div>
                  )}
                  {gate.kind === "confirm" && !gate.oneStep && (
                    <Btn tone="orange" className="w-full" style={{ marginTop: G.xs }} disabled={busy} onClick={confirmFeeHere}>
                      تأكيد مبلغ التوصيل {formatEGP(gate.fee)}
                    </Btn>
                  )}
                </div>
              )}
              {pp.hasPrepaid && (
                <div className="rounded-xl" data-testid="prepaid-box" style={{ marginBottom: G.sm, padding: G.sm, background: "#F6EEF9", border: "1.5px solid " + C.magenta }}>
                  <MoneyRow k="إجمالي الطلب" v={formatEGP(pp.total)} />
                  <MoneyRow k="مدفوع مقدماً" v={"- " + formatEGP(pp.prepaid)} color={C.orange} />
                  <MoneyRow k="الباقي — حصّله من العميل" v={formatEGP(pp.remaining)} bold color={C.purple} />
                </div>
              )}
              {enterFee && enteredFee > 0 && (
                <div className="rounded-xl" data-testid="fee-enter-total" style={{ marginBottom: G.sm, padding: G.sm, background: "#F6EEF9", border: "1.5px solid " + C.magenta }}>
                  <MoneyRow k={pp.hasPrepaid ? "الباقي من الطلب" : "إجمالي الطلب"} v={formatEGP(baseDue)} />
                  <MoneyRow k="+ مبلغ الشحن حسب المنطقة" v={formatEGP(enteredFee)} color={C.orange} />
                  <MoneyRow k="المطلوب تحصيله من العميل" v={formatEGP(dueNow)} bold color={C.purple} />
                </div>
              )}
              <Field label="المبلغ المحصّل">
                <input className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(toLatinDigits(e.target.value))} />
              </Field>
              <Field label="طريقة التحصيل">
                <select className={inputCls} style={inputStyle} value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cash">كاش</option><option value="vodafone_cash">فودافون كاش (للشركة)</option>
                  <option value="instapay">إنستاباي (للشركة)</option><option value="prepaid">مدفوع مسبقاً</option>
                </select>
              </Field>
              {differs && (
                <Field label="سبب اختلاف المبلغ (إجباري)">
                  <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
              )}
            </>
          )}

          {opt && opt.assignment_status === "postponed" && (
            <>
              <Field label="موعد جديد">
                <input type="date" className={inputCls} style={inputStyle} dir="ltr" value={until} onChange={(e) => setUntil(e.target.value)} />
              </Field>
              <Field label="ملاحظة">
                <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="الموعد الجديد أو ملاحظة (أحدهما إجباري)" />
              </Field>
            </>
          )}

          {opt && opt.assignment_status === "cancelled" && (
            <Field label="ملاحظة (إجباري)">
              <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          )}

          {opt && (
            <div className="grid grid-cols-2 gap-2">
              <Btn tone={opt.assignment_status === "cancelled" ? "danger" : "orange"} disabled={!canSubmit} onClick={() => void submit()} data-testid="submit-status">
                {busy ? "جارِ التسجيل…" : oneStep || enterFee ? "تأكيد المبلغ و«" + opt.label + "»" : "تأكيد «" + opt.label + "»"}
              </Btn>
              <Btn tone="ghost" onClick={() => setChoice("")}>رجوع</Btn>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function CourierNotices() {
  const [rows, setRows] = useState<CocgoNotice[]>([]);
  useEffect(() => { cocgoApi.myNotifications().then((r) => setRows(r ?? [])).catch(() => setRows([])); }, []);
  if (rows.length === 0) return null;
  return (
    <div className="bg-white rounded-2xl" style={{ padding: G.md, marginTop: G.md }}>
      <div className="font-bold" style={{ color: C.purple, marginBottom: G.sm }}>رسائل من coceg</div>
      {rows.map((n) => (
        <div key={n.id} style={{ padding: "6px 0", borderBottom: "1px solid #eee5f2", fontSize: 14 }}>
          <div className="font-semibold">{n.title}</div>
          {n.description && <div style={{ color: "#4b3d57" }}>{n.description}</div>}
          <div dir="ltr" style={{ fontSize: 11, color: "#8a7a96", textAlign: "end" }}>{new Date(n.created_at).toLocaleString("en-GB", { timeZone: "Africa/Cairo" })}</div>
        </div>
      ))}
    </div>
  );
}

function MeTab({ s }: { s: CocgoSummary | null }) {
  if (!s) return null;
  const row = (k: string, v: string) => (
    <div className="flex justify-between" style={{ padding: `${G.sm}px 0`, borderBottom: "1px solid #eee5f2", fontSize: G.md }}><span>{k}</span><b>{v}</b></div>
  );
  return (
    <section style={{ padding: G.md }}>
      <div className="bg-white rounded-2xl" style={{ padding: G.md }}>
        <div className="font-extrabold" style={{ fontSize: G.lg - 6, color: C.purple, marginBottom: G.sm }}>{s.full_name}</div>
        {row("مصاريف شحن احتفظت بها", formatEGP(s.shipping_kept_total))}
        {row("كيلوهات محسوبة (لحوم/مصنعات/أحشاء)", formatKg(s.eligible_kg_accrued))}
        {row("مستحق لك من الشركة (5 ج/كجم)", formatEGP(s.company_fee_accrued))}
      </div>
      <CocgoInstallRow />
      <CourierNotices />
      <Btn tone="ghost" className="w-full" style={{ marginTop: G.lg }} onClick={() => cocgoSupabase.auth.signOut({ scope: 'local' })}>
        <span className="inline-flex items-center gap-1"><LogOut size={18} />تسجيل الخروج</span>
      </Btn>
    </section>
  );
}

// ---------------------------------------------------------------- shell
const VIEW_PATH: Record<CocgoView, string> = { home: "/go", orders: "/go/orders", road: "/go/road", cash: "/go/cash", routes: "/go/routes", me: "/go/me" };
function viewFromPath(path: string): CocgoView {
  const seg = path.replace(/^\/go\/?/, "").split("/")[0];
  return (["orders", "road", "cash", "routes", "me"] as const).find((v) => v === seg) ?? "home";
}
const VIEW_TITLE: Record<CocgoView, string> = {
  home: "الرئيسية", orders: "① طلباتي", road: "② في الطريق", cash: "③ المبالغ المستحقة", routes: "④ أسعار الشحن", me: "حسابي",
};

function Portal() {
  const location = useLocation();
  const navigate = useNavigate();
  const view = viewFromPath(location.pathname);
  const [seed, setSeed] = useState("");
  const open = useCallback((v: CocgoView) => { setSeed(""); navigate(VIEW_PATH[v]); window.scrollTo({ top: 0 }); }, [navigate]);
  /** فتح تبويب تاني بنفس نص البحث (اللي بدوّر عليه المندوب) */
  const openWith = useCallback((v: CocgoView, q: string) => { navigate(VIEW_PATH[v]); setSeed(q); window.scrollTo({ top: 0 }); }, [navigate]);
  const [orders, setOrders] = useState<CocgoOrder[]>([]);
  const [cashDue, setCashDue] = useState<CocgoOrder[]>([]);
  const [options, setOptions] = useState<CocgoStatusOption[]>(FALLBACK_STATUS_OPTIONS);
  const [summary, setSummary] = useState<CocgoSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, o, cd, st] = await Promise.all([
        cocgoApi.summary(), cocgoApi.orders("active"), cocgoApi.orders("cash_due"), cocgoApi.statusOptions().catch(() => null),
      ]);
      setSummary(s); setOrders(o ?? []); setCashDue(cd ?? []); if (st && st.length) setOptions(st); setDenied(null);
    } catch (e) { setDenied(rpcErrorMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // شارة الإصدار العائمة تغطي آخر زر في الشريط السفلي → نسخة مصغّرة داخل cocgo فقط
  useEffect(() => {
    const prev = document.body.dataset.versionBadge;
    document.body.dataset.versionBadge = "compact";
    return () => { if (prev === undefined) delete document.body.dataset.versionBadge; else document.body.dataset.versionBadge = prev; };
  }, []);

  // ① assigned only · ② started (في الطريق + مؤجل + مرتجع بانتظار المبيعات)
  const assigned = useMemo(() => orders.filter((o) => o.status === "assigned" && o.return_status !== "pending_sales"), [orders]);
  const onRoad = useMemo(() => orders.filter((o) => o.status !== "assigned" || o.return_status === "pending_sales"), [orders]);
  const feeBlockedOnRoad = useMemo(() => countFeeBlockedOnRoad(orders), [orders]);

  const tabs = useMemo(() => [
    { k: "home" as const, label: "الرئيسية", icon: Home, badge: undefined as number | undefined },
    { k: "orders" as const, label: "طلباتي", icon: Package, badge: assigned.length },
    { k: "road" as const, label: "في الطريق", icon: Truck, badge: onRoad.length },
    { k: "cash" as const, label: "المبالغ", icon: Wallet, badge: cashDue.length },
    { k: "routes" as const, label: "أسعار الشحن", icon: RouteIcon, badge: summary?.area_price_pending || undefined },
  ], [assigned.length, onRoad.length, cashDue.length, summary]);

  if (denied) {
    return (
      <div className="text-center" style={{ padding: G.lg }}>
        <p style={{ color: "#B42318", marginBottom: G.md }}>{denied}</p>
        <Btn tone="ghost" onClick={() => cocgoSupabase.auth.signOut({ scope: 'local' })}>تسجيل الخروج</Btn>
      </div>
    );
  }

  const initial = (summary?.full_name ?? "").trim().charAt(0) || "؟";

  return (
    <div className="min-h-screen" style={{ paddingBottom: G.xxl + G.md }}>
      <header className="sticky top-0 z-10 flex items-center justify-between text-white" style={{ background: C.purple, padding: `${G.sm}px ${G.md}px`, minHeight: G.xxl }}>
        <div className="flex items-center" style={{ gap: G.sm }}>
          {view === "home" ? (
            <img src="/coc-logo.png" alt="COC" style={{ height: G.xl, borderRadius: G.xs, background: "#fff" }} />
          ) : (
            <button onClick={() => open("home")} aria-label="الرئيسية" className="rounded-xl" style={{ padding: G.xs, background: "rgba(255,255,255,0.15)" }}>
              <ArrowRight size={G.lg - 2} />
            </button>
          )}
          <div>
            <div className="font-extrabold" style={{ fontSize: G.md + 2 }}>{view === "home" ? "cocgo" : VIEW_TITLE[view]}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>{summary?.full_name ?? ""}</div>
          </div>
        </div>
        <div className="flex items-center" style={{ gap: G.sm }}>
          <CocgoInstallHeaderButton />
          <button onClick={() => void load()} aria-label="تحديث" style={{ padding: G.xs }}><RefreshCw size={22} className={loading ? "animate-spin" : ""} /></button>
          <button onClick={() => open("me")} aria-label="حسابي" className="rounded-full font-extrabold"
            style={{ width: G.xl - 4, height: G.xl - 4, background: view === "me" ? C.orange : "#fff", color: view === "me" ? "#fff" : C.purple, fontSize: G.md }}>
            {initial}
          </button>
        </div>
      </header>

      {view === "home" && <HomeView s={summary} onOpen={open} />}
      {view === "orders" && (
        <OrdersView rows={assigned} loading={loading} empty="لا توجد طلبات مسندة إليك الآن" initialQuery={seed}
          others={[{ label: "في الطريق", rows: onRoad, onOpen: (q) => openWith("road", q) }]}
          renderCard={(o) => <OrderCard key={o.assignment_id} o={o} options={options} onDone={load} />} />
      )}
      {view === "road" && (
        <OrdersView rows={onRoad} loading={loading} empty="لا توجد طلبات في الطريق — ابدأ التوصيل من «طلباتي»" initialQuery={seed}
          others={[{ label: "طلباتي", rows: assigned, onOpen: (q) => openWith("orders", q) }]}
          renderCard={(o) => <OrderCard key={o.assignment_id} o={o} options={options} onDone={load} />} />
      )}
      {view === "cash" && <CashDueView s={summary} rows={cashDue} onDone={load} feeBlockedOnRoad={feeBlockedOnRoad} onOpenRoad={() => open("road")} />}
      {view === "routes" && <RoutesView onChanged={load} />}
      {view === "me" && <MeTab s={summary} />}

      <nav className="fixed bottom-0 inset-x-0 bg-white grid grid-cols-5 border-t" style={{ minHeight: G.xxl, borderColor: "#eee5f2", paddingInlineEnd: G.md }}>
        {tabs.map(({ k, label, icon: Icon, badge }) => (
          <button key={k} onClick={() => open(k)} className="flex flex-col items-center justify-center font-semibold relative"
            aria-current={view === k ? "page" : undefined}
            style={{ color: view === k ? C.magenta : "#8a7a96", fontSize: 12 }}>
            <Icon size={G.lg - 4} />
            {label}
            {!!badge && <span className="absolute rounded-full text-white" dir="ltr" style={{ top: G.xs, insetInlineEnd: "18%", background: C.orange, fontSize: 11, padding: "0 6px" }}>{badge}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** /go is for the private courier only (م. عمرو t706u). Everyone else works inside coceg. */
function CourierOnly({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    cocgoApi.currentCourier()
      .then((id) => { if (alive) setOk(!!id); })
      .catch(() => { if (alive) setOk(false); });
    return () => { alive = false; };
  }, []);
  if (ok === null) return null;
  if (ok) return <>{children}</>;
  return (
    <div className="mx-auto text-center" style={{ maxWidth: 420, padding: G.lg }}>
      <img src="/cocgo-icon-v2-192.png" alt="cocgo" style={{ width: G.xxl + G.lg, margin: "0 auto", borderRadius: G.md }} />
      <h1 className="font-extrabold" style={{ fontSize: G.lg, color: C.purple, marginTop: G.md }}>النافذة دي للمندوب الخاص فقط</h1>
      <p style={{ fontSize: G.md, color: "#4b3d57", marginTop: G.sm }}>
        حسابك مش حساب مندوب. المبيعات والمحاسب بيتابعوا المندوب من داخل تطبيق coceg نفسه.
      </p>
      <div className="grid gap-2" style={{ marginTop: G.lg }}>
        <a href="https://coceg.net" className="rounded-xl font-bold inline-flex items-center justify-center"
          style={{ background: C.orange, color: "#fff", minHeight: G.xl, fontSize: G.md }}>الذهاب إلى coceg.net</a>
        <Btn tone="ghost" onClick={() => cocgoSupabase.auth.signOut({ scope: 'local' })}>تسجيل الخروج</Btn>
      </div>
    </div>
  );
}

const CocgoApp = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    cocgoSupabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = cocgoSupabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return (
    <div dir="rtl" lang="ar" className="min-h-screen" style={{ ...font, background: "#F7F2FA", color: "#2b1f36" }}>
      {session === undefined ? null : session ? <CourierOnly key={session.user.id}><Portal key={session.user.id} /></CourierOnly> : <Login />}
      <CocgoPwaBars />
    </div>
  );
};

export default CocgoApp;
