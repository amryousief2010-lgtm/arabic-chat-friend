import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VoiceAssistantFab from "@/components/aiAssistant/VoiceAssistantFab";
import VoiceAssistantPanel from "@/components/aiAssistant/VoiceAssistantPanel";

const auth = vi.hoisted(() => ({ user: { id: "gm-1" } as { id: string } | null, roles: ["general_manager"] as string[] }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
vi.mock("@/hooks/useCompactFloating", () => ({ useCompactFloating: () => false }));

let stops = 0;
class FakeRecorder {
  static isTypeSupported = () => true;
  state = "inactive";
  ondataavailable: unknown = null;
  onstop: unknown = null;
  start() { this.state = "recording"; }
  stop() { this.state = "inactive"; }
}
class FakeAudio { src = ""; play() { return Promise.resolve(); } pause() {} }
class FakeCtx {
  createAnalyser() { return { fftSize: 1024, getFloatTimeDomainData: (b: Float32Array) => b.fill(0.004) }; }
  createMediaStreamSource() { return { connect() {} }; }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

beforeEach(() => {
  localStorage.clear();
  stops = 0;
  auth.roles = ["general_manager"];
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => { stops++; } }] }) },
  });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeCtx);
});
afterEach(() => vi.unstubAllGlobals());

describe("واجهة الاستماع المستمر", () => {
  it("اللوحة: زرار التشغيل واضح، والحالة بتظهر، والإيقاف بيقفل المايك", async () => {
    render(<MemoryRouter><VoiceAssistantPanel /></MemoryRouter>);
    const toggle = screen.getByTestId("voice-handsfree-toggle");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("مقفول");
    expect(screen.queryByTestId("voice-handsfree-state")).toBeNull();
    await act(async () => { fireEvent.click(toggle); });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveTextContent("شغّال");
    expect(screen.getByTestId("voice-handsfree-state")).toHaveAttribute("data-phase", "listening");
    expect(screen.getByTestId("voice-handsfree-state")).toHaveTextContent("بسمعك");
    // المايك الكبير بيقفل الاستماع في الوضع ده
    await act(async () => { fireEvent.click(screen.getByTestId("voice-mic")); });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(stops).toBeGreaterThan(0);
  });

  it("الزر العائم: قفل اللوحة مايقفلش المايك، والزر بيبيّن إن الاستماع شغال، وبيتقفل من زر الإيقاف", async () => {
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("voice-fab"));
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-handsfree-toggle")); });
    expect(screen.getByTestId("voice-fab-handsfree-state")).toHaveTextContent("بسمعك");
    // قفل اللوحة
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-close")); });
    expect(stops).toBe(0);
    expect(screen.queryByTestId("voice-fab-panel")).toBeNull();
    const indicator = screen.getByTestId("voice-fab-indicator");
    expect(indicator).toHaveTextContent("بسمعك");
    expect(screen.getByTestId("voice-fab")).toHaveAttribute("aria-label", expect.stringContaining("الاستماع المستمر شغال"));
    // مفيش زر إخفاء وقت الاستماع؛ فيه زر إيقاف واضح
    expect(screen.queryByTestId("voice-fab-hide")).toBeNull();
    // فتح اللوحة تاني: الحالة زي ما هي
    fireEvent.click(screen.getByTestId("voice-fab"));
    expect(screen.getByTestId("voice-fab-handsfree-toggle")).toHaveAttribute("aria-checked", "true");
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-close")); });
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-stop")); });
    expect(stops).toBeGreaterThan(0);
    expect(screen.queryByTestId("voice-fab-indicator")).toBeNull();
    expect(screen.getByTestId("voice-fab-hide")).toBeInTheDocument();
  });

  it("الزر العائم: إخفاء الزر من جوه اللوحة بيقفل المايك (قرار صريح، ومفيش مؤشر بعده)", async () => {
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("voice-fab"));
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-handsfree-toggle")); });
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-hide")); });
    expect(stops).toBeGreaterThan(0);
    expect(screen.getByTestId("voice-fab-tab")).toBeInTheDocument();
  });

  it("ملاحظة الشاشة: لو المتصفح مش بيدعم wake lock بتظهر ملاحظة واضحة", async () => {
    render(<MemoryRouter><VoiceAssistantPanel /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByTestId("voice-handsfree-toggle")); });
    const note = await screen.findByTestId("voice-wakelock-note");
    expect(note).toHaveAttribute("data-wakelock", "unsupported");
    expect(note).toHaveTextContent("مش بيدعم");
  });

  it("لو المتصفح طلب لمسة بيظهر زر «كمل» كبير حتى واللوحة مقفولة، ولما يتضغط بيكمّل", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
    try {
      const tracks: Array<{ readyState: string; muted: boolean; onended: null; stop: () => void }> = [];
      const mk = async () => {
        const t = { readyState: "live", muted: false, onended: null, stop() { t.readyState = "ended"; stops++; } };
        tracks.push(t);
        return { getTracks: () => [t] };
      };
      const gum = vi.fn(mk);
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: gum } });
      render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
      fireEvent.click(screen.getByTestId("voice-fab"));
      await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-handsfree-toggle")); });
      await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-close")); });
      // النظام وقف المايك، وiOS بيرفض يفتحه من غير لمسة
      tracks.forEach((t) => { t.readyState = "ended"; });
      gum.mockRejectedValue(new DOMException("gesture", "NotAllowedError"));
      await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
      expect(screen.getByTestId("voice-fab-indicator")).toHaveAttribute("data-health", "needs-tap");
      const resume = screen.getByTestId("voice-fab-closed-resume");
      expect(resume).toHaveTextContent("كمل");
      gum.mockImplementation(mk);
      await act(async () => { fireEvent.click(resume); });
      expect(screen.queryByTestId("voice-fab-closed-resume")).toBeNull();
      expect(screen.getByTestId("voice-fab-indicator")).toHaveAttribute("data-health", "ok");
      expect(screen.getByTestId("voice-fab-indicator")).toHaveTextContent("بسمعك");
    } finally { vi.useRealTimers(); }
  });
});
