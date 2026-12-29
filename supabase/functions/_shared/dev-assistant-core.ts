import { toSpeechText } from "./ar-speech-numbers.ts";

export const DEV_ALLOWED_ROLES = ["general_manager", "executive_manager", "sales_manager"] as const;
export type DevRole = (typeof DEV_ALLOWED_ROLES)[number];

export type DevRequestStatus =
  | "queued"
  | "analyzing"
  | "awaiting_rehearsal_approval"
  | "building_rehearsal"
  | "ready_for_rehearsal_review"
  | "awaiting_prod_approval"
  | "publishing_prod"
  | "published"
  | "rejected"
  | "cancelled"
  | "archived"
  | "timed_out"
  | "failed";

export type DevProposalStatus =
  | "proposed"
  | "rehearsal_approved"
  | "rehearsal_deployed"
  | "prod_approved"
  | "prod_deployed"
  | "revision_requested"
  | "rejected"
  | "superseded";

export type DevApprovalScope = "rehearsal" | "production";
export type DevApprovalDecision = "approved" | "rejected" | "revision_requested";

export interface DevMemberRecord {
  user_id: string;
  role_key: DevRole | string;
  display_name: string;
  can_approve_rehearsal: boolean;
  can_publish_prod: boolean;
  is_active: boolean;
}

export interface DevProposalBindingTarget {
  id: string;
  request_id: string;
  version: number;
  commit_sha?: string | null;
  rehearsal_url?: string | null;
  status: DevProposalStatus | string;
}

export interface DevApprovalInput {
  proposal_id: string;
  proposal_version: number;
  commit_sha?: string | null;
  scope: DevApprovalScope;
  decision: DevApprovalDecision;
}

export const STAGE_TIMEOUT_MINUTES: Partial<Record<DevRequestStatus, number>> = {
  queued: 10,
  analyzing: 15,
  building_rehearsal: 25,
  publishing_prod: 15,
};

export const OUTBOX_BACKOFF_SECONDS = [15, 60, 180, 600, 1800, 3600] as const;

export function computeTimeoutAt(status: DevRequestStatus, nowMs = Date.now()): string | null {
  const mins = STAGE_TIMEOUT_MINUTES[status];
  if (!mins) return null;
  return new Date(nowMs + mins * 60_000).toISOString();
}

export function validateMemberAccess(
  member: DevMemberRecord | null | undefined,
  activeRoles: readonly string[] | null | undefined,
): { ok: true; role: DevRole } | { ok: false; code: string; error: string } {
  if (!member || !member.is_active) {
    return { ok: false, code: "not_a_dev_member", error: "وضع التطوير متاح للإدارة المصرح لها فقط." };
  }
  if (!(DEV_ALLOWED_ROLES as readonly string[]).includes(member.role_key)) {
    return { ok: false, code: "invalid_member_role", error: "دور العضو غير مصرح له بوضع التطوير." };
  }
  if (!activeRoles || !activeRoles.includes(member.role_key)) {
    return { ok: false, code: "inactive_role", error: "الدور الوظيفي غير مفعّل لهذا الحساب." };
  }
  return { ok: true, role: member.role_key as DevRole };
}

export function canApproveScope(
  member: DevMemberRecord,
  scope: DevApprovalScope,
): { ok: true } | { ok: false; code: string; error: string } {
  if (!member.is_active || !(DEV_ALLOWED_ROLES as readonly string[]).includes(member.role_key)) {
    return { ok: false, code: "forbidden", error: "غير مصرح لك باتخاذ هذا القرار." };
  }
  if (scope === "production") {
    if (member.role_key !== "general_manager" || !member.can_publish_prod) {
      return {
        ok: false,
        code: "prod_publish_gm_only",
        error: "موافقة النشر على الإنتاج (انشر) مخصصة للمدير العام فقط.",
      };
    }
    return { ok: true };
  }
  if (!member.can_approve_rehearsal) {
    return {
      ok: false,
      code: "rehearsal_approval_forbidden",
      error: "غير مصرح لك بالموافقة على التجربة.",
    };
  }
  return { ok: true };
}

