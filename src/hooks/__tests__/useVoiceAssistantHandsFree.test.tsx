import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));

import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

// ───────── أدوات وهمية للمتصفح ─────────
let level = 0.004; // مستوى RMS الحالي من «المايك»
type FakeTrack = { readyState: "live" | "ended"; muted: boolean; onended: (() => void) | null; stop: () => void };
let tracksMade: FakeTrack[] = [];
let recorders: FakeRecorder[] = [];
let audios: FakeAudio[] = [];
let ctxs: FakeAudioContext[] = [];
let wakeLocks: FakeWakeLock[] = [];
let gum = vi.fn();
let wakeLockRequest = vi.fn();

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
  finish() { this.paused = true; this.onended?.(); }
}
class FakeAnalyser {
  fftSize = 1024;
  getFloatTimeDomainData(buf: Float32Array) { buf.fill(level); }
}
class FakeAudioContext {
  state: "running" | "suspended" | "closed" = "running";
  closed = 0;
  disconnected = 0;
  constructor() { ctxs.push(this); }
  createAnalyser() { return new FakeAnalyser(); }
  createMediaStreamSource() { return { connect: () => {}, disconnect: () => { this.disconnected++; } }; }
  resume() { if (this.state !== "closed") this.state = "running"; return Promise.resolve(); }
  close() { this.state = "closed"; this.closed++; return Promise.resolve(); }
}
class FakeWakeLock {
  released = false;
  listeners: Array<() => void> = [];
  addEventListener(_t: string, cb: () => void) { this.listeners.push(cb); }
  async release() { this.released = true; this.listeners.forEach((l) => l()); }
  /** المتصفح بيفلت القفل لوحده لما الصفحة تروح للخلفية */
  browserRelease() { this.released = true; this.listeners.forEach((l) => l()); }
}

const okAnswer = (over: Record<string, unknown> = {}) => ({
  data: { transcript: "مبيعات امبارح كانت كام؟", answer_text: "كانت 100 ألف جنيه.", audio_base64: "QUJD", limits: { remaining: 10 }, ...over },
  error: null,
});
const apiError = (error: string, code: string | undefined, status: number) => ({
  data: null,
  error: Object.assign(new Error("fn"), { context: { status, json: async () => ({ error, code }) } }),
});
const networkError = () => ({ data: null, error: new Error("Failed to send a request to the Edge Function") });

const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const speak = async (ms: number) => { level = 0.12; await tick(ms); level = 0.004; };
const ask = async () => { await speak(1000); await tick(1700); };
const setVisibility = (v: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: v });
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
};
/** يحاكي إن النظام وقف المايك (قفل الشاشة): التراكات تنتهي وسياق الصوت يتعلّق. */
const osSuspendsMic = () => {
  tracksMade.forEach((t) => { t.readyState = "ended"; });
  ctxs.forEach((c) => { if (c.state !== "closed") c.state = "suspended"; });
};

