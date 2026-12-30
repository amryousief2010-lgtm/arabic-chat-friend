import { describe, expect, it } from "vitest";
import {
  buildWebhookEventId,
  canApproveScope,
  computeOutboxNextState,
  computeTimeoutAt,
  OUTBOX_BACKOFF_SECONDS,
  prepareSpeechText,
  signWebhookPayload,
  splitSpeechChunks,
  validateApprovalBinding,
  validateMemberAccess,
  validateProdPublishReady,
  proposalReadyForProdPublish,
  verifyWebhookSignature,
  type DevMemberRecord,
} from "../../../../supabase/functions/_shared/dev-assistant-core.ts";
import {
  buildDevCsvContent,
  buildDevExportRows,
  extractPageContext,
  filterDevHistory,
  type DevMessage,
  type DevProposal,
  type DevRequest,
} from "../devAssistantTypes";

const AMR: DevMemberRecord = {
  user_id: "7bda161e-9622-49f0-925f-5d613a6fb6c1",
  role_key: "general_manager",
  display_name: "عمرو يوسف",
  can_approve_rehearsal: true,
  can_publish_prod: true,
  is_active: true,
};

const AHMED: DevMemberRecord = {
  user_id: "e0565e51-ee39-4adf-8b36-f7255d7ac2a4",
  role_key: "executive_manager",
  display_name: "أحمد الجمل",
  can_approve_rehearsal: true,
  can_publish_prod: false,
  is_active: true,
};

const ALAA: DevMemberRecord = {
  user_id: "77b71c5f-cfa8-42bc-85de-ae536a3ec1c1",
  role_key: "sales_manager",
  display_name: "م. آلاء حامد",
  can_approve_rehearsal: true,
  can_publish_prod: false,
  is_active: true,
};

describe("Dev Assistant Roles & Approvals", () => {
  it("gates access by BOTH member table and active user_roles", () => {
    expect(validateMemberAccess(AMR, ["general_manager"]).ok).toBe(true);
    expect(validateMemberAccess(AHMED, ["executive_manager"]).ok).toBe(true);
    expect(validateMemberAccess(ALAA, ["sales_manager"]).ok).toBe(true);

    // Non-member rejected even with sales_manager role (e.g. rehearsal test account)
    expect(validateMemberAccess(null, ["sales_manager"]).ok).toBe(false);
    // Inactive member rejected
    expect(validateMemberAccess({ ...ALAA, is_active: false }, ["sales_manager"]).ok).toBe(false);
    // Member whose active role was revoked in user_roles is rejected
    expect(validateMemberAccess(AHMED, ["sales_moderator"]).ok).toBe(false);
  });

  it("allows Amr, Ahmed, and Alaa to approve rehearsal, but ONLY Amr to publish to production", () => {
    expect(canApproveScope(AMR, "rehearsal").ok).toBe(true);
    expect(canApproveScope(AHMED, "rehearsal").ok).toBe(true);
    expect(canApproveScope(ALAA, "rehearsal").ok).toBe(true);

    expect(canApproveScope(AMR, "production").ok).toBe(true);
    const ahmedProd = canApproveScope(AHMED, "production");
    expect(ahmedProd.ok).toBe(false);
    if ("code" in ahmedProd) expect(ahmedProd.code).toBe("prod_publish_gm_only");

    const alaaProd = canApproveScope(ALAA, "production");
    expect(alaaProd.ok).toBe(false);
    if ("code" in alaaProd) expect(alaaProd.code).toBe("prod_publish_gm_only");
  });

  it("binds approvals strictly to proposal_id + proposal_version + commit_sha", () => {
    const proposal = {
      id: "prop-1",
      request_id: "req-1",
      version: 2,
      commit_sha: "abc12345",
      status: "rehearsal_deployed",
    };

    expect(
      validateApprovalBinding(proposal, {
        proposal_id: "prop-1",
        proposal_version: 2,
        commit_sha: "abc12345",
        scope: "production",
        decision: "approved",
      }).ok,
    ).toBe(true);

    const staleVer = validateApprovalBinding(proposal, {
      proposal_id: "prop-1",
      proposal_version: 1,
      commit_sha: "abc12345",
      scope: "production",
      decision: "approved",
    });
    expect(staleVer.ok).toBe(false);
    if ("code" in staleVer) expect(staleVer.code).toBe("proposal_version_mismatch");

    const wrongSha = validateApprovalBinding(proposal, {
      proposal_id: "prop-1",
      proposal_version: 2,
      commit_sha: "deadbeef",
      scope: "production",
      decision: "approved",
    });
    expect(wrongSha.ok).toBe(false);
    if ("code" in wrongSha) expect(wrongSha.code).toBe("commit_sha_mismatch");

    const superseded = validateApprovalBinding(
      { ...proposal, status: "superseded" },
      { proposal_id: "prop-1", proposal_version: 2, commit_sha: "abc12345", scope: "rehearsal", decision: "approved" },
    );
    expect(superseded.ok).toBe(false);
    if ("code" in superseded) expect(superseded.code).toBe("proposal_closed");
  });

  it("rejects production publish until the current proposal has commit_sha and rehearsal_url", () => {
    const ready = {
      id: "prop-1",
      request_id: "req-1",
      version: 2,
      commit_sha: "abc12345",
      rehearsal_url: "https://rehearsal.coceg.net",
      status: "rehearsal_deployed",
    };

    expect(proposalReadyForProdPublish(ready)).toBe(true);
    expect(validateProdPublishReady(ready, { proposal_version: 2 }).ok).toBe(true);

    const missingSha = validateProdPublishReady(
      { ...ready, commit_sha: null },
      { proposal_version: 2 },
    );
    expect(missingSha.ok).toBe(false);
    if ("code" in missingSha) expect(missingSha.code).toBe("prod_publish_requires_rehearsal");

    const missingUrl = validateProdPublishReady(
      { ...ready, rehearsal_url: "  " },
      { proposal_version: 2 },
    );
    expect(missingUrl.ok).toBe(false);
    if ("code" in missingUrl) expect(missingUrl.code).toBe("prod_publish_requires_rehearsal");

    const staleVersion = validateProdPublishReady(ready, { proposal_version: 1 });
    expect(staleVersion.ok).toBe(false);
    if ("code" in staleVersion) expect(staleVersion.code).toBe("proposal_version_mismatch");
  });
});

