import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw, Send, ShieldAlert, Truck, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ZodexSectorSelect } from "@/components/orders/ZodexSectorSelect";
import { setOrderZodexSector, zodexSectorErrorAr } from "@/hooks/useZodexSectors";
import { toCairoDateString } from "@/lib/cairoDate";
import {
  isZodexUploadEligible,
  resolveZodexDeliveryMethodAr,
  zodexCodNoteAr,
  ZODEX_UPLOAD_INELIGIBLE_AR,
} from "@/lib/zodexClassify";

export interface BulkCandidateOrder {
  id: string;
  order_number: string;
  status: string;
  shipping_company?: string | null;
  shipping_bill_no?: string | null;
  customer_name?: string | null;
  total?: number | null;
  fulfillment_type?: string | null;
  source_warehouse_id?: string | null;
  source_warehouse_name?: string | null;
  zodex_shipment_id?: string | null;
  zodex_sent_at?: string | null;
  created_at?: string | null;
}

interface ValidationIssue {
  code: string;
  message: string;
}

interface DryRunOrderResult {
  order_id: string;
  order_number: string;
  customer_name: string;
  sector_id: number | null;
  sector_name: string | null;
  ok: boolean;
  cod: number | null;
  weight_kg: number | null;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

interface DryRunResponse {
  dry_run: true;
  kill_switch_enabled: boolean;
  max_per_batch: number;
  requested: number;
  ready: number;
  failed: number;
  results: DryRunOrderResult[];
}

interface LiveOutcomeRow {
  order_id: string;
  order_number: string;
  ok: boolean;
  waybill: string | null;
  zodex_shipment_id: string | null;
  sector_store_name: string | null;
  error: string | null;
}

interface LiveResponse {
  dry_run: false;
  batch_id: string;
  status: "completed" | "partial" | "failed";
  requested: number;
  eligible: number;
  succeeded: number;
  failed: number;
  error_message?: string | null;
  outcomes: LiveOutcomeRow[];
}

interface OrderLocation {
  gov: string | null;
  city: string | null;
  address: string | null;
  sector_id: number | null;
  sector_confirmed: boolean;
}

interface ZodexBulkSendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orders: BulkCandidateOrder[];
  onSent: () => void;
}

const FINAL_STATUSES = new Set(["delivered", "cancelled", "returned", "draft"]);
const MAX_ROWS = 100;

/** Pure helper (unit-tested): ids that will actually be sent = checked AND ready. */
export function checkedReadyIds(results: { order_id: string; ok: boolean }[], selected: Set<string>): string[] {
  return results.filter((r) => r.ok && selected.has(r.order_id)).map((r) => r.order_id);
}

const hasText = (v: unknown): boolean => v != null && String(v).trim() !== "";

/** Pure helper (unit-tested): order already has a Zodex waybill / shipment id / send timestamp. */
export function isAlreadySentToZodex(
  o: Pick<BulkCandidateOrder, "shipping_bill_no" | "zodex_shipment_id" | "zodex_sent_at">,
): boolean {
  return hasText(o.shipping_bill_no) || hasText(o.zodex_shipment_id) || hasText(o.zodex_sent_at);
}

/** Pure helper (unit-tested): order may appear in the bulk-send list at all. */
export function isBulkSendCandidate(o: BulkCandidateOrder): boolean {
  return (
    !isAlreadySentToZodex(o) &&
    (!o.shipping_company || String(o.shipping_company).trim() === "") &&
    !FINAL_STATUSES.has(String(o.status || "").trim()) &&
    isZodexUploadEligible(o)
  );
}

/**
 * Pure helper (unit-tested): split eligible candidates into "today" (Cairo calendar day) and "older".
 * Missing / unparseable created_at counts as today so such orders never silently disappear.
 * Orders dated after today (clock skew) also count as today.
 */
