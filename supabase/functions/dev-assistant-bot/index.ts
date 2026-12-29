import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  computeOutboxNextState,
  computeTimeoutAt,
  prepareSpeechText,
  signWebhookPayload,
  timingSafeEqualHex,
  verifyWebhookSignature,
  type DevRequestStatus,
} from "../_shared/dev-assistant-core.ts";
import { getDevAssistantSecret } from "../_shared/dev-assistant-secrets.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-coceg-bot-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// deno-lint-ignore no-explicit-any
async function verifyBotAuth(req: Request, rawBody: string, admin: any): Promise<{ ok: boolean; reason?: string }> {
  const secret = await getDevAssistantSecret("dev_assistant_bot_secret", { admin });
  if (!secret) {
    return { ok: false, reason: "DEV_ASSISTANT_BOT_SECRET is not configured" };
  }

  const sigHeader = req.headers.get("X-COCEG-Bot-Signature");
  if (sigHeader) {
    return await verifyWebhookSignature(secret, rawBody, sigHeader);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!bearer) return { ok: false, reason: "missing_credentials" };

  // Constant-time string comparison via SHA-256 hex digest
  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(bearer)),
    crypto.subtle.digest("SHA-256", enc.encode(secret)),
  ]);
  const toHex = (b: ArrayBuffer) =>
    Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
  if (!timingSafeEqualHex(toHex(aBuf), toHex(bBuf))) {
    return { ok: false, reason: "invalid_bearer_secret" };
  }
  return { ok: true };
}

