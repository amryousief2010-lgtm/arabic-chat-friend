import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));

import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

// ───────── أدوات وهمية للمتصفح ─────────
let level = 0.004; // مستوى RMS الحالي من «المايك»
let trackStops = 0;
let recorders: FakeRecorder[] = [];
let audios: FakeAudio[] = [];
let ctxClosed = 0;
let gum = vi.fn();

class FakeRecorder {
  static isTypeSupported = () => true;
  state: "inactive" | "recording" = "inactive";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void | Promise<void>) | null = null;
  constructor(public stream: unknown, public opts: unknown) { recorders.push(this); }
  start() { this.state = "recording"; }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([new Uint8Array(4000)]) });
    void this.onstop?.();
  }
}
class FakeAudio {
  src = "";
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() { audios.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  finish() { this.onended?.(); }
}
class FakeAnalyser {
  fftSize = 1024;
  getFloatTimeDomainData(buf: Float32Array) { buf.fill(level); }
}
class FakeAudioContext {
  createAnalyser() { return new FakeAnalyser(); }
  createMediaStreamSource() { return { connect: () => {} }; }
  resume() { return Promise.resolve(); }
  close() { ctxClosed++; return Promise.resolve(); }
}

const okAnswer = (over: Record<string, unknown> = {}) => ({
  data: { transcript: "مبيعات امبارح كانت كام؟", answer_text: "كانت 100 ألف جنيه.", audio_base64: "QUJD", limits: { remaining: 10 }, ...over },
  error: null,
});
const apiError = (error: string, code: string, status: number) => ({
  data: null,
  error: Object.assign(new Error("fn"), { context: { status, json: async () => ({ error, code }) } }),
});

const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const speak = async (ms: number) => { level = 0.12; await tick(ms); level = 0.004; };

async function turnOn() {
  const hook = renderHook(() => useVoiceAssistant());
  await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
  await tick(500); // معايرة الضجيج
  return hook;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
  level = 0.004; trackStops = 0; recorders = []; audios = []; ctxClosed = 0;
  invoke.mockReset();
  gum = vi.fn(async () => ({ getTracks: () => [{ stop: () => { trackStops++; } }] }));
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: gum } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("useVoiceAssistant — الاستماع المستمر", () => {
  it("يفتح المايك مرة واحدة ويدخل حالة listening", async () => {
    const { result } = await turnOn();
    expect(gum).toHaveBeenCalledTimes(1);
    expect(result.current.handsFree).toBe(true);
    expect(result.current.phase).toBe("listening");
  });

  it("بيبعت السؤال لوحده بعد ~1.5 ث صمت، وبيرجع يسمع بعد ما الرد يخلص", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    await speak(1500);
    expect(result.current.phase).toBe("recording");
    await tick(1300);
    expect(invoke).not.toHaveBeenCalled(); // لسه ماعدّاش 1.5 ث
    await tick(400);
    expect(invoke).toHaveBeenCalledTimes(1);
    const body = invoke.mock.calls[0][1].body;
    expect(body.kind).toBe("voice");
    expect(typeof body.audio_base64).toBe("string");
    expect(result.current.phase).toBe("speaking");
    expect(result.current.turns).toHaveLength(1);
    // أثناء كلام المساعد: مفيش استماع، حتى لو فيه صوت عالي
    await speak(3000);
    expect(invoke).toHaveBeenCalledTimes(1);
    act(() => audios[audios.length - 1].finish());
    expect(result.current.phase).toBe("listening");
  });

  it("بيتجاهل الضجيج القصير (أقل من 0.6 ث) ومابيبعتش حاجة", async () => {
    const { result } = await turnOn();
    await speak(300);
    await tick(2000);
    expect(invoke).not.toHaveBeenCalled();
    expect(result.current.phase).toBe("listening");
  });

  it("بيقفل بعد 60 ث من غير كلام وبيقول ليه", async () => {
    const { result } = await turnOn();
    await tick(61_000);
    expect(result.current.handsFree).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(result.current.notice).toContain("دقيقة");
    expect(trackStops).toBeGreaterThan(0);
    expect(ctxClosed).toBe(1);
  });

  it("عدّاد الـ60 ث بيبدأ من جديد بعد كل إجابة", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    await tick(50_000);
    await speak(1200); await tick(1700);
    act(() => audios[audios.length - 1].finish());
    await tick(50_000);
    expect(result.current.handsFree).toBe(true);
    await tick(15_000);
    expect(result.current.handsFree).toBe(false);
  });

