import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import {
  canSeeFullPhone, currentCairoMonthRange, filterTrackingRows, groupTrackingRows,
  last30CairoDaysRange, maskTrackingPhone, previousCairoMonthRange,
  type TrackingRowInput, type TrackingRowView,
} from "@/lib/zodexOrderTracking";

interface HealthRow {
  source: string;
  last_success_at: string | null;
  last_error: string | null;
  last_error_code: string | null;
  failures_since_success: number;
}

const SOURCE_AR: Record<string, string> = {
  portal_pull: "سحب البوابة",
  official_api: "API الرسمي",
  webhook: "Webhook",
};

const GROUP_AR: Record<string, string> = {
  warehouse: "بالمخزن / بيك أب",
  in_delivery: "قيد التوصيل",
  delivered_unsettled: "تسليم ناجح — لم تُسوَّ",
  settled: "تسوية",
  cancelled: "ملغي",
};

function money(n: number | null | undefined) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export default function ZodexOrderTrackingTab() {
  const { roles } = useAuth();
  const fullPhone = canSeeFullPhone(roles);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState<TrackingRowInput[]>([]);
  const [health, setHealth] = useState<HealthRow[]>([]);
  const [unknownCount, setUnknownCount] = useState(0);
  const [tab, setTab] = useState("active");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [moderator, setModerator] = useState("all");
  const [area, setArea] = useState("all");
  const [from, setFrom] = useState(() => currentCairoMonthRange().from);
  const [to, setTo] = useState(() => currentCairoMonthRange().to);

  const applyRange = (range: { from: string; to: string }) => {
    setFrom(range.from);
    setTo(range.to);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const fromIso = from ? new Date(from + "T00:00:00+02:00").toISOString() : null;
    const toIso = to ? new Date(to + "T23:59:59+02:00").toISOString() : null;
    const [{ data, error: rpcErr }, healthRes, unk] = await Promise.all([
      (supabase as any).rpc("zodex_order_tracking_rows", {
        p_from: fromIso, p_to: toIso, p_include_cancelled: true,
      }),
      (supabase as any).from("zodex_sync_health").select("*"),
      (supabase as any).from("zodex_unknown_waybill_reviews").select("bill_no", { count: "exact", head: true }).eq("review_status", "pending"),
    ]);
    if (rpcErr) setError(String(rpcErr.message || rpcErr));
    const rows = ((data && data.rows) || []) as TrackingRowInput[];
    setRaw(rows.map((r: any) => ({
      ...r,
      items: Array.isArray(r.items) ? r.items : [],
      coceg_total: r.coceg_total,
    })));
    setHealth((healthRes.data || []) as HealthRow[]);
    setUnknownCount(unk.count || 0);
    setLoading(false);
  }, [from, to]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const ch = supabase
      .channel("zodex-tracking")
      .on("postgres_changes", { event: "*", schema: "public", table: "zodex_waybill_status" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "zodex_sync_health" }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [load]);

  const grouped = useMemo(() => groupTrackingRows(raw), [raw]);
  const moderators = useMemo(() => [...new Set(raw.map((r) => r.moderator).filter(Boolean))] as string[], [raw]);
  const areas = useMemo(() => [...new Set(raw.map((r) => r.area).filter(Boolean))] as string[], [raw]);
  const filters = { q, status, moderator, area };
  const active = filterTrackingRows(grouped.active, filters);
  const cancelled = filterTrackingRows(grouped.cancelled, { ...filters, status: status === "all" ? "cancelled" : status });

  const renderTable = (rows: TrackingRowView[]) => (
    <div className="w-full overflow-x-auto">
      <Table className="min-w-[1100px] text-xs sm:text-sm">
        <TableHeader>
          <TableRow>
            <TableHead>البوليصة</TableHead>
            <TableHead>التاريخ</TableHead>
            <TableHead>العميل</TableHead>
            <TableHead>الهاتف</TableHead>
            <TableHead>المنطقة</TableHead>
            <TableHead>المودريتور</TableHead>
            <TableHead>الأصناف</TableHead>
            <TableHead>قيمة الشيت</TableHead>
            <TableHead>إجمالي coceg</TableHead>
            <TableHead>الخصم</TableHead>
            <TableHead>التحصيل</TableHead>
            <TableHead>الشحن</TableHead>
            <TableHead>حالة زودكس</TableHead>
            <TableHead>آخر تحديث</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.bill_no} style={{ background: r.row_bg }}>
              <TableCell className="font-mono whitespace-nowrap" dir="ltr">{r.bill_no}</TableCell>
              <TableCell className="whitespace-nowrap">{r.created_at ? format(new Date(r.created_at), "yyyy-MM-dd") : "—"}</TableCell>
              <TableCell>{r.customer_name || "—"}</TableCell>
              <TableCell className="font-mono" dir="ltr">{maskTrackingPhone(r.phone, fullPhone)}</TableCell>
              <TableCell className="max-w-[140px] truncate">{r.area || "—"}</TableCell>
              <TableCell>{r.moderator || "—"}</TableCell>
              <TableCell className="max-w-[220px]">{r.products_label || "—"}</TableCell>
              <TableCell>
                {money(r.sheet_value)}
                {r.value_differs && <Badge variant="outline" className="mr-1 text-[10px]">فرق</Badge>}
              </TableCell>
              <TableCell>{money(r.coceg_total)}</TableCell>
              <TableCell>{money(r.discount)}</TableCell>
              <TableCell style={r.cyan_cod ? { background: "#00FFFF" } : undefined}>{money(r.cod)}</TableCell>
              <TableCell>{money(r.delivery_fee)}</TableCell>
              <TableCell>
                <div>{r.status_ar || GROUP_AR[r.group]}</div>
                {r.settlement_key && <div className="text-[10px] text-muted-foreground">تسوية {r.settlement_key}</div>}
              </TableCell>
              <TableCell className="whitespace-nowrap text-[11px]">
                {r.last_event_at || r.last_synced_at
                  ? format(new Date(r.last_event_at || r.last_synced_at || ""), "yyyy-MM-dd HH:mm")
                  : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length && (
        <div className="p-6 text-center space-y-3">
          <div className="text-muted-foreground">لا توجد أوردرات في الفترة المحددة ({from} → {to}).</div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => applyRange(last30CairoDaysRange())}>
              آخر 30 يوم
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => applyRange(previousCairoMonthRange())}>
              الشهر السابق
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3" dir="rtl">
      <div className="grid gap-2 sm:grid-cols-3">
        {(["portal_pull", "official_api", "webhook"] as const).map((src) => {
          const h = health.find((x) => x.source === src);
          const ok = !!h?.last_success_at && !(h.failures_since_success > 0);
          return (
            <Card key={src} className={h?.failures_since_success ? "border-destructive/40" : ""}>
              <CardHeader className="pb-1 pt-3">
                <CardTitle className="text-sm">{SOURCE_AR[src]}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-1 pb-3">
                <div>آخر نجاح: {h?.last_success_at ? format(new Date(h.last_success_at), "yyyy-MM-dd HH:mm") : "—"}</div>
                <div>إخفاقات منذ آخر نجاح: {h?.failures_since_success ?? 0}</div>
                {h?.last_error && (
                  <div className="text-destructive break-words">
                    {h.last_error_code ? h.last_error_code + " — " : ""}{h.last_error}
                  </div>
                )}
                {!h?.last_error && ok && <div className="text-emerald-700">يعمل</div>}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {unknownCount > 0 && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
          {unknownCount} بوليصة غير معروفة في قائمة المراجعة (لا تُنشأ أوردرات تلقائيًا في هذه المرحلة).
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger><SelectValue placeholder="الحالة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الحالات</SelectItem>
            <SelectItem value="warehouse">بالمخزن / بيك أب</SelectItem>
            <SelectItem value="in_delivery">قيد التوصيل</SelectItem>
            <SelectItem value="delivered_unsettled">تسليم ولم تُسوَّ</SelectItem>
            <SelectItem value="settled">تسوية</SelectItem>
            <SelectItem value="cancelled">ملغي</SelectItem>
          </SelectContent>
        </Select>
        <Select value={moderator} onValueChange={setModerator}>
          <SelectTrigger><SelectValue placeholder="المودريتور" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المودريتور</SelectItem>
            {moderators.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={area} onValueChange={setArea}>
          <SelectTrigger><SelectValue placeholder="المنطقة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المناطق</SelectItem>
            {areas.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Input placeholder="بوليصة / هاتف / اسم" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {error && <div className="text-sm text-destructive">{error}</div>}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="active">متابعة الأوردرات ({active.length})</TabsTrigger>
          <TabsTrigger value="cancelled">الملغي ({cancelled.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="active">{loading ? <div className="p-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div> : renderTable(active)}</TabsContent>
        <TabsContent value="cancelled">{renderTable(cancelled)}</TabsContent>
      </Tabs>
    </div>
  );
}