export function validateApprovalBinding(
  proposal: DevProposalBindingTarget | null | undefined,
  input: DevApprovalInput,
): { ok: true } | { ok: false; code: string; error: string } {
  if (!proposal) {
    return { ok: false, code: "proposal_not_found", error: "المقترح غير موجود." };
  }
  if (proposal.id !== input.proposal_id) {
    return { ok: false, code: "proposal_id_mismatch", error: "معرّف المقترح غير مطابق." };
  }
  if (Number(proposal.version) !== Number(input.proposal_version)) {
    return {
      ok: false,
      code: "proposal_version_mismatch",
      error: `رقم إصدار المقترح تغيّر (الحالي v${proposal.version}، المُرسل v${input.proposal_version}). حدّث الصفحة وراجع النسخة الأحدث.`,
    };
  }
  const expectedSha = (proposal.commit_sha ?? "").trim();
  const providedSha = (input.commit_sha ?? "").trim();
  if (expectedSha && expectedSha !== providedSha) {
    return {
      ok: false,
      code: "commit_sha_mismatch",
      error: "الموافقة يجب أن تكون مرتبطة بنفس الـ commit المعتمد في المقترح.",
    };
  }
  if (proposal.status === "superseded" || proposal.status === "rejected") {
    return {
      ok: false,
      code: "proposal_closed",
      error: "لا يمكن اعتماد مقترح مرفوض أو تم استبداله بنسخة أحدث.",
    };
  }
  return { ok: true };
}

export const PROD_PUBLISH_REHEARSAL_HINT =
  "النشر متاح بعد التجربة: يلزم وجود الـ commit ورابط نسخة التجربة.";

export function proposalReadyForProdPublish(
  proposal: { commit_sha?: string | null; rehearsal_url?: string | null } | null | undefined,
): boolean {
  if (!proposal) return false;
  return Boolean((proposal.commit_sha ?? "").trim() && (proposal.rehearsal_url ?? "").trim());
}

/** Production publish is allowed only for the current proposal version after rehearsal artifacts exist. */
export function validateProdPublishReady(
  proposal: DevProposalBindingTarget | null | undefined,
  input: { proposal_version: number },
): { ok: true } | { ok: false; code: string; error: string } {
  if (!proposal) {
    return { ok: false, code: "proposal_not_found", error: "المقترح غير موجود." };
  }
  if (Number(proposal.version) !== Number(input.proposal_version)) {
    return {
      ok: false,
      code: "proposal_version_mismatch",
      error: `رقم إصدار المقترح تغيّر (الحالي v${proposal.version}، المُرسل v${input.proposal_version}). حدّث الصفحة وراجع النسخة الأحدث.`,
    };
  }
  if (!proposalReadyForProdPublish(proposal)) {
    return {
      ok: false,
      code: "prod_publish_requires_rehearsal",
      error:
        "لا يمكن النشر للإنتاج قبل تجربة المقترح على نسخة التجربة: يلزم وجود commit_sha ورابط rehearsal_url على النسخة الحالية.",
    };
  }
  return { ok: true };
}

// ── HMAC-SHA256 Webhook Signing (X-COCEG-Signature: t=<unix>,v1=<hex>) ──

const textEncoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(message));
  return toHex(sig);
}

export async function signWebhookPayload(
  secret: string,
  rawBody: string,
  timestampSec = Math.floor(Date.now() / 1000),
): Promise<{ header: string; timestamp: number; signature: string }> {
  const signedPayload = `${timestampSec}.${rawBody}`;
  const signature = await hmacSha256Hex(secret, signedPayload);
  return {
    header: `t=${timestampSec},v1=${signature}`,
    timestamp: timestampSec,
    signature,
  };
}