export function splitBulkCandidatesByCairoDay<T extends { created_at?: string | null }>(
  list: T[],
  now: Date = new Date(),
): { todayCandidates: T[]; olderCandidates: T[] } {
  const today = toCairoDateString(now);
  const todayCandidates: T[] = [];
  const olderCandidates: T[] = [];
  for (const c of list) {
    let day: string | null = null;
    if (hasText(c.created_at)) {
      const d = new Date(c.created_at as string);
      if (!Number.isNaN(d.getTime())) day = toCairoDateString(d);
    }
    if (day && day < today) olderCandidates.push(c);
    else todayCandidates.push(c);
  }
  return { todayCandidates, olderCandidates };
}

/** Pure helper (unit-tested): remove ids that are hidden from the list from the selection. */
export function dropIdsFromSelection(selected: Set<string>, idsToDrop: Iterable<string>): Set<string> {
  const next = new Set(selected);
  for (const id of idsToDrop) next.delete(id);
  return next;
}

const SECTOR_CODES = new Set(["SECTOR_MISSING", "SECTOR_UNCONFIRMED", "SECTOR_UNKNOWN", "SECTOR_BASIS_CHANGED"]);

export default function ZodexBulkSendDialog({ open, onOpenChange, orders, onSent }: ZodexBulkSendDialogProps) {
  const [showOlderOrders, setShowOlderOrders] = useState(false);

  const candidates = useMemo(() => orders.filter(isBulkSendCandidate), [orders]);
  const { todayCandidates, olderCandidates } = useMemo(
    () => splitBulkCandidatesByCairoDay(candidates),
    [candidates],
  );
  // Only what the moderator can actually see: today's orders, plus older ones only after she taps «إظهار الطلبات الأقدم».
  const olderIds = useMemo(() => new Set(olderCandidates.map((c) => c.id)), [olderCandidates]);
  const rows = useMemo(
    () => (showOlderOrders ? [...todayCandidates, ...olderCandidates] : todayCandidates).slice(0, MAX_ROWS),
    [showOlderOrders, todayCandidates, olderCandidates],
  );
  const candidateKey = useMemo(() => todayCandidates.slice(0, MAX_ROWS).map((c) => c.id).join(","), [todayCandidates]);
  const visibleKey = useMemo(() => rows.map((c) => c.id).join(","), [rows]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingSectorId, setSavingSectorId] = useState<string | null>(null);
  const [confirmedIrreversible, setConfirmedIrreversible] = useState(false);
  const [dryRunData, setDryRunData] = useState<DryRunResponse | null>(null);
  const [liveData, setLiveData] = useState<LiveResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [locations, setLocations] = useState<Map<string, OrderLocation>>(new Map());
  const openedRef = useRef(false);

  const runDryCheck = useCallback(async (ids: string[]) => {
    if (ids.length === 0) {
      setDryRunData(null);
      return;
    }
    setChecking(true);
    setErrorText(null);
    setConfirmedIrreversible(false);
    try {
      const { data, error } = await supabase.functions.invoke("zodex-send-bulk-shipments", {
        body: { order_ids: ids, dry_run: true },
      });
      if (error) {
        setErrorText(error.message || "تعذّر فحص الطلبات");
        return;
      }
      if (data?.error) {
        setErrorText(String(data.error));
        return;
      }
      setDryRunData(data as DryRunResponse);
    } catch (e) {
      setErrorText(e instanceof Error ? e.message : "خطأ غير متوقع أثناء الفحص");
    } finally {
      setChecking(false);
    }
  }, []);

  const loadLocations = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    // customers join for governorate / city / address (suggestion input only)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("orders")
      .select("id, delivery_address, zodex_sector_id, zodex_sector_confirmed, customers(governorate, city, address)")
      .in("id", ids);
    const m = new Map<string, OrderLocation>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of (data || []) as any[]) {
      const c = r.customers || {};
      m.set(r.id, {
        gov: c.governorate ?? null, city: c.city ?? null,
        address: (r.delivery_address && String(r.delivery_address).trim()) || c.address || null,
        sector_id: r.zodex_sector_id ?? null, sector_confirmed: !!r.zodex_sector_confirmed,
      });
    }
    setLocations(m);
  }, []);

  // Reset when the dialog opens (not on every background refetch of the orders list).
  // Nothing is pre-selected: the moderator must tick each order she wants to send herself.
  useEffect(() => {
    if (!open) { openedRef.current = false; return; }
    if (openedRef.current) return;
    openedRef.current = true;
    setShowOlderOrders(false);
    const ids = candidateKey ? candidateKey.split(",") : [];
    setSelectedIds(new Set());
    setConfirmedIrreversible(false);
    setLiveData(null);
    setErrorText(null);
    setDryRunData(null);
    if (ids.length) {
      void runDryCheck(ids);
      void loadLocations(ids);
    }
  }, [open, candidateKey, runDryCheck, loadLocations]);

  const toggleOrder = (id: string, checked: boolean) => {
    setConfirmedIrreversible(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  // «تحديد الكل» / «إلغاء التحديد» act only on the orders currently visible in the list.
  const toggleAll = (checked: boolean) => {
    setConfirmedIrreversible(false);
    setSelectedIds(checked ? new Set(visibleKey ? visibleKey.split(",") : []) : new Set());
  };

  const toggleOlderOrders = () => {
    setConfirmedIrreversible(false);
    if (showOlderOrders) {
      // Hiding older orders also un-ticks them, so a hidden order can never be sent.
      setShowOlderOrders(false);
      setSelectedIds((prev) => dropIdsFromSelection(prev, olderCandidates.map((c) => c.id)));
      return;
    }
    setShowOlderOrders(true);
    const ids = [...todayCandidates, ...olderCandidates].slice(0, MAX_ROWS).map((c) => c.id);
    if (ids.length) {
      void runDryCheck(ids);
      void loadLocations(ids);
    }
  };

  const results = dryRunData?.results || [];
  const resultById = useMemo(() => new Map(results.map((r) => [r.order_id, r])), [results]);
  const readyChecked = useMemo(() => checkedReadyIds(results, selectedIds), [results, selectedIds]);
  const readyCheckedCount = readyChecked.length;
  const checkedCount = selectedIds.size;

  const saveSector = async (orderId: string, sectorId: number) => {
    setSavingSectorId(orderId);
    try {
      await setOrderZodexSector(orderId, sectorId, true);
      toast.success("تم حفظ قطاع زودكس");
      const ids = visibleKey ? visibleKey.split(",") : [];
      await loadLocations(ids);
      await runDryCheck(ids);
    } catch (e) {
      toast.error(zodexSectorErrorAr(e));
    } finally {
      setSavingSectorId(null);
    }
  };

  const handleLiveSend = async () => {
    const ids = readyChecked.filter((id) => {
      const order = orders.find((o) => o.id === id);
      return !!order && isZodexUploadEligible(order);
    });
    if (ids.length === 0 || !confirmedIrreversible) {
      if (readyChecked.length > 0 && ids.length === 0) {
        setErrorText(ZODEX_UPLOAD_INELIGIBLE_AR);
        toast.error(ZODEX_UPLOAD_INELIGIBLE_AR);
      }
      return;
    }
    setSending(true);
    setErrorText(null);
    try {
      const { data, error } = await supabase.functions.invoke("zodex-send-bulk-shipments", {
        body: { order_ids: ids, dry_run: false },
      });
      if (error) {
        const msg = (data as { error?: string } | null)?.error || error.message || "فشل إرسال الدفعة إلى زودكس";
        setErrorText(msg);
        toast.error(msg);
        return;
      }
      if (data?.error) {
        setErrorText(String(data.error));
        toast.error(String(data.error));
        return;
      }
      const res = data as LiveResponse;
      setLiveData(res);
      if (res.succeeded > 0) {
        toast.success(`تم إنشاء وربط ${res.succeeded} بوليصة في زودكس بنجاح`);
        onSent();
      } else {
        toast.error(res.error_message || "لم يتم إنشاء أي بوليصة");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "خطأ غير متوقع أثناء الإرسال";
      setErrorText(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const olderToggle = olderCandidates.length > 0 ? (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#662D8C]/40 p-2 sm:p-3">
      <span className="text-xs sm:text-sm text-muted-foreground">
        {showOlderOrders
          ? "الطلبات الأقدم ظاهرة — راجعي تاريخ كل طلب قبل تحديده."
          : "الطلبات الأقدم مخفية افتراضياً لتجنب إعادة إرسال طلبات سبق رفعها على زودكس."}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={toggleOlderOrders}
        disabled={sending || checking} data-testid="zodex-toggle-older">
        {showOlderOrders
          ? "إخفاء الطلبات الأقدم (" + olderCandidates.length + ")"
          : "إظهار الطلبات الأقدم (" + olderCandidates.length + ")"}
      </Button>
    </div>
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="w-[calc(100vw-1rem)] max-w-4xl max-h-[92vh] overflow-y-auto overflow-x-hidden p-3 sm:p-6 font-['Cairo',sans-serif]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#662D8C]">
            <Truck className="w-5 h-5 text-[#A4288A]" />
            إرسال الشحنات إلى زودكس (API الرسمي)
          </DialogTitle>
          <DialogDescription>
            حددي الطلبات اللي عايزة تبعتيها، واختاري قطاع زودكس للطلبات الناقصة. البوليصة بتتعمل وتتربط بالطلب فوراً.
          </DialogDescription>
        </DialogHeader>

        {candidates.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
            <p className="font-medium text-foreground">لا توجد طلبات مؤهلة للرفع على زودكس في القائمة الحالية.</p>
            <p className="text-xs">يظهر هنا فقط «استلام من مخزن العجوزة» و«توصيل من منفذ العجوزة». استلام المخزن الرئيسي وتوصيل المندوب الخاص لا يُرفعان لزودكس.</p>
          </div>
        ) : liveData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-lg border bg-emerald-50 dark:bg-emerald-950/30 p-2 sm:p-3 text-center">
                <div className="text-xs text-muted-foreground">تم إنشاء وربط البوليصة</div>
                <div className="text-2xl font-bold text-emerald-700" dir="ltr">{liveData.succeeded}</div>
              </div>
              <div className="rounded-lg border bg-red-50 dark:bg-red-950/30 p-2 sm:p-3 text-center">
                <div className="text-xs text-muted-foreground">فشل الإرسال</div>
                <div className="text-2xl font-bold text-red-700" dir="ltr">{liveData.failed}</div>
              </div>
              <div className="rounded-lg border bg-muted/40 p-2 sm:p-3 text-center">
                <div className="text-xs text-muted-foreground">إجمالي المؤهلين</div>
                <div className="text-2xl font-bold text-[#662D8C]" dir="ltr">{liveData.eligible}</div>
              </div>
            </div>
            {liveData.error_message && (
              <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{liveData.error_message}</span>
              </div>
            )}
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم الطلب</TableHead>
                    <TableHead className="text-right">الحالة</TableHead>
                    <TableHead className="text-right">رقم البوليصة</TableHead>
                    <TableHead className="text-right">فرع زودكس</TableHead>
                    <TableHead className="text-right">ملاحظات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {liveData.outcomes.map((row) => (
                    <TableRow key={row.order_id}>
                      <TableCell className="font-mono text-xs" dir="ltr">{row.order_number}</TableCell>
                      <TableCell>{row.ok ? <Badge className="bg-emerald-600 text-white">تم الربط</Badge> : <Badge variant="destructive">فشل</Badge>}</TableCell>
                      <TableCell className="font-mono font-semibold text-xs text-[#662D8C]" dir="ltr">{row.waybill || "—"}</TableCell>
                      <TableCell className="text-xs">{row.sector_store_name || "—"}</TableCell>
                      <TableCell className="text-xs text-red-600">{row.error || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)} className="bg-[#662D8C] hover:bg-[#A4288A] text-white">إغلاق</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {dryRunData && !dryRunData.kill_switch_enabled && (
              <div className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0 text-[#F37346] mt-0.5" />
                <div>
                  <p className="font-semibold">الإرسال المباشر متوقف حالياً بمفتاح الأمان (Kill Switch)</p>
                  <p className="text-xs mt-0.5">يمكنك مراجعة جاهزية الطلبات ومعاينة الأخطاء الآن، لكن لن يتم إرسال أي شحنة لزودكس حتى يتم تفعيل الإرسال.</p>
                </div>
              </div>
            )}

            {errorText && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}

            {olderToggle}

            {rows.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-muted-foreground space-y-2" data-testid="zodex-no-today">
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
                <p className="font-medium text-foreground">لا توجد طلبات غير مرسلة لزودكس من اليوم.</p>
                {olderCandidates.length > 0 && !showOlderOrders && (
                  <p className="text-xs">يوجد {olderCandidates.length} طلب أقدم غير مربوط ببوليصة — اضغطي «إظهار الطلبات الأقدم» لو محتاجة تبعتي منهم.</p>
                )}
              </div>
            ) : (
            <>
            {/* Selection bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2 sm:p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => toggleAll(true)} data-testid="zodex-select-all">تحديد الكل</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => toggleAll(false)} data-testid="zodex-clear-selection">إلغاء التحديد</Button>
                <span className="text-xs sm:text-sm">
                  محدد: <strong dir="ltr">{checkedCount}</strong> من <strong dir="ltr">{rows.length}</strong> — جاهز ومحدد:{" "}
                  <strong dir="ltr" className="text-emerald-700">{readyCheckedCount}</strong>
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 border-[#662D8C]/40 text-[#662D8C]"
                disabled={checking || rows.length === 0}
                onClick={() => void runDryCheck(rows.map((c) => c.id))}
              >
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                إعادة الفحص
              </Button>
            </div>

            {/* Unified candidate list with per-row checkbox */}
            <div className="space-y-2 max-h-[52vh] overflow-y-auto overflow-x-hidden pe-0.5" data-testid="zodex-bulk-rows">
              {rows.map((c) => {
                const r = resultById.get(c.id);
                const loc = locations.get(c.id);
                const checked = selectedIds.has(c.id);
                const sectorIssue = !!r && r.errors.some((e) => SECTOR_CODES.has(e.code));
                const otherErrors = r ? r.errors.filter((e) => !SECTOR_CODES.has(e.code)) : [];
                const showPicker = !!r && !r.errors.some((e) => e.code === "HAS_WAYBILL" || e.code === "ALREADY_SENT");
                return (
                  <div key={c.id} data-testid="zodex-bulk-row"
                    className={`rounded-lg border p-2 sm:p-3 ${checked ? "border-[#662D8C]/40 bg-[#662D8C]/[0.03]" : "opacity-80"}`}>
                    <div className="flex items-start gap-2">
                      <Checkbox className="mt-1 shrink-0" checked={checked} onCheckedChange={(v) => toggleOrder(c.id, v === true)}
                        aria-label={"تحديد الطلب " + c.order_number} data-testid="zodex-row-checkbox" />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-mono text-xs" dir="ltr">{c.order_number}</span>
                          <span className="truncate text-sm font-semibold">{r?.customer_name || c.customer_name || "—"}</span>
                          {resolveZodexDeliveryMethodAr(c) && (
                            <Badge variant="outline" className="text-[10px]">{resolveZodexDeliveryMethodAr(c)}</Badge>
                          )}
                          {showOlderOrders && olderIds.has(c.id) && (
                            <Badge variant="outline" className="text-[10px] border-[#F37346] text-[#F37346]" data-testid="zodex-older-badge">
                              أقدم{c.created_at ? " — " + toCairoDateString(c.created_at) : ""}
                            </Badge>
                          )}
                          {!r ? (
                            <Badge variant="secondary" className="text-[10px]">{checking ? "جاري الفحص..." : "لم يُفحص"}</Badge>
                          ) : r.ok ? (
                            <Badge className="bg-emerald-600 text-white text-[10px]"><CheckCircle2 className="w-3 h-3 me-1" />جاهز للإرسال</Badge>
                          ) : (
                            <Badge className="bg-[#F37346] text-white text-[10px]"><AlertTriangle className="w-3 h-3 me-1" />غير جاهز</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          {r?.sector_name && <span>القطاع: <span className="text-foreground">{r.sector_name}</span></span>}
                          {r?.cod != null && (
                            <span data-testid="zodex-row-cod">
                              التحصيل لزودكس:{" "}
                              <span dir="ltr" className="text-foreground">{r.cod.toLocaleString("en-US")} ج.م</span>
                              {zodexCodNoteAr(r.cod, c.total) && (
                                <span className="text-muted-foreground"> — {zodexCodNoteAr(r.cod, c.total)}</span>
                              )}
                            </span>
                          )}
                          {r?.weight_kg != null && <span>الوزن: <span dir="ltr">{r.weight_kg} kg</span></span>}
                        </div>
                        {otherErrors.length > 0 && (
                          <p className="text-xs text-red-700 dark:text-red-400">{otherErrors.map((e) => e.message).join(" • ")}</p>
                        )}
                        {sectorIssue && (
                          <p className="text-xs text-[#F37346]">{r!.errors.filter((e) => SECTOR_CODES.has(e.code)).map((e) => e.message).join(" • ")}</p>
                        )}
                        {r && r.warnings.length > 0 && (
                          <p className="text-xs text-amber-700">{r.warnings.map((w) => w.message).join(" • ")}</p>
                        )}
                        {showPicker && (
                          <div className="flex items-center gap-2">
                            <ZodexSectorSelect
                              compact
                              value={loc?.sector_id ?? r?.sector_id ?? null}
                              gov={loc?.gov} city={loc?.city} address={loc?.address}
                              disabled={savingSectorId === c.id || sending}
                              onPick={(sid) => void saveSector(c.id, sid)}
                            />
                            {savingSectorId === c.id && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            </>
            )}

            {/* Confirmation + send */}
            <div className="rounded-lg border border-[#A4288A]/30 bg-[#662D8C]/5 p-3 space-y-3">
              {readyCheckedCount === 0 && (
                <div className="flex items-start gap-2 rounded-md border border-[#F37346]/40 bg-[#F37346]/10 p-2 text-xs sm:text-sm text-[#8a3b1f] dark:text-orange-200" data-testid="zodex-send-helper">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {checkedCount === 0
                      ? "حددي طلب واحد على الأقل، واختاري قطاع زودكس للطلبات المحددة، عشان يتفعّل زرار الإرسال."
                      : "اختاري قطاع زودكس للطلبات المحددة أو حددي طلبات جاهزة عشان يتفعّل زرار الإرسال."}
                  </span>
                </div>
              )}
              <label className="flex items-start gap-2.5 cursor-pointer text-sm">
                <Checkbox
                  checked={confirmedIrreversible}
                  onCheckedChange={(v) => setConfirmedIrreversible(v === true)}
                  disabled={readyCheckedCount === 0 || sending}
                />
                <span className="leading-relaxed">
                  أؤكد مراجعة الطلبات المحددة الجاهزة (<strong dir="ltr">{readyCheckedCount}</strong> طلب)، وأعلم أن زودكس <strong>لا يدعم إلغاء أو تعديل الشحنة بعد إنشائها</strong>.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>إلغاء</Button>
                <Button
                  onClick={() => void handleLiveSend()}
                  disabled={!confirmedIrreversible || readyCheckedCount === 0 || sending || checking || !!savingSectorId}
                  className="gap-2 bg-[#A4288A] hover:bg-[#662D8C] text-white"
                  data-testid="zodex-confirm-send"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  تأكيد الإرسال لزودكس ({readyCheckedCount})
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
