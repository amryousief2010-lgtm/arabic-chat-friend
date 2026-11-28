import { describe, expect, it } from "vitest";
import { VadEngine, rmsOf, VAD_DEFAULTS, type VadEvent } from "@/lib/voiceActivity";

const STEP = 50;
const SPEECH = 0.12;
const QUIET = 0.004;

/** بيغذّي المحرّك بإطارات كل 50ms: [مدة بالـms، مستوى RMS]. */
function run(segments: Array<[number, number]>, vad = new VadEngine(), t0 = 0) {
  const events: VadEvent[] = [];
  let t = t0;
  for (const [ms, rms] of segments) {
    for (let i = 0; i < ms / STEP; i++) {
      t += STEP;
      events.push(...vad.push(rms, t));
    }
  }
  return { events, t, vad };
}
const types = (e: VadEvent[]) => e.map((x) => x.type);

describe("rmsOf", () => {
  it("computes RMS", () => {
    expect(rmsOf([])).toBe(0);
    expect(rmsOf([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5);
  });
});

describe("VadEngine", () => {
  it("stays silent on quiet input", () => {
    expect(run([[5000, QUIET]]).events).toEqual([]);
  });

  it("sends the utterance after ~1.5s of silence, not before", () => {
    const early = run([[2000, QUIET], [2000, SPEECH], [1400, QUIET]]);
    expect(types(early.events)).toEqual(["speech-start"]);
    const full = run([[2000, QUIET], [2000, SPEECH], [1600, QUIET]]);
    expect(types(full.events)).toEqual(["speech-start", "utterance"]);
    const u = full.events[1] as Extract<VadEvent, { type: "utterance" }>;
    expect(u.speechMs).toBeGreaterThanOrEqual(1900);
    expect(u.speechMs).toBeLessThanOrEqual(2100);
  });

  it("ignores very short noise (<0.6s of speech)", () => {
    const { events } = run([[1000, QUIET], [400, SPEECH], [2000, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "noise"]);
  });

  it("accepts speech just over the 0.6s minimum", () => {
    const { events } = run([[1000, QUIET], [700, SPEECH], [2000, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "utterance"]);
  });

  it("keeps one utterance across a short pause (<1.5s)", () => {
    const { events } = run([[500, QUIET], [1000, SPEECH], [1000, QUIET], [1000, SPEECH], [1700, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "utterance"]);
  });

  it("splits into two utterances when the pause is longer than 1.5s", () => {
    const { events } = run([[500, QUIET], [1000, SPEECH], [1800, QUIET], [1000, SPEECH], [1700, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "utterance", "speech-start", "utterance"]);
  });

  it("by default never times out: 10 minutes of silence emit nothing", () => {
    const { events } = run([[600_000, QUIET]]);
    expect(events).toEqual([]);
  });

  it("optional timeout still works when configured (60s)", () => {
    const mk = () => new VadEngine({ noSpeechTimeoutMs: 60_000 });
    expect(run([[59_000, QUIET]], mk()).events).toEqual([]);
    expect(types(run([[60_500, QUIET]], mk()).events)).toEqual(["timeout"]);
  });

  it("still detects a question after a very long silence (3+ minutes)", () => {
    const { events } = run([[200_000, QUIET], [1200, SPEECH], [1700, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "utterance"]);
  });

  it("recalibrate() re-measures the room after a resume (quiet → noisy room)", () => {
    const vad = new VadEngine();
    run([[2000, QUIET]], vad);
    expect(vad.startThreshold).toBeCloseTo(0.02, 2);
    const t = 2000;
    vad.recalibrate(t);
    expect(vad.calibrating).toBe(true);
    // الغرفة بقت أعلى ضجيج بعد الاستئناف: مايتعدّش كلام
    const noisy = run([[3000, 0.03]], vad, t);
    expect(noisy.events).toEqual([]);
    expect(vad.startThreshold).toBeGreaterThan(0.06);
    expect(vad.calibrating).toBe(false);
  });

  it("recalibrate() drops a half-finished utterance", () => {
    const vad = new VadEngine();
    const a = run([[500, QUIET], [800, SPEECH]], vad);
    expect(vad.speaking).toBe(true);
    vad.recalibrate(a.t);
    expect(vad.speaking).toBe(false);
    const b = run([[3000, QUIET]], vad, a.t);
    expect(b.events).toEqual([]);
  });

  it("adapts the threshold to a noisy room", () => {
    const vad = new VadEngine();
    run([[3000, 0.03]], vad); // ضجيج خلفية عالي: بيتقاس في أول 400ms وبيتحدّث بعد كده
    expect(vad.startThreshold).toBeGreaterThan(0.06);
    const { events } = run([[1000, 0.05]], vad, 3000); // أقل من العتبة الجديدة
    expect(events).toEqual([]);
    const speech = run([[1000, 0.2], [1700, 0.03]], vad, 4000);
    expect(types(speech.events)).toEqual(["speech-start", "utterance"]);
  });

  it("hysteresis: quieter trailing words still count as speech", () => {
    const vad = new VadEngine();
    const thr = vad.startThreshold;
    const { events } = run([[500, QUIET], [800, SPEECH], [1000, thr * 0.7], [800, SPEECH], [1700, QUIET]], vad);
    expect(types(events)).toEqual(["speech-start", "utterance"]);
  });

  it("calibration: a constant noisy room never counts as speech", () => {
    const { events } = run([[10_000, 0.03]]);
    expect(events).toEqual([]);
  });

  it("calibration: speech right after switching on is still detected", () => {
    const { events } = run([[400, QUIET], [1000, SPEECH], [1700, QUIET]]);
    expect(types(events)).toEqual(["speech-start", "utterance"]);
  });

  it("force-sends a very long utterance", () => {
    const { events } = run([[500, QUIET], [VAD_DEFAULTS.maxUtteranceMs + 1000, SPEECH]]);
    const u = events.find((e) => e.type === "utterance") as Extract<VadEvent, { type: "utterance" }>;
    expect(u?.forced).toBe(true);
  });

  it("a frame gap (tab throttled) doesn't count as long speech", () => {
    const vad = new VadEngine();
    vad.reset(0);
    vad.push(SPEECH, 10_000); // فجوة 10 ثواني قبل أول إطار
    const out = vad.push(QUIET, 11_600);
    expect(out[0]?.type).toBe("noise");
  });
});
