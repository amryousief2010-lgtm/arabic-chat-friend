import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DevAssistantPanel from "../DevAssistantPanel";
import type { DevMemberRecord } from "@/lib/devAssistant/devAssistantTypes";

const mockDevState = {
  members: [
    { user_id: "amr-id", role_key: "general_manager", display_name: "عمرو يوسف", can_approve_rehearsal: true, can_publish_prod: true, is_active: true },
    { user_id: "ahmed-id", role_key: "executive_manager", display_name: "أحمد الجمل", can_approve_rehearsal: true, can_publish_prod: false, is_active: true },
    { user_id: "alaa-id", role_key: "sales_manager", display_name: "م. آلاء حامد", can_approve_rehearsal: true, can_publish_prod: false, is_active: true },
  ],
  settings: { id: 1, is_paused: false, paused_reason: null, paused_by: null, paused_at: null, updated_at: "2026-12-29T00:00:00Z" },
  requests: [
    {
      id: "req-1",
      request_number: 101,
      title: "إضافة فلتر جديد للأوردرات",
      created_by: "alaa-id",
      created_by_name: "م. آلاء حامد",
      created_by_role: "sales_manager",
      status: "ready_for_rehearsal_review",
      stage_label: "جاهز للمعاينة على نسخة التجربة",
      current_proposal_id: "prop-1",
      context_route: "/orders",
      context_record_id: null,
      context_page_title: "الطلبات",
      context_meta: {},
      last_activity_at: "2026-12-29T01:00:00Z",
      stage_started_at: "2026-12-29T01:00:00Z",
      timeout_at: null,
      archived_at: null,
      cancelled_at: null,
      created_at: "2026-12-29T01:00:00Z",
      updated_at: "2026-12-29T01:00:00Z",
    },
  ],
  messages: [
    {
      id: "msg-voice-1",
      request_id: "req-1",
      sender_type: "member",
      sender_user_id: "alaa-id",
      sender_name: "م. آلاء حامد",
      sender_role: "sales_manager",
      message_kind: "voice",
      content: "عايزين فلتر حسب المحافظة",
      speech_text: null,
      audio_path: "requests/req-1/voice-1.webm",
      audio_mime: "audio/webm",
      audio_seconds: 5,
      attachments: [],
      proposal_id: null,
      metadata: {},
      created_at: "2026-12-29T01:00:00Z",
    },
    {
      id: "msg-bot-1",
      request_id: "req-1",
      sender_type: "bot",
      sender_user_id: null,
      sender_name: "مساعد التطوير",
      sender_role: null,
      message_kind: "text",
      content: "تم تجهيز التعديل على نسخة التجربة.",
      speech_text: "تم تجهيز التعديل على نسخة التجربة.",
      audio_path: null,
      audio_mime: null,
      audio_seconds: null,
      attachments: [],
      proposal_id: "prop-1",
      metadata: {},
      created_at: "2026-12-29T01:02:00Z",
    },
  ],
  proposals: [
    {
      id: "prop-1",
      request_id: "req-1",
      version: 1,
      title: "فلتر المحافظات",
      summary: "إضافة قائمة اختيار للمحافظات في صفحة الطلبات",
      plan_markdown: "تعديل Orders.tsx",
      risk_notes: null,
      impact_summary: null,
      rehearsal_url: "https://rehearsal.coceg.net",
      commit_sha: "a1b2c3d4",
      pr_url: null,
      status: "rehearsal_deployed",
      created_by_bot: true,
      created_at: "2026-12-29T01:02:00Z",
      updated_at: "2026-12-29T01:02:00Z",
    },
  ],
  approvals: [],
  messagesByRequest: {} as Record<string, any[]>,
  proposalsByRequest: {} as Record<string, any[]>,
  approvalsByProposal: {} as Record<string, any[]>,
  selectedRequestId: "req-1",
  setSelectedRequestId: vi.fn(),
  loading: false,
  busy: false,
  error: null,
  setError: vi.fn(),
  autoPlay: true,
  setAutoPlay: vi.fn(),
  handsFree: false,
  setHandsFree: vi.fn(),
  speakingMessageId: null,
  speakingProgress: null,
  speakMessage: vi.fn(),
  stopSpeaking: vi.fn(),
  playingSavedAudioId: null,
  playSavedVoiceMessage: vi.fn(),
  recording: false,
  recordingSeconds: 0,
  startRecording: vi.fn(),
  stopRecordingAndSend: vi.fn(),
  cancelRecording: vi.fn(),
  capturingShot: false,
  pendingScreenshot: null,
  setPendingScreenshot: vi.fn(),
  captureScreenshot: vi.fn(),
  createRequest: vi.fn(),
  addMessage: vi.fn(),
  approveProposal: vi.fn(),
  rejectOrReviseProposal: vi.fn(),
  cancelOrArchiveRequest: vi.fn(),
  togglePause: vi.fn(),
  getSignedUrl: vi.fn(),
  reload: vi.fn(),
};