describe("Webhook HMAC-SHA256 Signature (X-COCEG-Signature)", () => {
  const secret = "test-webhook-secret-coceg-93";
  const body = JSON.stringify({ event_id: "coceg-dev:request.created:123", hello: "world" });

  it("signs as t=<unix>,v1=<hex> and verifies valid payload", async () => {
    const t = 1798500000;
    const signed = await signWebhookPayload(secret, body, t);
    expect(signed.header).toMatch(/^t=1798500000,v1=[0-9a-f]{64}$/);

    const ok = await verifyWebhookSignature(secret, body, signed.header, { nowSec: t + 10 });
    expect(ok.ok).toBe(true);
    expect(ok.timestamp).toBe(t);
  });

  it("rejects tampered body, wrong secret, and stale timestamps", async () => {
    const t = 1798500000;
    const signed = await signWebhookPayload(secret, body, t);

    expect((await verifyWebhookSignature(secret, body + " ", signed.header, { nowSec: t })).ok).toBe(false);
    expect((await verifyWebhookSignature("wrong-secret", body, signed.header, { nowSec: t })).ok).toBe(false);
    expect((await verifyWebhookSignature(secret, body, signed.header, { nowSec: t + 400 })).reason).toBe(
      "timestamp_out_of_window",
    );
  });
});

describe("Outbox Dedup, Exponential Backoff & Stage Timeouts", () => {
  it("generates deterministic dedup event IDs", () => {
    expect(buildWebhookEventId("request.created", "abc")).toBe("coceg-dev:request.created:abc");
  });

  it("applies backoff on failure and transitions to dead_letter after maxAttempts", () => {
    const t0 = 1_798_500_000_000;
    const fail1 = computeOutboxNextState({
      attempts: 0,
      maxAttempts: 3,
      ok: false,
      httpStatus: 503,
      errorText: "upstream down",
      nowMs: t0,
    });
    expect(fail1.status).toBe("failed");
    expect(fail1.attempts).toBe(1);
    expect(Date.parse(fail1.next_attempt_at)).toBe(t0 + OUTBOX_BACKOFF_SECONDS[0] * 1000);

    const fail3 = computeOutboxNextState({
      attempts: 2,
      maxAttempts: 3,
      ok: false,
      httpStatus: 500,
      errorText: "still failing",
      nowMs: t0,
    });
    expect(fail3.status).toBe("dead_letter");
    expect(fail3.attempts).toBe(3);

    const delivered = computeOutboxNextState({
      attempts: 1,
      maxAttempts: 3,
      ok: true,
      httpStatus: 200,
      nowMs: t0,
    });
    expect(delivered.status).toBe("delivered");
    expect(delivered.delivered_at).toBeTruthy();
  });

  it("computes timeouts for active stages and null for terminal stages", () => {
    expect(computeTimeoutAt("queued", 1000)).toBeTruthy();
    expect(computeTimeoutAt("analyzing", 1000)).toBeTruthy();
    expect(computeTimeoutAt("published", 1000)).toBeNull();
    expect(computeTimeoutAt("archived", 1000)).toBeNull();
  });
});

