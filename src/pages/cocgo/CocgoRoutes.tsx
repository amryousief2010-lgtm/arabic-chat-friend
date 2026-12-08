import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, MapPin, Search, Route as RouteIcon, ListOrdered } from "lucide-react";
import { cocgoApi, type CocgoRouteRow } from "@/lib/cocgo/api";
import { COCGO_COLORS as C, GOLDEN as G, formatEGP, rpcErrorMessage, toLatinDigits } from "@/lib/cocgo/format";
import { Btn, Field, inputCls, inputStyle, fmtDate } from "./ui";

const UNCLASSIFIED = "غير مصنّف";

const STATUS_CHIP: Record<CocgoRouteRow["price_status"], { label: string; bg: string; fg: string }> = {
  approved: { label: "معتمد", bg: "#E7F5EC", fg: "#2e7d32" },
  pending: { label: "بانتظار الموافقة", bg: "#FDE7DD", fg: C.orange },
  none: { label: "لا يوجد سعر", bg: "#F1ECF5", fg: "#6b5b78" },
};

const SOURCE_LABEL: Record<string, string> = {
  legacy: "من أسعار الطلبات القديمة",
  cocgo: "من طلباتك وأسعارك المعتمدة",
};

/** Normalise Arabic for search (همزات / ة / ى). */
function norm(s: string): string {
  return s.replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, "").toLowerCase();
}

