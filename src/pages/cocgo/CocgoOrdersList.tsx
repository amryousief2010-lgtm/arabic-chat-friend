import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronUp, ClipboardList, Copy, Phone, Printer, Search, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { type CocgoOrder, type CocgoRouteRow } from "@/lib/cocgo/api";
import { cocgoApi } from "@/lib/cocgo/goApi";
import { COCGO_COLORS as C, GOLDEN as G, STATUS_LABEL, formatEGP, formatKg } from "@/lib/cocgo/format";
import { aggregateLoad, isProductLine, lineQuantityText, loadSummaryText, type LoadSummary } from "@/lib/cocgo/loadSummary";
import {
  EMPTY_FILTERS, FEE_FILTER_LABEL, SORT_LABEL, UNCLASSIFIED, addDays, applyFilters, cairoDay, dueAmount, feeBucket, groupOrders, hasActiveFilters,
  isUrgent, matchesSearch, overdueDays, sortOrders, sumDue, urgencyLabel, type DateFilter, type FeeFilter, type OrderFilters, type SortKey,
} from "@/lib/cocgo/ordersView";

/**
 * «طلباتي» — الطلبات المسندة مجمَّعة حسب خط السير (محافظة ← منطقة)، الأقدم أولاً، مع بحث وفلاتر وشارة «عاجل».
 * t825u: الكروت مضغوطة افتراضياً (رقم/عميل/منطقة/أصناف/المطلوب تحصيله/حالة/اتصال) — الضغط يفتح الكارت الكامل
 * (OrderCard يصل كـ renderCard ولا يُعدَّل هنا) — كارت واحد مفتوح في المرة. ترتيب + «تجميعة التحميل» لكل منطقة وللكل.
 * نفس المكوّن لـ «طلباتي» و«في الطريق».
 */

const MUTED = "#6b5b78";

function Chip({ on, onClick, children, tone = "purple" }: { on: boolean; onClick: () => void; children: React.ReactNode; tone?: "purple" | "orange" }) {
  const col = tone === "orange" ? C.orange : C.purple;
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="rounded-full font-semibold whitespace-nowrap shrink-0 active:scale-[0.97] transition"
      style={{ minHeight: G.lg + 6, padding: "0 " + G.sm + "px", fontSize: 13, border: "1.5px solid " + col, background: on ? col : "#fff", color: on ? "#fff" : col }}>
      {children}
    </button>
  );
}
const ChipRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center" style={{ gap: G.xs, marginTop: G.xs }}>
    <span className="shrink-0 font-bold" style={{ fontSize: 12, color: MUTED, minWidth: 44 }}>{label}</span>
    <div className="flex overflow-x-auto" style={{ gap: G.xs, paddingBottom: 2, scrollbarWidth: "none" }}>{children}</div>
  </div>
);
const n = (x: number) => <span dir="ltr" style={{ opacity: 0.85, marginRight: 5, display: "inline-block" }}>{x}</span>;

export function UrgentDot({ size = 10 }: { size?: number }) {
  return <span aria-hidden className="inline-block rounded-full shrink-0" style={{ width: size, height: size, background: C.orange }} />;
}

/** طلبات في تبويب تاني — البحث بيدوّر في التبويب الحالي، ولو فيه نتايج في تبويب تاني بنقترح نفتحه بنفس البحث. */
export interface OtherTab { label: string; rows: CocgoOrder[]; onOpen: (query: string) => void }