// deno-lint-ignore no-explicit-any
async function deliverOutboxRow(admin: any, row: any) {
  const webhookUrl = await getDevAssistantSecret("dev_assistant_webhook_url", { admin });
  const webhookSecret = await getDevAssistantSecret("dev_assistant_webhook_secret", { admin });
  if (!webhookUrl) return { delivered: false, reason: "webhook_url_unset" };

  const rawBody = JSON.stringify(row.payload);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-COCEG-Event-Id": row.event_id,
    "X-COCEG-Event-Type": row.event_type,
  };
  if (webhookSecret) {
    headers["X-COCEG-Signature"] = (await signWebhookPayload(webhookSecret, rawBody)).header;
  }

  try {
    const resp = await fetch(webhookUrl, { method: "POST", headers, body: rawBody });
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const rawBody = await req.text();
  const auth = await verifyBotAuth(req, rawBody, admin);
  if (!auth.ok) {
    return json({ error: "Unauthorized bot request", reason: auth.reason }, 401);
  }

  let body: any = {};
  try {
    body = JSON.parse(rawBody || "{}");
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }


  const action = String(body?.action || "");
  const nowIso = new Date().toISOString();

  // ── 1) Post bot reply (and optional status/stage update) ──
  if (action === "post_reply") {
    const requestId = String(body?.request_id || "").trim();
    const content = String(body?.content || "").trim();
    if (!requestId || !content) return json({ error: "request_id and content are required" }, 400);

    const speechText = body?.speech_text ? String(body.speech_text) : prepareSpeechText(content);
    const { data: msgRow, error: msgErr } = await admin
      .from("dev_messages")
      .insert({
        request_id: requestId,
        sender_type: "bot",
        sender_name: String(body?.sender_name || "مساعد التطوير"),
        message_kind: String(body?.message_kind || "text"),
        content,
        speech_text: speechText,
        proposal_id: body?.proposal_id || null,
        metadata: body?.metadata && typeof body.metadata === "object" ? body.metadata : {},
      })
      .select("*")
      .single();
    if (msgErr) return json({ error: msgErr.message }, 500);

    const reqPatch: Record<string, unknown> = {
      last_activity_at: nowIso,
      updated_at: nowIso,
    };
    if (body?.status) {
      reqPatch.status = String(body.status);
      reqPatch.stage_started_at = nowIso;
      reqPatch.timeout_at = computeTimeoutAt(String(body.status) as DevRequestStatus);
    }
    if (body?.stage_label) {
      reqPatch.stage_label = String(body.stage_label);
    }

    const { data: updatedReq } = await admin
      .from("dev_requests")
      .update(reqPatch)
      .eq("id", requestId)
      .select("*")
      .single();

    await admin.from("dev_audit_log").insert({
      request_id: requestId,
      proposal_id: body?.proposal_id || null,
      event_type: "bot.reply_posted",
      actor_type: "bot",
      actor_name: "Grok Bot",
      payload: { message_id: msgRow.id, status: body?.status || null, stage_label: body?.stage_label || null },
    });

    return json({ ok: true, message: msgRow, request: updatedReq });
  }

  // ── 2) Update stage (live progress indicator + optional spoken stage message) ──
  if (action === "update_stage") {
    const requestId = String(body?.request_id || "").trim();
    const status = String(body?.status || "").trim() as DevRequestStatus;
    const stageLabel = String(body?.stage_label || "").trim();
    if (!requestId || !status || !stageLabel) {
      return json({ error: "request_id, status, and stage_label are required" }, 400);
    }

    const { data: updatedReq, error: reqErr } = await admin
      .from("dev_requests")
      .update({
        status,
        stage_label: stageLabel,
        stage_started_at: nowIso,
        timeout_at: computeTimeoutAt(status),
        last_activity_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", requestId)
      .select("*")
      .single();
    if (reqErr) return json({ error: reqErr.message }, 500);

    let msgRow = null;
    if (body?.post_message !== false) {
      const { data } = await admin
        .from("dev_messages")
        .insert({
          request_id: requestId,
          sender_type: "bot",
          sender_name: "مساعد التطوير",
          message_kind: "stage",
          content: stageLabel,
          speech_text: prepareSpeechText(stageLabel),
          metadata: { status },
        })
        .select("*")
        .single();
      msgRow = data;
    }

    await admin.from("dev_audit_log").insert({
      request_id: requestId,
      event_type: "bot.stage_updated",
      actor_type: "bot",
      actor_name: "Grok Bot",
      payload: { status, stage_label: stageLabel },
    });

    return json({ ok: true, request: updatedReq, message: msgRow });
  }

  // ── 3) Create versioned proposal ──
  if (action === "create_proposal") {
    const requestId = String(body?.request_id || "").trim();
    const title = String(body?.title || "").trim();
    const summary = String(body?.summary || "").trim();
    const planMarkdown = String(body?.plan_markdown || summary).trim();
    if (!requestId || !title || !summary) {
      return json({ error: "request_id, title, and summary are required" }, 400);
    }

    const { data: latest } = await admin
      .from("dev_proposals")
      .select("version")
      .eq("request_id", requestId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latest?.version ?? 0) + 1;

    await admin
      .from("dev_proposals")
      .update({ status: "superseded", updated_at: nowIso })
      .eq("request_id", requestId)
      .in("status", ["proposed", "revision_requested"]);

    const propStatus = String(body?.proposal_status || "proposed");
    const { data: propRow, error: propErr } = await admin
      .from("dev_proposals")
      .insert({
        request_id: requestId,
        version: nextVersion,
        title,
        summary,
        plan_markdown: planMarkdown,
        risk_notes: body?.risk_notes ? String(body.risk_notes) : null,
        impact_summary: body?.impact_summary ? String(body.impact_summary) : null,
        rehearsal_url: body?.rehearsal_url ? String(body.rehearsal_url) : null,
        commit_sha: body?.commit_sha ? String(body.commit_sha) : null,
        pr_url: body?.pr_url ? String(body.pr_url) : null,
        status: propStatus,
      })
      .select("*")
      .single();
    if (propErr) return json({ error: propErr.message }, 500);

    const reqStatus: DevRequestStatus = (body?.request_status || "awaiting_rehearsal_approval") as DevRequestStatus;
    const stageLabel =
      String(body?.stage_label || "") ||
      `جاهز المقترح رقم v${nextVersion} للمراجعة والموافقة`;

    const [{ data: updatedReq }, { data: msgRow }] = await Promise.all([
      admin
        .from("dev_requests")
        .update({
          current_proposal_id: propRow.id,
          status: reqStatus,
          stage_label: stageLabel,
          stage_started_at: nowIso,
          timeout_at: computeTimeoutAt(reqStatus),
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
          sender_type: "bot",
          sender_name: "مساعد التطوير",
          message_kind: "proposal",
          proposal_id: propRow.id,
          content: `المقترح v${nextVersion}: ${title}\n${summary}`,
          speech_text: prepareSpeechText(`المقترح رقم ${nextVersion}: ${title}. ${summary}`),
          metadata: { version: nextVersion, commit_sha: propRow.commit_sha },
        })
        .select("*")
        .single(),
    ]);

    await admin.from("dev_audit_log").insert({
      request_id: requestId,
      proposal_id: propRow.id,
      event_type: "bot.proposal_created",
      actor_type: "bot",
      actor_name: "Grok Bot",
      payload: { version: nextVersion, title, commit_sha: propRow.commit_sha },
    });

    return json({ ok: true, proposal: propRow, request: updatedReq, message: msgRow });
  }

  // ── 4) Update proposal (e.g., attach rehearsal_url, commit_sha, mark rehearsal_deployed / prod_deployed) ──
  if (action === "update_proposal") {
    const proposalId = String(body?.proposal_id || "").trim();
    if (!proposalId) return json({ error: "proposal_id is required" }, 400);

    const patch: Record<string, unknown> = { updated_at: nowIso };
    for (const k of ["rehearsal_url", "commit_sha", "pr_url", "status", "risk_notes", "impact_summary"]) {
      if (body?.[k] !== undefined) patch[k] = body[k];
    }

    const { data: propRow, error: propErr } = await admin
      .from("dev_proposals")
      .update(patch)
      .eq("id", proposalId)
      .select("*")
      .single();
    if (propErr) return json({ error: propErr.message }, 500);

    let updatedReq = null;
    if (body?.request_status || body?.stage_label) {
      const reqPatch: Record<string, unknown> = { last_activity_at: nowIso, updated_at: nowIso };
      if (body?.request_status) {
        reqPatch.status = String(body.request_status);
        reqPatch.stage_started_at = nowIso;
        reqPatch.timeout_at = computeTimeoutAt(String(body.request_status) as DevRequestStatus);
      }
      if (body?.stage_label) reqPatch.stage_label = String(body.stage_label);
      const { data } = await admin
        .from("dev_requests")
        .update(reqPatch)
        .eq("id", propRow.request_id)
        .select("*")
        .single();
      updatedReq = data;
    }

    await admin.from("dev_audit_log").insert({
      request_id: propRow.request_id,
      proposal_id: propRow.id,
      event_type: "bot.proposal_updated",
      actor_type: "bot",
      actor_name: "Grok Bot",
      payload: patch,
    });

    return json({ ok: true, proposal: propRow, request: updatedReq });
  }

  // ── 5) Retry due outbox rows (for cron or manual trigger) ──
  if (action === "retry_outbox") {
    const { data: rows } = await admin
      .from("dev_webhook_outbox")
      .select("*")
      .in("status", ["pending", "failed"])
      .lte("next_attempt_at", nowIso)
      .order("next_attempt_at", { ascending: true })
      .limit(Number(body?.limit) || 10);

    const results = [];
    for (const row of rows || []) {
      results.push({ id: row.id, ...(await deliverOutboxRow(admin, row)) });
    }
    return json({ ok: true, retried: results.length, results });
  }

  return json({ error: `Unknown action: ${action}` }, 400);
});