function AreaRow({ r, onDone }: { r: CocgoRouteRow; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // «لا يوجد سعر» فقط لو مفيش سعر خالص؛ لو فيه سعر حالي من الطلبات ومش معتمد → «غير معتمد»
  const chip = r.price_status === "none" && r.current_price != null
    ? { ...STATUS_CHIP.none, label: "غير معتمد" }
    : STATUS_CHIP[r.price_status];
  const submit = async () => {
    setBusy(true);
    try {
      const res = await cocgoApi.proposeAreaPrice(r.area_key, Number(price), note.trim());
      toast.success(res.updated ? "تم تعديل الاقتراح — بانتظار موافقة المبيعات" : "تم إرسال الاقتراح — بانتظار موافقة المبيعات");
      setOpen(false); setPrice(""); setNote(""); onDone();
    } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <div style={{ padding: `${G.sm}px 0`, borderTop: "1px solid #eee5f2" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold flex items-center gap-1" style={{ fontSize: G.md, color: C.purple }}>
            <MapPin size={16} color={C.magenta} />{r.area}
          </div>
          {r.open_total > 0 ? (
            <div style={{ fontSize: 12, color: "#4b3d57" }}>
              طلبات اليوم: <b dir="ltr">{r.open_total}</b> (مسندة <span dir="ltr">{r.open_assigned}</span> · في الطريق <span dir="ltr">{r.open_on_road}</span>)
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "#8a7a96" }}>لا توجد طلبات مفتوحة</div>
          )}
        </div>
        <span className="rounded-full font-semibold shrink-0" style={{ fontSize: 12, padding: `2px ${G.sm}px`, background: chip.bg, color: chip.fg }}>{chip.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-2" style={{ marginTop: G.xs }}>
        <div className="rounded-lg" style={{ background: "#F7F2FA", padding: G.xs + 2 }}>
          <div style={{ fontSize: 12, color: "#6b5b78" }}>السعر الحالي</div>
          <b style={{ fontSize: G.md }}>{r.current_price != null ? formatEGP(r.current_price) : "—"}</b>
          <div style={{ fontSize: 11, color: "#8a7a96" }}>{r.current_price != null ? (SOURCE_LABEL[r.current_source ?? ""] ?? "") : "لا يوجد سعر في النظام"}</div>
        </div>
        <div className="rounded-lg" style={{ background: "#FAF5FC", padding: G.xs + 2, border: `1px solid ${r.approved_price != null ? C.magenta : "#eee5f2"}` }}>
          <div style={{ fontSize: 12, color: "#6b5b78" }}>سعر المندوب المعتمد</div>
          <b style={{ fontSize: G.md, color: C.magenta }}>{r.approved_price != null ? formatEGP(r.approved_price) : "—"}</b>
          <div style={{ fontSize: 11, color: "#8a7a96" }} dir="rtl">{r.last_updated ? <>آخر تحديث <span dir="ltr">{fmtDate(r.last_updated)}</span></> : "لم يُحدَّث بعد"}</div>
        </div>
      </div>

      {r.pending_id && (
        <div className="rounded-lg" style={{ marginTop: G.xs, padding: G.xs + 2, background: "#FFF7F2", border: `1px solid ${C.orange}`, fontSize: 13 }}>
          <b style={{ color: C.orange }}>اقتراحك {formatEGP(r.pending_price ?? 0)} بانتظار موافقة المبيعات</b>
          {r.pending_note && <div style={{ color: "#4b3d57" }}>ملاحظتك: {r.pending_note}</div>}
        </div>
      )}
      {!r.pending_id && r.last_decision === "rejected" && (
        <div className="rounded-lg" style={{ marginTop: G.xs, padding: G.xs + 2, background: "#FEF2F2", fontSize: 13, color: "#B42318" }}>
          آخر اقتراح مرفوض{r.last_decision_note ? `: ${r.last_decision_note}` : ""}
        </div>
      )}

      {open ? (
        <div style={{ marginTop: G.sm }}>
          <Field label="سعر التوصيل المقترح للمنطقة">
            <input className={inputCls} style={inputStyle} inputMode="decimal" dir="ltr" value={price}
              onChange={(e) => setPrice(toLatinDigits(e.target.value))} placeholder={String(r.pending_price ?? r.approved_price ?? r.current_price ?? "")} />
          </Field>
          <Field label="ملاحظة (إجباري)">
            <input className={inputCls} style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: المسافة زادت" />
          </Field>
          <div style={{ fontSize: 12, color: "#6b5b78", marginBottom: G.sm }}>
            السعر المعتمد يظهر لك كاقتراح في مبلغ توصيل كل طلب، وشحن البوكسات والعروض ثابت لا يتغير.
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Btn tone="orange" disabled={busy || !price || Number(price) <= 0 || !note.trim()} onClick={submit}>إرسال للمبيعات</Btn>
            <Btn tone="ghost" onClick={() => setOpen(false)}>رجوع</Btn>
          </div>
        </div>
      ) : (
        <Btn tone="ghost" className="w-full" style={{ marginTop: G.sm, minHeight: G.xl - 6, fontSize: 14 }} onClick={() => setOpen(true)}>
          {r.pending_id ? "تعديل الاقتراح" : "اقتراح سعر"}
        </Btn>
      )}
    </div>
  );
}

interface Group { gov: string; rows: CocgoRouteRow[]; open: number; priced: number; pending: number }

function GovCard({ g, expanded, onToggle, onDone }: { g: Group; expanded: boolean; onToggle: () => void; onDone: () => void }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm" style={{ padding: `${G.sm + 2}px ${G.md}px`, marginBottom: G.sm + 2,
      borderInlineStart: `6px solid ${g.gov === UNCLASSIFIED ? "#8a7a96" : g.open > 0 ? C.magenta : "#d9cfe3"}` }}>
      <button className="w-full flex items-center justify-between text-start" onClick={onToggle} aria-expanded={expanded}>
        <div>
          <div className="font-extrabold" style={{ fontSize: G.md + 2, color: C.purple }}>{g.gov}</div>
          <div style={{ fontSize: 12, color: "#6b5b78" }}>
            <span dir="ltr">{g.rows.length}</span> منطقة · مسعّرة <span dir="ltr">{g.priced}</span>
            {g.pending > 0 && <> · بانتظار الموافقة <span dir="ltr">{g.pending}</span></>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {g.open > 0 && <span className="rounded-full text-white font-bold" dir="ltr" style={{ background: C.orange, fontSize: 13, padding: "1px 10px" }}>{g.open}</span>}
          {expanded ? <ChevronUp size={22} color={C.purple} /> : <ChevronDown size={22} color={C.purple} />}
        </div>
      </button>
      {expanded && (
        <div style={{ marginTop: G.xs }}>
          {g.gov === UNCLASSIFIED && <div style={{ fontSize: 12, color: "#6b5b78" }}>مناطق من طلباتك غير موجودة في جدول المناطق الموحّد — المبيعات تضيفها.</div>}
          {g.rows.map((r) => <AreaRow key={r.area_key} r={r} onDone={onDone} />)}
        </div>
      )}
    </div>
  );
}

