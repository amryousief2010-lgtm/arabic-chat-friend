import { Ear, MonitorSmartphone, TriangleAlert } from "lucide-react";
import { BRAND } from "@/config/aiReports";
import type { HandsFreeHealth, VoicePhase, WakeLockState } from "@/hooks/useVoiceAssistant";
import { cn } from "@/lib/utils";

/** حالة الاستماع المستمر للعرض: بسمعك / سامعك / بفكّر / بتتكلم. */
export function handsFreeStateLabel(phase: VoicePhase, health: HandsFreeHealth = "ok") {
  if (health === "needs-tap") return "محتاج «كمل»";
  if (health === "retrying") return "بحاول تاني";
  switch (phase) {
    case "listening": return "بسمعك";
    case "recording": return "سامعك";
    case "thinking": return "بفكّر";
    case "speaking": return "ياسمين بتتكلم";
    default: return "جاهز";
  }
}
export const handsFreeStateColor = (phase: VoicePhase, health: HandsFreeHealth = "ok") =>
  health !== "ok" ? BRAND.orange : phase === "recording" ? BRAND.orange : phase === "thinking" ? BRAND.purple : BRAND.magenta;

const wakeLockNote = (w: WakeLockState) =>
  w === "on" ? "الشاشة هتفضل منوّرة طول ما الاستماع شغال"
  : w === "unsupported" ? "المتصفح ده مش بيدعم إبقاء الشاشة منوّرة. لو الشاشة اتقفلت الاستماع هيقف مؤقتًا لحد ما ترجع للصفحة."
  : w === "denied" ? "الجهاز منع إبقاء الشاشة منوّرة (وفّر طاقة؟). لو الشاشة اتقفلت الاستماع هيقف مؤقتًا."
  : "";

type Props = {
  on: boolean;
  phase: VoicePhase;
  level: number;
  onToggle: () => void;
  health?: HandsFreeHealth;
  wakeLock?: WakeLockState;
  retryInSec?: number;
  onResume?: () => void;
  compact?: boolean;
  testIdPrefix?: string;
};

/** زرار تشغيل/إيقاف الاستماع المستمر + حالة واضحة + مؤشر مستوى الصوت + «كمل» لو المتصفح طلب لمسة. */
export function HandsFreeToggle({ on, phase, level, onToggle, health = "ok", wakeLock = "off", retryInSec = 0, onResume, compact, testIdPrefix = "voice" }: Props) {
  const color = on ? handsFreeStateColor(phase, health) : BRAND.purple;
  const note = on ? wakeLockNote(wakeLock) : "";
  return (
    <div className="flex flex-col items-start gap-[8px]" dir="rtl">
      <div className="flex flex-wrap items-center gap-[8px]">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={on ? "إيقاف الاستماع المستمر" : "تشغيل الاستماع المستمر"}
          data-testid={`${testIdPrefix}-handsfree-toggle`}
          onClick={onToggle}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border font-semibold transition-colors",
            compact ? "px-[13px] py-[5px] text-[11px]" : "px-4 py-1.5 text-xs",
          )}
          style={on ? { background: color, borderColor: color, color: "#fff" } : { borderColor: `${BRAND.purple}55`, color: BRAND.purple }}
        >
          <Ear className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
          {on ? "الاستماع المستمر: شغّال — دوس للإيقاف" : "الاستماع المستمر: مقفول"}
        </button>
        {on && (
          <div className="flex items-center gap-2" data-testid={`${testIdPrefix}-handsfree-state`} data-phase={phase} data-health={health} aria-live="polite">
            <span className="flex h-4 items-end gap-[3px]" aria-hidden>
              {[0.2, 0.4, 0.6, 0.8, 1].map((th, i) => (
                <span key={i} className="w-[3px] rounded-full transition-all" style={{ height: 4 + i * 3, background: level >= th ? color : `${color}33` }} />
              ))}
            </span>
            <span className={cn("font-bold", compact ? "text-[11px]" : "text-xs")} style={{ color }}>
              {handsFreeStateLabel(phase, health)}{health === "retrying" && retryInSec > 0 ? ` (${retryInSec} ث)` : ""}
            </span>
          </div>
        )}
      </div>
      {on && health === "needs-tap" && onResume && (
        <button
          type="button"
          onClick={onResume}
          data-testid={`${testIdPrefix}-handsfree-resume`}
          className={cn("w-full rounded-[13px] font-extrabold text-white shadow-lg", compact ? "py-[13px] text-base" : "py-4 text-lg")}
          style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.magenta})` }}
        >
          كمل
        </button>
      )}
      {note && (
        <p className={cn("flex items-start gap-1 text-muted-foreground", compact ? "text-[10px] leading-4" : "text-[11px] leading-5")} data-testid={`${testIdPrefix}-wakelock-note`} data-wakelock={wakeLock}>
          {wakeLock === "on" ? <MonitorSmartphone className="mt-0.5 h-3 w-3 shrink-0" /> : <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" style={{ color: BRAND.orange }} />}
          {note}
        </p>
      )}
    </div>
  );
}
