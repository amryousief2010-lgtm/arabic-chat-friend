import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { pickRecorderMime, VOICE_MAX_SECONDS, HANDS_FREE_SEGMENT_ROTATE_MS, HANDS_FREE_RETRY_BACKOFF_MS, HANDS_FREE_UTTERANCE_RETRIES, HANDS_FREE_HEALTH_CHECK_MS, HANDS_FREE_STALL_MS, HANDS_FREE_RECOVER_RETRY_MS } from "@/config/voiceAssistant";
import { VadEngine, rmsOf } from "@/lib/voiceActivity";
import type { VoiceWorkbook } from "@/lib/voiceModeratorWorkbook";

export type VoiceCitation = { tool: string; label: string; path: string; period: string | null };
export type VoiceTurn = {
  id: string;
  transcript: string;
  answer: string;
  audio: string | null;
  citations: VoiceCitation[];
  unverified: number[];
  costUsd: number | null;
  totalMs: number | null;
  report?: VoiceWorkbook | null;
};
/** listening = وضع الاستماع المستمر مفتوح وبيستنى كلامك؛ recording = بيسمعك دلوقتي (أو تسجيل الضغط). */
export type VoicePhase = "idle" | "listening" | "recording" | "thinking" | "speaking";

/** كود الخطأ من الدالة (empty / user_daily_limit / global_daily_limit / monthly_budget …). */
export class VoiceApiError extends Error {
  code: string | null;
  httpStatus: number | null;
  constructor(message: string, code: string | null, httpStatus: number | null) {
    super(message);
    this.code = code;
    this.httpStatus = httpStatus;
  }
}
/** أخطاء الحد اليومي/الميزانية: مفيش فايدة نكمّل الاستماع بعدها (الوحيدة غير الإيقاف اليدوي). */
export const isHardStopError = (e: unknown) =>
  e instanceof VoiceApiError &&
  (["user_daily_limit", "global_daily_limit", "monthly_budget"].includes(e.code ?? "") || e.httpStatus === 402 || e.httpStatus === 429);
/** الجلسة نفسها خلصت (تسجيل الدخول انتهى): مستحيل نكمّل من غير ما المستخدم يدخل تاني. */
export const isAuthError = (e: unknown) => e instanceof VoiceApiError && (e.httpStatus === 401 || e.httpStatus === 403);
/** خطأ مؤقت (شبكة أو سيرفر): بنعيد المحاولة بتأخير متزايد. */
export const isTransientError = (e: unknown) =>
  !(e instanceof VoiceApiError) || e.httpStatus == null || e.httpStatus >= 500 || e.httpStatus === 408;

/** صحة جلسة الاستماع المستمر: ok سليمة، retrying في مشكلة مؤقتة وبنحاول تاني، needs-tap المتصفح محتاج لمسة (iOS). */
export type HandsFreeHealth = "ok" | "retrying" | "needs-tap";
/** منع قفل الشاشة: on شغال، off مش مطلوب دلوقتي، unsupported المتصفح مش بيدعمه، denied اتمنع (بطارية ضعيفة مثلًا). */
export type WakeLockState = "off" | "on" | "unsupported" | "denied";

type WakeLockSentinelLike = { released?: boolean; release: () => Promise<void>; addEventListener?: (t: string, cb: () => void) => void };
type NavWithWakeLock = Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } };

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

/** ملف صوت صامت قصير: بنشغّله من لمسة المستخدم عشان Safari على الآيفون يسمح بتشغيل الرد بعدين. */
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]+,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