export async function verifyWebhookSignature(
  secret: string,
  rawBody: string,
  header: string | null | undefined,
  opts: { nowSec?: number; maxSkewSec?: number } = {},
): Promise<{ ok: boolean; reason?: string; timestamp?: number }> {
  if (!secret || !header) return { ok: false, reason: "missing_header_or_secret" };
  const parts = Object.fromEntries(
    header
      .split(",")
      .map((p) => p.trim().split("="))
      .filter((kv) => kv.length === 2),
  );
  const t = Number(parts.t);
  const v1 = String(parts.v1 || "").toLowerCase();
  if (!Number.isFinite(t) || t <= 0 || !/^[0-9a-f]{64}$/.test(v1)) {
    return { ok: false, reason: "malformed_signature_header" };
  }
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
  const maxSkewSec = opts.maxSkewSec ?? 300;
  if (Math.abs(nowSec - t) > maxSkewSec) {
    return { ok: false, reason: "timestamp_out_of_window", timestamp: t };
  }
  const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`);
  if (!timingSafeEqualHex(expected, v1)) {
    return { ok: false, reason: "signature_mismatch", timestamp: t };
  }
  return { ok: true, timestamp: t };
}

// ── Outbox Dedup & Retry Backoff ──

export function buildWebhookEventId(eventType: string, entityId: string): string {
  return `coceg-dev:${eventType}:${entityId}`;
}

export interface OutboxAttemptResult {
  status: "delivered" | "failed" | "dead_letter";
  attempts: number;
  next_attempt_at: string;
  delivered_at: string | null;
  last_http_status: number | null;
  last_error: string | null;
}

export function computeOutboxNextState(input: {
  attempts: number;
  maxAttempts: number;
  ok: boolean;
  httpStatus?: number | null;
  errorText?: string | null;
  nowMs?: number;
}): OutboxAttemptResult {
  const nowMs = input.nowMs ?? Date.now();
  const nextAttempts = input.attempts + 1;
  if (input.ok) {
    const iso = new Date(nowMs).toISOString();
    return {
      status: "delivered",
      attempts: nextAttempts,
      next_attempt_at: iso,
      delivered_at: iso,
      last_http_status: input.httpStatus ?? 200,
      last_error: null,
    };
  }
  const maxAttempts = Math.max(1, input.maxAttempts || 6);
  const backoffSec =
    OUTBOX_BACKOFF_SECONDS[Math.min(nextAttempts - 1, OUTBOX_BACKOFF_SECONDS.length - 1)];
  const exhausted = nextAttempts >= maxAttempts;
  return {
    status: exhausted ? "dead_letter" : "failed",
    attempts: nextAttempts,
    next_attempt_at: new Date(nowMs + backoffSec * 1000).toISOString(),
    delivered_at: null,
    last_http_status: input.httpStatus ?? null,
    last_error: (input.errorText || "delivery_failed").slice(0, 500),
  };
}

export function detectEnvironment(supabaseUrl: string): "rehearsal" | "production" | "unknown" {
  if (supabaseUrl.includes("dnhmilojeuvmjazoqlzi")) return "rehearsal";
  if (supabaseUrl.includes("ppmahkofcpanjmpvmclv")) return "production";
  return "unknown";
}

// ── Arabic TTS Speech Prep & Non-Truncating Chunking ──

export function cleanMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " كود برمجي ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/^\s*[-•*]\s+/gm, "")
    .replace(/\s*\|\s*/g, "، ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, "، ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** يحوّل نص الرد لنص نطق عربي طبيعي بأرقام منطوقة صح (باستخدام ar-speech-numbers) بدون أي قص. */
export function prepareSpeechText(raw: string): string {
  const cleaned = cleanMarkdownForSpeech(raw);
  if (!cleaned) return "";
  return toSpeechText(cleaned);
}

/**
 * يقسّم النص الطويل لمقاطع نطق طبيعية عند علامات الترقيم بدون قص ولا حذف كلمة واحدة.
 */
export function splitSpeechChunks(text: string, maxChars = 360): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let remaining = normalized;

  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars + 1);
    // Prefer sentence-ending punctuation first, then Arabic/Latin comma/semicolon, then space
    let cut = -1;
    for (const pattern of [/[.!؟?…](?=\s|$)/g, /[،,;؛:](?=\s|$)/g]) {
      let m: RegExpExecArray | null;
      while ((m = pattern.exec(slice)) !== null) {
        if (m.index >= Math.floor(maxChars * 0.35)) {
          cut = m.index + 1;
        }
      }
      if (cut > 0) break;
    }
    if (cut <= 0) {
      const lastSpace = slice.lastIndexOf(" ");
      cut = lastSpace > 0 ? lastSpace : maxChars;
    }
    const piece = remaining.slice(0, cut).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}
