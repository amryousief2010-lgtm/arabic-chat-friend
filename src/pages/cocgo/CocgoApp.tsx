import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Phone, MapPin, Package, Truck, CheckCircle2, Clock, XCircle, Wallet, User, LogOut, RefreshCw, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cocgoApi, FEE_BLOCKS_DELIVERY, type CocgoNotice, type CocgoOrder, type CocgoSummary } from "@/lib/cocgo/api";
import {
  COCGO_COLORS as C, GOLDEN as G, STATUS_LABEL, courierLoginEmail, formatEGP, formatKg, rpcErrorMessage, toLatinDigits,
} from "@/lib/cocgo/format";

/**
 * cocgo — بوابة المندوب الخارجي (موبايل أولاً).
 * مستقلة عن DashboardLayout. كل القراءة والكتابة عبر RPCs (بيانات العميل مُقنَّعة).
 * المقاسات من النسبة الذهبية بمرجع ارتفاع الشعار 42px: 42 → 26 → 16 → 10.
 */

const font = { fontFamily: "Cairo, sans-serif" } as const;
type Tab = "orders" | "cash" | "me";

function Btn(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "orange" | "purple" | "ghost" | "danger" }) {
  const { tone = "purple", style, className = "", ...rest } = props;
  const bg = tone === "orange" ? C.orange : tone === "purple" ? C.purple : tone === "danger" ? "#B42318" : "transparent";
  const color = tone === "ghost" ? C.purple : "#fff";
  return (
    <button
      {...rest}
      className={`rounded-xl font-bold disabled:opacity-50 active:scale-[0.98] transition ${className}`}
      style={{ background: bg, color, minHeight: G.xl, padding: `0 ${G.md}px`, fontSize: G.md,
        border: tone === "ghost" ? `1.5px solid ${C.purple}` : "none", ...style }}
    />
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block" style={{ marginBottom: G.md }}>
      <span className="block font-semibold" style={{ fontSize: 14, marginBottom: G.xs, color: C.purple }}>{label}</span>
      {children}
    </label>
  );
}
const inputCls = "w-full rounded-xl border bg-white outline-none focus:ring-2";
const inputStyle = { minHeight: G.xl, padding: `0 ${G.sm + 2}px`, fontSize: G.md, borderColor: "#d9cfe3" } as const;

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
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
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
  if (st === "proposed" || st === "box_higher_proposed")
    return wrap(C.orange, <div style={{ fontSize: 14 }}>
      <b style={{ color: C.orange }}>بانتظار قرار المبيعات</b> — اقترحت {formatEGP(o.fee_proposed ?? 0)}
      {o.fee_is_box && <> (شحن البوكس {formatEGP(o.box_shipping)} + فرق {formatEGP((o.fee_proposed ?? 0) - base)})</>}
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
        السعر المقترح لمنطقة {o.area}: {formatEGP(o.suggested_fee)} ({o.suggested_source === "cocgo" ? "من تأكيداتك السابقة" : "من أسعار قديمة"})
      </div>
    )}
    {mode === "view" ? (
      <div className="grid grid-cols-2 gap-2" style={{ marginTop: G.sm }}>
        <Btn tone="orange" disabled={busy || (!o.fee_is_box && base <= 0)} onClick={() => go(() => cocgoApi.confirmFee(o.assignment_id), "تم تأكيد مبلغ التوصيل")}>
          تأكيد {base > 0 ? formatEGP(base) : ""}
        </Btn>
        <Btn tone="ghost" disabled={busy} onClick={() => setMode("propose")}>{o.fee_is_box ? "مبلغ أعلى" : "اقتراح مبلغ آخر"}</Btn>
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

// ---------------------------------------------------------------- order card + actions
type Action = null | "deliver" | "postpone" | "cancel";

function OrderCard({ o, onDone }: { o: CocgoOrder; onDone: () => void }) {
  const [action, setAction] = useState<Action>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [amount, setAmount] = useState(String(o.expected_amount ?? 0));
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const differs = Math.abs(Number(amount || 0) - Number(o.expected_amount || 0)) > 0.01;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); setAction(null); onDone(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  const reveal = async () => {
    try { setPhone(await cocgoApi.revealPhone(o.assignment_id)); } catch (e) { toast.error(rpcErrorMessage(e)); }
  };

  return (
    <article className="bg-white rounded-2xl shadow-sm" style={{ padding: G.md, marginBottom: G.md, borderInlineStart: `6px solid ${o.status === "postponed" ? C.orange : C.magenta}` }}>
      <header className="flex items-center justify-between" style={{ marginBottom: G.sm }}>
        <span className="font-bold" dir="ltr" style={{ fontSize: 14, color: "#6b5b78" }}>{o.order_number}</span>
        <span className="rounded-full font-semibold" style={{ fontSize: 12, padding: `2px ${G.sm}px`, background: o.status === "postponed" ? "#FDE7DD" : "#F3E3EF", color: o.status === "postponed" ? C.orange : C.magenta }}>
          {STATUS_LABEL[o.status]}
        </span>
      </header>
      <div className="font-extrabold" style={{ fontSize: G.lg - 6, color: C.purple }}>{o.customer_first_name || "عميل"}</div>
      {o.area && <div className="flex items-center gap-1" style={{ fontSize: 14, color: "#4b3d57" }}><MapPin size={16} />{o.area}</div>}
      {o.address && <div style={{ fontSize: 14, color: "#4b3d57", marginTop: G.xs }}>{o.address}</div>}
      <div className="flex items-center gap-2" style={{ marginTop: G.sm }}>
        <Phone size={16} color={C.purple} />
        <span dir="ltr" style={{ fontSize: G.md }}>{phone ?? o.phone_masked ?? "—"}</span>
        {phone ? (
          <a href={`tel:${phone}`} className="rounded-lg font-bold" style={{ background: C.orange, color: "#fff", padding: `4px ${G.sm}px`, fontSize: 14 }}>اتصال</a>
        ) : (
          <button onClick={reveal} className="flex items-center gap-1 font-semibold" style={{ color: C.magenta, fontSize: 14 }}><Eye size={16} />إظهار الرقم</button>
        )}
      </div>
      <ul style={{ marginTop: G.sm, fontSize: 14, color: "#4b3d57" }}>
        {o.items.map((it, i) => (
          <li key={i} className="flex items-center gap-1"><Package size={14} />{it.name} — <span dir="ltr">{it.qty}</span> {it.unit ?? ""}</li>
        ))}
      </ul>
      <div className="flex justify-between font-bold" style={{ marginTop: G.sm, fontSize: G.md }}>
        <span>المطلوب تحصيله</span><span style={{ color: C.purple }}>{formatEGP(o.expected_amount)}</span>
      </div>
      <div className="flex justify-between" style={{ fontSize: 13, color: "#6b5b78" }}>
        <span>منها مصاريف الشحن (لك)</span><span>{formatEGP(Number(o.delivery_fee) + Number(o.courier_diff || 0))}</span>
      </div>
      <FeeBox o={o} onDone={onDone} />
      {o.reason && <div style={{ fontSize: 13, color: C.orange, marginTop: G.xs }}>آخر سبب: {o.reason}{o.postponed_until ? ` — حتى ${o.postponed_until}` : ""}</div>}

      {action === null && (
        <div className="grid grid-cols-3 gap-2" style={{ marginTop: G.md }}>
          {o.status === "assigned" && (
            <Btn tone="ghost" className="col-span-3" disabled={busy} onClick={() => run(() => cocgoApi.start(o.assignment_id), "تم: في الطريق")}>
              <span className="inline-flex items-center gap-1"><Truck size={18} />بدء التوصيل</span>
            </Btn>
          )}
          <Btn tone="orange" disabled={FEE_BLOCKS_DELIVERY.includes(o.fee_status)} title={FEE_BLOCKS_DELIVERY.includes(o.fee_status) ? "أكّد مبلغ التوصيل أولاً" : undefined}
            onClick={() => { setAmount(String(o.expected_amount ?? 0)); setAction("deliver"); }}><CheckCircle2 size={18} className="inline" /> تسليم</Btn>
          <Btn tone="ghost" onClick={() => setAction("postpone")}><Clock size={18} className="inline" /> تأجيل</Btn>
          <Btn tone="ghost" onClick={() => setAction("cancel")} style={{ color: "#B42318", borderColor: "#B42318" }}><XCircle size={18} className="inline" /> لم يُسلَّم</Btn>
        </div>
      )}

      {action === "deliver" && (
        <div style={{ marginTop: G.md }}>
          <Field label="المبلغ المحصّل">
            <input className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(toLatinDigits(e.target.value))} />
          </Field>
          <Field label="طريقة الدفع">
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
          <div className="grid grid-cols-2 gap-2">
            <Btn tone="orange" disabled={busy || amount === "" || (differs && !note.trim())}
              onClick={() => run(() => cocgoApi.delivered(o.assignment_id, Number(amount), method, note.trim() || null), "تم تسجيل التسليم")}>تأكيد التسليم</Btn>
            <Btn tone="ghost" onClick={() => setAction(null)}>رجوع</Btn>
          </div>
        </div>
      )}

      {(action === "postpone" || action === "cancel") && (
        <div style={{ marginTop: G.md }}>
          <Field label={action === "postpone" ? "سبب التأجيل (إجباري)" : "سبب عدم التسليم (إجباري)"}>
            <select className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)}>
              <option value="">اختر السبب</option>
              {(action === "postpone"
                ? ["العميل طلب موعد آخر", "العميل لا يرد", "العنوان غير واضح", "خارج وقت التوصيل"]
                : ["العميل رفض الاستلام", "العميل ألغى الطلب", "رقم خطأ / لا يمكن الوصول", "العميل غير موجود بالعنوان"]
              ).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          {action === "postpone" && (
            <Field label="موعد جديد (اختياري)">
              <input type="date" className={inputCls} style={inputStyle} dir="ltr" value={until} onChange={(e) => setUntil(e.target.value)} />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Btn tone={action === "cancel" ? "danger" : "purple"} disabled={busy || !note}
              onClick={() => run(
                () => action === "postpone" ? cocgoApi.postponed(o.assignment_id, note, until || null) : cocgoApi.cancelled(o.assignment_id, note),
                action === "postpone" ? "تم التأجيل" : "تم الإبلاغ — المبيعات ستتابع",
              )}>تأكيد</Btn>
            <Btn tone="ghost" onClick={() => { setAction(null); setNote(""); }}>رجوع</Btn>
          </div>
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------- cash handover
function CashTab({ s, onDone }: { s: CocgoSummary | null; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!s) return null;
  const pending = s.pending_handover;
  const submit = async () => {
    setBusy(true);
    try { await cocgoApi.declareHandover(Number(amount), note.trim() || null); toast.success("تم تسجيل التسليم — بانتظار تأكيد المحاسب"); setAmount(""); onDone(); }
    catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <section style={{ padding: G.md }}>
      <div className="rounded-2xl text-white" style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.magenta})`, padding: G.lg }}>
        <div style={{ fontSize: 14, opacity: 0.9 }}>نقدية معك للتوريد</div>
        <div className="font-extrabold" style={{ fontSize: G.xl - 4 }}>{formatEGP(s.cash_in_hand)}</div>
        <div style={{ fontSize: 13, opacity: 0.9 }}>من <span dir="ltr">{s.to_handover_count}</span> طلب مسلَّم — بعد خصم مصاريف الشحن التي تحتفظ بها</div>
      </div>
      {pending ? (
        <div className="bg-white rounded-2xl" style={{ padding: G.md, marginTop: G.md, borderInlineStart: `6px solid ${C.orange}` }}>
          <div className="font-bold" style={{ color: C.orange }}>تسليم بانتظار تأكيد المحاسب</div>
          <div style={{ fontSize: 14 }}>المبلغ المعلن: {formatEGP(pending.declared_amount)} — المستحق: {formatEGP(pending.expected_cash)}</div>
        </div>
      ) : s.to_handover_count > 0 ? (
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
      ) : (
        <p className="text-center" style={{ marginTop: G.lg, color: "#6b5b78" }}>لا توجد نقدية للتوريد الآن</p>
      )}
    </section>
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
      <CourierNotices />
      <Btn tone="ghost" className="w-full" style={{ marginTop: G.lg }} onClick={() => supabase.auth.signOut()}>
        <span className="inline-flex items-center gap-1"><LogOut size={18} />تسجيل الخروج</span>
      </Btn>
    </section>
  );
}

// ---------------------------------------------------------------- shell
function Portal() {
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<CocgoOrder[]>([]);
  const [summary, setSummary] = useState<CocgoSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, o] = await Promise.all([cocgoApi.summary(), cocgoApi.orders("active")]);
      setSummary(s); setOrders(o ?? []); setDenied(null);
    } catch (e) { setDenied(rpcErrorMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const tabs = useMemo(() => [
    { k: "orders" as const, label: "طلباتي", icon: Package, badge: summary?.active },
    { k: "cash" as const, label: "التوريد", icon: Wallet, badge: summary?.to_handover_count },
    { k: "me" as const, label: "حسابي", icon: User, badge: undefined },
  ], [summary]);

  if (denied) {
    return (
      <div className="text-center" style={{ padding: G.lg }}>
        <p style={{ color: "#B42318", marginBottom: G.md }}>{denied}</p>
        <Btn tone="ghost" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</Btn>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ paddingBottom: G.xxl + G.md }}>
      <header className="sticky top-0 z-10 flex items-center justify-between text-white" style={{ background: C.purple, padding: `${G.sm}px ${G.md}px`, minHeight: G.xxl }}>
        <div className="flex items-center" style={{ gap: G.sm }}>
          <img src="/coc-logo.png" alt="COC" style={{ height: G.xl, borderRadius: G.xs, background: "#fff" }} />
          <div>
            <div className="font-extrabold" style={{ fontSize: G.md + 2 }}>cocgo</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>{summary?.full_name ?? ""}</div>
          </div>
        </div>
        <button onClick={() => void load()} aria-label="تحديث" style={{ padding: G.xs }}><RefreshCw size={22} className={loading ? "animate-spin" : ""} /></button>
      </header>

      {tab === "orders" && (
        <section style={{ padding: G.md }}>
          {!loading && orders.length === 0 && <p className="text-center" style={{ marginTop: G.xl, color: "#6b5b78" }}>لا توجد طلبات مسندة إليك الآن</p>}
          {orders.map((o) => <OrderCard key={o.assignment_id} o={o} onDone={load} />)}
        </section>
      )}
      {tab === "cash" && <CashTab s={summary} onDone={load} />}
      {tab === "me" && <MeTab s={summary} />}

      <nav className="fixed bottom-0 inset-x-0 bg-white grid grid-cols-3 border-t" style={{ minHeight: G.xxl, borderColor: "#eee5f2" }}>
        {tabs.map(({ k, label, icon: Icon, badge }) => (
          <button key={k} onClick={() => setTab(k)} className="flex flex-col items-center justify-center font-semibold relative"
            style={{ color: tab === k ? C.magenta : "#8a7a96", fontSize: 13 }}>
            <Icon size={G.lg - 2} />
            {label}
            {!!badge && <span className="absolute rounded-full text-white" dir="ltr" style={{ top: G.xs, insetInlineEnd: "28%", background: C.orange, fontSize: 11, padding: "0 6px" }}>{badge}</span>}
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
      <img src="/cocgo-192.png" alt="cocgo" style={{ width: G.xxl + G.lg, margin: "0 auto", borderRadius: G.md }} />
      <h1 className="font-extrabold" style={{ fontSize: G.lg, color: C.purple, marginTop: G.md }}>النافذة دي للمندوب الخاص فقط</h1>
      <p style={{ fontSize: G.md, color: "#4b3d57", marginTop: G.sm }}>
        حسابك مش حساب مندوب. المبيعات والمحاسب بيتابعوا المندوب من داخل تطبيق coceg نفسه.
      </p>
      <div className="grid gap-2" style={{ marginTop: G.lg }}>
        <a href="https://coceg.net" className="rounded-xl font-bold inline-flex items-center justify-center"
          style={{ background: C.orange, color: "#fff", minHeight: G.xl, fontSize: G.md }}>الذهاب إلى coceg.net</a>
        <Btn tone="ghost" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</Btn>
      </div>
    </div>
  );
}

const CocgoApp = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return (
    <div dir="rtl" lang="ar" className="min-h-screen" style={{ ...font, background: "#F7F2FA", color: "#2b1f36" }}>
      {session === undefined ? null : session ? <CourierOnly key={session.user.id}><Portal key={session.user.id} /></CourierOnly> : <Login />}
    </div>
  );
};

export default CocgoApp;