vi.mock("@/hooks/useDevAssistant", () => ({
  useDevAssistant: () => ({
    ...mockDevState,
    messagesByRequest: { "req-1": mockDevState.messages },
    proposalsByRequest: { "req-1": mockDevState.proposals },
    approvalsByProposal: {},
  }),
}));

describe("DevAssistantPanel RBAC, Voice & Permanent History UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows «انشر» and global pause switch ONLY for Amr (general_manager)", () => {
    const amr: DevMemberRecord = mockDevState.members[0];
    render(
      <MemoryRouter>
        <DevAssistantPanel member={amr} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("dev-publish-prod-v1")).toBeEnabled();
    expect(screen.getByTestId("dev-approve-rehearsal-v1")).toBeInTheDocument();
    expect(screen.getByTestId("dev-pause-toggle")).toBeInTheDocument();
    // Auto-play ON by default, hands-free toggle, replay button, and saved voice audio playback
    expect(screen.getByTestId("dev-autoplay-toggle")).toHaveTextContent("نطق تلقائي");
    expect(screen.getByTestId("dev-handsfree-toggle")).toBeInTheDocument();
    expect(screen.getByTestId("dev-replay-msg-bot-1")).toBeInTheDocument();
    expect(screen.getByTestId("dev-play-audio-msg-voice-1")).toBeInTheDocument();
    // No delete button anywhere — only archive/cancel status buttons
    expect(screen.queryByText(/حذف/)).toBeNull();
    expect(screen.getByTestId("dev-archive-btn")).toBeInTheDocument();
    expect(screen.getByTestId("dev-cancel-btn")).toBeInTheDocument();
  });

  it("disables «انشر» with an Arabic hint until the proposal has commit_sha and rehearsal_url", () => {
    const amr: DevMemberRecord = mockDevState.members[0];
    const original = { ...mockDevState.proposals[0] };
    mockDevState.proposals[0] = { ...original, commit_sha: null, rehearsal_url: null };

    try {
      render(
        <MemoryRouter>
          <DevAssistantPanel member={amr} />
        </MemoryRouter>,
      );

      const publishBtn = screen.getByTestId("dev-publish-prod-v1");
      expect(publishBtn).toBeDisabled();
      expect(screen.getByTestId("dev-publish-prod-hint-v1")).toHaveTextContent(
        "النشر متاح بعد التجربة: يلزم وجود الـ commit ورابط نسخة التجربة.",
      );
      fireEvent.click(publishBtn);
      expect(mockDevState.approveProposal).not.toHaveBeenCalled();
    } finally {
      mockDevState.proposals[0] = original;
    }
  });

  it("hides «انشر» and pause switch for Ahmed and Alaa while keeping «جرّب على التجربة»", () => {
    const alaa: DevMemberRecord = mockDevState.members[2];
    render(
      <MemoryRouter>
        <DevAssistantPanel member={alaa} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("dev-approve-rehearsal-v1")).toBeInTheDocument();
    expect(screen.getByTestId("dev-revise-v1")).toBeInTheDocument();
    expect(screen.getByTestId("dev-reject-v1")).toBeInTheDocument();
    expect(screen.queryByTestId("dev-publish-prod-v1")).toBeNull();
    expect(screen.queryByTestId("dev-pause-toggle")).toBeNull();
  });

  it("renders Permanent History view with search, filters, and Excel/CSV export", () => {
    const ahmed: DevMemberRecord = mockDevState.members[1];
    render(
      <MemoryRouter>
        <DevAssistantPanel member={ahmed} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("dev-subtab-history"));
    expect(screen.getByTestId("dev-history-view")).toBeInTheDocument();
    expect(screen.getByTestId("dev-history-search")).toBeInTheDocument();
    expect(screen.getByTestId("dev-history-person")).toBeInTheDocument();
    expect(screen.getByTestId("dev-history-status")).toBeInTheDocument();
    expect(screen.getByTestId("dev-export-excel")).toBeInTheDocument();
    expect(screen.getByTestId("dev-export-csv")).toBeInTheDocument();
  });
});
