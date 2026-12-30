import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  applyHistoryTiming,
  cairoYmd,
  computePerformance,
  inCairoRange,
  periodRange,
  previousRange,
  scopeShipments,
  type DashboardScope,
  type DashboardShipment,
  type PeriodKey,
} from "@/lib/shipping/performanceDashboard";

type Cash = {
  collected: number;
  remitted: number;
  awaitingCollect: number;
  awaitingRemit: number;
};

async function fetchAll<T extends Record<string, unknown>>(table: string, columns: string, key = "id"): Promise<T[]> {
  const page = 1000;
  const { count, error: countError } = await (supabase as any).from(table).select(key, { count: "exact", head: true });
  if (countError) throw countError;
  const total = count || 0;
  const pages = Math.max(1, Math.ceil(total / page));
  const chunks = await Promise.all(Array.from({ length: total === 0 ? 0 : pages }, (_, index) => (
    (supabase as any).from(table).select(columns).order(key).range(index * page, index * page + page - 1)
  )));
  const rows: T[] = [];
  for (const chunk of chunks) {
    if (chunk.error) throw chunk.error;
    rows.push(...((chunk.data || []) as T[]));
  }
  return rows;
}

async function fetchSupplyItems(): Promise<{ waybill: string; net: number; report_id: string }[]> {
  const page = 1000;
  const rows: { waybill: string; net: number; report_id: string }[] = [];
  for (let from = 0; from < 40000; from += page) {
    const { data, error } = await (supabase as any)
      .from("shipping_supply_items")
      .select("waybill, net, report_id, shipment_id")
      .order("shipment_id")
      .order("report_id")
      .range(from, from + page - 1);
    if (error) throw error;
    rows.push(...((data || []) as { waybill: string; net: number; report_id: string }[]));
    if (!data || data.length < page) break;
  }
  return rows;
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
  const [ships, setShips] = useState<DashboardShipment[]>([]);
  const [history, setHistory] = useState<{ shipment_id: string; to_code: number; created_at: string }[]>([]);
  const [ids, setIds] = useState<Map<string, string>>(new Map());
  const [couriers, setCouriers] = useState<{ id: string; display_name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [collections, setCollections] = useState<{ id: string; total_cod: number; created_at: string; courier_id: string | null }[]>([]);
  const [supplies, setSupplies] = useState<{ id: string; row_net: number; header_amount: number; created_at: string; sender_name: string | null }[]>([]);
  const [collectionItems, setCollectionItems] = useState<{ waybill: string; cod: number; report_id: string }[]>([]);
  const [supplyItems, setSupplyItems] = useState<{ waybill: string; net: number; report_id: string }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loadSeq = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++loadSeq.current;
    void (async () => {
      try {
        const [
          shipmentRows,
          historyRows,
          courierRows,
          branchRows,
          collectionRows,
          supplyRows,
          collectionItemRows,
          supplyItemRows,
        ] = await Promise.all([
          fetchAll<DashboardShipment & { id: string }>("shipping_shipments", "id, waybill, status_code, cod, created_at, courier_id, branch_id, sender_name, failure_reason_id"),
          fetchAll<{ id: string; shipment_id: string; to_code: number; created_at: string }>("shipping_status_history", "id, shipment_id, to_code, created_at"),
          fetchAll<{ id: string; display_name: string }>("shipping_couriers", "id, display_name"),
          fetchAll<{ id: string; name: string }>("shipping_branches", "id, name"),
          fetchAll<{ id: string; total_cod: number; created_at: string; courier_id: string | null }>("shipping_collection_reports", "id, total_cod, created_at, courier_id"),
          fetchAll<{ id: string; row_net: number; header_amount: number; created_at: string; sender_name: string | null }>("shipping_supply_reports", "id, row_net, header_amount, created_at, sender_name"),
          fetchAll<{ waybill: string; cod: number; report_id: string }>("shipping_collection_items", "waybill, cod, report_id", "waybill"),
          fetchSupplyItems(),
        ]);
        if (cancelled || requestId !== loadSeq.current) return;
        const idMap = new Map(shipmentRows.map((row) => [row.waybill, row.id]));
        setShips(shipmentRows);
        setIds(idMap);
        setHistory(historyRows);
        setCouriers(courierRows);
        setBranches(branchRows);
        setCollections(collectionRows);
        setSupplies(supplyRows);
        setCollectionItems(collectionItemRows);
        setSupplyItems(supplyItemRows);
      } catch (err) {
        if (!cancelled && requestId === loadSeq.current) setError(err instanceof Error ? err.message : "تعذر تحميل اللوحة");
      } finally {
        if (!cancelled && requestId === loadSeq.current) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const range = periodRange(period, new Date(), customFrom, customTo);
  const scoped = useMemo(() => {
    const inPeriod = ships.filter((row) => inCairoRange(row.created_at, range));
    if (lockedBranchId) {
      return inPeriod.filter((row) => !row.branch_id || row.branch_id === lockedBranchId);
    }
    return scopeShipments(inPeriod, scope, scopeId);
  }, [ships, range, scope, scopeId, lockedBranchId]);
  const metrics = useMemo(
    () => applyHistoryTiming(computePerformance(scoped), scoped, history, ids),
    [scoped, history, ids],
  );
  const cash = useMemo<Cash>(() => {
    const periodCollections = collections.filter((row) => inCairoRange(row.created_at, range) && (scope !== "courier" || !scopeId || row.courier_id === scopeId));
    const periodSupplies = supplies.filter((row) => inCairoRange(row.created_at, range) && (scope !== "client" || !scopeId || row.sender_name === scopeId));
    const collectedWaybills = new Set(collectionItems.map((row) => row.waybill));
    const suppliedWaybills = new Set(supplyItems.map((row) => row.waybill));
    const scopedWaybills = new Set(scoped.map((row) => row.waybill));
    const periodCollectionIds = new Set(periodCollections.map((row) => row.id));
    const periodSupplyIds = new Set(periodSupplies.map((row) => row.id));
    const collected = lockedBranchId
      ? collectionItems.filter((row) => periodCollectionIds.has(row.report_id) && scopedWaybills.has(row.waybill)).reduce((sum, row) => sum + (Number(row.cod) || 0), 0)
      : periodCollections.reduce((sum, row) => sum + (Number(row.total_cod) || 0), 0);
    const remitted = lockedBranchId
      ? supplyItems.filter((row) => periodSupplyIds.has(row.report_id) && scopedWaybills.has(row.waybill)).reduce((sum, row) => sum + (Number(row.net) || 0), 0)
      : periodSupplies.reduce((sum, row) => sum + (Number(row.row_net) || Number(row.header_amount) || 0), 0);
    const awaitingCollect = scoped
      .filter((row) => row.status_code === 5 && !collectedWaybills.has(row.waybill))
      .reduce((sum, row) => sum + (Number(row.cod) || 0), 0);
    const awaitingRemit = collectionItems
      .filter((row) => scopedWaybills.has(row.waybill) && !suppliedWaybills.has(row.waybill))
      .reduce((sum, row) => sum + (Number(row.cod) || 0), 0);
    return { collected, remitted, awaitingCollect, awaitingRemit };
  }, [collections, supplies, collectionItems, supplyItems, range, scope, scopeId, scoped, lockedBranchId]);
  const previous = useMemo(() => {
    if (!compare) return null;
    const prev = previousRange(range);
    const inPrev = ships.filter((row) => inCairoRange(row.created_at, prev));
    const rows = lockedBranchId
      ? inPrev.filter((row) => !row.branch_id || row.branch_id === lockedBranchId)
      : scopeShipments(inPrev, scope, scopeId);
    return computePerformance(rows);
  }, [compare, range, ships, scope, scopeId, lockedBranchId]);

  const clients = useMemo(() => [...new Set(ships.map((row) => row.sender_name).filter(Boolean))] as string[], [ships]);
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
      {!loading && !error && <>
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
      {!history.length && (
        <p className="spd-note">سجل الحالات فارغ، لذلك سرعة الوصول ومتوسط وقت التوصيل والمرتجع ومؤشرات SLA تظهر 0.</p>
      )}
      </>}
    </div>
  );
}