describe("Full Voice Arabic TTS Prep & Zero-Truncation Chunking", () => {
  it("converts numbers to natural Egyptian Arabic speech using ar-speech-numbers and strips markdown", () => {
    const out = prepareSpeechText("**إجمالي المبيعات** وصل 284,330 جنيه بنسبة 4.3% في 2026-12-29.");
    expect(out).not.toContain("**");
    expect(out).toContain("ميتين وأربعة وتمانين ألف وتلتمية وتلاتين");
    expect(out).toContain("أربعة فاصلة تلاتة في المية");
  });

  it("chunks long replies at sentence boundaries with ZERO truncation", () => {
    const sentences = Array.from(
      { length: 14 },
      (_, i) => `الخطوة رقم ${i + 1}: مراجعة حسابات القسم ومطابقة الإجمالي بالكامل قبل النشر على الإنتاج.`,
    );
    const full = sentences.join(" ");
    const chunks = splitSpeechChunks(full, 220);

    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(220);
    }
    // Rejoining preserves 100% of the text without dropping a single word
    expect(chunks.join(" ")).toBe(full);
  });
});

describe("Permanent History Search, Filtering, Context & Export", () => {
  const reqs: DevRequest[] = [
    {
      id: "r1",
      request_number: 1,
      title: "تعديل تقرير التارجت",
      created_by: AMR.user_id,
      created_by_name: "عمرو يوسف",
      created_by_role: "general_manager",
      status: "published",
      stage_label: "تم النشر",
      current_proposal_id: null,
      context_route: "/targets",
      context_record_id: null,
      context_page_title: "التارجت",
      context_meta: {},
      last_activity_at: "2026-12-28T10:00:00Z",
      stage_started_at: "2026-12-28T10:00:00Z",
      timeout_at: null,
      archived_at: null,
      cancelled_at: null,
      created_at: "2026-12-28T09:00:00Z",
      updated_at: "2026-12-28T10:00:00Z",
    },
    {
      id: "r2",
      request_number: 2,
      title: "تسريع صفحة الأوردرات",
      created_by: ALAA.user_id,
      created_by_name: "م. آلاء حامد",
      created_by_role: "sales_manager",
      status: "archived",
      stage_label: "مؤرشف",
      current_proposal_id: null,
      context_route: "/orders",
      context_record_id: "ORD-99",
      context_page_title: "الطلبات",
      context_meta: {},
      last_activity_at: "2026-12-29T12:00:00Z",
      stage_started_at: "2026-12-29T12:00:00Z",
      timeout_at: null,
      archived_at: "2026-12-29T12:00:00Z",
      cancelled_at: null,
      created_at: "2026-12-29T11:00:00Z",
      updated_at: "2026-12-29T12:00:00Z",
    },
  ];

  const msgs: Record<string, DevMessage[]> = {
    r1: [
      {
        id: "m1",
        request_id: "r1",
        sender_type: "member",
        sender_user_id: AMR.user_id,
        sender_name: "عمرو يوسف",
        sender_role: "general_manager",
        message_kind: "voice",
        content: "عايزين نضيف عمود البونص المرحّل في التارجت",
        speech_text: null,
        audio_path: "requests/r1/voice-m1.webm",
        audio_mime: "audio/webm",
        audio_seconds: 8,
        attachments: [{ path: "requests/r1/voice-m1.webm", name: "voice-m1.webm", mime_type: "audio/webm", kind: "audio" }],
        proposal_id: null,
        metadata: {},
        created_at: "2026-12-28T09:00:00Z",
      },
    ],
    r2: [],
  };

  const props: Record<string, DevProposal[]> = {};

  it("filters permanent history by text (including voice transcripts), person, status, and date range", () => {
    expect(filterDevHistory(reqs, msgs, props, { searchText: "المرحّل" }).map((r) => r.id)).toEqual(["r1"]);
    expect(filterDevHistory(reqs, msgs, props, { personUserId: ALAA.user_id }).map((r) => r.id)).toEqual(["r2"]);
    expect(filterDevHistory(reqs, msgs, props, { status: "archived" }).map((r) => r.id)).toEqual(["r2"]);
    expect(filterDevHistory(reqs, msgs, props, { fromDate: "2026-12-29" }).map((r) => r.id)).toEqual(["r2"]);
  });

  it("exports thread/history rows with UTF-8 BOM CSV keeping voice transcript and audio_path", () => {
    const rows = buildDevExportRows(reqs, msgs);
    expect(rows).toHaveLength(2);
    expect(rows[0]["مسار التسجيل الصوتي"]).toBe("requests/r1/voice-m1.webm");
    const csv = buildDevCsvContent(rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("عايزين نضيف عمود البونص المرحّل في التارجت");
    expect(csv).toContain("requests/r1/voice-m1.webm");
  });

  it("extracts route and record_id automatically from current page URL", () => {
    expect(extractPageContext("/orders/ORD-20261229-101", "", "تفاصيل الطلب")).toMatchObject({
      route: "/orders/ORD-20261229-101",
      record_id: "ORD-20261229-101",
      page_title: "تفاصيل الطلب",
    });
  });
});