async function turnOn() {
  const hook = renderHook(() => useVoiceAssistant());
  await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
  await tick(500); // معايرة الضجيج
  return hook;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
  level = 0.004; tracksMade = []; recorders = []; audios = []; ctxs = []; wakeLocks = [];
  invoke.mockReset();
  gum = vi.fn(async () => {
    const t: FakeTrack = { readyState: "live", muted: false, onended: null, stop() { t.readyState = "ended"; } };
    tracksMade.push(t);
    return { getTracks: () => [t] };
  });
  wakeLockRequest = vi.fn(async () => { const w = new FakeWakeLock(); wakeLocks.push(w); return w; });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: gum } });
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: wakeLockRequest } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("الاستماع المستمر — الأساسيات", () => {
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
    expect(invoke).not.toHaveBeenCalled();
    await tick(400);
    expect(invoke).toHaveBeenCalledTimes(1);
    const body = invoke.mock.calls[0][1].body;
    expect(body.kind).toBe("voice");
    expect(result.current.phase).toBe("speaking");
    await speak(3000); // أثناء كلام المساعد: مفيش استماع
    expect(invoke).toHaveBeenCalledTimes(1);
    act(() => audios[audios.length - 1].finish());
    expect(result.current.phase).toBe("listening");
  });

  it("بيتجاهل الضجيج القصير (أقل من 0.6 ث)", async () => {
    const { result } = await turnOn();
    await speak(300);
    await tick(2000);
    expect(invoke).not.toHaveBeenCalled();
    expect(result.current.phase).toBe("listening");
  });

  it("زرار الإيقاف بيقفل المايك وسياق الصوت فورًا", async () => {
    const { result } = await turnOn();
    act(() => result.current.toggleHandsFree());
    expect(result.current.handsFree).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(tracksMade.every((t) => t.readyState === "ended")).toBe(true);
    expect(ctxs[0].closed).toBe(1);
    await speak(2000); await tick(2000);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("الضغط للتسجيل (push-to-talk) لسه شغال لما الاستماع المستمر مقفول", async () => {
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.onPointerDown(); await Promise.resolve(); });
    expect(hook.result.current.phase).toBe("recording");
    expect(hook.result.current.handsFree).toBe(false);
  });

  it("المتصفح من غير AudioContext: رسالة واضحة وبدون فتح مايك", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
    expect(hook.result.current.handsFree).toBe(false);
    expect(hook.result.current.error).toContain("مش بيدعم");
    expect(gum).not.toHaveBeenCalled();
  });

  it("رفض إذن المايك: رسالة خطأ ورجوع للوضع العادي، وماكانش فيه wake lock فاضل", async () => {
    gum.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
    expect(hook.result.current.handsFree).toBe(false);
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.error).toContain("اسمح");
    expect(wakeLocks.every((w) => w.released)).toBe(true);
  });

  it("إلغاء المكوّن بيقفل المايك وسياق الصوت وقفل الشاشة", async () => {
    const hook = await turnOn();
    hook.unmount();
    expect(tracksMade.every((t) => t.readyState === "ended")).toBe(true);
    expect(ctxs[0].closed).toBe(1);
    expect(wakeLocks.every((w) => w.released)).toBe(true);
  });

  it("جلسة واحدة بس: تشغيل واحدة تانية بيقفل الأولى", async () => {
    const a = await turnOn();
    const b = renderHook(() => useVoiceAssistant());
    await act(async () => { b.result.current.toggleHandsFree(); await Promise.resolve(); });
    expect(b.result.current.handsFree).toBe(true);
    expect(a.result.current.handsFree).toBe(false);
    expect(a.result.current.notice).toContain("مكان تاني");
  });
});

describe("بدون إيقاف تلقائي", () => {
  it("5 دقايق صمت: الجلسة لسه شغالة وبتسمع", async () => {
    const { result } = await turnOn();
    await tick(5 * 60_000);
    expect(result.current.handsFree).toBe(true);
    expect(result.current.phase).toBe("listening");
    expect(result.current.notice).toBe("");
  });

  it("بعد صمت طويل بيلقط السؤال وبيجاوب عادي", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    await tick(3 * 60_000);
    await ask();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.current.turns).toHaveLength(1);
  });

  it("الصفحة راحت للخلفية: الجلسة ماتقفلش", async () => {
    const { result } = await turnOn();
    setVisibility("hidden");
    await tick(30_000);
    expect(result.current.handsFree).toBe(true);
    expect(result.current.notice).toBe("");
  });

  it("«مسمعتش سؤال واضح» 5 مرات ورا بعض: الجلسة تفضل شغالة", async () => {
    invoke.mockResolvedValue(apiError("مسمعتش سؤال واضح.", "empty", 422));
    const { result } = await turnOn();
    for (let i = 0; i < 5; i++) {
      await ask();
      expect(result.current.handsFree).toBe(true);
      expect(result.current.phase).toBe("listening");
    }
    expect(invoke).toHaveBeenCalledTimes(5);
  });
});

