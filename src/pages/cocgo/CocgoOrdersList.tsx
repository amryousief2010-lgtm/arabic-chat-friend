import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, Search, X } from "lucide-react";
import { type CocgoOrder, type CocgoRouteRow } from "@/lib/cocgo/api";
import { cocgoApi } from "@/lib/cocgo/goApi";
import { COCGO_COLORS as C, GOLDEN as G } from "@/lib/cocgo/format";
import {
  EMPTY_FILTERS, FEE_FILTER_LABEL, UNCLASSIFIED, addDays, applyFilters, cairoDay, feeBucket, groupOrders, hasActiveFilters,
  isUrgent, overdueDays, urgencyLabel, type DateFilter, type FeeFilter, type OrderFilters,
} from "@/lib/cocgo/ordersView";

/**
 * «طلباتي» — الطلبات المسندة مجمَّعة حسب خط السير (محافظة ← منطقة)، الأقدم أولاً، مع بحث وفلاتر وشارة «عاجل».
 * الكارت نفسه (OrderCard) يصل كـ renderCard ولا يُعدَّل هنا.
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

export function OrdersView({ rows, loading, empty, renderCard }: {
  rows: CocgoOrder[]; loading: boolean; empty: string; renderCard: (o: CocgoOrder) => React.ReactNode;
}) {
  const [f, setF] = useState<OrderFilters>(EMPTY_FILTERS);
  const [routes, setRoutes] = useState<Map<string, CocgoRouteRow> | undefined>(undefined);
  const [openGov, setOpenGov] = useState<Record<string, boolean>>({});
  const [closedArea, setClosedArea] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState<boolean | null>(null);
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
  const filtered = useMemo(() => applyFilters(rows, f, today, routes), [rows, f, today, routes]);
  const groups = useMemo(() => groupOrders(filtered, today, routes), [filtered, today, routes]);
  const urgentTotal = useMemo(() => rows.filter((o) => isUrgent(o, today)).length, [rows, today]);
  const todayTotal = useMemo(() => rows.filter((o) => o.order_date && cairoDay(o.order_date) === today).length, [rows, today]);
  // chips: المحافظات / المناطق من كل الطلبات (مش المفلترة) عشان ما تختفيش
  const allGroups = useMemo(() => groupOrders(rows, today, routes), [rows, today, routes]);
  const govAreas = useMemo(() => allGroups.find((g) => g.gov === f.gov)?.areas ?? [], [allGroups, f.gov]);
  const feeCount = (k: FeeFilter) => (k === "all" ? rows.length : rows.filter((o) => feeBucket(o) === k).length);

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

  if (!loading && rows.length === 0) return <section style={{ padding: G.md }}><p className="text-center" style={{ marginTop: G.xl, color: MUTED }}>{empty}</p></section>;

  return (
    <section style={{ padding: G.md }}>
      {/* search */}
      <div className="relative">
        <Search size={18} color={MUTED} className="absolute" style={{ insetInlineStart: G.sm, top: "50%", transform: "translateY(-50%)" }} />
        <input type="search" value={f.query} onChange={(e) => set({ query: e.target.value })} aria-label="بحث"
          placeholder="بحث: رقم الطلب أو العميل أو الموبايل أو المنطقة"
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
      <ChipRow label="المحافظة">
        <Chip on={!f.gov} onClick={() => set({ gov: null, areaKey: null })}>الكل</Chip>
        {allGroups.map((g) => (
          <Chip key={g.gov} on={f.gov === g.gov} onClick={() => set({ gov: f.gov === g.gov ? null : g.gov, areaKey: null })}>{g.gov}{n(g.total)}</Chip>
        ))}
      </ChipRow>
      {f.gov && govAreas.length > 0 && (
        <ChipRow label="المنطقة">
          <Chip on={!f.areaKey} onClick={() => set({ areaKey: null })}>كل مناطق {f.gov}</Chip>
          {govAreas.map((a) => (
            <Chip key={a.key} on={f.areaKey === a.key} onClick={() => set({ areaKey: f.areaKey === a.key ? null : a.key })}>{a.area}{n(a.orders.length)}</Chip>
          ))}
        </ChipRow>
      )}

      {/* result bar */}
      <div className="flex items-center justify-between" style={{ marginTop: G.sm, fontSize: 13, color: MUTED }}>
        <span data-testid="result-count">{active ? "النتيجة: " : "الإجمالي: "}<b dir="ltr" style={{ color: C.purple }}>{filtered.length}</b>{active ? " من " : ""}{active && <b dir="ltr">{rows.length}</b>} طلب في <b dir="ltr">{groups.length}</b> محافظة</span>
        <span className="flex" style={{ gap: G.sm }}>
          {active && <button type="button" className="font-bold underline" style={{ color: C.orange }} onClick={() => { resetOpen(); setF(EMPTY_FILTERS); }}>مسح الفلاتر</button>}
          <button type="button" className="font-bold underline" style={{ color: C.purple }} onClick={() => setExpandAll(!allOpen)}>{allOpen ? "طيّ الكل" : "فتح الكل"}</button>
        </span>
      </div>

      {groups.length === 0 && !loading && (
        <p className="text-center" style={{ marginTop: G.lg, color: MUTED }}>لا توجد طلبات مطابقة — جرّب تغيير البحث أو مسح الفلاتر</p>
      )}

      {/* groups */}
      {groups.map((g) => {
        const open = govOpen(g.gov);
        return (
          <div key={g.gov} data-testid={"gov-" + g.gov} style={{ marginTop: G.md }}>
            <button type="button" onClick={() => toggleGov(g.gov)} aria-expanded={open} className="w-full flex items-center justify-between rounded-xl text-white font-extrabold"
              style={{ background: g.gov === UNCLASSIFIED ? "#8a7a96" : C.purple, padding: G.sm + "px " + G.md + "px", fontSize: G.md + 2 }}>
              <span className="flex items-center" style={{ gap: G.xs }}>{open ? <ChevronDown size={20} /> : <ChevronLeft size={20} />}{g.gov}</span>
              <span className="flex items-center" style={{ gap: G.sm, fontSize: 13 }}>
                {g.urgent > 0 && <span className="inline-flex items-center rounded-full" style={{ gap: 4, background: C.orange, padding: "1px " + G.sm + "px" }}><UrgentDot size={8} />عاجل <b dir="ltr">{g.urgent}</b></span>}
                <span className="rounded-full" style={{ background: "rgba(255,255,255,0.2)", padding: "1px " + G.sm + "px" }}><b dir="ltr">{g.total}</b> طلب</span>
              </span>
            </button>
            {open && g.areas.map((a) => {
              const k = g.gov + "|" + a.key; const aOpen = areaOpen(k);
              return (
                <div key={k} data-testid={"area-" + a.area} style={{ marginTop: G.sm }}>
                  <button type="button" onClick={() => setClosedArea((s) => ({ ...s, [k]: aOpen }))} aria-expanded={aOpen} className="w-full flex items-center justify-between rounded-lg font-bold"
                    style={{ background: "#F3E3EF", color: C.magenta, padding: G.xs + 2 + "px " + G.sm + "px", fontSize: 15 }}>
                    <span className="flex items-center" style={{ gap: G.xs }}>{aOpen ? <ChevronDown size={16} /> : <ChevronLeft size={16} />}{a.area}</span>
                    <span className="flex items-center" style={{ gap: G.xs, fontSize: 12 }}>
                      {a.urgent > 0 && <span className="inline-flex items-center" style={{ gap: 4, color: C.orange }}><UrgentDot size={8} /><b dir="ltr">{a.urgent}</b> عاجل</span>}
                      <b dir="ltr">{a.orders.length}</b> طلب
                    </span>
                  </button>
                  {aOpen && <div style={{ marginTop: G.sm }}>{a.orders.map((o) => <UrgentWrap key={o.assignment_id} o={o} today={today}>{renderCard(o)}</UrgentWrap>)}</div>}
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}

/** شريط «عاجل» فوق الكارت (خارج الكارت نفسه) — مستحق اليوم أو متأخر. */
function UrgentWrap({ o, today, children }: { o: CocgoOrder; today: string; children: React.ReactNode }) {
  const days = overdueDays(o, today);
  if (days === null || days < 0) return <>{children}</>;
  return (
    <div data-urgent="1" data-testid={"urgent-" + o.order_number}>
      <div className="inline-flex items-center rounded-t-xl font-bold text-white" style={{ background: C.orange, gap: G.xs, padding: "2px " + G.sm + "px", fontSize: 12, marginBottom: -G.xs }}>
        <span aria-hidden className="inline-block rounded-full" style={{ width: 8, height: 8, background: "#fff" }} />{urgencyLabel(days)}
      </div>
      {children}
    </div>
  );
}

