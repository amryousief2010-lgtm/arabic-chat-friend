import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  cairoYmd,
  periodRange,
  previousRange,
  type DashboardScope,
  type PerformanceMetrics,
  type PeriodKey,
} from "@/lib/shipping/performanceDashboard";

type Cash = {
  collected: number;
  remitted: number;
  awaitingCollect: number;
  awaitingRemit: number;
};

type Snapshot = PerformanceMetrics & Cash & { historyCount: number };

function pct(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function emptyMetrics(): PerformanceMetrics {
  return {
    orders: 0, delivered: 0, returned: 0, arrived: 0, exchanges: 0, partial: 0, cancelled: 0,
    refusedUnpaid: 0, returnedPaid: 0, deliveryRate: 0, arrivalRate: 0, returnRate: 0,
    exchangeRate: 0, partialRate: 0, cancelRate: 0, refusedRate: 0, returnedPaidRate: 0,
    day1: 0, day2: 0, day3: 0, avgDeliveryHours: 0, avgReturnHours: 0,
    deliveryOnTime: 0, deliverySlaBase: 0, returnOnTime: 0, returnSlaBase: 0,
  };
}

function fromSnapshot(row: Record<string, number>): Snapshot {
  const orders = Number(row.orders) || 0;
  const delivered = Number(row.delivered) || 0;
  const returned = Number(row.returned) || 0;
  const arrived = Number(row.arrived) || 0;
  const exchanges = Number(row.exchanges) || 0;
  const partial = Number(row.partial) || 0;
  const cancelled = Number(row.cancelled) || 0;
  const refusedUnpaid = Number(row.refusedUnpaid) || 0;
  const returnedPaid = Number(row.returnedPaid) || 0;
  return {
    orders, delivered, returned, arrived, exchanges, partial, cancelled, refusedUnpaid, returnedPaid,
    deliveryRate: pct(delivered, orders),
    arrivalRate: pct(arrived, orders),
    returnRate: pct(returned, orders),
    exchangeRate: pct(exchanges, orders),
    partialRate: pct(partial, orders),
    cancelRate: pct(cancelled, orders),
    refusedRate: pct(refusedUnpaid, orders),
    returnedPaidRate: pct(returnedPaid, orders),
    day1: Number(row.day1) || 0,
    day2: Number(row.day2) || 0,
    day3: Number(row.day3) || 0,
    avgDeliveryHours: Number(row.avgDeliveryHours) || 0,
    avgReturnHours: Number(row.avgReturnHours) || 0,
    deliveryOnTime: Number(row.deliveryOnTime) || 0,
    deliverySlaBase: Number(row.deliverySlaBase) || 0,
    returnOnTime: Number(row.returnOnTime) || 0,
    returnSlaBase: Number(row.returnSlaBase) || 0,
    collected: Number(row.collected) || 0,
    remitted: Number(row.remitted) || 0,
    awaitingCollect: Number(row.awaitingCollect) || 0,
    awaitingRemit: Number(row.awaitingRemit) || 0,
    historyCount: Number(row.historyCount) || 0,
  };
}

function money(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function Gauge({ hours, orders, label }: { hours: number; orders: number; label: string }) {
  const angle = Math.max(0, Math.min(180, (hours / 72) * 180));
  return (
    <div className="spd-card spd-gauge">
      <div className="spd-card-title">{label}</div>
      <div className="spd-gauge-arc" style={{ ["--spd-angle" as string]: `${angle}deg` }}>
        <strong>{hours}</strong>
        <span>ساعات</span>
      </div>
      <div className="spd-muted">Avg · الأوردرات {orders}</div>
    </div>
  );
}

function Kpi({ title, value, orders, tone }: { title: string; value: string; orders: number; tone: string }) {
  return (
    <div className="spd-card spd-kpi">
      <div>
        <div className="spd-card-title">{title}</div>
        <div className="spd-kpi-value" style={{ color: tone }}>{value}</div>
      </div>
      <span className="spd-chip">الأوردرات {orders}</span>
    </div>
  );
}

export function ShippingPerformanceDashboard({ lockedBranchId }: { lockedBranchId?: string | null }) {
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [compare, setCompare] = useState(false);
  const [scope, setScope] = useState<DashboardScope>(lockedBranchId ? "branch" : "company");
  const [scopeId, setScopeId] = useState(lockedBranchId || "");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [couriers, setCouriers] = useState<{ id: string; display_name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [clients, setClients] = useState<string[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [previous, setPrevious] = useState<PerformanceMetrics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loadSeq = useRef(0);

  const range = periodRange(period, new Date(), customFrom, customTo);
  const ready = period !== "custom" || Boolean(customFrom && customTo);

  useEffect(() => {
    if (lockedBranchId) return;
    void (async () => {
      const [courierRows, branchRows, clientRows] = await Promise.all([
        (supabase as any).from("shipping_couriers").select("id, display_name").order("display_name"),
        (supabase as any).from("shipping_branches").select("id, name").order("name"),
        (supabase as any).from("shipping_shipments").select("sender_name").not("sender_name", "is", null).limit(1000),
      ]);
      setCouriers(courierRows.data || []);
      setBranches(branchRows.data || []);
      setClients([...new Set(((clientRows.data || []) as { sender_name: string }[]).map((row) => row.sender_name))]);
    })();
  }, [lockedBranchId]);

  useEffect(() => {
    if (lockedBranchId) {
      void (supabase as any).from("shipping_branches").select("id, name").eq("id", lockedBranchId).maybeSingle()
        .then(({ data }: { data: { id: string; name: string } | null }) => { if (data) setBranches([data]); });
    }
  }, [lockedBranchId]);

  useEffect(() => {
    if (!ready) return;
    const requestId = ++loadSeq.current;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setSnapshot(null);
    setPrevious(null);
    void (async () => {
      try {
        const scopeName = lockedBranchId ? "branch" : scope;
        const scopeValue = lockedBranchId || scopeId || null;
        const currentQuery = (supabase as any)
          .rpc("shipping_performance_snapshot", { p_from: range.from, p_to: range.to, p_scope: scopeName, p_scope_id: scopeValue });
        const current = await (typeof currentQuery.abortSignal === "function" ? currentQuery.abortSignal(controller.signal) : currentQuery);
        if (requestId !== loadSeq.current) return;
        if (current.error) throw current.error;
        setSnapshot(fromSnapshot(current.data || {}));
        if (compare) {
          const prev = previousRange(range);
          const earlierQuery = (supabase as any)
            .rpc("shipping_performance_snapshot", { p_from: prev.from, p_to: prev.to, p_scope: scopeName, p_scope_id: scopeValue });
          const earlier = await (typeof earlierQuery.abortSignal === "function" ? earlierQuery.abortSignal(controller.signal) : earlierQuery);
          if (requestId !== loadSeq.current) return;
          if (earlier.error) throw earlier.error;
          setPrevious(fromSnapshot(earlier.data || {}));
        }
      } catch (err) {
        if (controller.signal.aborted || requestId !== loadSeq.current) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل اللوحة");
      } finally {
        if (requestId === loadSeq.current) setLoading(false);
      }
    })();
    return () => {
      controller.abort();
    };
  }, [ready, range.from, range.to, scope, scopeId, compare, lockedBranchId]);

  const metrics = snapshot || emptyMetrics();
  const cash = snapshot || { collected: 0, remitted: 0, awaitingCollect: 0, awaitingRemit: 0 };
  const scopeOptions = scope === "client"
    ? clients.map((name) => ({ id: name, label: name }))
    : scope === "courier"
      ? couriers.map((row) => ({ id: row.id, label: row.display_name }))
      : scope === "branch"
        ? branches.map((row) => ({ id: row.id, label: row.name }))
        : [];
  const arrivalMax = Math.max(metrics.day1, metrics.day2, metrics.day3, 1);

  return (
    <div className="spd" dir="rtl">
      <h1 className="spd-heading">ملخص الأداء</h1>
      <div className="spd-toolbar">
        <div className="spd-periods">
          {([["today", "اليوم"], ["week", "الأسبوع"], ["month", "الشهر"], ["year", "السنة"], ["custom", "مخصص"]] as const).map(([key, label]) => (
            <button key={key} type="button" className={period === key ? "is-on" : ""} onClick={() => setPeriod(key)}>{label}</button>
          ))}
        </div>
        <label className="spd-compare">
          <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />
          مقارنة بالشهر السابق
        </label>
      </div>
      {period === "custom" && (
        <div className="spd-custom">
          <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
          <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
        </div>
      )}
      {lockedBranchId ? (
        <p className="spd-muted">نطاق الفرع: {branches.find((row) => row.id === lockedBranchId)?.name || "فرعك"}، مع الشحنات غير المسندة لفرع.</p>
      ) : (
      <div className="spd-scopes">
        {([["client", "العميل"], ["courier", "المندوب"], ["branch", "الفرع"], ["company", "الشركة"]] as const).map(([key, label]) => (
          <button key={key} type="button" className={scope === key ? "is-on" : ""} onClick={() => { setScope(key); setScopeId(""); }}>{label}</button>
        ))}
        {scope !== "company" && (
          <select value={scopeId} onChange={(event) => setScopeId(event.target.value)}>
            <option value="">الكل</option>
            {scopeOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        )}
      </div>
      )}
      {loading && <p data-testid="dashboard-loading">جاري التحميل…</p>}
      {error && <p className="spd-error">{error}</p>}
      {!loading && !error && snapshot && <>
      <div className="spd-top">
        <div className="spd-card">
          <div className="spd-card-title">مؤشر سرعة الوصول</div>
          {([["اليوم الأول", metrics.day1], ["اليوم الثاني", metrics.day2], ["اليوم الثالث", metrics.day3]] as const).map(([label, value]) => (
            <div key={label} className="spd-bar-row">
              <span>{label}</span>
              <span className="spd-bar"><i style={{ width: `${(value / arrivalMax) * 100}%` }} /></span>
              <b>{metrics.deliverySlaBase ? `${Math.round((value / metrics.deliverySlaBase) * 1000) / 10}%` : "0.0%"}</b>
            </div>
          ))}
        </div>
        <Gauge hours={metrics.avgDeliveryHours} orders={metrics.deliverySlaBase} label="متوسط وقت التوصيل" />
        <Gauge hours={metrics.avgReturnHours} orders={metrics.returnSlaBase} label="متوسط وقت المرتجع" />
      </div>
      <div className="spd-kpis">
        <Kpi title="نسبة التسليم" value={`${metrics.deliveryRate}%`} orders={metrics.delivered} tone="#16a34a" />
        <Kpi title="نسبة الوصول" value={`${metrics.arrivalRate}%`} orders={metrics.arrived} tone="#16a34a" />
        <Kpi title="إجمالي الأوردرات" value={String(metrics.orders)} orders={metrics.orders} tone="#111827" />
        <Kpi title="إجمالي المرتجع" value={`${metrics.returnRate}%`} orders={metrics.returned} tone="#dc2626" />
        <Kpi title="الاستبدالات" value={`${metrics.exchangeRate}%`} orders={metrics.exchanges} tone="#ca8a04" />
        <Kpi title="التسليم الجزئي" value={`${metrics.partialRate}%`} orders={metrics.partial} tone="#ca8a04" />
        <Kpi title="الإلغاء" value={`${metrics.cancelRate}%`} orders={metrics.cancelled} tone="#dc2626" />
        <Kpi title="رفض الاستلام بدون دفع" value={`${metrics.refusedRate}%`} orders={metrics.refusedUnpaid} tone="#dc2626" />
        <Kpi title="مرتجع و تم دفع الشحن" value={`${metrics.returnedPaidRate}%`} orders={metrics.returnedPaid} tone="#dc2626" />
      </div>
      {compare && previous && (
        <p className="spd-muted">الفترة السابقة: إجمالي الأوردرات {previous.orders}، نسبة التسليم {previous.deliveryRate}%.</p>
      )}
      <h3 className="spd-section">مؤشرات اتفاقية مستوى الخدمة (SLA)</h3>
      <div className="spd-sla">
        <div className="spd-card">
          <div className="spd-card-title">اتفاقية زمن التوصيل (Delivery SLA)</div>
          <p>المستهدف: 3.0 يوم</p>
          <p>متوسط الوقت الفعلي: {metrics.deliverySlaBase ? `${(metrics.avgDeliveryHours / 24).toFixed(1)} يوم` : "0.0 يوم"}</p>
          <p>نسبة الالتزام بالموعد: {metrics.deliverySlaBase ? `${Math.round((metrics.deliveryOnTime / metrics.deliverySlaBase) * 1000) / 10}%` : "0.0%"}</p>
          <div className="spd-bar"><i style={{ width: `${metrics.deliverySlaBase ? (metrics.deliveryOnTime / metrics.deliverySlaBase) * 100 : 0}%` }} /></div>
          <p className="spd-muted">{metrics.deliveryOnTime} من أصل {metrics.deliverySlaBase} شحنة في الموعد</p>
        </div>
        <div className="spd-card">
          <div className="spd-card-title">اتفاقية زمن المرتجع (Returned SLA)</div>
          <p>المستهدف: 3.0 يوم</p>
          <p>متوسط الوقت الفعلي: {metrics.returnSlaBase ? `${(metrics.avgReturnHours / 24).toFixed(1)} يوم` : "0.0 يوم"}</p>
          <p>نسبة الالتزام بالموعد: {metrics.returnSlaBase ? `${Math.round((metrics.returnOnTime / metrics.returnSlaBase) * 1000) / 10}%` : "0.0%"}</p>
          <div className="spd-bar"><i style={{ width: `${metrics.returnSlaBase ? (metrics.returnOnTime / metrics.returnSlaBase) * 100 : 0}%` }} /></div>
          <p className="spd-muted">{metrics.returnOnTime} من أصل {metrics.returnSlaBase} شحنة في الموعد</p>
        </div>
      </div>
      <h3 className="spd-section">مؤشر الكاش فلو (Cash Flow, Collection & Remittance)</h3>
      <div className="spd-cash">
        <div className="spd-card"><div className="spd-card-title">إجمالي المحصّل من المناديب</div><strong>{money(cash.collected)}</strong></div>
        <div className="spd-card"><div className="spd-card-title">إجمالي المورّد إلى الراسلين</div><strong>{money(cash.remitted)}</strong></div>
        <div className="spd-card"><div className="spd-card-title">بانتظار التحصيل من المناديب</div><strong>{money(cash.awaitingCollect)}</strong></div>
        <div className="spd-card"><div className="spd-card-title">بانتظار التوريد إلى الراسلين</div><strong>{money(cash.awaitingRemit)}</strong></div>
      </div>
      <p className="spd-muted">الفترة المعروضة بتوقيت القاهرة: {range.from} إلى {range.to}. اليوم الحالي {cairoYmd(new Date())}.</p>
      {!snapshot.historyCount && (
        <p className="spd-note">سجل الحالات فارغ، لذلك سرعة الوصول ومتوسط وقت التوصيل والمرتجع ومؤشرات SLA تظهر 0.</p>
      )}
      </>}
    </div>
  );
}