/** «خط السير»: المحافظة ← المنطقة، الأسعار الحالية من النظام واقتراحات المندوب. */
export function RoutesView({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<CocgoRouteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [dayOrder, setDayOrder] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows((await cocgoApi.routes()) ?? []); } catch (e) { toast.error(rpcErrorMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const done = () => { void load(); onChanged?.(); };

  const groups = useMemo<Group[]>(() => {
    const nq = norm(q.trim());
    const list = rows.filter((r) => (!onlyOpen || r.open_total > 0)
      && (!nq || norm(r.area).includes(nq) || norm(r.governorate).includes(nq)));
    const map = new Map<string, CocgoRouteRow[]>();
    for (const r of list) {
      const key = r.is_aliased ? r.governorate : UNCLASSIFIED;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    const out: Group[] = [...map.entries()].map(([gov, rs]) => ({
      gov,
      rows: [...rs].sort((a, b) => b.open_total - a.open_total || a.area.localeCompare(b.area, "ar")),
      open: rs.reduce((n, r) => n + r.open_total, 0),
      priced: rs.filter((r) => r.approved_price != null).length,
      pending: rs.filter((r) => r.price_status === "pending").length,
    }));
    return out.sort((a, b) => (a.gov === UNCLASSIFIED ? 1 : 0) - (b.gov === UNCLASSIFIED ? 1 : 0)
      || b.open - a.open || a.gov.localeCompare(b.gov, "ar"));
  }, [rows, q, onlyOpen]);

  const totals = useMemo(() => ({
    govs: new Set(rows.filter((r) => r.open_total > 0).map((r) => r.governorate)).size,
    areas: rows.filter((r) => r.open_total > 0).length,
    orders: rows.reduce((n, r) => n + r.open_total, 0),
    pending: rows.filter((r) => r.price_status === "pending").length,
  }), [rows]);

  const ordered = useMemo(() => {
    const byGov = new Map<string, number>();
    rows.forEach((r) => byGov.set(r.governorate, (byGov.get(r.governorate) ?? 0) + r.open_total));
    return rows.filter((r) => r.open_total > 0)
      .sort((a, b) => (byGov.get(b.governorate)! - byGov.get(a.governorate)!) || a.governorate.localeCompare(b.governorate, "ar") || b.open_total - a.open_total);
  }, [rows]);

  const searching = q.trim().length > 0;
  return (
    <section style={{ padding: G.md }}>
      <div className="rounded-2xl text-white" style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.magenta})`, padding: G.md }}>
        <div className="flex items-center gap-1 font-bold" style={{ fontSize: G.md }}><RouteIcon size={20} />خط السير اليوم</div>
        <div className="grid grid-cols-4 text-center" style={{ marginTop: G.sm }}>
          {[["محافظة", totals.govs], ["منطقة", totals.areas], ["طلب مفتوح", totals.orders], ["بانتظار الموافقة", totals.pending]].map(([k, v]) => (
            <div key={String(k)}><div className="font-extrabold" dir="ltr" style={{ fontSize: G.lg - 4 }}>{v}</div><div style={{ fontSize: 11, opacity: 0.9 }}>{k}</div></div>
          ))}
        </div>
      </div>

      <div className="relative" style={{ marginTop: G.md }}>
        <Search size={18} color="#8a7a96" className="absolute" style={{ insetInlineStart: G.sm, top: (G.xl - 18) / 2 }} />
        <input className={inputCls} style={{ ...inputStyle, paddingInlineStart: G.xl - 8 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن منطقة أو محافظة" />
      </div>
      <div className="grid grid-cols-2 gap-2" style={{ marginTop: G.sm }}>
        <Btn tone={dayOrder ? "purple" : "ghost"} style={{ minHeight: G.xl - 6, fontSize: 14 }} onClick={() => setDayOrder((v) => !v)}>
          <span className="inline-flex items-center gap-1"><ListOrdered size={16} />ترتيب مقترح لليوم</span>
        </Btn>
        <Btn tone={onlyOpen ? "purple" : "ghost"} style={{ minHeight: G.xl - 6, fontSize: 14 }} onClick={() => setOnlyOpen((v) => !v)}>
          مناطق طلبات اليوم فقط
        </Btn>
      </div>

      {dayOrder && (
        <div className="bg-white rounded-2xl" style={{ padding: G.md, marginTop: G.md }}>
          <div className="font-bold" style={{ color: C.purple, marginBottom: G.xs }}>ترتيب مقترح حسب عدد الطلبات</div>
          <div style={{ fontSize: 12, color: "#6b5b78", marginBottom: G.sm }}>المحافظة الأكثر طلبات أولاً، ثم المنطقة الأكثر طلبات. اقتراح فقط — رتّب حسب الطريق الفعلي.</div>
          {ordered.length === 0 && <div style={{ fontSize: 14, color: "#6b5b78" }}>لا توجد طلبات مفتوحة</div>}
          {ordered.map((r, i) => (
            <div key={r.area_key} className="flex items-center justify-between" style={{ padding: `${G.xs}px 0`, borderTop: i ? "1px solid #eee5f2" : "none", fontSize: 14 }}>
              <span className="flex items-center gap-2">
                <span className="rounded-full text-white font-bold text-center" dir="ltr" style={{ background: C.magenta, width: G.lg, lineHeight: G.lg + "px", fontSize: 12 }}>{i + 1}</span>
                {r.area} <span style={{ color: "#8a7a96", fontSize: 12 }}>— {r.governorate}</span>
              </span>
              <b dir="ltr">{r.open_total}</b>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: G.md }}>
        {loading && rows.length === 0 && <p className="text-center" style={{ color: "#6b5b78" }}>جاري التحميل...</p>}
        {!loading && groups.length === 0 && <p className="text-center" style={{ color: "#6b5b78" }}>لا توجد مناطق مطابقة</p>}
        {groups.map((g, i) => (
          <GovCard key={g.gov} g={g} onDone={done}
            expanded={searching || (expanded[g.gov] ?? i === 0)}
            onToggle={() => setExpanded((m) => ({ ...m, [g.gov]: !(m[g.gov] ?? i === 0) }))} />
        ))}
      </div>
    </section>
  );
}

export default RoutesView;