export function OrdersView({ rows, loading, empty, renderCard, others, initialQuery }: {
  rows: CocgoOrder[]; loading: boolean; empty: string; renderCard: (o: CocgoOrder) => React.ReactNode; others?: OtherTab[]; initialQuery?: string;
}) {
  const [f, setF] = useState<OrderFilters>({ ...EMPTY_FILTERS, query: initialQuery ?? "" });
  const [sort, setSort] = useState<SortKey>("area");
  const [routes, setRoutes] = useState<Map<string, CocgoRouteRow> | undefined>(undefined);
  const [openGov, setOpenGov] = useState<Record<string, boolean>>({});
  const [closedArea, setClosedArea] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ title: string; orders: CocgoOrder[] } | null>(null);
  // أي تغيير في البحث/الفلاتر يفتح النتائج تلقائياً (يلغي الطيّ اليدوي السابق)
  const resetOpen = () => { setExpandAll(null); setOpenGov({}); };
  const set = (p: Partial<OrderFilters>) => { resetOpen(); setF((x) => ({ ...x, ...p })); };
  const today = cairoDay(new Date());

  // نفس هوية المناطق في «خط السير» (cocgo_my_routes) — لو فشلت نكمل من حقول الطلب نفسها
  useEffect(() => {
    let alive = true;
    cocgoApi.routes().then((r) => { if (alive) setRoutes(new Map((r ?? []).filter((x) => x.area_key).map((x) => [x.area_key, x]))); }).catch(() => { if (alive) setRoutes(undefined); });
    return () => { alive = false; };
  }, [rows]);

  const active = hasActiveFilters(f);
  // الكتابة في خانة البحث تفضل فورية؛ إعادة حساب القايمة (130+ طلب) بتتأجل لو الموبايل بطيء
  const deferredQuery = useDeferredValue(f.query);
  const fx = useMemo(() => ({ ...f, query: deferredQuery }), [f, deferredQuery]);
  const filtered = useMemo(() => applyFilters(rows, fx, today, routes), [rows, fx, today, routes]);
  const otherHits = useMemo(
    () => (deferredQuery.trim() ? (others ?? []).map((t) => ({ t, n: t.rows.filter((o) => matchesSearch(o, deferredQuery)).length })).filter((x) => x.n > 0) : []),
    [others, deferredQuery],
  );
  const groups = useMemo(() => groupOrders(filtered, today, routes), [filtered, today, routes]);
  const flat = useMemo(() => (sort === "area" ? [] : sortOrders(filtered, sort)), [filtered, sort]);
  const urgentTotal = useMemo(() => rows.filter((o) => isUrgent(o, today)).length, [rows, today]);
  const todayTotal = useMemo(() => rows.filter((o) => o.order_date && cairoDay(o.order_date) === today).length, [rows, today]);
  // chips: المحافظات / المناطق من كل الطلبات (مش المفلترة) عشان ما تختفيش
  const allGroups = useMemo(() => groupOrders(rows, today, routes), [rows, today, routes]);
  const govAreas = useMemo(() => allGroups.find((g) => g.gov === f.gov)?.areas ?? [], [allGroups, f.gov]);
  const feeCount = (k: FeeFilter) => (k === "all" ? rows.length : rows.filter((o) => feeBucket(o) === k).length);
  const filteredDue = useMemo(() => sumDue(filtered), [filtered]);

  const dayCount = (d: DateFilter) => {
    const y = addDays(today, -1);
    return rows.filter((o) => { const x = o.order_date ? cairoDay(o.order_date) : ""; return d === "today" ? x === today : d === "yesterday" ? x === y : d === "older" ? !!x && x < y : true; }).length;
  };

  // الافتراضي: المحافظات مطويّة (نظرة عامة بالأعداد) — ومفتوحة تلقائياً عند وجود بحث/فلاتر؛ الضغط على العنوان يغيّر صراحةً
  const govOpen = (g: string) => (expandAll !== null ? expandAll : openGov[g] ?? active);
  const toggleGov = (g: string) => {
    const cur = govOpen(g);
    setOpenGov((s) => ({ ...(expandAll !== null ? Object.fromEntries(allGroups.map((x) => [x.gov, expandAll])) : s), [g]: !cur }));
    setExpandAll(null);
  };
  const allOpen = groups.length > 0 && groups.every((g) => govOpen(g.gov));
  const areaOpen = (k: string) => !closedArea[k];
  const card = (o: CocgoOrder) => (
    <CompactOrder key={o.assignment_id} o={o} today={today} open={expanded === o.assignment_id}
      onToggle={() => setExpanded((x) => (x === o.assignment_id ? null : o.assignment_id))}>
      {renderCard(o)}
    </CompactOrder>
  );

  if (!loading && rows.length === 0) return <section style={{ padding: G.md }}><p className="text-center" style={{ marginTop: G.xl, color: MUTED }}>{empty}</p></section>;

  return (
    <section style={{ padding: G.md, maxWidth: "100%", overflowX: "hidden" }}>
      {/* search */}
      <div className="relative">
        <Search size={18} color={MUTED} className="absolute" style={{ insetInlineStart: G.sm, top: "50%", transform: "translateY(-50%)" }} />
        <input type="search" value={f.query} onChange={(e) => set({ query: e.target.value })} aria-label="بحث"
          placeholder="بحث: رقم الطلب أو العميل أو آخر أرقام الموبايل أو المنطقة"
          className="w-full rounded-xl border bg-white outline-none focus:ring-2"
          style={{ minHeight: G.xl, paddingInlineStart: G.lg + G.sm, paddingInlineEnd: G.xl, fontSize: 13, borderColor: "#d9cfe3" }} />
        {f.query && (
          <button type="button" aria-label="مسح البحث" onClick={() => set({ query: "" })} className="absolute" style={{ insetInlineEnd: G.sm, top: "50%", transform: "translateY(-50%)" }}>
            <X size={18} color={MUTED} />
          </button>
        )}
      </div>

      {/* one-tap buttons */}
      <div className="grid grid-cols-2" style={{ gap: G.sm, marginTop: G.sm }}>
        <button type="button" onClick={() => set({ todayOnly: !f.todayOnly })} aria-pressed={f.todayOnly} data-testid="btn-today"
          className="rounded-xl font-bold active:scale-[0.98] transition" style={{ minHeight: G.xl, fontSize: 15, border: "1.5px solid " + C.magenta, background: f.todayOnly ? C.magenta : "#fff", color: f.todayOnly ? "#fff" : C.magenta }}>
          طلبات النهاردة{n(todayTotal)}
        </button>
        <button type="button" onClick={() => set({ urgentOnly: !f.urgentOnly })} aria-pressed={f.urgentOnly} data-testid="btn-urgent"
          className="rounded-xl font-bold active:scale-[0.98] transition inline-flex items-center justify-center" style={{ gap: G.xs, minHeight: G.xl, fontSize: 15, border: "1.5px solid " + C.orange, background: f.urgentOnly ? C.orange : "#fff", color: f.urgentOnly ? "#fff" : C.orange }}>
          <span aria-hidden className="inline-block rounded-full" style={{ width: 10, height: 10, background: f.urgentOnly ? "#fff" : C.orange }} />عاجل{n(urgentTotal)}
        </button>
      </div>

      {/* chips */}
      <ChipRow label="المحافظة">
        <Chip on={!f.gov} onClick={() => set({ gov: null, areaKey: null })}>الكل</Chip>
        {allGroups.map((g) => (
          <Chip key={g.gov} on={f.gov === g.gov} onClick={() => set({ gov: f.gov === g.gov ? null : g.gov, areaKey: null })}>{g.gov}{n(g.total)}</Chip>
        ))}
      </ChipRow>
      {f.gov && govAreas.length > 0 && (
        <ChipRow label="المنطقة">
          <Chip on={!f.areaKey} onClick={() => set({ areaKey: null })}>كل {f.gov}</Chip>
          {govAreas.map((a) => (
            <Chip key={a.key} on={f.areaKey === a.key} onClick={() => set({ areaKey: f.areaKey === a.key ? null : a.key })}>{a.area}{n(a.orders.length)}</Chip>
          ))}
        </ChipRow>
      )}
      <ChipRow label="الترتيب">
        {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
          <Chip key={k} on={sort === k} onClick={() => setSort(k)} tone="orange">{SORT_LABEL[k]}</Chip>
        ))}
      </ChipRow>
      <ChipRow label="التاريخ">
        <Chip on={f.date === "all"} onClick={() => set({ date: "all" })}>الكل</Chip>
        <Chip on={f.date === "today"} onClick={() => set({ date: "today" })}>اليوم{n(dayCount("today"))}</Chip>
        <Chip on={f.date === "yesterday"} onClick={() => set({ date: "yesterday" })}>أمس{n(dayCount("yesterday"))}</Chip>
        <Chip on={f.date === "older"} onClick={() => set({ date: "older" })}>أقدم{n(dayCount("older"))}</Chip>
        <label className="rounded-full font-semibold whitespace-nowrap shrink-0 inline-flex items-center" style={{ minHeight: G.lg + 6, padding: "0 " + G.sm + "px", fontSize: 13, gap: 4, border: "1.5px solid " + C.purple, background: f.date === "pick" ? C.purple : "#fff", color: f.date === "pick" ? "#fff" : C.purple }}>
          يوم محدد
          <input type="date" dir="ltr" value={f.pickedDay} aria-label="اختيار يوم" max={today}
            onChange={(e) => set({ pickedDay: e.target.value, date: e.target.value ? "pick" : "all" })}
            style={{ fontSize: 12, width: 112, color: f.date === "pick" ? "#fff" : C.purple, background: "transparent", colorScheme: f.date === "pick" ? "dark" : "light" }} />
        </label>
      </ChipRow>
      <ChipRow label="الحالة">
        {(Object.keys(FEE_FILTER_LABEL) as FeeFilter[]).map((k) => (
          <Chip key={k} on={f.fee === k} onClick={() => set({ fee: k })}>{FEE_FILTER_LABEL[k]}{n(feeCount(k))}</Chip>
        ))}
      </ChipRow>

      {/* result bar */}
      <div className="flex items-center justify-between flex-wrap" style={{ marginTop: G.sm, fontSize: 13, color: MUTED, gap: G.xs }}>
        <span data-testid="result-count">{active ? "النتيجة: " : "الإجمالي: "}<b dir="ltr" style={{ color: C.purple }}>{filtered.length}</b>{active ? " من " : ""}{active && <b dir="ltr">{rows.length}</b>} طلب{sort === "area" && <> في <b dir="ltr">{groups.length}</b> محافظة</>}</span>
        <span className="flex" style={{ gap: G.sm }}>
          {active && <button type="button" className="font-bold underline" style={{ color: C.orange }} onClick={() => { resetOpen(); setF(EMPTY_FILTERS); }}>مسح الفلاتر</button>}
          {sort === "area" && <button type="button" className="font-bold underline" style={{ color: C.purple }} onClick={() => setExpandAll(!allOpen)}>{allOpen ? "طيّ الكل" : "فتح الكل"}</button>}
        </span>
      </div>
      {filtered.length > 0 && (
        <div className="flex items-center justify-between rounded-xl" style={{ marginTop: G.xs, padding: G.xs + "px " + G.sm + "px", background: "#F6EEF9", gap: G.xs }}>
          <span style={{ fontSize: 13, color: C.purple }}>المطلوب تحصيله: <b dir="ltr" data-testid="total-due">{formatEGP(filteredDue)}</b></span>
          <LoadBtn testId="load-all" label="تجميعة التحميل" onClick={() => setSheet({ title: active ? "الطلبات المعروضة" : "كل الطلبات", orders: filtered })} />
        </div>
      )}

      {otherHits.map(({ t, n: hits }) => (
        <button key={t.label} type="button" onClick={() => t.onOpen(f.query)} data-testid={"other-" + t.label}
          className="w-full flex items-center justify-between rounded-xl font-bold" style={{ marginTop: G.xs, padding: G.sm + "px " + G.md + "px", background: "#FDE7DD", color: C.orange, fontSize: 14, border: "1.5px solid " + C.orange }}>
          <span>فيه <b dir="ltr">{hits}</b> طلب مطابق كمان في «{t.label}»</span>
          <span className="inline-flex items-center" style={{ gap: 2 }}>افتح<ChevronLeft size={16} /></span>
        </button>
      ))}

      {filtered.length === 0 && !loading && (
        <p className="text-center" style={{ marginTop: G.lg, color: MUTED }}>لا توجد طلبات مطابقة — جرّب تغيير البحث أو مسح الفلاتر</p>
      )}

      {/* flat sorted list */}
      {sort !== "area" && <div data-testid="flat-list" style={{ marginTop: G.md }}>{flat.map(card)}</div>}

      {/* groups */}
      {sort === "area" && groups.map((g) => {
        const open = govOpen(g.gov);
        const govOrders = g.areas.flatMap((a) => a.orders);
        return (
          <div key={g.gov} data-testid={"gov-" + g.gov} style={{ marginTop: G.md }}>
            <button type="button" onClick={() => toggleGov(g.gov)} aria-expanded={open} className="w-full flex items-center justify-between rounded-xl text-white font-extrabold"
              style={{ background: g.gov === UNCLASSIFIED ? "#8a7a96" : C.purple, padding: G.sm + "px " + G.md + "px", fontSize: G.md + 2, gap: G.xs }}>
              <span className="flex items-center min-w-0" style={{ gap: G.xs }}>{open ? <ChevronDown size={20} className="shrink-0" /> : <ChevronLeft size={20} className="shrink-0" />}<span className="truncate">{g.gov}</span></span>
              <span className="flex items-center shrink-0" style={{ gap: G.xs, fontSize: 12 }}>
                {g.urgent > 0 && <span className="inline-flex items-center rounded-full" style={{ gap: 4, background: C.orange, padding: "1px " + G.xs + "px" }}><UrgentDot size={8} /><b dir="ltr">{g.urgent}</b></span>}
                <span className="rounded-full" style={{ background: "rgba(255,255,255,0.2)", padding: "1px " + G.xs + "px" }}><b dir="ltr">{g.total}</b> طلب</span>
                <b dir="ltr" data-testid={"gov-due-" + g.gov}>{formatEGP(sumDue(govOrders))}</b>
              </span>
            </button>
            {open && g.areas.map((a) => {
              const k = g.gov + "|" + a.key; const aOpen = areaOpen(k);
              return (
                <div key={k} data-testid={"area-" + a.area} style={{ marginTop: G.sm }}>
                  <div className="flex items-stretch rounded-lg" style={{ background: "#F3E3EF", gap: 2 }}>
                    <button type="button" onClick={() => setClosedArea((s) => ({ ...s, [k]: aOpen }))} aria-expanded={aOpen} className="flex-1 min-w-0 flex items-center justify-between font-bold"
                      style={{ color: C.magenta, padding: G.xs + 2 + "px " + G.sm + "px", fontSize: 15, gap: G.xs }}>
                      <span className="flex items-center min-w-0" style={{ gap: G.xs }}>{aOpen ? <ChevronDown size={16} className="shrink-0" /> : <ChevronLeft size={16} className="shrink-0" />}<span className="truncate">{a.area}</span></span>
                      <span className="flex items-center shrink-0" style={{ gap: G.xs, fontSize: 12 }}>
                        {a.urgent > 0 && <span className="inline-flex items-center" style={{ gap: 3, color: C.orange }}><UrgentDot size={8} /><b dir="ltr">{a.urgent}</b></span>}
                        <span><b dir="ltr">{a.orders.length}</b> طلب</span>
                        <b dir="ltr" style={{ color: C.purple }} data-testid={"area-due-" + a.area}>{formatEGP(sumDue(a.orders))}</b>
                      </span>
                    </button>
                    <button type="button" aria-label={"تجميعة التحميل — " + a.area} data-testid={"load-" + a.area}
                      onClick={() => setSheet({ title: a.area + (g.gov !== UNCLASSIFIED ? " (" + g.gov + ")" : ""), orders: a.orders })}
                      className="shrink-0 flex items-center justify-center rounded-lg text-white" style={{ background: C.orange, width: G.xl - 4, margin: 3 }}>
                      <ClipboardList size={18} />
                    </button>
                  </div>
                  {aOpen && <div style={{ marginTop: G.xs }}>{a.orders.map(card)}</div>}
                </div>
              );
            })}
          </div>
        );
      })}

      {sheet && <LoadSheet title={sheet.title} summary={aggregateLoad(sheet.orders)} onClose={() => setSheet(null)} />}
    </section>
  );
}