async function invokeVoice(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("ai-assistant-chat", { body });
  if (error) {
    let msg: string | null = null;
    let code: string | null = null;
    const ctx = (error as { context?: { json?: () => Promise<{ error?: string; code?: string }>; body?: string; status?: number } })?.context;
    try {
      let j: { error?: string; code?: string } | null = null;
      if (ctx?.json) j = await ctx.json();
      else if (ctx?.body) j = JSON.parse(ctx.body);
      msg = j?.error ?? null;
      code = j?.code ?? null;
    } catch { /* ignore */ }
    throw new VoiceApiError(msg || "تعذّر الاتصال بالمساعد.", code, ctx?.status ?? null);
  }
  if (data?.error) throw new VoiceApiError(data.error, data.code ?? null, null);
  return data;
}

/** جلسة استماع واحدة بس في نفس الوقت (الزر العائم ولوحة الصفحة): اللي يبدأ يقفل التانية. */
let activeSession: { owner: object; stop: (msg?: string) => void } | null = null;

type Segment = { rec: MediaRecorder; chunks: Blob[]; startedAt: number; discard: boolean; mime: string };
type AudioCtxCtor = typeof AudioContext;

/** منطق المساعد الصوتي المشترك بين لوحة الصفحة والزر العائم. */
export function useVoiceAssistant() {
  const [phase, setPhaseState] = useState<VoicePhase>("idle");
  const phaseRef = useRef<VoicePhase>("idle");
  const setPhase = useCallback((p: VoicePhase | ((prev: VoicePhase) => VoicePhase)) => {
    const next = typeof p === "function" ? p(phaseRef.current) : p;
    phaseRef.current = next;
    setPhaseState(next);
  }, []);
  const [seconds, setSeconds] = useState(0);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const [level, setLevel] = useState(0);
  const [health, setHealth] = useState<HandsFreeHealth>("ok");
  const [retryInSec, setRetryInSec] = useState(0);
  const [wakeLockState, setWakeLockState] = useState<WakeLockState>("off");
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const pressAtRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  // ── الاستماع المستمر ──
  const hfRef = useRef(false);
  const listeningRef = useRef(false); // بنغذّي الـVAD دلوقتي؟ (false وقت التفكير والكلام)
  const hfStreamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const floatBufRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const vadRef = useRef<VadEngine | null>(null);
  const tickRef = useRef<number | null>(null);
  const segRef = useRef<Segment | null>(null);
  const speechStartRef = useRef(0);
  const errorsRef = useRef(0);
  const lastLevelRef = useRef(0);
  const lastTickRef = useRef(0);
  const lastHealthRef = useRef(0);
  const mutedSinceRef = useRef(0);
  const recoveringRef = useRef(false);
  const nextRecoverAtRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const wakeRef = useRef<WakeLockSentinelLike | null>(null);
  const ownerRef = useRef<object>({});
  const sendRef = useRef<(body: Record<string, unknown>, attempt?: number) => Promise<void>>(async () => {});
  const recoverRef = useRef<(fromGesture?: boolean) => Promise<void>>(async () => {});

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const getAudio = () => {
    if (!audioRef.current) audioRef.current = new Audio();
    return audioRef.current;
  };
  const revokeAudioUrl = () => {
    if (audioUrlRef.current) { try { URL.revokeObjectURL(audioUrlRef.current); } catch { /* ignore */ } }
    audioUrlRef.current = null;
  };

  // ───────── منع قفل الشاشة (Screen Wake Lock) ─────────
  const acquireWakeLock = useCallback(async () => {
    const wl = (typeof navigator !== "undefined" ? (navigator as NavWithWakeLock).wakeLock : undefined);
    if (!wl?.request) { setWakeLockState("unsupported"); return; }
    if (!hfRef.current || document.visibilityState === "hidden") return; // الطلب بيتقبل والصفحة ظاهرة بس
    if (wakeRef.current && !wakeRef.current.released) return;
    try {
      const sentinel = await wl.request("screen");
      if (!hfRef.current) { void sentinel.release().catch(() => {}); return; }
      wakeRef.current = sentinel;
      // المتصفح بيفلت القفل لوحده لما الصفحة تروح للخلفية؛ بنطلبه تاني لما ترجع
      sentinel.addEventListener?.("release", () => { if (wakeRef.current === sentinel) wakeRef.current = null; });
      setWakeLockState("on");
    } catch {
      setWakeLockState("denied");
    }
  }, []);
  const releaseWakeLock = useCallback(() => {
    const s = wakeRef.current;
    wakeRef.current = null;
    if (s && !s.released) void s.release().catch(() => {});
    setWakeLockState((w) => (w === "unsupported" ? w : "off"));
  }, []);

  // ───────── الاستماع المستمر: مقاطع التسجيل ─────────
  const openSegment = useCallback((): Segment | null => {
    const stream = hfStreamRef.current;
    const mime = pickRecorderMime();
    if (!stream || !mime) return null;
    try {
      const rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 });
      const seg: Segment = { rec, chunks: [], startedAt: Date.now(), discard: false, mime };
      rec.ondataavailable = (ev) => { if (ev.data.size) seg.chunks.push(ev.data); };
      rec.start(250);
      return seg;
    } catch {
      return null;
    }
  }, []);

  const closeSegment = (seg: Segment | null, discard: boolean) => {
    if (!seg) return;
    seg.discard = discard;
    if (discard) seg.chunks.length = 0;
    try { if (seg.rec.state !== "inactive") seg.rec.stop(); } catch { /* ignore */ }
    seg.rec.ondataavailable = discard ? null : seg.rec.ondataavailable;
  };

  const clearHfTimers = () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = null;
    if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
  };

  /** بيفك كل عقد الصوت والمايك (من غير ما يقفل الجلسة نفسها). */
  const teardownAudio = useCallback(() => {
    closeSegment(segRef.current, true);
    segRef.current = null;
    hfStreamRef.current?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    hfStreamRef.current = null;
    try { sourceRef.current?.disconnect(); } catch { /* ignore */ }
    sourceRef.current = null;
    analyserRef.current = null;
    try { void ctxRef.current?.close(); } catch { /* ignore */ }
    ctxRef.current = null;
  }, []);

  const pauseListening = useCallback(() => {
    listeningRef.current = false;
    closeSegment(segRef.current, true);
    segRef.current = null;
  }, []);

  const stopHandsFree = useCallback((msg?: string) => {
    const wasOn = hfRef.current;
    if (activeSession?.owner === ownerRef.current) activeSession = null;
    hfRef.current = false;
    listeningRef.current = false;
    clearHfTimers();
    teardownAudio();
    releaseWakeLock();
    vadRef.current = null;
    floatBufRef.current = null;
    lastLevelRef.current = 0;
    errorsRef.current = 0;
    recoveringRef.current = false;
    setLevel(0);
    setHealth("ok");
    setRetryInSec(0);
    setHandsFree(false);
    setPhase((p) => (p === "listening" || p === "recording" ? "idle" : p));
    if (msg && wasOn) setNotice(msg);
  }, [releaseWakeLock, setPhase, teardownAudio]);

  const stopHandsFreeRef = useRef<(msg?: string) => void>(() => {});
  stopHandsFreeRef.current = stopHandsFree;

  const startListening = useCallback(() => {
    if (!hfRef.current) { setPhase("idle"); return; }
    vadRef.current?.reset(Date.now());
    closeSegment(segRef.current, true);
    segRef.current = openSegment();
    listeningRef.current = true;
    setSeconds(0);
    setPhase("listening");
  }, [openSegment, setPhase]);

  const sendUtterance = useCallback((seg: Segment) => {
    listeningRef.current = false;
    segRef.current = null;
    seg.rec.onstop = async () => {
      const blob = new Blob(seg.chunks, { type: seg.mime });
      seg.chunks.length = 0;
      if (!hfRef.current) return;
      if (blob.size < 2000) { startListening(); return; }
      await sendRef.current({ kind: "voice", audio_base64: await blobToBase64(blob), mime: seg.mime });
    };
    setPhase("thinking");
    try { if (seg.rec.state !== "inactive") seg.rec.stop(); } catch { startListening(); }
  }, [setPhase, startListening]);

  /** بيوصّل مايك وسياق صوت جداد (أو الموجودين) بالـanalyser ويعيد المعايرة. */
  const wireAudio = useCallback((ctx: AudioContext, stream: MediaStream) => {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);
    stream.getTracks().forEach((t) => { t.onended = () => { if (hfRef.current) void recoverRef.current(); }; });
    hfStreamRef.current = stream;
    ctxRef.current = ctx;
    sourceRef.current = source;
    analyserRef.current = analyser;
    floatBufRef.current = null;
    mutedSinceRef.current = 0;
  }, []);

  /** المايك أو سياق الصوت سليمين؟ */
  const audioHealthy = () => {
    const ctx = ctxRef.current;
    const tracks = hfStreamRef.current?.getTracks() ?? [];
    if (!ctx || !tracks.length) return false;
    if (ctx.state === "closed") return false;
    if (ctx.state && ctx.state !== "running") return false;
    if (tracks.some((t) => t.readyState === "ended")) return false;
    return true;
  };

  /**
   * استعادة الجلسة بعد ما النظام يوقف المايك/الصوت (قفل الشاشة، مكالمة، تبديل تطبيق…).
   * من غير لمسة لو المتصفح سمح، ولو لأ (iOS) بنعرض زر «كمل».
   */
  const recover = useCallback(async (_fromGesture = false) => {
    if (!hfRef.current || recoveringRef.current) return;
    if (document.visibilityState === "hidden") return; // مفيش فايدة والصفحة مش ظاهرة؛ بنكمّل لما ترجع
    recoveringRef.current = true;
    let fresh: AudioContext | null = null; // سياق صوت جديد لسه ماتوصّلش: لو العملية فشلت لازم يتقفل (مفيش تسريب)
    try {
      const ctx = ctxRef.current;
      if (ctx && ctx.state && ctx.state !== "running" && ctx.state !== "closed") {
        try { await withTimeout(ctx.resume(), 1500); } catch { /* هنشوف الحالة تحت */ }
      }
      if (!hfRef.current) return;
      const ready = audioHealthy();
      if (!ready) {
        // مايك جديد + سياق صوت جديد (والقديم بيتقفل بالكامل: مفيش تسريب عقد)
        if (ctxRef.current || hfStreamRef.current) teardownAudio();
        const Ctor: AudioCtxCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtxCtor }).webkitAudioContext;
        if (!Ctor) throw new Error("no-audio-context");
        fresh = new Ctor();
        try { await withTimeout(Promise.resolve(fresh.resume?.()), 1500); } catch { /* ignore */ }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (!hfRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        if (fresh.state && fresh.state !== "running") {
          // iOS: سياق الصوت بيفضل متوقف من غير لمسة
          stream.getTracks().forEach((t) => t.stop());
          throw new Error("ctx-suspended");
        }
        wireAudio(fresh, stream);
        fresh = null; // اتسلّم للجلسة
      }
      // الغرفة ممكن تكون اتغيّرت: معايرة جديدة
      vadRef.current?.recalibrate(Date.now());
      lastTickRef.current = Date.now();
      setHealth("ok");
      setNotice("");
      void acquireWakeLock();
      const p = phaseRef.current;
      if (p === "listening" || p === "recording" || p === "idle") startListening();
      else if (p === "speaking" && audioRef.current?.paused) { setPhase("idle"); startListening(); }
      // thinking: الطلب لسه شغال، وبعده settle() هيرجّعنا نسمع
    } catch {
      if (!hfRef.current) return;
      nextRecoverAtRef.current = Date.now() + HANDS_FREE_RECOVER_RETRY_MS;
      setHealth("needs-tap"); // iOS/المتصفح محتاج لمسة (أو المايك مشغول): زر «كمل» + محاولات تلقائية كل شوية
      pauseListening();
      if (phaseRef.current === "listening" || phaseRef.current === "recording") setPhase("listening");
    } finally {
      if (fresh) { try { void fresh.close(); } catch { /* ignore */ } }
      recoveringRef.current = false;
    }
  }, [acquireWakeLock, pauseListening, setPhase, startListening, teardownAudio, wireAudio]);
  recoverRef.current = recover;

  const onVadTick = useCallback(() => {
    if (!hfRef.current) return;
    const now = Date.now();
    const gap = now - lastTickRef.current;
    lastTickRef.current = now;

    // النظام جمّد الصفحة (قفل شاشة/خلفية): الصوت القديم باظ، نعيد المعايرة ونفحص المايك
    if (gap > HANDS_FREE_STALL_MS && listeningRef.current) {
      vadRef.current?.recalibrate(now);
      closeSegment(segRef.current, true);
      segRef.current = openSegment();
      if (phaseRef.current === "recording") setPhase("listening");
      lastHealthRef.current = 0;
    }

    // فحص صحة المايك وسياق الصوت (كل ثانية)
    if (now - lastHealthRef.current >= HANDS_FREE_HEALTH_CHECK_MS) {
      lastHealthRef.current = now;
      const tracks = hfStreamRef.current?.getTracks() ?? [];
      if (tracks.some((t) => t.muted)) { if (!mutedSinceRef.current) mutedSinceRef.current = now; } else mutedSinceRef.current = 0;
      const mutedTooLong = mutedSinceRef.current > 0 && now - mutedSinceRef.current > 3000;
      if ((!audioHealthy() || mutedTooLong) && now >= nextRecoverAtRef.current && !recoveringRef.current) {
        mutedSinceRef.current = 0;
        void recoverRef.current();
        return;
      }
    }

    const analyser = analyserRef.current;
    const vad = vadRef.current;
    if (!analyser || !vad || recoveringRef.current) return;
    let rms: number;
    if (typeof analyser.getFloatTimeDomainData === "function") {
      if (!floatBufRef.current || floatBufRef.current.length !== analyser.fftSize) floatBufRef.current = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(floatBufRef.current);
      rms = rmsOf(floatBufRef.current);
    } else {
      const bytes = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(bytes);
      rms = rmsOf(Array.from(bytes, (b) => (b - 128) / 128));
    }
    const q = Math.min(1, Math.round(rms * 40) / 10);
    if (q !== lastLevelRef.current) { lastLevelRef.current = q; setLevel(q); }
    if (!listeningRef.current) return;

    for (const ev of vad.push(rms, now)) {
      if (ev.type === "speech-start") {
        speechStartRef.current = now;
        setSeconds(0);
        setPhase("recording");
      } else if (ev.type === "utterance") {
        const seg = segRef.current;
        if (seg) sendUtterance(seg); else startListening();
        return;
      } else if (ev.type === "noise") {
        // ضجيج قصير: نرمي المقطع ونرجع نستنى
        closeSegment(segRef.current, true);
        segRef.current = openSegment();
        setPhase("listening");
      }
      // ملاحظة: مفيش حدث timeout هنا. الجلسة بتفضل لحد ما المستخدم يقفلها (طلب م. عمرو).
    }
    if (vad.speaking) {
      setSeconds(Math.floor((now - speechStartRef.current) / 1000));
    } else {
      // بنبدّل مسجّل المقطع كل شوية وإحنا ساكتين عشان الجملة ماتبدأش بصمت طويل (مقطع واحد بس شغال في أي وقت)
      const seg = segRef.current;
      if (seg && now - seg.startedAt >= HANDS_FREE_SEGMENT_ROTATE_MS) {
        const next = openSegment();
        closeSegment(seg, true);
        segRef.current = next;
      }
    }
  }, [openSegment, sendUtterance, setPhase, startListening]);

  const startHandsFree = useCallback(async () => {
    if (hfRef.current) return;
    setError("");
    setNotice("");
    setHealth("ok");
    audioRef.current?.pause();
    const mime = pickRecorderMime();
    const Ctor: AudioCtxCtor | undefined =
      typeof window !== "undefined"
        ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtxCtor }).webkitAudioContext)
        : undefined;
    if (!navigator.mediaDevices?.getUserMedia || !mime || !Ctor) {
      setError("المتصفح ده مش بيدعم الاستماع المستمر. استخدم الضغط على المايك أو اكتب سؤالك.");
      return;
    }
    // لازم يتعمل جوه لمسة المستخدم (Safari): سياق الصوت + فتح تشغيل الرد + طلب منع قفل الشاشة
    const ctx = new Ctor();
    const a = getAudio();
    a.src = SILENT_WAV;
    a.play().catch(() => { /* ignore */ });
    if (activeSession && activeSession.owner !== ownerRef.current) activeSession.stop("اتقفل الاستماع هنا لأنك شغّلته من مكان تاني.");
    activeSession = { owner: ownerRef.current, stop: (m) => stopHandsFreeRef.current(m) };
    hfRef.current = true; // قبل أي await عشان acquireWakeLock والأحداث تشوف الجلسة
    void acquireWakeLock();
    try {
      void ctx.resume?.();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!hfRef.current) { stream.getTracks().forEach((t) => t.stop()); try { void ctx.close(); } catch { /* ignore */ } return; }
      wireAudio(ctx, stream);
      vadRef.current = new VadEngine();
      errorsRef.current = 0;
      nextRecoverAtRef.current = 0;
      lastTickRef.current = Date.now();
      lastHealthRef.current = Date.now();
      setHandsFree(true);
      clearHfTimers();
      tickRef.current = window.setInterval(onVadTick, 50);
      startListening();
    } catch {
      if (activeSession?.owner === ownerRef.current) activeSession = null;
      hfRef.current = false;
      releaseWakeLock();
      try { void ctx.close(); } catch { /* ignore */ }
      setError("مقدرتش أفتح المايك. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.");
      setPhase("idle");
    }
  }, [acquireWakeLock, onVadTick, releaseWakeLock, setPhase, startListening, wireAudio]);

  const toggleHandsFree = useCallback(() => {
    if (hfRef.current) {
      audioRef.current?.pause();
      stopHandsFree();
    } else {
      void startHandsFree();
    }
  }, [startHandsFree, stopHandsFree]);

  /** زر «كمل»: لمسة من المستخدم تسمح للمتصفح (iOS) يفتح المايك والصوت تاني. */
  const resumeSession = useCallback(async () => {
    if (!hfRef.current) return;
    // نفتح سياق صوت جديد داخل اللمسة نفسها قبل أي await تاني
    const a = getAudio();
    a.src = SILENT_WAV;
    a.play().catch(() => { /* ignore */ });
    nextRecoverAtRef.current = 0;
    await recoverRef.current(true);
  }, []);

  // الصفحة رجعت ظاهرة (بعد قفل الشاشة/التبديل): منع قفل الشاشة تاني + استعادة المايك تلقائيًا
  useEffect(() => {
    const onBack = () => {
      if (!hfRef.current || document.visibilityState === "hidden") return;
      nextRecoverAtRef.current = 0;
      void acquireWakeLock();
      if (!audioHealthy() || phaseRef.current === "speaking") void recoverRef.current();
      else {
        // المايك سليم لكن الوقت عدّى: نعيد المعايرة ونمسح أي صوت قديم
        vadRef.current?.recalibrate(Date.now());
        lastTickRef.current = Date.now();
        if (phaseRef.current === "listening" || phaseRef.current === "recording") startListening();
      }
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("pageshow", onBack);
    document.addEventListener("resume", onBack);
    window.addEventListener("online", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("pageshow", onBack);
      document.removeEventListener("resume", onBack);
      window.removeEventListener("online", onBack);
    };
  }, [acquireWakeLock, startListening]);

  useEffect(() => () => {
    stopTracks();
    audioRef.current?.pause();
    revokeAudioUrl();
    hfRef.current = false;
    clearHfTimers();
    teardownAudio();
    const s = wakeRef.current; wakeRef.current = null;
    if (s && !s.released) void s.release().catch(() => {});
  }, [teardownAudio]);

  // بعد ما الرد يخلص (أو مفيش صوت): نرجع نسمع لو الاستماع المستمر شغال
  const settle = useCallback(() => {
    if (hfRef.current) startListening();
    else setPhase("idle");
  }, [setPhase, startListening]);

  const play = useCallback((b64: string | null) => {
    if (!b64) return;
    if (hfRef.current) pauseListening();
    const a = getAudio();
    a.pause();
    revokeAudioUrl();
    let src = `data:audio/mpeg;base64,${b64}`;
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        src = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
        audioUrlRef.current = src; // بنفرّغه قبل الرد اللي بعده: مفيش تراكم ذاكرة في الجلسات الطويلة
      } catch { /* data URI */ }
    }
    a.src = src;
    setPhase("speaking");
    a.onended = settle;
    a.onerror = settle;
    a.play().catch(settle);
  }, [pauseListening, setPhase, settle]);

  const handleResult = useCallback((data: {
    transcript: string;
    answer_text: string;
    audio_base64?: string | null;
    citations?: VoiceCitation[];
    unverified_numbers?: number[];
    usage?: { cost_usd?: number; timing?: { total_ms?: number } };
    limits?: { remaining?: number };
    report?: VoiceWorkbook | null;
  }) => {
    const turn: VoiceTurn = {
      id: crypto.randomUUID(),
      transcript: data.transcript,
      answer: data.answer_text,
      audio: data.audio_base64 ?? null,
      citations: data.citations ?? [],
      unverified: data.unverified_numbers ?? [],
      costUsd: data.usage?.cost_usd ?? null,
      totalMs: data.usage?.timing?.total_ms ?? null,
      report: data.report ?? null,
    };
    // آخر 20 ردّ بس بصوتهم (حد أقصى للذاكرة في الجلسات الطويلة)
    setTurns((t) => [turn, ...t].slice(0, 20));
    if (typeof data.limits?.remaining === "number") {
      setRemaining(data.limits.remaining);
      if (data.limits.remaining <= 0 && hfRef.current) {
        // آخر سؤال في الحد اليومي: نكمّل الرد ونقفل الاستماع (استثناء لا مفر منه)
        stopHandsFree("خلص عدد أسئلتك النهارده، فقفلت الاستماع.");
      }
    }
    if (turn.audio) play(turn.audio);
    else settle();
  }, [play, settle, stopHandsFree]);

  const send = useCallback(async (body: Record<string, unknown>, attempt = 0) => {
    if (hfRef.current) pauseListening();
    setPhase("thinking");
    setError("");
    setNotice("");
    try {
      const data = await invokeVoice(body);
      errorsRef.current = 0;
      setHealth("ok");
      setRetryInSec(0);
      handleResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "حصلت مشكلة. جرّب تاني.");
      if (!hfRef.current) { setPhase("idle"); return; }
      // الاستثناءات الوحيدة اللي بتقفل الجلسة: الحد اليومي/الميزانية وانتهاء تسجيل الدخول
      if (isHardStopError(e)) { stopHandsFree(); return; }
      if (isAuthError(e)) { stopHandsFree("انتهت جلسة تسجيل الدخول. ادخل تاني وشغّل الاستماع."); return; }
      if (!isTransientError(e)) { startListening(); return; } // مثلًا «مسمعتش سؤال واضح»: نكمّل عادي
      // خطأ مؤقت: نعيد المحاولة بتأخير متزايد ومفيش إيقاف
      errorsRef.current += 1;
      const delay = HANDS_FREE_RETRY_BACKOFF_MS[Math.min(errorsRef.current - 1, HANDS_FREE_RETRY_BACKOFF_MS.length - 1)];
      setHealth("retrying");
      setRetryInSec(Math.ceil(delay / 1000));
      const resend = body.kind === "voice" && attempt < HANDS_FREE_UTTERANCE_RETRIES;
      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (!hfRef.current) return;
        if (resend) void sendRef.current(body, attempt + 1);
        else { setHealth("ok"); setRetryInSec(0); startListening(); }
      }, delay);
    }
  }, [handleResult, pauseListening, setPhase, startListening, stopHandsFree]);
  sendRef.current = send;

  const stopRecording = useCallback(() => {
    const rec = recRef.current;
    if (rec && rec.state === "recording") rec.stop();
  }, []);

  const startRecording = useCallback(async () => {
    if (hfRef.current) return;
    setError("");
    setNotice("");
    audioRef.current?.pause();
    const mime = pickRecorderMime();
    if (!navigator.mediaDevices?.getUserMedia || !mime) {
      setError("المتصفح ده مش بيدعم تسجيل الصوت. اكتب سؤالك تحت.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 });
      recRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (ev) => ev.data.size && chunksRef.current.push(ev.data);
      rec.onstop = async () => {
        stopTracks();
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size < 2000) { setPhase("idle"); setError("التسجيل قصير. اضغط واتكلم."); return; }
        send({ kind: "voice", audio_base64: await blobToBase64(blob), mime });
      };
      rec.start(250);
      setSeconds(0);
      setPhase("recording");
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - startedAt) / 1000);
        setSeconds(s);
        if (s >= VOICE_MAX_SECONDS) stopRecording();
      }, 250);
    } catch {
      setError("مقدرتش أفتح المايك. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.");
      setPhase("idle");
    }
  }, [send, setPhase, stopRecording]);

  const onPointerDown = () => {
    if (hfRef.current) return; // وضع الاستماع المستمر بيتقفل من زرّه
    pressAtRef.current = Date.now();
    if (phase === "idle" || phase === "speaking") startRecording();
    else if (phase === "recording") stopRecording();
  };
  const onPointerUp = () => {
    if (hfRef.current) return;
    if (phase === "recording" && Date.now() - pressAtRef.current > 900) stopRecording();
  };

  const busy = phase === "thinking";
  const needsTap = handsFree && health === "needs-tap";
  const status = handsFree
    ? needsTap ? "الصوت اتوقف من الجهاز — دوس «كمل» عشان نكمّل"
    : health === "retrying" ? `في مشكلة مؤقتة — بحاول تاني بعد ${retryInSec} ث`
    : phase === "listening" ? "بسمعك… اتكلم وأنا هرد لما تسكت"
    : phase === "recording" ? `سامعك… ${seconds} ث — هبعت السؤال لما تسكت ثانية ونص`
    : phase === "thinking" ? "بجهّز الإجابة من بيانات التطبيق…"
    : phase === "speaking" ? "ياسمين بتجاوب… هسمعك بعد ما تخلص"
    : "الاستماع المستمر شغال"
    : phase === "recording" ? `بسمعك… ${seconds} ث — دوس تاني للإرسال`
    : phase === "thinking" ? "بجهّز الإجابة من بيانات التطبيق…"
    : phase === "speaking" ? "ياسمين بتجاوب…"
    : "دوس على المايك واسأل بصوتك";

  return {
    phase, seconds, turns, error, notice, text, setText, remaining,
    startRecording, stopRecording, onPointerDown, onPointerUp, send, play,
    handsFree, toggleHandsFree, stopHandsFree, level,
    health, needsTap, resumeSession, retryInSec, wakeLock: wakeLockState,
    busy, status,
  };
}