describe("الأخطاء المؤقتة: إعادة محاولة بتأخير متزايد", () => {
  it("خطأ شبكة: بيعيد إرسال نفس الجملة بعد 2 ث ثم 4 ث، وبعد التعافي بيجاوب", async () => {
    invoke
      .mockResolvedValueOnce(networkError())
      .mockResolvedValueOnce(networkError())
      .mockResolvedValueOnce(okAnswer());
    const { result } = await turnOn();
    await ask();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.current.health).toBe("retrying");
    expect(result.current.retryInSec).toBe(2);
    expect(result.current.error).not.toBe("");
    expect(result.current.handsFree).toBe(true);
    await tick(1700);
    expect(invoke).toHaveBeenCalledTimes(1);
    await tick(400);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(result.current.retryInSec).toBe(4);
    await tick(4100);
    expect(invoke).toHaveBeenCalledTimes(3);
    expect(result.current.health).toBe("ok");
    expect(result.current.turns).toHaveLength(1);
    const bodies = invoke.mock.calls.map((c) => c[1].body.audio_base64);
    expect(new Set(bodies).size).toBe(1); // نفس الجملة اتبعتت من غير ما تتسجّل تاني
  });

  it("فشل متواصل (سيرفر 502): مفيش إيقاف أبدًا، بيتخطى الجملة ويرجع يسمع والتأخير بيزيد", async () => {
    invoke.mockResolvedValue(apiError("حصلت مشكلة في تجهيز الإجابة. جرّب تاني.", undefined, 502));
    const { result } = await turnOn();
    await ask();
    await tick(2100); // محاولة 2
    await tick(4100); // محاولة 3 (الأخيرة)
    expect(invoke).toHaveBeenCalledTimes(3);
    expect(result.current.handsFree).toBe(true);
    expect(result.current.health).toBe("retrying");
    expect(result.current.retryInSec).toBe(8);
    await tick(8100); // بعدها بيرجع يسمع
    expect(result.current.health).toBe("ok");
    expect(result.current.phase).toBe("listening");
    expect(result.current.handsFree).toBe(true);
    // وبعد كذا ساعة من الفشل لسه شغال
    invoke.mockResolvedValue(okAnswer());
    await tick(60_000);
    await ask();
    expect(result.current.turns).toHaveLength(1);
  });

  it("الحد اليومي بيقفل (الاستثناء الوحيد) من غير ما يعيد المحاولة", async () => {
    invoke.mockResolvedValue(apiError("وصلت للحد اليومي (50 سؤال). جرّب بكرة.", "user_daily_limit", 429));
    const { result } = await turnOn();
    await ask();
    expect(result.current.handsFree).toBe(false);
    expect(result.current.error).toContain("حد اليومي");
    await speak(2000); await tick(10_000);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("الميزانية الشهرية بتقفل برضو", async () => {
    invoke.mockResolvedValue(apiError("ميزانية المساعد للشهر ده خلصت ($20).", "monthly_budget", 402));
    const { result } = await turnOn();
    await ask();
    expect(result.current.handsFree).toBe(false);
  });

  it("آخر سؤال في الحد اليومي: يعرض الرد ويقفل الاستماع", async () => {
    invoke.mockResolvedValue(okAnswer({ limits: { remaining: 0 } }));
    const { result } = await turnOn();
    await ask();
    expect(result.current.turns).toHaveLength(1);
    expect(result.current.handsFree).toBe(false);
    expect(result.current.notice).toContain("خلص عدد أسئلتك");
  });

  it("انتهاء تسجيل الدخول (401) بيقفل برسالة واضحة", async () => {
    invoke.mockResolvedValue(apiError("Invalid JWT", undefined, 401));
    const { result } = await turnOn();
    await ask();
    expect(result.current.handsFree).toBe(false);
    expect(result.current.notice).toContain("تسجيل الدخول");
  });

  it("لو الرد من غير صوت بيرجع يسمع على طول", async () => {
    invoke.mockResolvedValue(okAnswer({ audio_base64: null }));
    const { result } = await turnOn();
    await ask();
    expect(result.current.phase).toBe("listening");
  });

  it("كل جملة بتتبعت = طلب مستقل", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    for (let i = 1; i <= 3; i++) {
      await ask();
      act(() => audios[audios.length - 1].finish());
      expect(invoke).toHaveBeenCalledTimes(i);
    }
    expect(result.current.turns).toHaveLength(3);
  });
});

describe("Screen Wake Lock", () => {
  it("بيطلب قفل الشاشة عند التشغيل وبيحرّره عند الإيقاف اليدوي", async () => {
    const { result } = await turnOn();
    expect(wakeLockRequest).toHaveBeenCalledWith("screen");
    expect(result.current.wakeLock).toBe("on");
    act(() => result.current.toggleHandsFree());
    expect(wakeLocks[0].released).toBe(true);
    expect(result.current.wakeLock).toBe("off");
  });

  it("المتصفح فلت القفل في الخلفية: بيطلبه تاني لما الصفحة ترجع ظاهرة", async () => {
    const { result } = await turnOn();
    setVisibility("hidden");
    wakeLocks[0].browserRelease();
    await tick(1000);
    expect(wakeLockRequest).toHaveBeenCalledTimes(1); // مابيطلبش وهي في الخلفية
    setVisibility("visible");
    await tick(10);
    expect(wakeLockRequest).toHaveBeenCalledTimes(2);
    expect(wakeLocks[1].released).toBe(false);
    expect(result.current.wakeLock).toBe("on");
  });

  it("المتصفح من غير wakeLock: الجلسة شغالة وبيبيّن إنه مش مدعوم", async () => {
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: undefined });
    const { result } = await turnOn();
    expect(result.current.handsFree).toBe(true);
    expect(result.current.wakeLock).toBe("unsupported");
  });

  it("الطلب اترفض (بطارية): الجلسة شغالة وحالة denied", async () => {
    wakeLockRequest.mockRejectedValueOnce(new DOMException("low battery", "NotAllowedError"));
    const { result } = await turnOn();
    expect(result.current.handsFree).toBe(true);
    expect(result.current.wakeLock).toBe("denied");
  });

  it("الإيقاف قبل ما الطلب يخلص مابيسيبش قفل شغال", async () => {
    let resolve!: (w: FakeWakeLock) => void;
    wakeLockRequest.mockImplementationOnce(() => new Promise((r) => { resolve = (w) => { wakeLocks.push(w); r(w); }; }));
    const hook = renderHook(() => useVoiceAssistant());
    await act(async () => { hook.result.current.toggleHandsFree(); await Promise.resolve(); });
    act(() => hook.result.current.toggleHandsFree());
    await act(async () => { resolve(new FakeWakeLock()); await Promise.resolve(); });
    expect(wakeLocks.every((w) => w.released)).toBe(true);
  });
});

