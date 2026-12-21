import { useEffect, useMemo, useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Send, ShieldAlert, Truck, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface BulkCandidateOrder {
  id: string;
  order_number: string;
  status: string;
  shipping_company?: string | null;
  shipping_bill_no?: string | null;
  customer_name?: string | null;
  total?: number | null;
  fulfillment_type?: string | null;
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

interface ZodexBulkSendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orders: BulkCandidateOrder[];
  onSent: () => void;
}

const FINAL_STATUSES = new Set(["delivered", "cancelled", "returned", "draft"]);

export default function ZodexBulkSendDialog({ open, onOpenChange, orders, onSent }: ZodexBulkSendDialogProps) {
  const candidates = useMemo(
    () =>
      orders.filter(
        (o) =>
          !o.shipping_bill_no &&
          (!o.shipping_company || String(o.shipping_company).trim() === "") &&
          !FINAL_STATUSES.has(String(o.status || "").trim()),
      ),
    [orders],
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmedIrreversible, setConfirmedIrreversible] = useState(false);
  const [dryRunData, setDryRunData] = useState<DryRunResponse | null>(null);
  const [liveData, setLiveData] = useState<LiveResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Reset state whenever dialog opens
  useEffect(() => {
    if (open) {
      const initial = new Set(candidates.map((c) => c.id));
      setSelectedIds(initial);
      setConfirmedIrreversible(false);
      setLiveData(null);
      setErrorText(null);
      setDryRunData(null);
    }
  }, [open, candidates]);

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

  // Auto-run dry check on open if there are candidates
  useEffect(() => {
    if (open && candidates.length > 0) {
      void runDryCheck(candidates.slice(0, 100).map((c) => c.id));
    }
  }, [open, candidates, runDryCheck]);

  const toggleOrder = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleAll = (checked: boolean) => {
    if (checked) setSelectedIds(new Set(candidates.slice(0, 100).map((c) => c.id)));
    else setSelectedIds(new Set());
  };

  const readyResults = useMemo(() => (dryRunData?.results || []).filter((r) => r.ok), [dryRunData]);
  const blockedResults = useMemo(() => (dryRunData?.results || []).filter((r) => !r.ok), [dryRunData]);

  const handleLiveSend = async () => {
    const readyIds = readyResults.map((r) => r.order_id);
    if (readyIds.length === 0 || !confirmedIrreversible) return;
    setSending(true);
    setErrorText(null);
    try {
      const { data, error } = await supabase.functions.invoke("zodex-send-bulk-shipments", {
        body: { order_ids: readyIds, dry_run: false },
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-4xl max-h-[90vh] overflow-y-auto font-['Cairo',sans-serif]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#662D8C]">
            <Truck className="w-5 h-5 text-[#A4288A]" />
            إرسال الشحنات إلى زودكس (API الرسمي)
          </DialogTitle>
          <DialogDescription>
            إنشاء بوليصات الشحن مباشرة عبر <span dir="ltr" className="font-mono">addBulkShipments</span> وربط رقم البوليصة بكل طلب فوراً بدون الحاجة لتسجيل الدخول على بوابة زودكس.
          </DialogDescription>
        </DialogHeader>

        {candidates.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
            <p className="font-medium text-foreground">لا توجد طلبات قيد الانتظار بدون بوليصة (غير المندوب الخاص) في القائمة الحالية.</p>
          </div>
        ) : liveData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border bg-emerald-50 dark:bg-emerald-950/30 p-3 text-center">
                <div className="text-xs text-muted-foreground">تم إنشاء وربط البوليصة</div>
                <div className="text-2xl font-bold text-emerald-700" dir="ltr">{liveData.succeeded}</div>
              </div>
              <div className="rounded-lg border bg-red-50 dark:bg-red-950/30 p-3 text-center">
                <div className="text-xs text-muted-foreground">فشل الإرسال</div>
                <div className="text-2xl font-bold text-red-700" dir="ltr">{liveData.failed}</div>
              </div>
              <div className="rounded-lg border bg-muted/40 p-3 text-center">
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

            <div className="rounded-lg border overflow-hidden">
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
                      <TableCell>
                        {row.ok ? (
                          <Badge className="bg-emerald-600 text-white">تم الربط</Badge>
                        ) : (
                          <Badge variant="destructive">فشل</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono font-semibold text-xs text-[#662D8C]" dir="ltr">
                        {row.waybill || "—"}
                      </TableCell>
                      <TableCell className="text-xs">{row.sector_store_name || "—"}</TableCell>
                      <TableCell className="text-xs text-red-600">{row.error || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)} className="bg-[#662D8C] hover:bg-[#A4288A] text-white">
                إغلاق
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Kill switch banner */}
            {dryRunData && !dryRunData.kill_switch_enabled && (
              <div className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0 text-[#F37346] mt-0.5" />
                <div>
                  <p className="font-semibold">الإرسال المباشر متوقف حالياً بمفتاح الأمان (Kill Switch)</p>
                  <p className="text-xs mt-0.5">
                    يمكنك مراجعة جاهزية الطلبات ومعاينة الأخطاء الآن، لكن لن يتم إرسال أي شحنة لزودكس حتى يتم تفعيل <span dir="ltr" className="font-mono">ZODEX_BULK_SEND_ENABLED=true</span>.
                  </p>
                </div>
              </div>
            )}

            {errorText && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}

            {/* Candidate selection bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={selectedIds.size > 0 && selectedIds.size === Math.min(candidates.length, 100)}
                  onCheckedChange={(v) => toggleAll(v === true)}
                />
                <span>
                  الطلبات المعلّقة بدون بوليصة: <strong dir="ltr">{candidates.length}</strong> (المحدد للفحص:{" "}
                  <strong dir="ltr">{selectedIds.size}</strong>)
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 border-[#662D8C]/40 text-[#662D8C]"
                disabled={checking || selectedIds.size === 0}
                onClick={() => void runDryCheck(Array.from(selectedIds))}
              >
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                فحص الجاهزية (معاينة)
              </Button>
            </div>

            {/* Summary cards */}
            {dryRunData && (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border p-3 text-center">
                  <div className="text-xs text-muted-foreground">تم فحصه</div>
                  <div className="text-xl font-bold text-[#662D8C]" dir="ltr">{dryRunData.requested}</div>
                </div>
                <div className="rounded-lg border border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-center">
                  <div className="text-xs text-muted-foreground">جاهز للإرسال</div>
                  <div className="text-xl font-bold text-emerald-700" dir="ltr">{dryRunData.ready}</div>
                </div>
                <div className="rounded-lg border border-amber-300 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-center">
                  <div className="text-xs text-muted-foreground">يحتاج استكمال بيانات</div>
                  <div className="text-xl font-bold text-[#F37346]" dir="ltr">{dryRunData.failed}</div>
                </div>
              </div>
            )}

            {/* Ready orders table */}
            {readyResults.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  طلبات جاهزة للإرسال (<span dir="ltr">{readyResults.length}</span>)
                </h4>
                <div className="rounded-lg border overflow-x-auto max-h-56 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8"></TableHead>
                        <TableHead className="text-right">رقم الطلب</TableHead>
                        <TableHead className="text-right">العميل</TableHead>
                        <TableHead className="text-right">قطاع زودكس</TableHead>
                        <TableHead className="text-right">التحصيل (COD)</TableHead>
                        <TableHead className="text-right">الوزن</TableHead>
                        <TableHead className="text-right">تنبيهات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {readyResults.map((r) => (
                        <TableRow key={r.order_id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedIds.has(r.order_id)}
                              onCheckedChange={(v) => toggleOrder(r.order_id, v === true)}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs" dir="ltr">{r.order_number}</TableCell>
                          <TableCell className="text-xs">{r.customer_name || "—"}</TableCell>
                          <TableCell className="text-xs">{r.sector_name || "—"}</TableCell>
                          <TableCell className="font-semibold text-xs" dir="ltr">
                            {r.cod != null ? `${r.cod.toLocaleString("en-US")} ج` : "—"}
                          </TableCell>
                          <TableCell className="text-xs" dir="ltr">
                            {r.weight_kg != null ? `${r.weight_kg} kg` : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-amber-700">
                            {r.warnings.length ? r.warnings.map((w) => w.message).join(" • ") : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Blocked orders table */}
            {blockedResults.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[#F37346] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  طلبات غير جاهزة (لن يتم إرسالها) (<span dir="ltr">{blockedResults.length}</span>)
                </h4>
                <div className="rounded-lg border overflow-x-auto max-h-56 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">رقم الطلب</TableHead>
                        <TableHead className="text-right">العميل</TableHead>
                        <TableHead className="text-right">السبب</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {blockedResults.map((r) => (
                        <TableRow key={r.order_id}>
                          <TableCell className="font-mono text-xs" dir="ltr">{r.order_number || r.order_id}</TableCell>
                          <TableCell className="text-xs">{r.customer_name || "—"}</TableCell>
                          <TableCell className="text-xs text-red-700 dark:text-red-400">
                            {r.errors.map((e) => e.message).join(" • ")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Explicit confirmation checkbox + live submit */}
            <div className="rounded-lg border border-[#A4288A]/30 bg-[#662D8C]/5 p-3 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer text-sm">
                <Checkbox
                  checked={confirmedIrreversible}
                  onCheckedChange={(v) => setConfirmedIrreversible(v === true)}
                  disabled={readyResults.length === 0 || sending}
                />
                <span className="leading-relaxed">
                  أؤكد مراجعة الطلبات الجاهزة (<strong dir="ltr">{readyResults.length}</strong> طلب)، وأعلم أن واجهة زودكس (<span dir="ltr" className="font-mono">addBulkShipments</span>) <strong>لا تدعم إلغاء أو تعديل الشحنة بعد إنشائها</strong>.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
                  إلغاء
                </Button>
                <Button
                  onClick={() => void handleLiveSend()}
                  disabled={!confirmedIrreversible || readyResults.length === 0 || sending || checking}
                  className="gap-2 bg-[#A4288A] hover:bg-[#662D8C] text-white"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  تأكيد الإرسال لزودكس ({readyResults.length})
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
