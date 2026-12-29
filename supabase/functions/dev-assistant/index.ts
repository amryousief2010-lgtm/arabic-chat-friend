import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  buildWebhookEventId,
  canApproveScope,
  computeOutboxNextState,
  computeTimeoutAt,
  detectEnvironment,
  prepareSpeechText,
  signWebhookPayload,
  validateApprovalBinding,
  validateMemberAccess,
  validateProdPublishReady,
  type DevApprovalScope,
  type DevMemberRecord,
  type DevRequestStatus,
} from "../_shared/dev-assistant-core.ts";
import { getDevAssistantSecret } from "../_shared/dev-assistant-secrets.ts";

declare const EdgeRuntime: { waitUntil?: (p: Promise<unknown>) => void } | undefined;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GW = "https://ai-gateway.vercel.sh";
const STT_MODEL = Deno.env.get("AI_VOICE_STT_MODEL") || "elevenlabs/scribe-v2";
const TTS_MODEL = Deno.env.get("AI_VOICE_TTS_MODEL") || "elevenlabs/eleven-v4";
const TTS_VOICE = Deno.env.get("AI_VOICE_TTS_VOICE") || "L10lEremDiJfPicq5CPh"; // ياسمين (مصرية)
const BUCKET = "dev-assistant-attachments";
const MAX_AUDIO_BYTES = 10_000_000; // 10 MB for longer dev-mode voice specs
const MAX_SCREENSHOT_BYTES = 10_000_000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeBase64(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",").pop() || "" : b64;
  const bin = atob(clean.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function extFromMime(mime: string, fallback: string): string {
  const m = mime.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  if (m.includes("webp")) return "webp";
  if (m.includes("webm")) return "webm";
  if (m.includes("ogg")) return "ogg";
  if (m.includes("mp4") || m.includes("m4a")) return "m4a";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("wav")) return "wav";
  return fallback;
}