function LoadBtn({ label, onClick, testId }: { label: string; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className="shrink-0 inline-flex items-center rounded-lg font-bold text-white active:scale-[0.97] transition"
      style={{ background: C.orange, gap: 4, padding: "4px " + G.sm + "px", fontSize: 13, minHeight: 34 }}>
      <ClipboardList size={16} />{label}
    </button>
  );
}

/** حالة مختصرة للكارت المضغوط. */
function statusPill(o: CocgoOrder): { label: string; bg: string; fg: string } {
  if (o.return_status === "pending_sales") return { label: "مرتجع — بانتظار المبيعات", bg: "#FEF2F2", fg: "#B42318" };
  if (o.status === "postponed") return { label: STATUS_LABEL.postponed, bg: "#FDE7DD", fg: C.orange };
  return { label: STATUS_LABEL[o.status] ?? o.status, bg: "#F3E3EF", fg: C.magenta };
}

/**
 * كارت مضغوط: رقم الطلب، العميل، المحافظة — المدينة، عدد الأصناف، «المطلوب تحصيله» كبير، الحالة، زر اتصال.
 * الضغط عليه يفتح الكارت الكامل (children = OrderCard بدون أي تعديل).
 */
export function CompactOrder({ o, today, open, onToggle, children }: { o: CocgoOrder; today: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const pill = statusPill(o);
  const lines = (o.items ?? []).filter(isProductLine);
  const kgKnown = lines.reduce((s, it) => s + (it.kg != null ? Number(it.kg) || 0 : 0), 0);
  const days = overdueDays(o, today);
  const urgent = days !== null && days >= 0;
  const needFee = feeBucket(o) === "need_fee" && o.return_status !== "pending_sales";
  const place = [o.area_governorate || o.governorate, o.area].filter(Boolean).join(" — ");
  return (
    <div data-testid={"order-" + o.order_number} data-urgent={urgent ? "1" : undefined} style={{ marginBottom: G.sm }}>
      <div className="bg-white rounded-2xl shadow-sm flex items-stretch" style={{ borderInlineStart: "5px solid " + (urgent ? C.orange : o.status === "postponed" ? C.orange : C.magenta), outline: open ? "2px solid " + C.purple : "none" }}>
        <button type="button" onClick={onToggle} aria-expanded={open} data-testid={"toggle-" + o.order_number} className="flex-1 min-w-0 text-right" style={{ padding: G.sm + "px " + G.sm + "px" }}>
          <div className="flex items-center justify-between" style={{ gap: G.xs }}>
            <span className="font-bold truncate" dir="ltr" style={{ fontSize: 12, color: MUTED }}>{o.order_number}</span>
            <span className="rounded-full font-semibold shrink-0" style={{ fontSize: 11, padding: "1px " + G.xs + "px", background: pill.bg, color: pill.fg }}>{pill.label}</span>
          </div>
          <div className="font-extrabold truncate" style={{ fontSize: 16, color: C.purple, marginTop: 2 }}>{o.customer_name || o.customer_first_name || "عميل"}</div>
          <div className="truncate" style={{ fontSize: 13, color: "#4b3d57" }}>{place || "منطقة غير محددة"}</div>
          <div className="flex items-end justify-between" style={{ gap: G.xs, marginTop: 4 }}>
            <span style={{ fontSize: 12, color: MUTED }}>
              <b dir="ltr">{lines.length}</b> {lines.length === 1 ? "صنف" : "أصناف"}{kgKnown > 0 && <> · <span dir="ltr">{formatKg(kgKnown)}</span></>}
            </span>
            <span className="text-left shrink-0">
              <span className="block" style={{ fontSize: 10, color: MUTED }}>المطلوب تحصيله</span>
              <b dir="ltr" data-testid={"due-" + o.order_number} style={{ fontSize: 19, color: C.purple, lineHeight: 1.1 }}>{formatEGP(dueAmount(o))}</b>
            </span>
          </div>
          {(urgent || needFee) && (
            <div className="flex flex-wrap" style={{ gap: 4, marginTop: 4 }}>
              {urgent && <span className="inline-flex items-center rounded-full font-bold text-white" data-testid={"urgent-" + o.order_number} style={{ background: C.orange, fontSize: 11, padding: "1px " + G.xs + "px", gap: 3 }}><span aria-hidden className="inline-block rounded-full" style={{ width: 6, height: 6, background: "#fff" }} />{urgencyLabel(days as number)}</span>}
              {needFee && <span className="rounded-full font-bold" style={{ background: "#FDE7DD", color: C.orange, fontSize: 11, padding: "1px " + G.xs + "px" }}>⚠ أكّد مبلغ التوصيل</span>}
            </div>
          )}
          <div className="flex items-center justify-center font-semibold" style={{ fontSize: 11, color: C.magenta, marginTop: 2, gap: 2 }}>
            {open ? <><ChevronUp size={14} />إخفاء التفاصيل</> : <><ChevronDown size={14} />التفاصيل والإجراءات</>}
          </div>
        </button>
        {o.customer_phone && (
          <a href={"tel:" + o.customer_phone} aria-label="اتصال بالعميل" data-testid={"call-" + o.order_number} onClick={(e) => e.stopPropagation()}
            className="shrink-0 flex flex-col items-center justify-center font-bold text-white rounded-l-2xl" style={{ background: C.orange, width: 52, fontSize: 11, gap: 2 }}>
            <Phone size={20} />اتصال
          </a>
        )}
      </div>
      {open && <div data-testid={"details-" + o.order_number} style={{ marginTop: G.xs }}>{children}</div>}
    </div>
  );
}

/** «تجميعة التحميل» — شيت سفلي: إجمالي الأصناف (كمية + وزن معروف) + نسخ / مشاركة / طباعة كنص عادي. */
export function LoadSheet({ title, summary, onClose }: { title: string; summary: LoadSummary; onClose: () => void }) {
  const text = loadSummaryText(title, summary);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast.success("اتنسخت التجميعة"); }
    catch { toast.error("تعذّر النسخ"); }
  };
  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string }) => Promise<void> };
    if (nav.share) { try { await nav.share({ title: "تجميعة التحميل", text }); return; } catch (e) { if ((e as { name?: string })?.name === "AbortError") return; } }
    await copy();
  };
  const print = () => {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const fr = document.createElement("iframe");
    fr.setAttribute("aria-hidden", "true");
    Object.assign(fr.style, { position: "fixed", width: "0", height: "0", border: "0", left: "0", bottom: "0" });
    document.body.appendChild(fr);
    const d = fr.contentDocument;
    if (!d || !fr.contentWindow) { fr.remove(); return; }
    d.open();
    d.write('<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تجميعة التحميل</title><style>body{font-family:Cairo,Tahoma,sans-serif;padding:16px}pre{white-space:pre-wrap;font-family:inherit;font-size:15px;line-height:1.7}</style></head><body><pre>' + esc(text) + "</pre></body></html>");
    d.close();
    setTimeout(() => { try { fr.contentWindow?.focus(); fr.contentWindow?.print(); } finally { setTimeout(() => fr.remove(), 1000); } }, 50);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const fmtN = (x: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(x);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="تجميعة التحميل" data-testid="load-sheet"
      style={{ background: "rgba(40,20,55,0.45)" }} onClick={onClose}>
      <div className="bg-white w-full rounded-t-3xl flex flex-col" style={{ maxWidth: 480, maxHeight: "88vh", fontFamily: "Cairo, sans-serif" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between" style={{ padding: G.md + "px " + G.md + "px " + G.sm + "px", gap: G.sm }}>
          <div className="min-w-0">
            <div className="font-extrabold" style={{ fontSize: 18, color: C.purple }}>تجميعة التحميل</div>
            <div className="font-bold truncate" style={{ fontSize: 14, color: C.magenta }}>{title} — <span dir="ltr">{summary.orderCount}</span> {summary.orderCount === 1 ? "طلب" : "طلبات"}</div>
          </div>
          <button type="button" aria-label="إغلاق" onClick={onClose} className="shrink-0 rounded-full" style={{ padding: 6, background: "#F3E3EF" }}><X size={18} color={C.purple} /></button>
        </div>
        <div className="overflow-y-auto" style={{ padding: "0 " + G.md + "px" }}>
          {summary.lines.length === 0 && <p style={{ color: MUTED, fontSize: 14 }}>لا توجد أصناف</p>}
          <ul data-testid="load-lines">
            {summary.lines.map((l) => (
              <li key={l.key} className="flex items-start justify-between" style={{ gap: G.sm, padding: "8px 0", borderBottom: "1px solid #f1e8f4" }}>
                <span className="min-w-0">
                  <span className="font-bold block" style={{ fontSize: 15, color: "#3b2d47" }}>{l.name}</span>
                  <span style={{ fontSize: 11, color: MUTED }}>في <b dir="ltr">{l.orders}</b> {l.orders === 1 ? "طلب" : "طلبات"}{l.giftQty > 0 && <> · منها <b dir="ltr">{fmtN(l.giftQty)}</b> هدية</>}</span>
                </span>
                <span className="text-left shrink-0" style={{ maxWidth: "58%" }}>
                  <LineQty l={l} />
                </span>
              </li>
            ))}
          </ul>
          {summary.offers.length > 0 && (
            <p style={{ fontSize: 12, color: MUTED, marginTop: G.sm }}>
              العروض: {summary.offers.map((f, i) => <span key={f.name}>{i > 0 ? "، " : ""}{f.name}{f.qty > 1 ? <> × <span dir="ltr">{fmtN(f.qty)}</span></> : ""}</span>)} — مكوّناتها محسوبة في الأصناف فوق.
            </p>
          )}
          {summary.missingWeight.length > 0 && (
            <p className="rounded-lg" data-testid="missing-weight" style={{ fontSize: 12, color: C.orange, background: "#FFF4EE", padding: G.xs + "px " + G.sm + "px", marginTop: G.sm }}>
              وزن غير محدد في بيانات الصنف: {summary.missingWeight.join("، ")} — الكمية بس محسوبة.
            </p>
          )}
        </div>
        <div style={{ padding: G.sm + "px " + G.md + "px " + G.md + "px", borderTop: "1px solid #eee5f2", marginTop: G.sm }}>
          <div className="flex justify-between font-bold" style={{ fontSize: 14, color: C.purple }}>
            <span>إجمالي الوزن المعروف</span><span dir="ltr" data-testid="load-kg">{formatKg(summary.knownKg)}</span>
          </div>
          <div className="flex justify-between font-bold" style={{ fontSize: 14, color: C.purple, marginTop: 2 }}>
            <span>المطلوب تحصيله</span><span dir="ltr">{formatEGP(summary.toCollect)}</span>
          </div>
          <div className="grid grid-cols-3" style={{ gap: G.xs, marginTop: G.sm }}>
            <SheetBtn onClick={share} icon={<Share2 size={16} />} label="مشاركة" bg={C.purple} />
            <SheetBtn onClick={copy} icon={<Copy size={16} />} label="نسخ" bg={C.magenta} />
            <SheetBtn onClick={print} icon={<Printer size={16} />} label="طباعة" bg={C.orange} />
          </div>
        </div>
      </div>
    </div>
  );
}

function LineQty({ l }: { l: LoadSummary["lines"][number] }) {
  const t = lineQuantityText(l);
  const unknown = l.qtyNoKg > 0;
  return <span className="font-extrabold block" dir="rtl" style={{ fontSize: 14, color: unknown ? C.orange : C.purple }}>{t}</span>;
}

function SheetBtn({ onClick, icon, label, bg }: { onClick: () => void; icon: React.ReactNode; label: string; bg: string }) {
  return (
    <button type="button" onClick={onClick} className="rounded-xl font-bold text-white inline-flex items-center justify-center active:scale-[0.97] transition"
      style={{ background: bg, minHeight: G.xl, gap: 4, fontSize: 14 }}>{icon}{label}</button>
  );
}
