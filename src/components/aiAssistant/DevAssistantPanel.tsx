import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Archive,
  Camera,
  CheckCircle2,
  Download,
  Ear,
  FileSpreadsheet,
  History,
  Loader2,
  MessageSquarePlus,
  Mic,
  PauseCircle,
  Play,
  PlayCircle,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useDevAssistant } from "@/hooks/useDevAssistant";
import {
  buildDevExportRows,
  DEV_ROLE_LABELS,
  DEV_STATUS_META,
  downloadDevHistoryCsv,
  downloadDevHistoryExcel,
  extractPageContext,
  filterDevHistory,
  type DevMemberRecord,
  type DevMessage,
  type DevProposal,
  type DevRequest,
} from "@/lib/devAssistant/devAssistantTypes";
import {
  PROD_PUBLISH_REHEARSAL_HINT,
  proposalReadyForProdPublish,
} from "../../../supabase/functions/_shared/dev-assistant-core.ts";

import { cn } from "@/lib/utils";

interface DevAssistantPanelProps {
  member: DevMemberRecord;
  compact?: boolean;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function DevAssistantPanel({ member, compact = false }: DevAssistantPanelProps) {
  const location = useLocation();
  const dev = useDevAssistant(member);
  const isGM = member.role_key === "general_manager" && member.can_publish_prod;

  const [subView, setSubView] = useState<"threads" | "history">("threads");
  const [composingNew, setComposingNew] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [proposalNotes, setProposalNotes] = useState<Record<string, string>>({});
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  // History filters
  const [searchText, setSearchText] = useState("");
  const [personFilter, setPersonFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const pageContext = useMemo(
    () => extractPageContext(location.pathname, location.search, typeof document !== "undefined" ? document.title : ""),
    [location.pathname, location.search],
  );

  const selectedRequest: DevRequest | null = useMemo(
    () => (composingNew ? null : dev.requests.find((r) => r.id === dev.selectedRequestId) || null),
    [composingNew, dev.requests, dev.selectedRequestId],
  );

  const selectedMessages: DevMessage[] = useMemo(
    () => (selectedRequest ? dev.messagesByRequest[selectedRequest.id] || [] : []),
    [selectedRequest, dev.messagesByRequest],
  );

  const selectedProposals: DevProposal[] = useMemo(
    () => (selectedRequest ? dev.proposalsByRequest[selectedRequest.id] || [] : []),
    [selectedRequest, dev.proposalsByRequest],
  );

  const filteredHistory = useMemo(
    () =>
      filterDevHistory(dev.requests, dev.messagesByRequest, dev.proposalsByRequest, {
        searchText,
        personUserId: personFilter,
        status: statusFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
    [dev.requests, dev.messagesByRequest, dev.proposalsByRequest, searchText, personFilter, statusFilter, fromDate, toDate],
  );

  const handleSendText = async () => {
    const clean = draftText.trim();
    if (!clean || dev.busy) return;
    setDraftText("");
    if (selectedRequest) {
      await dev.addMessage(selectedRequest.id, { text: clean });
    } else {
      await dev.createRequest({ text: clean, context: pageContext });
      setComposingNew(false);
    }
  };

  const handleOpenAttachment = async (path: string) => {
    try {
      const url = await dev.getSignedUrl(path);
      if (url) setPreviewImgUrl(url);
    } catch {
      /* error handled in hook */
    }
  };

  const handleExportThread = (req: DevRequest, format: "xlsx" | "csv") => {
    const rows = buildDevExportRows([req], dev.messagesByRequest);
    const base = `dev-request-${req.request_number}`;
    if (format === "xlsx") downloadDevHistoryExcel(rows, `${base}.xlsx`);
    else downloadDevHistoryCsv(rows, `${base}.csv`);
  };

  const handleExportHistory = (format: "xlsx" | "csv") => {
    const rows = buildDevExportRows(filteredHistory, dev.messagesByRequest);
    const rangeTag = fromDate || toDate ? `${fromDate || "start"}_to_${toDate || "now"}` : "all";
    const base = `dev-history-${rangeTag}`;
    if (format === "xlsx") downloadDevHistoryExcel(rows, `${base}.xlsx`);
    else downloadDevHistoryCsv(rows, `${base}.csv`);
  };

  const isPaused = Boolean(dev.settings?.is_paused);

  return (
    <div dir="rtl" className={cn("flex min-h-0 flex-1 flex-col gap-2.5 text-right", compact ? "text-xs" : "text-sm")} data-testid="dev-assistant-panel">
      {/* Top toolbar: sub-views + voice controls + GM pause switch */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border bg-muted/30 p-1.5">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={subView === "threads" ? "default" : "ghost"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setSubView("threads")}
            data-testid="dev-subtab-threads"
          >
            <Wrench className="ms-1 h-3.5 w-3.5" />
            المحادثات ({dev.requests.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={subView === "history" ? "default" : "ghost"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setSubView("history")}
            data-testid="dev-subtab-history"
          >
            <History className="ms-1 h-3.5 w-3.5" />
            السجل الدائم
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={dev.autoPlay ? "secondary" : "ghost"}
            className="h-7 px-2 text-[11px]"
            onClick={() => dev.setAutoPlay(!dev.autoPlay)}
            title="نطق ردود البوت ومراحل الشغل تلقائياً بصوت ياسمين"
            data-testid="dev-autoplay-toggle"
          >
            {dev.autoPlay ? <Volume2 className="ms-1 h-3.5 w-3.5 text-purple-600" /> : <VolumeX className="ms-1 h-3.5 w-3.5" />}
            {dev.autoPlay ? "نطق تلقائي" : "صامت"}
          </Button>

          <Button
            type="button"
            size="sm"
            variant={dev.handsFree ? "secondary" : "ghost"}
            className={cn("h-7 px-2 text-[11px]", dev.handsFree && "border border-purple-300 bg-purple-50 text-purple-800")}
            onClick={() => dev.setHandsFree(!dev.handsFree)}
            title="يفتح المايك تلقائياً بعد انتهاء رد البوت"
            data-testid="dev-handsfree-toggle"
          >
            <Ear className="ms-1 h-3.5 w-3.5" />
            {dev.handsFree ? "بدون لمس: شغال" : "بدون لمس"}
          </Button>

          {dev.speakingMessageId && (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              className="h-7 px-2 text-[11px]"
              onClick={dev.stopSpeaking}
              data-testid="dev-stop-speaking"
            >
              <Square className="ms-1 h-3 w-3" />
              إيقاف الصوت
              {dev.speakingProgress && dev.speakingProgress.total > 1
                ? ` (${dev.speakingProgress.index}/${dev.speakingProgress.total})`
                : ""}
            </Button>
          )}

          {isGM && (
            <Button
              type="button"
              size="sm"
              variant={isPaused ? "destructive" : "outline"}
              className="h-7 px-2 text-[11px]"
              disabled={dev.busy}
              onClick={() => dev.togglePause(!isPaused, isPaused ? undefined : "إيقاف مؤقت من المدير العام")}
              data-testid="dev-pause-toggle"
            >
              {isPaused ? <PlayCircle className="ms-1 h-3.5 w-3.5" /> : <PauseCircle className="ms-1 h-3.5 w-3.5" />}
              {isPaused ? "استئناف التطوير" : "إيقاف مؤقت"}
            </Button>
          )}
        </div>
      </div>

      {isPaused && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900" data-testid="dev-paused-banner">
          وضع التطوير متوقف مؤقتاً حالياً{dev.settings?.paused_reason ? `: ${dev.settings.paused_reason}` : ""}. يمكنك تصفح السجل الدائم فقط.
        </div>
      )}

      {dev.error && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" data-testid="dev-error-banner">
          <span>{dev.error}</span>
          <button type="button" onClick={() => dev.setError(null)} aria-label="إغلاق التنبيه">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ══════════════ SUB-VIEW 1: PERMANENT HISTORY & EXPORT ══════════════ */}
      {subView === "history" ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto" data-testid="dev-history-view">
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-purple-50/60 px-3 py-2 text-[11px] text-purple-900">
            <span className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="h-4 w-4 shrink-0 text-purple-700" />
              سجل دائم ومحفوظ بالكامل (المحادثات، التسجيلات الصوتية، المقترحات والموافقات) — لا يمكن حذف أي سجل.
            </span>
          </div>

          {/* Search & Filters */}
          <div className={cn("grid gap-2", compact ? "grid-cols-1" : "grid-cols-2 md:grid-cols-5")}>
            <div className={cn("relative", !compact && "md:col-span-2")}>
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ابحث في العناوين أو الرسائل أو التفريغ الصوتي..."
                className="h-8 ps-8 text-xs"
                data-testid="dev-history-search"
              />
            </div>

            <select
              value={personFilter}
              onChange={(e) => setPersonFilter(e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-xs"
              aria-label="تصفية حسب الشخص"
              data-testid="dev-history-person"
            >
              <option value="all">كل الأعضاء</option>
              {dev.members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.display_name} ({DEV_ROLE_LABELS[m.role_key as keyof typeof DEV_ROLE_LABELS] || m.role_key})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-xs"
              aria-label="تصفية حسب الحالة"
              data-testid="dev-history-status"
            >
              <option value="all">كل الحالات</option>
              {Object.entries(DEV_STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 px-1.5 text-[11px]"
                aria-label="من تاريخ"
                data-testid="dev-history-from"
              />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 px-1.5 text-[11px]"
                aria-label="إلى تاريخ"
                data-testid="dev-history-to"
              />
            </div>
          </div>

          {/* Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              النتائج: <strong>{filteredHistory.length}</strong> محادثة
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                disabled={filteredHistory.length === 0}
                onClick={() => handleExportHistory("xlsx")}
                data-testid="dev-export-excel"
              >
                <FileSpreadsheet className="ms-1 h-3.5 w-3.5 text-emerald-700" />
                تصدير Excel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                disabled={filteredHistory.length === 0}
                onClick={() => handleExportHistory("csv")}
                data-testid="dev-export-csv"
              >
                <Download className="ms-1 h-3.5 w-3.5" />
                تصدير CSV
              </Button>
            </div>
          </div>

          {/* History Results List */}
          <div className="flex flex-col gap-2">
            {filteredHistory.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                لا توجد محادثات مطابقة للفلاتر الحالية.
              </div>
            ) : (
              filteredHistory.map((req) => {
                const meta = DEV_STATUS_META[req.status];
                const msgCount = (dev.messagesByRequest[req.id] || []).length;
                return (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-2.5 hover:border-purple-300"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-right"
                      onClick={() => {
                        setComposingNew(false);
                        dev.setSelectedRequestId(req.id);
                        setSubView("threads");
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] text-muted-foreground">#{req.request_number}</span>
                        <span className="truncate font-semibold">{req.title}</span>
                        <Badge variant="outline" className={cn("text-[10px]", meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {req.created_by_name} • {formatTime(req.created_at)} • {msgCount} رسالة
                        {req.context_route ? ` • ${req.context_route}` : ""}
                      </p>
                    </button>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => handleExportThread(req, "xlsx")}
                        title="تصدير هذه المحادثة Excel"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => handleExportThread(req, "csv")}
                        title="تصدير هذه المحادثة CSV"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* ══════════════ SUB-VIEW 2: THREADS & ACTIVE CHAT ══════════════ */
        <div className={cn("flex min-h-0 flex-1 gap-2.5", compact ? "flex-col" : "flex-col md:flex-row")}>
          {/* Thread Selector */}
          <div className={cn("flex shrink-0 flex-col gap-1.5", compact ? "" : "md:w-64 md:border-e md:pe-2.5")}>
            <div className="flex items-center justify-between gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={composingNew || !selectedRequest ? "default" : "outline"}
                className="h-7 flex-1 text-xs"
                onClick={() => setComposingNew(true)}
                data-testid="dev-new-request-btn"
              >
                <MessageSquarePlus className="ms-1 h-3.5 w-3.5" />
                طلب تطوير جديد
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={dev.reload}
                title="تحديث"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", dev.loading && "animate-spin")} />
              </Button>
            </div>

            {compact ? (
              dev.requests.length > 0 && (
                <select
                  value={composingNew ? "" : selectedRequest?.id || ""}
                  onChange={(e) => {
                    if (!e.target.value) setComposingNew(true);
                    else {
                      setComposingNew(false);
                      dev.setSelectedRequestId(e.target.value);
                    }
                  }}
                  className="h-8 rounded-md border bg-background px-2 text-xs"
                  aria-label="اختيار محادثة"
                  data-testid="dev-thread-select"
                >
                  <option value="">— طلب جديد —</option>
                  {dev.requests.map((r) => (
                    <option key={r.id} value={r.id}>
                      #{r.request_number} {r.title.slice(0, 40)} ({DEV_STATUS_META[r.status].label})
                    </option>
                  ))}
                </select>
              )
            ) : (
              <div className="flex max-h-[55vh] flex-col gap-1 overflow-y-auto">
                {dev.requests.map((r) => {
                  const meta = DEV_STATUS_META[r.status];
                  const isSel = !composingNew && selectedRequest?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setComposingNew(false);
                        dev.setSelectedRequestId(r.id);
                      }}
                      className={cn(
                        "rounded-lg border p-2 text-right transition-colors",
                        isSel ? "border-purple-500 bg-purple-50/70" : "bg-card hover:bg-muted/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] text-muted-foreground">#{r.request_number}</span>
                        <Badge variant="outline" className={cn("px-1.5 py-0 text-[10px]", meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold">{r.title}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {r.created_by_name} • {formatTime(r.last_activity_at)}
                      </p>
                    </button>
                  );
                })}
                {!dev.loading && dev.requests.length === 0 && (
                  <p className="p-3 text-center text-xs text-muted-foreground">لا توجد طلبات تطوير بعد.</p>
                )}
              </div>
            )}
          </div>

          {/* Main Thread Workspace */}
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {selectedRequest ? (
              <>
                {/* Live Stage Indicator Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2" data-testid="dev-stage-bar">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">#{selectedRequest.request_number}</span>
                      <span className="font-bold">{selectedRequest.title}</span>
                      <Badge variant="outline" className={cn("text-[10px]", DEV_STATUS_META[selectedRequest.status].badgeClass)}>
                        {DEV_STATUS_META[selectedRequest.status].active && (
                          <Loader2 className="ms-1 h-2.5 w-2.5 animate-spin" />
                        )}
                        {DEV_STATUS_META[selectedRequest.status].label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{selectedRequest.stage_label}</p>
                    {selectedRequest.context_route && (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        السياق: {selectedRequest.context_page_title || selectedRequest.context_route} ({selectedRequest.context_route})
                      </p>
                    )}
                  </div>

                  {/* Status-only actions (NO delete button anywhere!) + export */}
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => handleExportThread(selectedRequest, "xlsx")}
                      title="تصدير المحادثة Excel"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                    </Button>
                    {selectedRequest.status !== "archived" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        disabled={dev.busy}
                        onClick={() => dev.cancelOrArchiveRequest(selectedRequest.id, "archive")}
                        title="أرشفة (تغيير حالة فقط — المحادثة تفضل محفوظة)"
                        data-testid="dev-archive-btn"
                      >
                        <Archive className="ms-1 h-3.5 w-3.5" />
                        أرشفة
                      </Button>
                    )}
                    {selectedRequest.status !== "cancelled" && selectedRequest.status !== "published" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px] text-rose-700"
                        disabled={dev.busy}
                        onClick={() => dev.cancelOrArchiveRequest(selectedRequest.id, "cancel")}
                        title="إلغاء الطلب (تغيير حالة فقط — لا يُحذف)"
                        data-testid="dev-cancel-btn"
                      >
                        <XCircle className="ms-1 h-3.5 w-3.5" />
                        إلغاء
                      </Button>
                    )}
                  </div>
                </div>

                {/* Proposal Cards */}
                {selectedProposals.length > 0 && (
                  <div className="flex flex-col gap-2" data-testid="dev-proposals-list">
                    {selectedProposals.map((prop) => {
                      const propApprovals = dev.approvalsByProposal[prop.id] || [];
                      const closed = prop.status === "superseded" || prop.status === "rejected" || prop.status === "prod_deployed";
                      const noteVal = proposalNotes[prop.id] || "";
                      const canPublishProd = proposalReadyForProdPublish(prop);
                      return (
                        <div
                          key={prop.id}
                          className="rounded-xl border border-purple-200 bg-purple-50/40 p-3"
                          data-testid={`dev-proposal-card-v${prop.version}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <Badge className="bg-purple-700 text-white text-[10px]">v{prop.version}</Badge>
                              <span className="font-bold">{prop.title}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {prop.commit_sha && (
                                <Badge variant="outline" className="font-mono text-[10px]">
                                  {prop.commit_sha.slice(0, 8)}
                                </Badge>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[11px]"
                                onClick={() =>
                                  dev.speakMessage(
                                    `proposal-${prop.id}`,
                                    `المقترح رقم ${prop.version}: ${prop.title}. ${prop.summary}`,
                                  )
                                }
                              >
                                <Volume2 className="ms-1 h-3.5 w-3.5" />
                                اسمع الملخص
                              </Button>
                            </div>
                          </div>

                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed">{prop.summary}</p>
                          {prop.plan_markdown && prop.plan_markdown !== prop.summary && (
                            <details className="mt-1.5 text-xs">
                              <summary className="cursor-pointer font-semibold text-purple-800">تفاصيل الخطة</summary>
                              <p className="mt-1 whitespace-pre-wrap rounded-md bg-background/80 p-2 text-[11px]">
                                {prop.plan_markdown}
                              </p>
                            </details>
                          )}
                          {prop.risk_notes && (
                            <p className="mt-1 text-[11px] text-amber-800">تنبيه: {prop.risk_notes}</p>
                          )}
                          {prop.rehearsal_url && (
                            <a
                              href={prop.rehearsal_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-block text-[11px] font-semibold text-purple-700 underline"
                            >
                              افتح نسخة التجربة للمعاينة
                            </a>
                          )}

                          {propApprovals.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {propApprovals.map((a) => (
                                <Badge key={a.id} variant="secondary" className="text-[10px]">
                                  {a.actor_name}: {a.decision === "approved" ? (a.scope === "production" ? "وافق على النشر" : "وافق على التجربة") : a.decision === "revision_requested" ? "طلب تعديل" : "رفض"} (v{a.proposal_version})
                                </Badge>
                              ))}
                            </div>
                          )}

                          {!closed && !isPaused && (
                            <div className="mt-2.5 flex flex-col gap-1.5">
                              <Input
                                value={noteVal}
                                onChange={(e) => setProposalNotes((p) => ({ ...p, [prop.id]: e.target.value }))}
                                placeholder="ملاحظة اختيارية مع القرار..."
                                className="h-7 bg-background text-xs"
                              />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="default"
                                  className="h-7 bg-indigo-600 px-2.5 text-xs hover:bg-indigo-700"
                                  disabled={dev.busy}
                                  onClick={() => dev.approveProposal(prop, "rehearsal", noteVal || undefined)}
                                  data-testid={`dev-approve-rehearsal-v${prop.version}`}
                                >
                                  <CheckCircle2 className="ms-1 h-3.5 w-3.5" />
                                  جرّب على التجربة
                                </Button>

                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs"
                                  disabled={dev.busy}
                                  onClick={() => dev.rejectOrReviseProposal(prop, "revision_requested", noteVal || undefined)}
                                  data-testid={`dev-revise-v${prop.version}`}
                                >
                                  <RotateCcw className="ms-1 h-3.5 w-3.5" />
                                  عدّل
                                </Button>

                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 border-rose-200 px-2.5 text-xs text-rose-700 hover:bg-rose-50"
                                  disabled={dev.busy}
                                  onClick={() => dev.rejectOrReviseProposal(prop, "rejected", noteVal || undefined)}
                                  data-testid={`dev-reject-v${prop.version}`}
                                >
                                  <XCircle className="ms-1 h-3.5 w-3.5" />
                                  ارفض
                                </Button>

                                {/* ONLY Amr (general_manager with can_publish_prod) sees & can press «انشر» */}
                                {isGM && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-7 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800"
                                    disabled={dev.busy || !canPublishProd}
                                    onClick={() => {
                                      if (!canPublishProd) return;
                                      dev.approveProposal(prop, "production", noteVal || undefined);
                                    }}
                                    title={!canPublishProd ? PROD_PUBLISH_REHEARSAL_HINT : undefined}
                                    data-testid={`dev-publish-prod-v${prop.version}`}
                                  >
                                    <Rocket className="ms-1 h-3.5 w-3.5" />
                                    انشر
                                  </Button>
                                )}
                                {isGM && !canPublishProd && (
                                  <p
                                    className="w-full text-[11px] text-amber-800"
                                    data-testid={`dev-publish-prod-hint-v${prop.version}`}
                                  >
                                    {PROD_PUBLISH_REHEARSAL_HINT}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Messages Feed */}
                <div className={cn("flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl border bg-background/60 p-2.5", compact ? "max-h-[220px]" : "max-h-[420px]")} data-testid="dev-messages-feed">
                  {selectedMessages.map((msg) => {
                    const isBot = msg.sender_type === "bot";
                    const isSystem = msg.sender_type === "system";
                    const isSpeakingThis = dev.speakingMessageId === msg.id;
                    const isPlayingSaved = dev.playingSavedAudioId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "rounded-xl border p-2.5",
                          isBot
                            ? "border-purple-200 bg-purple-50/50"
                            : isSystem
                            ? "border-amber-200 bg-amber-50/50"
                            : "border-border bg-card",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-bold text-foreground">
                            {msg.sender_name}
                            {msg.message_kind === "voice" ? " • رسالة صوتية" : msg.message_kind === "stage" ? " • تحديث مرحلة" : ""}
                          </span>
                          <span>{formatTime(msg.created_at)}</span>
                        </div>

                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed">{msg.content}</p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {/* Replay button on every bot / stage / proposal message */}
                          {(isBot || msg.message_kind === "stage" || msg.message_kind === "proposal") && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px] text-purple-800"
                              onClick={() =>
                                isSpeakingThis
                                  ? dev.stopSpeaking()
                                  : dev.speakMessage(msg.id, msg.content, msg.speech_text)
                              }
                              data-testid={`dev-replay-${msg.id}`}
                            >
                              {isSpeakingThis ? (
                                <Square className="ms-1 h-3 w-3" />
                              ) : (
                                <Volume2 className="ms-1 h-3.5 w-3.5" />
                              )}
                              {isSpeakingThis ? "إيقاف" : "إعادة الاستماع"}
                            </Button>
                          )}

                          {/* Play original saved member voice recording */}
                          {msg.audio_path && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[11px]"
                              onClick={() => (isPlayingSaved ? dev.stopSpeaking() : dev.playSavedVoiceMessage(msg))}
                              data-testid={`dev-play-audio-${msg.id}`}
                            >
                              {isPlayingSaved ? <Square className="ms-1 h-3 w-3" /> : <Play className="ms-1 h-3 w-3" />}
                              {isPlayingSaved ? "إيقاف التسجيل" : `التسجيل الأصلي${msg.audio_seconds ? ` (${Math.round(msg.audio_seconds)}ث)` : ""}`}
                            </Button>
                          )}

                          {/* Screenshot attachments */}
                          {(msg.attachments || [])
                            .filter((a) => a.kind === "screenshot")
                            .map((att, idx) => (
                              <Button
                                key={`${att.path}-${idx}`}
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-6 px-2 text-[11px]"
                                onClick={() => handleOpenAttachment(att.path)}
                              >
                                <Camera className="ms-1 h-3 w-3" />
                                عرض لقطة الشاشة
                              </Button>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed bg-muted/20 p-4 text-center">
                <p className="font-bold text-purple-900">طلب تطوير جديد مباشر مع البوت</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  اتكلم بالمايك أو اكتب التعديل المطلوب — هيوصل للبوت ومعاه اسم الصفحة الحالية ({pageContext.route})، وكل الردود هتتقرأ بصوت ياسمين وتتخزن في السجل الدائم.
                </p>
              </div>
            )}

            {/* Pending Screenshot Preview */}
            {dev.pendingScreenshot && (
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-1.5">
                <div className="flex items-center gap-2">
                  <img
                    src={dev.pendingScreenshot.previewUrl}
                    alt="لقطة شاشة مرفقة"
                    className="h-10 w-14 rounded object-cover"
                  />
                  <span className="text-[11px]">لقطة شاشة جاهزة للإرفاق</span>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={() => dev.setPendingScreenshot(null)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {/* Composer: Mic + Screenshot + Text Input + Send */}
            <div className="flex items-center gap-1.5">
              {dev.recording ? (
                <div className="flex flex-1 items-center justify-between gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3 py-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-orange-800">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-orange-600" />
                    جاري التسجيل... {dev.recordingSeconds} ث
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={dev.cancelRecording}
                    >
                      إلغاء
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 bg-orange-600 px-3 text-xs text-white hover:bg-orange-700"
                      disabled={dev.busy}
                      onClick={async () => {
                        await dev.stopRecordingAndSend(selectedRequest?.id || null, pageContext);
                        setComposingNew(false);
                      }}
                      data-testid="dev-send-voice-btn"
                    >
                      {dev.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "إرسال الصوت"}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-9 w-9 shrink-0 rounded-full border-purple-300 text-purple-700"
                    disabled={dev.busy || isPaused}
                    onClick={dev.startRecording}
                    title="سجّل رسالة صوتية (تتحفظ وتتحوّل لنص)"
                    data-testid="dev-mic-btn"
                  >
                    <Mic className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-9 w-9 shrink-0 rounded-full"
                    disabled={dev.busy || dev.capturingShot || isPaused}
                    onClick={dev.captureScreenshot}
                    title="إرفاق لقطة شاشة للصفحة الحالية"
                    data-testid="dev-screenshot-btn"
                  >
                    {dev.capturingShot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  </Button>

                  <Input
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendText();
                      }
                    }}
                    placeholder={selectedRequest ? "اكتب متابعة أو ملاحظة للبوت..." : "اكتب طلب التعديل اللي محتاجه..."}
                    disabled={dev.busy || isPaused}
                    className="h-9 flex-1 text-xs"
                    data-testid="dev-text-input"
                  />

                  <Button
                    type="button"
                    size="icon"
                    className="h-9 w-9 shrink-0 bg-purple-700 text-white hover:bg-purple-800"
                    disabled={dev.busy || isPaused || !draftText.trim()}
                    onClick={handleSendText}
                    aria-label="إرسال"
                    data-testid="dev-send-btn"
                  >
                    {dev.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {previewImgUrl && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewImgUrl(null)}
        >
          <img
            src={previewImgUrl}
            alt="لقطة شاشة"
            className="max-h-[85vh] max-w-[90vw] rounded-xl bg-white object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
