import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { pickRecorderMime, VOICE_MAX_SECONDS, HANDS_FREE_SEGMENT_ROTATE_MS, HANDS_FREE_MAX_ERRORS } from "@/config/voiceAssistant";
import { VadEngine, rmsOf } from "@/lib/voiceActivity";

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
/** أخطاء الحد/الميزانية: مفيش فايدة نكمّل الاستماع بعدها. */
export const isHardStopError = (e: unknown) =>
  e instanceof VoiceApiError &&
  (["user_daily_limit", "global_daily_limit", "monthly_budget"].includes(e.code ?? "") || e.httpStatus === 402 || e.httpStatus === 429);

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

type Segment = { rec: MediaRecorder; chunks: Blob[]; startedAt: number; discard: boolean; mime: string };
type AudioCtxCtor = typeof AudioContext;

/** منطق المساعد الصوتي المشترك بين لوحة الصفحة والزر العائم. */
export function useVoiceAssistant() {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const [level, setLevel] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const pressAtRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // ── الاستماع المستمر ──
  const hfRef = useRef(false);
  const listeningRef = useRef(false); // بنغذّي الـVAD دلوقتي؟ (false وقت التفكير والكلام)
  const hfStreamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const vadRef = useRef<VadEngine | null>(null);
  const tickRef = useRef<number | null>(null);
  const segRef = useRef<Segment | null>(null);
  const speechStartRef = useRef(0);
  const errorsRef = useRef(0);
  const lastLevelRef = useRef(0);
  const sendRef = useRef<(body: Record<string, unknown>) => Promise<void>>(async () => {});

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

  // ───────── الاستماع المستمر: مقاطع التسجيل ─────────
  const openSegment = useCallback((): Segment | null => {
    const stream = hfStreamRef.current;
    const mime = pickRecorderMime();
    if (!stream || !mime) return null;
    const rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 });
    const seg: Segment = { rec, chunks: [], startedAt: Date.now(), discard: false, mime };
    rec.ondataavailable = (ev) => { if (ev.data.size) seg.chunks.push(ev.data); };
    rec.start(250);
    return seg;
  }, []);

  const closeSegment = (seg: Segment | null, discard: boolean) => {
    if (!seg) return;
    seg.discard = discard;
    try { if (seg.rec.state !== "inactive") seg.rec.stop(); } catch { /* ignore */ }
  };

  const clearHfTimers = () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = null;
  };

  const pauseListening = useCallback(() => {
    listeningRef.current = false;
    closeSegment(segRef.current, true);
    segRef.current = null;
  }, []);

  const stopHandsFree = useCallback((msg?: string) => {
    hfRef.current = false;
    listeningRef.current = false;
    clearHfTimers();
    closeSegment(segRef.current, true);
    segRef.current = null;
    hfStreamRef.current?.getTracks().forEach((t) => t.stop());
    hfStreamRef.current = null;
    analyserRef.current = null;
    try { void ctxRef.current?.close(); } catch { /* ignore */ }
    ctxRef.current = null;
    vadRef.current = null;
    lastLevelRef.current = 0;
    setLevel(0);
    setHandsFree(false);
    setPhase((p) => (p === "listening" || p === "recording" ? "idle" : p));
    if (msg) setNotice(msg);
  }, []);

  const startListening = useCallback(() => {
    if (!hfRef.current) { setPhase("idle"); return; }
    vadRef.current?.reset(Date.now());
    segRef.current = openSegment();
    listeningRef.current = true;
    setSeconds(0);
    setPhase("listening");
  }, [openSegment]);

  const sendUtterance = useCallback((seg: Segment) => {
    listeningRef.current = false;
    segRef.current = null;
    seg.rec.onstop = async () => {
      const blob = new Blob(seg.chunks, { type: seg.mime });
      if (!hfRef.current) return;
      if (blob.size < 2000) { startListening(); return; }
      await sendRef.current({ kind: "voice", audio_base64: await blobToBase64(blob), mime: seg.mime });
    };
    setPhase("thinking");
    try { if (seg.rec.state !== "inactive") seg.rec.stop(); } catch { startListening(); }
  }, [startListening]);

  const onVadTick = useCallback(() => {
    const analyser = analyserRef.current;
    const vad = vadRef.current;
    if (!analyser || !vad || !hfRef.current) return;
    let rms: number;
    if (typeof analyser.getFloatTimeDomainData === "function") {
      const buf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(buf);
      rms = rmsOf(buf);
    } else {
      const bytes = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(bytes);
      rms = rmsOf(Array.from(bytes, (b) => (b - 128) / 128));
    }
    const q = Math.min(1, Math.round(rms * 40) / 10);
    if (q !== lastLevelRef.current) { lastLevelRef.current = q; setLevel(q); }
    if (!listeningRef.current) return;

    const now = Date.now();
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
      } else if (ev.type === "timeout") {
        stopHandsFree("وقفت الاستماع لأنك ماتكلمتش دقيقة. دوس على المايك لما تحب نكمّل.");
        return;
      }
    }
    if (vad.speaking) {
      setSeconds(Math.floor((now - speechStartRef.current) / 1000));
    } else {
      // بنبدّل مسجّل المقطع كل شوية وإحنا ساكتين عشان الجملة ماتبدأش بصمت طويل
      const seg = segRef.current;
      if (seg && now - seg.startedAt >= HANDS_FREE_SEGMENT_ROTATE_MS) {
        const next = openSegment();
        closeSegment(seg, true);
        segRef.current = next;
      }
    }
  }, [openSegment, sendUtterance, startListening, stopHandsFree]);

  const startHandsFree = useCallback(async () => {
    if (hfRef.current) return;
    setError("");
    setNotice("");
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
    // لازم يتعمل جوه لمسة المستخدم (Safari): سياق الصوت + فتح تشغيل الرد
    const ctx = new Ctor();
    const a = getAudio();
    a.src = SILENT_WAV;
    a.play().catch(() => { /* ignore */ });
    try {
      void ctx.resume?.();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      hfStreamRef.current = stream;
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      vadRef.current = new VadEngine();
      errorsRef.current = 0;
      hfRef.current = true;
      setHandsFree(true);
      clearHfTimers();
      tickRef.current = window.setInterval(onVadTick, 50);
      startListening();
    } catch {
      try { void ctx.close(); } catch { /* ignore */ }
      setError("مقدرتش أفتح المايك. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.");
      setPhase("idle");
    }
  }, [onVadTick, startListening]);

  const toggleHandsFree = useCallback(() => {
    if (hfRef.current) {
      audioRef.current?.pause();
      stopHandsFree();
    } else {
      void startHandsFree();
    }
  }, [startHandsFree, stopHandsFree]);

  // الشاشة اتقفلت أو التبويب راح للخلفية: نقفل المايك (خصوصية + تكلفة)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden" && hfRef.current) {
        audioRef.current?.pause();
        stopHandsFree("وقفت الاستماع لأن الصفحة راحت للخلفية.");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [stopHandsFree]);

  useEffect(() => () => {
    stopTracks();
    audioRef.current?.pause();
    hfRef.current = false;
    clearHfTimers();
    closeSegment(segRef.current, true);
    hfStreamRef.current?.getTracks().forEach((t) => t.stop());
    try { void ctxRef.current?.close(); } catch { /* ignore */ }
  }, []);

  // بعد ما الرد يخلص (أو مفيش صوت): نرجع نسمع لو الاستماع المستمر شغال
  const settle = useCallback(() => {
    if (hfRef.current) startListening();
    else setPhase("idle");
  }, [startListening]);

  const play = useCallback((b64: string | null) => {
    if (!b64) return;
    if (hfRef.current) pauseListening();
    const a = getAudio();
    a.pause();
    a.src = `data:audio/mpeg;base64,${b64}`;
    setPhase("speaking");
    a.onended = settle;
    a.onerror = settle;
    a.play().catch(settle);
  }, [pauseListening, settle]);

  const handleResult = useCallback((data: {
    transcript: string;
    answer_text: string;
    audio_base64?: string | null;
    citations?: VoiceCitation[];
    unverified_numbers?: number[];
    usage?: { cost_usd?: number; timing?: { total_ms?: number } };
    limits?: { remaining?: number };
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
    };
    setTurns((t) => [turn, ...t].slice(0, 20));
    if (typeof data.limits?.remaining === "number") {
      setRemaining(data.limits.remaining);
      if (data.limits.remaining <= 0 && hfRef.current) {
        // آخر سؤال في الحد اليومي: نكمّل الرد ونقفل الاستماع
        stopHandsFree("خلص عدد أسئلتك النهارده، فقفلت الاستماع.");
      }
    }
    if (turn.audio) play(turn.audio);
    else settle();
  }, [play, settle, stopHandsFree]);

  const send = useCallback(async (body: Record<string, unknown>) => {
    if (hfRef.current) pauseListening();
    setPhase("thinking");
    setError("");
    setNotice("");
    try {
      const data = await invokeVoice(body);
      errorsRef.current = 0;
      handleResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "حصلت مشكلة. جرّب تاني.");
      if (hfRef.current) {
        errorsRef.current += 1;
        if (isHardStopError(e)) stopHandsFree();
        else if (errorsRef.current >= HANDS_FREE_MAX_ERRORS) stopHandsFree("وقفت الاستماع بعد كذا محاولة فاشلة ورا بعض. دوس على المايك وجرّب تاني.");
        else startListening();
      } else {
        setPhase("idle");
      }
    }
  }, [handleResult, pauseListening, startListening, stopHandsFree]);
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
  }, [send, stopRecording]);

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
  const status = handsFree
    ? phase === "listening" ? "بسمعك… اتكلم وأنا هرد لما تسكت"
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
    busy, status,
  };
}