describe("استعادة المايك بعد ما النظام يوقفه", () => {
  it("قفل الشاشة ثم الرجوع: مايك وسياق صوت جداد تلقائيًا، والجلسة بتجاوب بعدها", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    setVisibility("hidden");
    wakeLocks[0].browserRelease(); // المتصفح بيفلت قفل الشاشة لما الصفحة تروح للخلفية
    osSuspendsMic();
    await tick(20_000);
    expect(gum).toHaveBeenCalledTimes(1); // مابيحاولش وهو في الخلفية
    setVisibility("visible");
    await tick(100);
    expect(gum).toHaveBeenCalledTimes(2);
    expect(ctxs).toHaveLength(2);
    expect(ctxs[0].closed).toBe(1); // القديم اتقفل
    expect(result.current.health).toBe("ok");
    expect(result.current.phase).toBe("listening");
    expect(wakeLockRequest).toHaveBeenCalledTimes(2);
    await tick(500);
    await ask();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.current.turns).toHaveLength(1);
  });

  it("المايك اتقطع من غير تغيير رؤية الصفحة (مكالمة مثلًا): الفحص الدوري بيستعيده", async () => {
    const { result } = await turnOn();
    osSuspendsMic();
    await tick(1500);
    expect(gum).toHaveBeenCalledTimes(2);
    expect(result.current.phase).toBe("listening");
    expect(result.current.handsFree).toBe(true);
  });

  it("الغرفة بقت أعلى ضجيج بعد الاستئناف: المعايرة بتتعاد ومابيعتبرش الضجيج كلام", async () => {
    const { result } = await turnOn();
    setVisibility("hidden"); osSuspendsMic(); await tick(5000);
    level = 0.03; // ضجيج ثابت (سيارة)
    setVisibility("visible");
    await tick(8000);
    expect(invoke).not.toHaveBeenCalled();
    expect(result.current.phase).toBe("listening");
    // كلام أعلى من الضجيج لسه بيتلقط
    invoke.mockResolvedValue(okAnswer());
    level = 0.2; await tick(1000); level = 0.03; await tick(1700);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("الصفحة اتجمّدت (نبضات اتأخرت 20 ث) من غير ما المايك يقع: بيعيد المعايرة ومايبعتش صوت قديم", async () => {
    const { result } = await turnOn();
    await speak(800); // كلام نص مخلّص
    expect(result.current.phase).toBe("recording");
    // محاكاة تجميد: التايمرز بتوقف 20 ث ثم ترجع
    level = 0.004;
    vi.setSystemTime(Date.now() + 20_000);
    await tick(200);
    expect(result.current.phase).toBe("listening");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("iOS بيرفض يفتح المايك من غير لمسة: بيظهر «كمل»، ولما يتضغط بيكمّل", async () => {
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    setVisibility("hidden"); osSuspendsMic();
    gum.mockRejectedValue(new DOMException("needs gesture", "NotAllowedError"));
    setVisibility("visible");
    await tick(100);
    expect(result.current.health).toBe("needs-tap");
    expect(result.current.needsTap).toBe(true);
    expect(result.current.handsFree).toBe(true);
    expect(result.current.status).toContain("كمل");
    // لو لمسة المستخدم ضمنت إن المتصفح يسمح
    gum.mockImplementation(async () => {
      const t: FakeTrack = { readyState: "live", muted: false, onended: null, stop() { t.readyState = "ended"; } };
      tracksMade.push(t);
      return { getTracks: () => [t] };
    });
    await act(async () => { await result.current.resumeSession(); });
    expect(result.current.health).toBe("ok");
    expect(result.current.needsTap).toBe(false);
    expect(result.current.phase).toBe("listening");
    await tick(500);
    await ask();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("سياق الصوت فاضل متوقف (iOS) بعد getUserMedia: بيعتبرها محتاجة لمسة ومابيسرّبش مايك مفتوح", async () => {
    class StuckCtx extends FakeAudioContext { resume() { return Promise.resolve(); } }
    const { result } = await turnOn();
    setVisibility("hidden"); osSuspendsMic();
    vi.stubGlobal("AudioContext", class extends StuckCtx { constructor() { super(); this.state = "suspended"; } });
    setVisibility("visible");
    await tick(100);
    expect(result.current.health).toBe("needs-tap");
    expect(tracksMade[tracksMade.length - 1].readyState).toBe("ended"); // المايك اللي اتفتح اتقفل تاني
  });

  it("المحاولات التلقائية بتفضل كل 5 ث لحد ما تنجح من غير لمسة (مثلًا مكالمة خلصت)", async () => {
    const { result } = await turnOn();
    osSuspendsMic();
    const real = gum.getMockImplementation()!;
    gum.mockRejectedValue(new DOMException("busy", "NotReadableError"));
    await tick(1500);
    expect(result.current.health).toBe("needs-tap");
    const before = gum.mock.calls.length;
    await tick(5200);
    expect(gum.mock.calls.length).toBeGreaterThan(before);
    gum.mockImplementation(real);
    await tick(6000);
    expect(result.current.health).toBe("ok");
    expect(result.current.phase).toBe("listening");
  });
});

describe("مفيش تسريب في الجلسات الطويلة", () => {
  it("محاولات استعادة فاشلة كتير (دقيقتين): مفيش سياق صوت مفتوح فاضل (مفيش تسريب)", async () => {
    await turnOn();
    osSuspendsMic();
    gum.mockRejectedValue(new DOMException("busy", "NotReadableError"));
    await tick(120_000);
    expect(gum.mock.calls.length).toBeGreaterThan(10);
    expect(ctxs.filter((c) => c.state !== "closed")).toHaveLength(0);
  });

  it("ساعة من الصمت: مسجّل واحد شغال بس، وكل المسجّلات القديمة اتقفلت", async () => {
    await turnOn();
    await tick(60 * 60_000);
    const active = recorders.filter((r) => r.state === "recording");
    expect(active.length).toBeLessThanOrEqual(1);
    expect(recorders.length).toBeGreaterThan(1000); // اتبدّلوا كتير
    expect(ctxs).toHaveLength(1);
    expect(tracksMade).toHaveLength(1);
  }, 60_000);

  it("10 دورات استعادة: كل سياق/تراك/عقدة قديمة اتقفلت (ولسه واحد شغال)", async () => {
    await turnOn();
    for (let i = 0; i < 10; i++) {
      setVisibility("hidden"); osSuspendsMic(); await tick(2000);
      setVisibility("visible"); await tick(200);
    }
    expect(ctxs).toHaveLength(11);
    expect(ctxs.filter((c) => c.state !== "closed")).toHaveLength(1);
    expect(ctxs.slice(0, 10).every((c) => c.closed === 1 && c.disconnected === 1)).toBe(true);
    expect(tracksMade.filter((t) => t.readyState === "live")).toHaveLength(1);
    expect(recorders.filter((r) => r.state === "recording").length).toBeLessThanOrEqual(1);
  });

  it("أصوات الردود: بيحرّر رابط الصوت القديم قبل الجديد، وبيحتفظ بآخر 20 ردّ بس", async () => {
    const created: string[] = []; const revoked: string[] = [];
    let n = 0;
    vi.stubGlobal("URL", Object.assign(function () {}, {
      createObjectURL: () => { const u = `blob:x${++n}`; created.push(u); return u; },
      revokeObjectURL: (u: string) => { revoked.push(u); },
    }));
    invoke.mockResolvedValue(okAnswer());
    const { result } = await turnOn();
    for (let i = 0; i < 25; i++) {
      await ask();
      act(() => audios[audios.length - 1].finish());
    }
    expect(result.current.turns).toHaveLength(20);
    expect(created).toHaveLength(25);
    expect(revoked).toHaveLength(24); // كلهم ما عدا اللي شغال
    expect(audios).toHaveLength(1); // عنصر صوت واحد بيتعاد استخدامه
  });
});
