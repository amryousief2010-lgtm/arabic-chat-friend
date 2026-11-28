import { Ear } from "lucide-react";
import { BRAND } from "@/config/aiReports";
import type { VoicePhase } from "@/hooks/useVoiceAssistant";
import { cn } from "@/lib/utils";

/** حالة الاستماع المستمر للعرض: بسمعك / سامعك / بفكّر / بتتكلم. */
export function handsFreeStateLabel(phase: VoicePhase) {
  switch (phase) {
    case "listening": return "بسمعك";
    case "recording": return "سامعك";
    case "thinking": return "بفكّر";
    case "speaking": return "ياسمين بتتكلم";
    default: return "جاهز";
  }
}
const stateColor = (phase: VoicePhase) =>
  phase === "recording" ? BRAND.orange : phase === "thinking" ? BRAND.purple : BRAND.magenta;

type Props = {
  on: boolean;
  phase: VoicePhase;
  level: number;
  onToggle: () => void;
  compact?: boolean;
  testIdPrefix?: string;
};

/** زرار تشغيل/إيقاف الاستماع المستمر + حالة واضحة + مؤشر مستوى الصوت. */
export function HandsFreeToggle({ on, phase, level, onToggle, compact, testIdPrefix = "voice" }: Props) {
  const color = on ? stateColor(phase) : BRAND.purple;
  return (
    <div className="flex flex-wrap items-center gap-[8px]" dir="rtl">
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
        {on ? "الاستماع المستمر: شغّال" : "الاستماع المستمر: مقفول"}
      </button>
      {on && (
        <div className="flex items-center gap-2" data-testid={`${testIdPrefix}-handsfree-state`} data-phase={phase} aria-live="polite">
          <span className="flex h-4 items-end gap-[3px]" aria-hidden>
            {[0.2, 0.4, 0.6, 0.8, 1].map((th, i) => (
              <span key={i} className="w-[3px] rounded-full transition-all" style={{ height: 4 + i * 3, background: level >= th ? color : `${color}33` }} />
            ))}
          </span>
          <span className={cn("font-bold", compact ? "text-[11px]" : "text-xs")} style={{ color }}>{handsFreeStateLabel(phase)}</span>
        </div>
      )}
    </div>
  );
}
