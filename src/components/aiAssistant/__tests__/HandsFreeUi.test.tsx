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

  it("الزر العائم: قفل اللوحة بيقفل المايك", async () => {
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("voice-fab"));
    const toggle = screen.getByTestId("voice-fab-handsfree-toggle");
    await act(async () => { fireEvent.click(toggle); });
    expect(screen.getByTestId("voice-fab-handsfree-state")).toHaveTextContent("بسمعك");
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-close")); });
    expect(stops).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId("voice-fab"));
    expect(screen.getByTestId("voice-fab-handsfree-toggle")).toHaveAttribute("aria-checked", "false");
  });

  it("الزر العائم: إخفاء الزر بيقفل المايك", async () => {
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("voice-fab"));
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-handsfree-toggle")); });
    await act(async () => { fireEvent.click(screen.getByTestId("voice-fab-hide")); });
    expect(stops).toBeGreaterThan(0);
    expect(screen.getByTestId("voice-fab-tab")).toBeInTheDocument();
  });
});
