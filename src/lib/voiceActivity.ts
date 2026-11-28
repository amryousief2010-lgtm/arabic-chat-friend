/**
 * كشف النطق (VAD) للمساعد الصوتي في وضع الاستماع المستمر.
 * منطق نقي بلا اعتماد على المتصفح: بنغذّيه بقيمة RMS كل ~50ms وبيرجّع أحداث.
 * - الكلام يبدأ لما الطاقة تعدّي العتبة (متكيّفة مع ضجيج الغرفة).
 * - الجملة تنتهي بعد صمت متواصل `silenceMs` (1.5 ث افتراضيًا).
 * - أقل من `minSpeechMs` (0.6 ث) من النطق الفعلي يتحسب ضجيج ويتجاهل.
 * - `noSpeechTimeoutMs` اختياري: افتراضيًا مفيش إيقاف تلقائي (الجلسة بتفضل لحد ما المستخدم يقفلها).
 */
export const VAD_DEFAULTS = {
  silenceMs: 1500,
  minSpeechMs: 600,
  /** Infinity = مفيش إيقاف تلقائي (قرار م. عمرو 28-11-2026: الجلسة تفضل لحد ما يقفلها بنفسه). */
  noSpeechTimeoutMs: Number.POSITIVE_INFINITY,
  maxUtteranceMs: 40_000,
  /** أقل عتبة لبداية الكلام (RMS من 0 لـ1). */
  minStartThreshold: 0.02,
  /** العتبة = ضجيج الخلفية × المعامل ده (بحد أدنى minStartThreshold). */
  noiseFactor: 3,
  /** عتبة الاستمرار أقل من عتبة البداية (hysteresis). */
  endRatio: 0.6,
  /** سرعة تكيّف تقدير الضجيج. */
  noiseAlpha: 0.05,
  /** أول مدة بعد التشغيل بنقيس فيها ضجيج الغرفة قبل ما نبدأ نكشف كلام. */
  calibrateMs: 400,
  /** سقف تقدير الضجيج، عشان لو اتكلمت وقت المعايرة العتبة ماتبقاش عالية جدًا. */
  maxNoise: 0.04,
} as const;

export type VadConfig = { -readonly [K in keyof typeof VAD_DEFAULTS]: number };

export type VadEvent =
  | { type: "speech-start"; at: number }
  | { type: "utterance"; at: number; speechMs: number; durationMs: number; forced?: boolean }
  | { type: "noise"; at: number; speechMs: number }
  | { type: "timeout"; at: number };

export class VadEngine {
  private cfg: VadConfig;
  private noise = 0.005;
  private inSpeech = false;
  private speechMs = 0;
  private speechStartAt = 0;
  private lastVoiceAt = 0;
  private lastT = 0;
  private waitSince = 0;
  private started = false;
  private calibrateUntil = 0;
  private calibFrames: number[] = [];

  constructor(cfg: Partial<VadConfig> = {}) {
    this.cfg = { ...VAD_DEFAULTS, ...cfg };
  }

  get startThreshold() {
    return Math.max(this.cfg.minStartThreshold, this.noise * this.cfg.noiseFactor);
  }
  get speaking() {
    return this.inSpeech;
  }

  /** نبدأ/نرجع نستمع (بعد الإجابة مثلًا) ونصفّر عدّاد «مفيش كلام». */
  reset(now: number) {
    this.inSpeech = false;
    this.speechMs = 0;
    this.lastT = now;
    this.waitSince = now;
    if (!this.started) {
      this.calibrateUntil = now + this.cfg.calibrateMs;
      this.calibFrames = [];
    }
    this.started = true;
  }

  /** معايرة الضجيج من جديد (بعد ما النظام يوقف المايك ونرجع نشغّله، الغرفة ممكن تكون اتغيّرت). */
  recalibrate(now: number) {
    this.inSpeech = false;
    this.speechMs = 0;
    this.lastT = now;
    this.waitSince = now;
    this.calibrateUntil = now + this.cfg.calibrateMs;
    this.calibFrames = [];
    this.started = true;
  }

  get calibrating() {
    return this.calibFrames.length > 0 || this.lastT <= this.calibrateUntil;
  }

  private finishCalibration() {
    const f = [...this.calibFrames].sort((a, b) => a - b);
    this.calibFrames = [];
    if (!f.length) return;
    // متوسط أهدى نص الإطارات: ثابت قدام كلام بدأ بدري
    const low = f.slice(0, Math.max(1, Math.ceil(f.length / 2)));
    this.noise = Math.min(this.cfg.maxNoise, low.reduce((a, b) => a + b, 0) / low.length);
  }

  push(rms: number, now: number): VadEvent[] {
    if (!this.started) this.reset(now);
    const dt = Math.max(0, Math.min(now - this.lastT, 250));
    this.lastT = now;
    const out: VadEvent[] = [];
    if (now <= this.calibrateUntil) {
      this.calibFrames.push(rms);
      return out;
    }
    if (this.calibFrames.length) this.finishCalibration();
    const thr = this.inSpeech ? this.startThreshold * this.cfg.endRatio : this.startThreshold;
    const voiced = rms >= thr;

    if (!this.inSpeech) {
      if (voiced) {
        this.inSpeech = true;
        this.speechMs = dt;
        this.speechStartAt = now;
        this.lastVoiceAt = now;
        out.push({ type: "speech-start", at: now });
      } else {
        this.noise += this.cfg.noiseAlpha * (rms - this.noise);
        if (now - this.waitSince >= this.cfg.noSpeechTimeoutMs) {
          this.waitSince = now;
          out.push({ type: "timeout", at: now });
        }
      }
      return out;
    }

    if (voiced) {
      this.speechMs += dt;
      this.lastVoiceAt = now;
    }
    const durationMs = now - this.speechStartAt;
    const silentFor = now - this.lastVoiceAt;
    const forced = durationMs >= this.cfg.maxUtteranceMs;
    if (silentFor >= this.cfg.silenceMs || forced) {
      const speechMs = this.speechMs;
      this.inSpeech = false;
      this.speechMs = 0;
      this.waitSince = now;
      if (speechMs >= this.cfg.minSpeechMs) {
        out.push({ type: "utterance", at: now, speechMs, durationMs, ...(forced && silentFor < this.cfg.silenceMs ? { forced: true } : {}) });
      } else {
        out.push({ type: "noise", at: now, speechMs });
      }
    }
    return out;
  }
}

/** RMS لعيّنات من AnalyserNode.getFloatTimeDomainData. */
export function rmsOf(buf: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, buf.length));
}