async function gwPost(path: string, key: string, body: unknown, extra: Record<string, string>) {
  const r = await fetch(`${GW}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...extra },
    body: JSON.stringify(body),
  });
  const txt = await r.text();
  let parsed: any = null;
  try { parsed = JSON.parse(txt); } catch { /* ignore */ }
  if (!r.ok) {
    throw new Error(`gateway ${path} ${r.status}: ${txt.slice(0, 200)}`);
  }
  return parsed;
}

async function transcribeAudio(aiKey: string, audioB64: string, mime: string) {
  const clean = audioB64.includes(",") ? audioB64.split(",").pop() || "" : audioB64;
  const j = await gwPost(
    "/v4/ai/transcription-model",
    aiKey,
    {
      audio: clean,
      mediaType: mime || "audio/webm",
      providerOptions: { elevenlabs: { languageCode: "ara", tagAudioEvents: false } },
    },
    {
      "ai-gateway-protocol-version": "0.0.1",
      "ai-transcription-model-specification-version": "4",
      "ai-model-id": STT_MODEL,
    },
  );
  return {
    text: String(j?.text ?? "").trim(),
    seconds: Number.isFinite(Number(j?.durationInSeconds)) ? Number(j.durationInSeconds) : null,
  };
}

async function speakText(aiKey: string, speechText: string) {
  const j = await gwPost(
    "/v4/ai/speech-model",
    aiKey,
    { text: speechText, voice: TTS_VOICE, outputFormat: "mp3", language: "ar" },
    {
      "ai-gateway-protocol-version": "0.0.1",
      "ai-speech-model-specification-version": "4",
      "ai-model-id": TTS_MODEL,
    },
  );
  return String(j?.audio ?? "");
}

// deno-lint-ignore no-explicit-any
async function deliverOutboxRow(admin: any, row: any) {
  const webhookUrl = await getDevAssistantSecret("dev_assistant_webhook_url", { admin });
  const webhookSecret = await getDevAssistantSecret("dev_assistant_webhook_secret", { admin });

  if (!webhookUrl) {
    // Keep row pending/failed with clear message so cron/retry can deliver once URL is configured
    const next = computeOutboxNextState({
      attempts: row.attempts ?? 0,
      maxAttempts: row.max_attempts ?? 6,
      ok: false,
      httpStatus: null,
      errorText: "DEV_ASSISTANT_WEBHOOK_URL is not configured",
    });
    await admin
      .from("dev_webhook_outbox")
      .update({ ...next, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    return { delivered: false, reason: "webhook_url_unset" };
  }

  await admin
    .from("dev_webhook_outbox")
    .update({ status: "delivering", updated_at: new Date().toISOString() })
    .eq("id", row.id);

  const rawBody = JSON.stringify(row.payload);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-COCEG-Event-Id": row.event_id,
    "X-COCEG-Event-Type": row.event_type,
  };
  if (webhookSecret) {
    const signed = await signWebhookPayload(webhookSecret, rawBody);
    headers["X-COCEG-Signature"] = signed.header;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const resp = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: rawBody,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const respText = await resp.text().catch(() => "");
    const next = computeOutboxNextState({
      attempts: row.attempts ?? 0,
      maxAttempts: row.max_attempts ?? 6,
      ok: resp.ok,
      httpStatus: resp.status,
      errorText: resp.ok ? null : `HTTP ${resp.status}: ${respText.slice(0, 300)}`,
    });
    await admin
      .from("dev_webhook_outbox")
      .update({ ...next, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    return { delivered: resp.ok, status: resp.status };
  } catch (err) {
    const next = computeOutboxNextState({
      attempts: row.attempts ?? 0,
      maxAttempts: row.max_attempts ?? 6,
      ok: false,
      httpStatus: null,
      errorText: (err as Error)?.message || "network_error",
    });
    await admin
      .from("dev_webhook_outbox")
      .update({ ...next, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    return { delivered: false, error: next.last_error };
  }
}

// deno-lint-ignore no-explicit-any
async function drainDueOutbox(admin: any, limit = 5) {
  const { data: rows } = await admin
    .from("dev_webhook_outbox")
    .select("*")
    .in("status", ["pending", "failed"])
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at", { ascending: true })
    .limit(limit);

  const results = [];
  for (const row of rows || []) {
    results.push({ id: row.id, ...(await deliverOutboxRow(admin, row)) });
  }
  return results;
}

function runInBackground(promise: Promise<unknown>) {
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) {
    EdgeRuntime.waitUntil(promise.catch((e) => console.error("bg task error:", e)));
  } else {
    promise.catch((e) => console.error("bg task error:", e));
  }
}

function isSafeStoragePath(path: string): boolean {
  const p = path.trim();
  return p.startsWith("requests/") && !p.includes("..") && !p.includes("\\") && !p.includes("\0");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const aiKey = Deno.env.get("AI_GATEWAY_API_KEY") || "";
    const env = detectEnvironment(supabaseUrl);

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "يجب تسجيل الدخول أولاً.", code: "unauthorized" }, 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: "جلسة الدخول غير صالحة.", code: "unauthorized" }, 401);
    }
    const user = userData.user;

    const [{ data: memberRow }, { data: roleRows }, { data: settingsRow }] = await Promise.all([
      admin.from("dev_assistant_members").select("*").eq("user_id", user.id).maybeSingle(),
      admin.from("user_roles").select("role").eq("user_id", user.id),
      admin.from("dev_assistant_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    const activeRoles = (roleRows || []).map((r: any) => String(r.role));
    const member = memberRow as DevMemberRecord | null;
    const access = validateMemberAccess(member, activeRoles);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "get_membership") {
      if (!access.ok) {
        return json({ ok: true, allowed: false, member: null, settings: null });
      }
      return json({
        ok: true,
        allowed: true,
        environment: env,
        member,
        settings: settingsRow || { id: 1, is_paused: false, paused_reason: null },
      });
    }

    if (!access.ok || !member) {
      return json({ error: access.ok ? "غير مصرح" : access.error, code: access.ok ? "forbidden" : access.code }, 403);
    }

    // ── TTS Speak (full text, no truncation, Yasmine via AI Gateway) ──
    if (action === "speak") {
      if (!aiKey) {
        return json({ error: "مفتاح الذكاء الاصطناعي غير مفعّل للنطق الصوتي.", code: "ai_not_configured" }, 503);
      }
      const rawText = String(body?.text || "").trim();
      if (!rawText) return json({ error: "النص فارغ.", code: "empty_text" }, 400);
      const speechText = body?.pre_prepared ? rawText : prepareSpeechText(rawText);
      const audioBase64 = await speakText(aiKey, speechText);
      return json({
        ok: true,
        speech_text: speechText,
        audio_base64: audioBase64,
        audio_mime: "audio/mpeg",
        voice: "Yasmine",
      });
    }

    // ── Signed URL for private attachments & permanent voice recordings ──
    if (action === "get_signed_url") {
      const path = String(body?.path || "").trim();
      if (!isSafeStoragePath(path)) {
        return json({ error: "مسار الملف غير صالح.", code: "invalid_path" }, 400);
      }
      const { data: signed, error: signErr } = await admin.storage
        .from(BUCKET)
        .createSignedUrl(path, 3600);
      if (signErr || !signed?.signedUrl) {
        return json({ error: "تعذر إنشاء رابط الملف.", code: "sign_failed" }, 500);
      }
      return json({ ok: true, signed_url: signed.signedUrl, expires_in: 3600 });
    }

    // ── Global pause switch (General Manager only) ──
    if (action === "set_pause") {
      if (member.role_key !== "general_manager" || !member.can_publish_prod) {
        return json({ error: "إيقاف أو تشغيل وضع التطوير مخصص للمدير العام فقط.", code: "gm_only" }, 403);
      }
      const isPaused = Boolean(body?.is_paused);
      const reason = body?.reason ? String(body.reason).trim().slice(0, 300) : null;
      const nowIso = new Date().toISOString();
      const { data: updated, error: upErr } = await admin
        .from("dev_assistant_settings")
        .update({
          is_paused: isPaused,
          paused_reason: isPaused ? reason : null,
          paused_by: isPaused ? user.id : null,
          paused_at: isPaused ? nowIso : null,
          updated_at: nowIso,
        })
        .eq("id", 1)
        .select("*")
        .single();
      if (upErr) return json({ error: upErr.message }, 500);

      await admin.from("dev_audit_log").insert({
        event_type: isPaused ? "settings.paused" : "settings.resumed",
        actor_type: "member",
        actor_user_id: user.id,
        actor_name: member.display_name,
        actor_role: member.role_key,
        payload: { is_paused: isPaused, reason },
      });
      return json({ ok: true, settings: updated });
    }

    // ── Manual outbox retry ──
    if (action === "retry_outbox") {
      const results = await drainDueOutbox(admin, 10);
      return json({ ok: true, retried: results.length, results });
    }

    // Enforce global pause for mutating request/message/approval actions
    if (settingsRow?.is_paused && !["cancel", "archive"].includes(action)) {
      return json(
        {
          error: settingsRow.paused_reason
            ? `وضع التطوير متوقف مؤقتاً: ${settingsRow.paused_reason}`
            : "وضع التطوير متوقف مؤقتاً بأمر المدير العام.",
          code: "dev_mode_paused",
        },
        423,
      );
    }

    // Helper: save optional voice audio + STT & optional screenshot into private bucket
    async function processMessageMedia(requestId: string, msgId: string) {
      let text = String(body?.text || "").trim();
      let audioPath: string | null = null;
      let audioMime: string | null = null;
      let audioSeconds: number | null =
        Number.isFinite(Number(body?.audio_seconds)) ? Number(body.audio_seconds) : null;
      const attachments: Array<Record<string, unknown>> = [];
      let messageKind: "text" | "voice" = "text";

      if (body?.audio_base64) {
        messageKind = "voice";
        audioMime = String(body?.audio_mime || "audio/webm");
        const bytes = decodeBase64(String(body.audio_base64));
        if (bytes.byteLength > MAX_AUDIO_BYTES) {
          throw new Error("حجم التسجيل الصوتي أكبر من الحد المسموح (10 ميجابايت).");
        }
        const ext = extFromMime(audioMime, "webm");
        audioPath = `requests/${requestId}/voice-${msgId}.${ext}`;
        const { error: upErr } = await admin.storage
          .from(BUCKET)
          .upload(audioPath, bytes, { contentType: audioMime, upsert: false });
        if (upErr) throw new Error(`فشل حفظ التسجيل الصوتي: ${upErr.message}`);

        attachments.push({
          path: audioPath,
          name: `voice-${msgId}.${ext}`,
          mime_type: audioMime,
          size: bytes.byteLength,
          kind: "audio",
        });

        if (!text) {
          if (!aiKey) throw new Error("خدمة تحويل الصوت لنص غير مفعّلة.");
          const stt = await transcribeAudio(aiKey, String(body.audio_base64), audioMime);
          text = stt.text;
          if (stt.seconds != null) audioSeconds = stt.seconds;
        }
      }

      if (body?.screenshot?.base64) {
        const mime = String(body.screenshot.mime_type || "image/png");
        const bytes = decodeBase64(String(body.screenshot.base64));
        if (bytes.byteLength > MAX_SCREENSHOT_BYTES) {
          throw new Error("حجم لقطة الشاشة أكبر من الحد المسموح (10 ميجابايت).");
        }
        const ext = extFromMime(mime, "png");
        const shotPath = `requests/${requestId}/screenshot-${msgId}.${ext}`;
        const { error: upErr } = await admin.storage
          .from(BUCKET)
          .upload(shotPath, bytes, { contentType: mime, upsert: false });
        if (upErr) throw new Error(`فشل حفظ لقطة الشاشة: ${upErr.message}`);

        attachments.push({
          path: shotPath,
          name: String(body.screenshot.name || `screenshot-${msgId}.${ext}`),
          mime_type: mime,
          size: bytes.byteLength,
          kind: "screenshot",
        });
      }

      if (!text) {
        throw new Error("الرسالة فارغة. اكتب طلبك أو سجّل رسالة صوتية واضحة.");
      }
      return { text, audioPath, audioMime, audioSeconds, attachments, messageKind };
    }

    // ── 1) Create Request ──
    if (action === "create_request") {
      const requestId = crypto.randomUUID();
      const messageId = crypto.randomUUID();
      const media = await processMessageMedia(requestId, messageId);

      const ctx = body?.context && typeof body.context === "object" ? body.context : {};
      const title = String(body?.title || "").trim() || media.text.slice(0, 90);
      const nowIso = new Date().toISOString();
      const timeoutAt = computeTimeoutAt("queued");

      const { data: reqRow, error: reqErr } = await admin
        .from("dev_requests")
        .insert({
          id: requestId,
          title,
          created_by: user.id,
          created_by_name: member.display_name,
          created_by_role: member.role_key,
          status: "queued",
          stage_label: "تم استلام الطلب وجاري التوصيل للبوت",
          context_route: ctx.route ? String(ctx.route).slice(0, 300) : null,
          context_record_id: ctx.record_id ? String(ctx.record_id).slice(0, 120) : null,
          context_page_title: ctx.page_title ? String(ctx.page_title).slice(0, 200) : null,
          context_meta: ctx.meta && typeof ctx.meta === "object" ? ctx.meta : {},
          last_activity_at: nowIso,
          stage_started_at: nowIso,
          timeout_at: timeoutAt,
        })
        .select("*")
        .single();
      if (reqErr) return json({ error: reqErr.message }, 500);

      const { data: msgRow, error: msgErr } = await admin
        .from("dev_messages")
        .insert({
          id: messageId,
          request_id: requestId,
          sender_type: "member",
          sender_user_id: user.id,
          sender_name: member.display_name,
          sender_role: member.role_key,
          message_kind: media.messageKind,
          content: media.text,
          audio_path: media.audioPath,
          audio_mime: media.audioMime,
          audio_seconds: media.audioSeconds,
          attachments: media.attachments,
        })
        .select("*")
        .single();
      if (msgErr) return json({ error: msgErr.message }, 500);

      const eventId = buildWebhookEventId("request.created", requestId);
      const webhookPayload = {
        schema_version: "1.0",
        event_id: eventId,
        event_type: "request.created",
        environment: env,
        occurred_at: nowIso,
        request: {
          id: reqRow.id,
          request_number: reqRow.request_number,
          title: reqRow.title,
          status: reqRow.status,
          stage_label: reqRow.stage_label,
        },
        actor: {
          user_id: user.id,
          display_name: member.display_name,
          role: member.role_key,
          can_approve_rehearsal: member.can_approve_rehearsal,
          can_publish_prod: member.can_publish_prod,
        },
        message: {
          id: msgRow.id,
          kind: msgRow.message_kind,
          content: msgRow.content,
          audio_path: msgRow.audio_path,
          audio_seconds: msgRow.audio_seconds,
          attachments: msgRow.attachments,
        },
        context: {
          route: reqRow.context_route,
          record_id: reqRow.context_record_id,
          page_title: reqRow.context_page_title,
          meta: reqRow.context_meta,
        },
        proposal: null,
        approval: null,
      };

      const [{ data: outboxRow }] = await Promise.all([
        admin
          .from("dev_webhook_outbox")
          .insert({
            event_id: eventId,
            request_id: requestId,
            event_type: "request.created",
            payload: webhookPayload,
            status: "pending",
          })
          .select("*")
          .single(),
        admin.from("dev_audit_log").insert({
          request_id: requestId,
          event_type: "request.created",
          actor_type: "member",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          payload: {
            message_id: msgRow.id,
            message_kind: msgRow.message_kind,
            has_audio: Boolean(media.audioPath),
            attachments_count: media.attachments.length,
            context_route: reqRow.context_route,
          },
        }),
      ]);

      if (outboxRow) {
        runInBackground(deliverOutboxRow(admin, outboxRow).then(() => drainDueOutbox(admin, 3)));
      }

      return json({
        ok: true,
        request: reqRow,
        message: msgRow,
        outbox_event_id: eventId,
      });
    }

    // ── 2) Add Message (follow-up) ──
    if (action === "add_message") {
      const requestId = String(body?.request_id || "").trim();
      if (!requestId) return json({ error: "request_id مطلوب." }, 400);

      const { data: reqRow } = await admin
        .from("dev_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) return json({ error: "الطلب غير موجود." }, 404);

      const messageId = crypto.randomUUID();
      const media = await processMessageMedia(requestId, messageId);
      const nowIso = new Date().toISOString();

      const { data: msgRow, error: msgErr } = await admin
        .from("dev_messages")
        .insert({
          id: messageId,
          request_id: requestId,
          sender_type: "member",
          sender_user_id: user.id,
          sender_name: member.display_name,
          sender_role: member.role_key,
          message_kind: media.messageKind,
          content: media.text,
          audio_path: media.audioPath,
          audio_mime: media.audioMime,
          audio_seconds: media.audioSeconds,
          attachments: media.attachments,
        })
        .select("*")
        .single();
      if (msgErr) return json({ error: msgErr.message }, 500);

      const reopenStatuses = new Set(["timed_out", "failed", "archived"]);
      const nextStatus: DevRequestStatus = reopenStatuses.has(reqRow.status) ? "queued" : reqRow.status;
      const nextStage = reopenStatuses.has(reqRow.status)
        ? "تم استلام المتابعة وجاري إعادة التوصيل للبوت"
        : reqRow.stage_label;

      const { data: updatedReq } = await admin
        .from("dev_requests")
        .update({
          status: nextStatus,
          stage_label: nextStage,
          last_activity_at: nowIso,
          updated_at: nowIso,
          ...(reopenStatuses.has(reqRow.status)
            ? { stage_started_at: nowIso, timeout_at: computeTimeoutAt("queued") }
            : {}),
        })
        .eq("id", requestId)
        .select("*")
        .single();

      const eventId = buildWebhookEventId("message.created", messageId);
      const webhookPayload = {
        schema_version: "1.0",
        event_id: eventId,
        event_type: "message.created",
        environment: env,
        occurred_at: nowIso,
        request: {
          id: reqRow.id,
          request_number: reqRow.request_number,
          title: reqRow.title,
          status: nextStatus,
          stage_label: nextStage,
        },
        actor: {
          user_id: user.id,
          display_name: member.display_name,
          role: member.role_key,
          can_approve_rehearsal: member.can_approve_rehearsal,
          can_publish_prod: member.can_publish_prod,
        },
        message: {
          id: msgRow.id,
          kind: msgRow.message_kind,
          content: msgRow.content,
          audio_path: msgRow.audio_path,
          audio_seconds: msgRow.audio_seconds,
          attachments: msgRow.attachments,
        },
        context: {
          route: reqRow.context_route,
          record_id: reqRow.context_record_id,
          page_title: reqRow.context_page_title,
          meta: reqRow.context_meta,
        },
        proposal: null,
        approval: null,
      };

      const [{ data: outboxRow }] = await Promise.all([
        admin
          .from("dev_webhook_outbox")
          .insert({
            event_id: eventId,
            request_id: requestId,
            event_type: "message.created",
            payload: webhookPayload,
            status: "pending",
          })
          .select("*")
          .single(),
        admin.from("dev_audit_log").insert({
          request_id: requestId,
          event_type: "message.created",
          actor_type: "member",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          payload: { message_id: msgRow.id, message_kind: msgRow.message_kind, has_audio: Boolean(media.audioPath) },
        }),
      ]);

      if (outboxRow) {
        runInBackground(deliverOutboxRow(admin, outboxRow).then(() => drainDueOutbox(admin, 3)));
      }

      return json({
        ok: true,
        request: updatedReq || reqRow,
        message: msgRow,
        outbox_event_id: eventId,
      });
    }

    // ── 3) Approve Proposal (Rehearsal: all 3 members; Production: Amr ONLY) ──
    if (action === "approve") {
      const requestId = String(body?.request_id || "").trim();
      const proposalId = String(body?.proposal_id || "").trim();
      const proposalVersion = Number(body?.proposal_version);
      const scope = String(body?.scope || "rehearsal") as DevApprovalScope;
      const commitSha = body?.commit_sha ? String(body.commit_sha).trim() : null;
      const note = body?.note ? String(body.note).trim().slice(0, 1000) : null;

      if (!requestId || !proposalId || !Number.isFinite(proposalVersion)) {
        return json({ error: "بيانات المقترح غير مكتملة." }, 400);
      }
      if (scope !== "rehearsal" && scope !== "production") {
        return json({ error: "نطاق الموافقة غير صالح." }, 400);
      }

      const roleCheck = canApproveScope(member, scope);
      if (!roleCheck.ok) {
        return json({ error: roleCheck.error, code: roleCheck.code }, 403);
      }

      const [{ data: reqRow }, { data: propRow }] = await Promise.all([
        admin.from("dev_requests").select("*").eq("id", requestId).maybeSingle(),
        admin.from("dev_proposals").select("*").eq("id", proposalId).eq("request_id", requestId).maybeSingle(),
      ]);
      if (!reqRow) return json({ error: "الطلب غير موجود." }, 404);

      const bindCheck = validateApprovalBinding(propRow, {
        proposal_id: proposalId,
        proposal_version: proposalVersion,
        commit_sha: commitSha,
        scope,
        decision: "approved",
      });
      if (!bindCheck.ok) {
        return json({ error: bindCheck.error, code: bindCheck.code }, 409);
      }

      if (scope === "production") {
        const prodReady = validateProdPublishReady(propRow, { proposal_version: proposalVersion });
        if (!prodReady.ok) {
          return json({ error: prodReady.error, code: prodReady.code }, 409);
        }
      }

      const nowIso = new Date().toISOString();
      const { data: approvalRow, error: appErr } = await admin
        .from("dev_approvals")
        .insert({
          request_id: requestId,
          proposal_id: proposalId,
          proposal_version: proposalVersion,
          commit_sha: propRow.commit_sha || commitSha || null,
          scope,
          decision: "approved",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          note,
        })
        .select("*")
        .single();
      if (appErr) return json({ error: appErr.message }, 500);

      const nextPropStatus = scope === "production" ? "prod_approved" : "rehearsal_approved";
      const nextReqStatus: DevRequestStatus =
        scope === "production" ? "publishing_prod" : "building_rehearsal";
      const nextStage =
        scope === "production"
          ? `وافق ${member.display_name} على النشر للإنتاج (النسخة v${proposalVersion}) — جاري النشر`
          : `وافق ${member.display_name} على التجربة (النسخة v${proposalVersion}) — جاري التنفيذ على نسخة التجربة`;

      const [{ data: updatedProp }, { data: updatedReq }, { data: msgRow }] = await Promise.all([
        admin
          .from("dev_proposals")
          .update({ status: nextPropStatus, updated_at: nowIso })
          .eq("id", proposalId)
          .select("*")
          .single(),
        admin
          .from("dev_requests")
          .update({
            status: nextReqStatus,
            stage_label: nextStage,
            stage_started_at: nowIso,
            timeout_at: computeTimeoutAt(nextReqStatus),
            last_activity_at: nowIso,
            updated_at: nowIso,
          })
          .eq("id", requestId)
          .select("*")
          .single(),
        admin
          .from("dev_messages")
          .insert({
            request_id: requestId,
            sender_type: "member",
            sender_user_id: user.id,
            sender_name: member.display_name,
            sender_role: member.role_key,
            message_kind: "approval",
            proposal_id: proposalId,
            content:
              scope === "production"
                ? `تمت الموافقة على النشر للإنتاج للمقترح v${proposalVersion}${note ? ` — ${note}` : ""}`
                : `تمت الموافقة على التجربة على نسخة التجربة للمقترح v${proposalVersion}${note ? ` — ${note}` : ""}`,
            metadata: {
              scope,
              proposal_version: proposalVersion,
              commit_sha: propRow.commit_sha || commitSha || null,
            },
          })
          .select("*")
          .single(),
      ]);

      const eventType =
        scope === "production" ? "proposal.approved_prod" : "proposal.approved_rehearsal";
      const eventId = buildWebhookEventId(eventType, approvalRow.id);
      const webhookPayload = {
        schema_version: "1.0",
        event_id: eventId,
        event_type: eventType,
        environment: env,
        occurred_at: nowIso,
        request: {
          id: reqRow.id,
          request_number: reqRow.request_number,
          title: reqRow.title,
          status: nextReqStatus,
          stage_label: nextStage,
        },
        actor: {
          user_id: user.id,
          display_name: member.display_name,
          role: member.role_key,
          can_approve_rehearsal: member.can_approve_rehearsal,
          can_publish_prod: member.can_publish_prod,
        },
        message: msgRow ? { id: msgRow.id, kind: msgRow.message_kind, content: msgRow.content } : null,
        context: {
          route: reqRow.context_route,
          record_id: reqRow.context_record_id,
          page_title: reqRow.context_page_title,
          meta: reqRow.context_meta,
        },
        proposal: {
          id: propRow.id,
          version: propRow.version,
          title: propRow.title,
          commit_sha: propRow.commit_sha || commitSha || null,
          status: nextPropStatus,
        },
        approval: {
          id: approvalRow.id,
          scope,
          decision: "approved",
          proposal_id: proposalId,
          proposal_version: proposalVersion,
          commit_sha: approvalRow.commit_sha,
          note,
        },
      };

      const [{ data: outboxRow }] = await Promise.all([
        admin
          .from("dev_webhook_outbox")
          .insert({
            event_id: eventId,
            request_id: requestId,
            event_type: eventType,
            payload: webhookPayload,
            status: "pending",
          })
          .select("*")
          .single(),
        admin.from("dev_audit_log").insert({
          request_id: requestId,
          proposal_id: proposalId,
          event_type: eventType,
          actor_type: "member",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          payload: {
            approval_id: approvalRow.id,
            scope,
            proposal_version: proposalVersion,
            commit_sha: approvalRow.commit_sha,
            note,
          },
        }),
      ]);

      if (outboxRow) {
        runInBackground(deliverOutboxRow(admin, outboxRow));
      }

      return json({
        ok: true,
        approval: approvalRow,
        proposal: updatedProp,
        request: updatedReq,
        message: msgRow,
        outbox_event_id: eventId,
      });
    }

    // ── 4) Reject or Request Revision («عدّل» / «ارفض») ──
    if (action === "reject" || action === "request_revision") {
      const requestId = String(body?.request_id || "").trim();
      const proposalId = String(body?.proposal_id || "").trim();
      const proposalVersion = Number(body?.proposal_version);
      const note = body?.note ? String(body.note).trim().slice(0, 1000) : null;
      const isRevision = action === "request_revision" || body?.decision === "revision_requested";
      const decision = isRevision ? "revision_requested" : "rejected";

      if (!requestId || !proposalId || !Number.isFinite(proposalVersion)) {
        return json({ error: "بيانات المقترح غير مكتملة." }, 400);
      }

      const [{ data: reqRow }, { data: propRow }] = await Promise.all([
        admin.from("dev_requests").select("*").eq("id", requestId).maybeSingle(),
        admin.from("dev_proposals").select("*").eq("id", proposalId).eq("request_id", requestId).maybeSingle(),
      ]);
      if (!reqRow) return json({ error: "الطلب غير موجود." }, 404);

      const bindCheck = validateApprovalBinding(propRow, {
        proposal_id: proposalId,
        proposal_version: proposalVersion,
        commit_sha: body?.commit_sha ?? propRow?.commit_sha ?? null,
        scope: "rehearsal",
        decision,
      });
      if (!bindCheck.ok) {
        return json({ error: bindCheck.error, code: bindCheck.code }, 409);
      }

      const nowIso = new Date().toISOString();
      const { data: approvalRow, error: appErr } = await admin
        .from("dev_approvals")
        .insert({
          request_id: requestId,
          proposal_id: proposalId,
          proposal_version: proposalVersion,
          commit_sha: propRow.commit_sha || null,
          scope: "rehearsal",
          decision,
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          note,
        })
        .select("*")
        .single();
      if (appErr) return json({ error: appErr.message }, 500);

      const nextPropStatus = isRevision ? "revision_requested" : "rejected";
      const nextReqStatus: DevRequestStatus = isRevision ? "analyzing" : "rejected";
      const nextStage = isRevision
        ? `طلب ${member.display_name} تعديل المقترح v${proposalVersion} — جاري إعادة التحليل`
        : `رفض ${member.display_name} المقترح v${proposalVersion}`;

      const [{ data: updatedProp }, { data: updatedReq }, { data: msgRow }] = await Promise.all([
        admin
          .from("dev_proposals")
          .update({ status: nextPropStatus, updated_at: nowIso })
          .eq("id", proposalId)
          .select("*")
          .single(),
        admin
          .from("dev_requests")
          .update({
            status: nextReqStatus,
            stage_label: nextStage,
            stage_started_at: nowIso,
            timeout_at: computeTimeoutAt(nextReqStatus),
            last_activity_at: nowIso,
            updated_at: nowIso,
          })
          .eq("id", requestId)
          .select("*")
          .single(),
        admin
          .from("dev_messages")
          .insert({
            request_id: requestId,
            sender_type: "member",
            sender_user_id: user.id,
            sender_name: member.display_name,
            sender_role: member.role_key,
            message_kind: "rejection",
            proposal_id: proposalId,
            content: isRevision
              ? `طلب تعديل على المقترح v${proposalVersion}${note ? ` — ${note}` : ""}`
              : `تم رفض المقترح v${proposalVersion}${note ? ` — ${note}` : ""}`,
            metadata: { decision, proposal_version: proposalVersion },
          })
          .select("*")
          .single(),
      ]);

      const eventType = isRevision ? "proposal.revision_requested" : "proposal.rejected";
      const eventId = buildWebhookEventId(eventType, approvalRow.id);
      const webhookPayload = {
        schema_version: "1.0",
        event_id: eventId,
        event_type: eventType,
        environment: env,
        occurred_at: nowIso,
        request: {
          id: reqRow.id,
          request_number: reqRow.request_number,
          title: reqRow.title,
          status: nextReqStatus,
          stage_label: nextStage,
        },
        actor: {
          user_id: user.id,
          display_name: member.display_name,
          role: member.role_key,
          can_approve_rehearsal: member.can_approve_rehearsal,
          can_publish_prod: member.can_publish_prod,
        },
        message: msgRow ? { id: msgRow.id, kind: msgRow.message_kind, content: msgRow.content } : null,
        context: {
          route: reqRow.context_route,
          record_id: reqRow.context_record_id,
          page_title: reqRow.context_page_title,
          meta: reqRow.context_meta,
        },
        proposal: {
          id: propRow.id,
          version: propRow.version,
          title: propRow.title,
          commit_sha: propRow.commit_sha || null,
          status: nextPropStatus,
        },
        approval: {
          id: approvalRow.id,
          scope: "rehearsal",
          decision,
          proposal_id: proposalId,
          proposal_version: proposalVersion,
          note,
        },
      };

      const [{ data: outboxRow }] = await Promise.all([
        admin
          .from("dev_webhook_outbox")
          .insert({
            event_id: eventId,
            request_id: requestId,
            event_type: eventType,
            payload: webhookPayload,
            status: "pending",
          })
          .select("*")
          .single(),
        admin.from("dev_audit_log").insert({
          request_id: requestId,
          proposal_id: proposalId,
          event_type: eventType,
          actor_type: "member",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          payload: { approval_id: approvalRow.id, decision, proposal_version: proposalVersion, note },
        }),
      ]);

      if (outboxRow) {
        runInBackground(deliverOutboxRow(admin, outboxRow));
      }

      return json({
        ok: true,
        approval: approvalRow,
        proposal: updatedProp,
        request: updatedReq,
        message: msgRow,
        outbox_event_id: eventId,
      });
    }

    // ── 5) Cancel or Archive (status-only change; NEVER deletes!) ──
    if (action === "cancel" || action === "archive") {
      const requestId = String(body?.request_id || "").trim();
      const note = body?.note ? String(body.note).trim().slice(0, 500) : null;
      if (!requestId) return json({ error: "request_id مطلوب." }, 400);

      const { data: reqRow } = await admin
        .from("dev_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) return json({ error: "الطلب غير موجود." }, 404);

      const nowIso = new Date().toISOString();
      const isArchive = action === "archive";
      const nextStatus: DevRequestStatus = isArchive ? "archived" : "cancelled";
      const nextStage = isArchive
        ? `تمت أرشفة المحادثة بواسطة ${member.display_name} (محفوظة في السجل الدائم)`
        : `تم إلغاء الطلب بواسطة ${member.display_name} (محفوظ في السجل الدائم)`;

      const [{ data: updatedReq }, { data: msgRow }] = await Promise.all([
        admin
          .from("dev_requests")
          .update({
            status: nextStatus,
            stage_label: nextStage,
            timeout_at: null,
            ...(isArchive ? { archived_at: nowIso } : { cancelled_at: nowIso }),
            last_activity_at: nowIso,
            updated_at: nowIso,
          })
          .eq("id", requestId)
          .select("*")
          .single(),
        admin
          .from("dev_messages")
          .insert({
            request_id: requestId,
            sender_type: "member",
            sender_user_id: user.id,
            sender_name: member.display_name,
            sender_role: member.role_key,
            message_kind: isArchive ? "archive" : "cancellation",
            content: isArchive
              ? `تمت أرشفة المحادثة${note ? ` — ${note}` : ""}`
              : `تم إلغاء الطلب${note ? ` — ${note}` : ""}`,
          })
          .select("*")
          .single(),
      ]);

      const eventType = isArchive ? "request.archived" : "request.cancelled";
      const eventId = buildWebhookEventId(eventType, msgRow?.id || crypto.randomUUID());

      const [{ data: outboxRow }] = await Promise.all([
        admin
          .from("dev_webhook_outbox")
          .insert({
            event_id: eventId,
            request_id: requestId,
            event_type: eventType,
            payload: {
              schema_version: "1.0",
              event_id: eventId,
              event_type: eventType,
              environment: env,
              occurred_at: nowIso,
              request: {
                id: reqRow.id,
                request_number: reqRow.request_number,
                title: reqRow.title,
                status: nextStatus,
                stage_label: nextStage,
              },
              actor: {
                user_id: user.id,
                display_name: member.display_name,
                role: member.role_key,
              },
              message: msgRow ? { id: msgRow.id, kind: msgRow.message_kind, content: msgRow.content } : null,
              context: {
                route: reqRow.context_route,
                record_id: reqRow.context_record_id,
                page_title: reqRow.context_page_title,
                meta: reqRow.context_meta,
              },
              proposal: null,
              approval: null,
            },
            status: "pending",
          })
          .select("*")
          .single(),
        admin.from("dev_audit_log").insert({
          request_id: requestId,
          event_type: eventType,
          actor_type: "member",
          actor_user_id: user.id,
          actor_name: member.display_name,
          actor_role: member.role_key,
          payload: { note },
        }),
      ]);

      if (outboxRow && !isArchive) {
        runInBackground(deliverOutboxRow(admin, outboxRow));
      }

      return json({
        ok: true,
        request: updatedReq,
        message: msgRow,
        outbox_event_id: eventId,
      });
    }

    return json({ error: `إجراء غير معروف: ${action}`, code: "unknown_action" }, 400);
  } catch (err) {
    console.error("dev-assistant error:", err);
    return json({ error: (err as Error)?.message || "حدث خطأ غير متوقع." }, 500);
  }
});
