import * as XLSX from "xlsx";
import type {
  DevApprovalDecision,
  DevApprovalScope,
  DevMemberRecord,
  DevProposalStatus,
  DevRequestStatus,
  DevRole,
} from "../../../supabase/functions/_shared/dev-assistant-core.ts";

export type {
  DevApprovalDecision,
  DevApprovalScope,
  DevMemberRecord,
  DevProposalStatus,
  DevRequestStatus,
  DevRole,
};

export interface DevSettings {
  id: number;
  is_paused: boolean;
  paused_reason: string | null;
  paused_by: string | null;
  paused_at: string | null;
  updated_at: string;
}

export interface DevAttachment {
  path: string;
  name: string;
  mime_type: string;
  size?: number;
  kind?: "screenshot" | "audio" | "file";
}

export interface DevRequest {
  id: string;
  request_number: number;
  title: string;
  created_by: string;
  created_by_name: string;
  created_by_role: DevRole;
  status: DevRequestStatus;
  stage_label: string;
  current_proposal_id: string | null;
  context_route: string | null;
  context_record_id: string | null;
  context_page_title: string | null;
  context_meta: Record<string, unknown>;
  last_activity_at: string;
  stage_started_at: string;
  timeout_at: string | null;
  archived_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DevMessage {
  id: string;
  request_id: string;
  sender_type: "member" | "bot" | "system";
  sender_user_id: string | null;
  sender_name: string;
  sender_role: string | null;
  message_kind: "text" | "voice" | "stage" | "proposal" | "approval" | "rejection" | "cancellation" | "archive" | "error";
  content: string;
  speech_text: string | null;
  audio_path: string | null;
  audio_mime: string | null;
  audio_seconds: number | null;
  attachments: DevAttachment[];
  proposal_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface DevProposal {
  id: string;
  request_id: string;
  version: number;
  title: string;
  summary: string;
  plan_markdown: string;
  risk_notes: string | null;
  impact_summary: string | null;
  rehearsal_url: string | null;
  commit_sha: string | null;
  pr_url: string | null;
  status: DevProposalStatus;
  created_by_bot: boolean;
  created_at: string;
  updated_at: string;
}

export interface DevApproval {
  id: string;
  request_id: string;
  proposal_id: string;
  proposal_version: number;
  commit_sha: string | null;
  scope: DevApprovalScope;
  decision: DevApprovalDecision;
  actor_user_id: string;
  actor_name: string;
  actor_role: DevRole;
  note: string | null;
  created_at: string;
}

export const DEV_ROLE_LABELS: Record<DevRole, string> = {
  general_manager: "المدير العام",
  executive_manager: "المدير التنفيذي",
  sales_manager: "مديرة المبيعات",
};

export const DEV_STATUS_META: Record<
  DevRequestStatus,
  { label: string; badgeClass: string; active: boolean }
> = {
  queued: { label: "في الانتظار", badgeClass: "bg-amber-100 text-amber-800 border-amber-200", active: true },
  analyzing: { label: "جاري التحليل", badgeClass: "bg-blue-100 text-blue-800 border-blue-200", active: true },
  awaiting_rehearsal_approval: { label: "بانتظار موافقة التجربة", badgeClass: "bg-purple-100 text-purple-800 border-purple-200", active: false },
  building_rehearsal: { label: "جاري التنفيذ على التجربة", badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200", active: true },
  ready_for_rehearsal_review: { label: "جاهز للمعاينة على التجربة", badgeClass: "bg-cyan-100 text-cyan-800 border-cyan-200", active: false },
  awaiting_prod_approval: { label: "بانتظار موافقة النشر", badgeClass: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200", active: false },
  publishing_prod: { label: "جاري النشر للإنتاج", badgeClass: "bg-violet-100 text-violet-800 border-violet-200", active: true },
  published: { label: "تم النشر", badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200", active: false },
  rejected: { label: "مرفوض", badgeClass: "bg-rose-100 text-rose-800 border-rose-200", active: false },
  cancelled: { label: "ملغي (محفوظ)", badgeClass: "bg-slate-100 text-slate-700 border-slate-200", active: false },
  archived: { label: "مؤرشف (محفوظ)", badgeClass: "bg-stone-100 text-stone-700 border-stone-200", active: false },
  timed_out: { label: "انتهت المهلة", badgeClass: "bg-orange-100 text-orange-800 border-orange-200", active: false },
  failed: { label: "تعذر التنفيذ", badgeClass: "bg-red-100 text-red-800 border-red-200", active: false },
};

export interface PageContextSnapshot {
  route: string;
  record_id: string | null;
  page_title: string;
  meta: Record<string, unknown>;
}

/** يلتقط سياق الصفحة الحالية تلقائياً (المسار، رقم السجل لو موجود، وعنوان الصفحة). */
export function extractPageContext(pathname: string, search = "", docTitle = ""): PageContextSnapshot {
  const cleanPath = pathname || "/";
  const params = new URLSearchParams(search);
  let recordId =
    params.get("id") ||
    params.get("orderId") ||
    params.get("order_id") ||
    params.get("customerId") ||
    params.get("record") ||
    null;

  if (!recordId) {
    const segments = cleanPath.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "";
    if (/^[0-9a-f-]{8,}$/i.test(last) || /^\d+$/.test(last) || /^ORD-/i.test(last)) {
      recordId = last;
    }
  }

  return {
    route: search ? `${cleanPath}${search}` : cleanPath,
    record_id: recordId,
    page_title: (docTitle || "").trim() || cleanPath,
    meta: { pathname: cleanPath },
  };
}

// ── Permanent History Search, Filter, and Export (CSV / Excel) ──

export interface DevHistoryFilter {
  searchText?: string;
  personUserId?: string;
  status?: string;
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
}

export function filterDevHistory(
  requests: readonly DevRequest[],
  messagesByRequest: Record<string, readonly DevMessage[]>,
  proposalsByRequest: Record<string, readonly DevProposal[]>,
  filter: DevHistoryFilter,
): DevRequest[] {
  const q = (filter.searchText || "").trim().toLowerCase();
  const person = (filter.personUserId || "").trim();
  const status = (filter.status || "").trim();
  const fromMs = filter.fromDate ? Date.parse(`${filter.fromDate}T00:00:00.000Z`) : null;
  const toMs = filter.toDate ? Date.parse(`${filter.toDate}T23:59:59.999Z`) : null;

  return requests.filter((req) => {
    if (status && status !== "all" && req.status !== status) return false;

    const reqMs = Date.parse(req.created_at);
    if (fromMs != null && Number.isFinite(fromMs) && reqMs < fromMs) return false;
    if (toMs != null && Number.isFinite(toMs) && reqMs > toMs) return false;

    const msgs = messagesByRequest[req.id] || [];
    const props = proposalsByRequest[req.id] || [];

    if (person && person !== "all") {
      const matchedCreator = req.created_by === person;
      const matchedSender = msgs.some((m) => m.sender_user_id === person);
      if (!matchedCreator && !matchedSender) return false;
    }

    if (q) {
      const haystacks = [
        String(req.request_number),
        req.title,
        req.created_by_name,
        req.stage_label,
        req.context_route || "",
        req.context_page_title || "",
        ...msgs.map((m) => `${m.sender_name} ${m.content}`),
        ...props.map((p) => `${p.title} ${p.summary} ${p.plan_markdown}`),
      ];
      if (!haystacks.some((h) => h.toLowerCase().includes(q))) return false;
    }

    return true;
  });
}

export interface DevExportRow {
  "رقم الطلب": number;
  "عنوان الطلب": string;
  "الحالة": string;
  "مقدم الطلب": string;
  "الصفحة": string;
  "وقت الرسالة": string;
  "المرسل": string;
  "نوع الرسالة": string;
  "المحتوى / التفريغ النصي": string;
  "مسار التسجيل الصوتي": string;
  "المرفقات": string;
}

export function buildDevExportRows(
  requests: readonly DevRequest[],
  messagesByRequest: Record<string, readonly DevMessage[]>,
): DevExportRow[] {
  const rows: DevExportRow[] = [];
  for (const req of requests) {
    const msgs = messagesByRequest[req.id] || [];
    const statusLabel = DEV_STATUS_META[req.status]?.label || req.status;
    if (msgs.length === 0) {
      rows.push({
        "رقم الطلب": req.request_number,
        "عنوان الطلب": req.title,
        "الحالة": statusLabel,
        "مقدم الطلب": req.created_by_name,
        "الصفحة": req.context_route || "",
        "وقت الرسالة": req.created_at,
        "المرسل": req.created_by_name,
        "نوع الرسالة": "طلب",
        "المحتوى / التفريغ النصي": req.title,
        "مسار التسجيل الصوتي": "",
        "المرفقات": "",
      });
      continue;
    }
    for (const m of msgs) {
      const attNames = (m.attachments || []).map((a) => a.name || a.path).join(" | ");
      rows.push({
        "رقم الطلب": req.request_number,
        "عنوان الطلب": req.title,
        "الحالة": statusLabel,
        "مقدم الطلب": req.created_by_name,
        "الصفحة": req.context_route || "",
        "وقت الرسالة": m.created_at,
        "المرسل": m.sender_name,
        "نوع الرسالة": m.message_kind,
        "المحتوى / التفريغ النصي": m.content,
        "مسار التسجيل الصوتي": m.audio_path || "",
        "المرفقات": attNames,
      });
    }
  }
  return rows;
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildDevCsvContent(rows: readonly DevExportRow[]): string {
  const headers: (keyof DevExportRow)[] = [
    "رقم الطلب",
    "عنوان الطلب",
    "الحالة",
    "مقدم الطلب",
    "الصفحة",
    "وقت الرسالة",
    "المرسل",
    "نوع الرسالة",
    "المحتوى / التفريغ النصي",
    "مسار التسجيل الصوتي",
    "المرفقات",
  ];
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(",")),
  ];
  // UTF-8 BOM so Excel opens Arabic cleanly
  return "\uFEFF" + lines.join("\r\n");
}

export function downloadDevHistoryCsv(rows: readonly DevExportRow[], filename = "dev-assistant-log.csv") {
  const csv = buildDevCsvContent(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadDevHistoryExcel(rows: readonly DevExportRow[], filename = "dev-assistant-log.xlsx") {
  const ws = XLSX.utils.json_to_sheet(rows as unknown as Record<string, unknown>[]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "سجل التطوير");
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}