  it("زرار الإيقاف بيقفل المايك فورًا", async () => {
    const { result } = await turnOn();
    act(() => result.current.toggleHandsFree());
    expect(result.current.handsFree).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(trackStops).toBeGreaterThan(0);
    await speak(2000); await tick(2000);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("بيقفل لما الصفحة تروح للخلفية", async () => {
    const { result } = await turnOn();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(result.current.handsFree).toBe(false);
    expect(result.current.notice).toContain("خلفية");
  });

  it("«مسمعتش سؤال واضح» بيكمّل الاستماع، وبعد 3 مرات ورا بعض بيقفل", async () => {
    invoke.mockResolvedValue(apiError("مسمعتش سؤال واضح.", "empty", 422));
    const { result } = await turnOn();
    for (let i = 0; i < 2; i++) {
      await speak(1000); await tick(1700);
      expect(result.current.handsFree).toBe(true);
      expect(result.current.phase).toBe("listening");
    }
    await speak(1000); await tick(1700);
    expect(invoke).toHaveBeenCalledTimes(3);
    expect(result.current.handsFree).toBe(false);
  });

  it("الحد اليومي بيقفل الاستماع على طول (من غير ما يحاول تاني)", async () => {
    invoke.mockResolvedValue(apiError("وصلت للحد اليومي (20 سؤال). جرّب بكرة.", "user_daily_limit", 429));
    const { result } = await turnOn();
    await speak(1000); await tick(1700);
    expect(result.current.handsFree).toBe(false);
    expect(result.current.error).toContain("حد اليومي");
    await speak(2000); await tick(2000);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("آخر سؤال في الحد اليومي: يعرض الرد ويقفل الاستماع", async () => {
    invoke.mockResolvedValue(okAnswer({ limits: { remaining: 0 } }));
    const { result } = await turnOn();
    await speak(1000); await tick(1700);
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.handsFree).toBe(false);
    expect(result.current.notice).toContain("خلص عدد أسئلتك");
  });

  it("لو الرد من غير صوت بيرجع يسمع على طول", async () => {
    invoke.mockResolvedValue(okAnswer({ audio_base64: null }));
    const { result } = await turnOn();
    await speak(1000); await tick(1700);
    expect(result.current.phase).toBe("listening");
  });

  it("كل جملة بتتبعت بتتحسب طلب مستقل (طلب واحد للدالة لكل جملة)", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    for (let i = 1; i <= 3; i++) {
      await speak(1000); await tick(1700);
      act(() => audios[audios.length - 1].finish());
      expect(invoke).toHaveBeenCalledTimes(i);
    }
    expect(result.current.turns).toHaveLength(3);
  });

  it("المتصفح من غير AudioContext: رسالة واضحة وبدون فتح مايك", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
    expect(hook.result.current.handsFree).toBe(false);
    expect(hook.result.current.error).toContain("مش بيدعم");
    expect(gum).not.toHaveBeenCalled();
  });

  it("رفض إذن المايك: رسالة خطأ ورجوع للوضع العادي", async () => {
    gum.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
    expect(hook.result.current.handsFree).toBe(false);
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.error).toContain("اسمح");
  });

  it("الضغط للتسجيل (push-to-talk) لسه شغال لما الاستماع المستمر مقفول", async () => {
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.onPointerDown(); await Promise.resolve(); });
    expect(hook.result.current.phase).toBe("recording");
    expect(hook.result.current.handsFree).toBe(false);
  });

  it("إلغاء المكوّن بيقفل المايك وسياق الصوت", async () => {
    const hook = await turnOn();
    hook.unmount();
    expect(trackStops).toBeGreaterThan(0);
    expect(ctxClosed).toBe(1);
  });
});
