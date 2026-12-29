import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Volume2, Send, EyeOff, X, AlertTriangle, Ear, Wrench, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BRAND } from "@/config/aiReports";
import { canUseVoiceAssistant, VOICE_SUGGESTIONS } from "@/config/voiceAssistant";
import { useAuth } from "@/hooks/useAuth";
import { useCompactFloating } from "@/hooks/useCompactFloating";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useVoiceFabPreference } from "@/hooks/useVoiceFabPreference";
import { useDevAssistantMembership } from "@/hooks/useDevAssistantMembership";

const DevAssistantPanel = lazy(() => import("@/components/aiAssistant/DevAssistantPanel"));
import { VoiceTurnCard } from "@/components/aiAssistant/VoiceAssistantPanel";
import { HandsFreeToggle, handsFreeStateColor, handsFreeStateLabel } from "@/components/aiAssistant/HandsFreeToggle";
import { HotlinePullCard } from "@/components/aiAssistant/HotlinePullCard";
import { canPullHotlineCalls, isHotlinePullIntent } from "@/lib/aiAssistant/hotlinePullIntent";
import { cn } from "@/lib/utils";

/**
 * مسافات النسبة الذهبية: 8، 13، 21، 34، 55، 89.
 * الزر على جهة النهاية في RTL (يسار الشاشة) لأن السايدبار على اليمين.
 * الساعة العائمة 56px عند end-4؛ الزر يتزاح عنها 13px باتجاه وسط الصفحة (end: 85px)
 * إلا في الوضع المضغوط على الموبايل حيث الساعة بتتخبّى فياخذ مكانها.
 */
const FAB = 55;

export default function VoiceAssistantFab() {
  const { user, roles } = useAuth();
  const compact = useCompactFloating();
  const { hidden, setHidden } = useVoiceFabPreference(user?.id);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "dev">("info");
  const devMembership = useDevAssistantMembership();
  const rootRef = useRef<HTMLDivElement>(null);
  const voice = useVoiceAssistant();
  const allowed = canUseVoiceAssistant(roles);
  const canPull = canPullHotlineCalls(roles);
  const [hotlineOpen, setHotlineOpen] = useState(false);
  const submitQuestion = (q: string) => {
    if (isHotlinePullIntent(q)) {
      if (canPull) setHotlineOpen(true);
      voice.setText("");
      return;
    }
    voice.send({ kind: "voice_text", question: q });
    voice.setText("");
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  // قفل اللوحة مايقفلش الاستماع (الجلسة بتفضل لحد ما م. عمرو يقفلها) والزر العائم بيفضل بيبيّن إن المايك شغال.
  // بس لو الزر اتخبّى (قرار صريح) أو الصلاحية راحت: المايك لازم يتقفل عشان مايفضلش مفتوح من غير أي مؤشر.
  const { stopHandsFree } = voice;
  useEffect(() => {
    if (hidden || !allowed) stopHandsFree();
  }, [hidden, allowed, stopHandsFree]);

  if (!allowed) return null;

  if (hidden) {
    return (
      <button
        type="button"
        aria-label="إظهار المساعد الصوتي"
        data-testid="voice-fab-tab"
        onClick={() => { setHidden(false); setOpen(true); }}
        className="font-cairo fixed z-[45] end-0 top-[38.2%] flex h-[55px] w-[34px] -translate-y-1/2 items-center justify-center rounded-s-[13px] text-white shadow-lg"
        style={{ background: `linear-gradient(180deg, ${BRAND.magenta}, ${BRAND.purple})` }}
        title="إظهار المساعد الصوتي"
      >
        <Mic className="h-[21px] w-[21px]" />
      </button>
    );
  }

  const ring = voice.phase === "recording" ? BRAND.orange : BRAND.magenta;

  return (
    <div
      ref={rootRef}
      dir="rtl"
      className={cn(
        "font-cairo pointer-events-none fixed z-[60] flex flex-col items-stretch gap-[13px]",
        open
          ? cn("inset-x-3 bottom-24 md:inset-x-auto md:end-[85px] md:bottom-6", activeTab === "dev" ? "md:w-[540px]" : "md:w-[377px]")
          : cn("bottom-24 md:bottom-6", compact ? "end-4" : "end-[85px]"),
      )}
      data-testid="voice-fab-root"
    >
      {open && (
        <div
          className="pointer-events-auto flex max-h-[min(68vh,34rem)] w-full flex-col overflow-hidden rounded-[21px] bg-background"
          style={{ boxShadow: `0 13px 34px ${BRAND.purple}40` }}
          data-testid="voice-fab-panel"
          role="dialog"
          aria-label="مساعد نعام الصوتي"
        >
          <div className="flex items-center gap-[13px] px-[21px] py-[13px] text-white" style={{ background: `linear-gradient(135deg, ${BRAND.purple}, ${BRAND.magenta})` }}>
            <Mic className="h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold leading-none">مساعد نعام الصوتي</p>
              {voice.remaining != null && <p className="mt-1 text-[11px] opacity-90">باقي {voice.remaining} سؤال النهارده</p>}
            </div>
            <button type="button" aria-label="إخفاء الزر العائم" data-testid="voice-fab-hide" title="إخفاء الزر"
              onClick={() => { voice.stopHandsFree(); setOpen(false); setHidden(true); }}
              className="grid h-[34px] w-[34px] place-items-center rounded-[13px] bg-white/15 hover:bg-white/25">
              <EyeOff className="h-4 w-4" />
            </button>
            <button type="button" aria-label="إغلاق اللوحة" data-testid="voice-fab-close"
              onClick={() => setOpen(false)}
              className="grid h-[34px] w-[34px] place-items-center rounded-[13px] bg-white/15 hover:bg-white/25">
              <X className="h-4 w-4" />
            </button>
          </div>

          {devMembership.isMember && devMembership.member && (
            <div className="flex items-center gap-1 border-b bg-muted/30 px-[13px] py-1.5" role="tablist" aria-label="أوضاع المساعد">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "info"}
                data-testid="voice-fab-tab-info"
                onClick={() => setActiveTab("info")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors",
                  activeTab === "info" ? "bg-background text-purple-800 shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Info className="h-3.5 w-3.5" />
                معلومات
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "dev"}
                data-testid="voice-fab-tab-dev"
                onClick={() => setActiveTab("dev")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors",
                  activeTab === "dev" ? "bg-purple-700 text-white shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Wrench className="h-3.5 w-3.5" />
                تطوير
              </button>
            </div>
          )}

          {activeTab === "dev" && devMembership.isMember && devMembership.member ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-[13px]">
              <Suspense fallback={<div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> جاري تحميل وضع التطوير...</div>}>
                <DevAssistantPanel member={devMembership.member} compact />
              </Suspense>
            </div>
          ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-[13px] overflow-y-auto p-[13px]">
            <div className="flex items-center gap-[13px]">
              <button
                type="button"
                aria-label={voice.handsFree ? "إيقاف الاستماع المستمر" : voice.phase === "recording" ? "إيقاف وإرسال" : "ابدأ التسجيل"}
                disabled={voice.busy && !voice.handsFree}
                onPointerDown={voice.handsFree ? undefined : voice.onPointerDown}
                onPointerUp={voice.handsFree ? undefined : voice.onPointerUp}
                onClick={voice.handsFree ? voice.toggleHandsFree : undefined}
                data-testid="voice-fab-mic"
                className="relative grid h-[55px] w-[55px] shrink-0 select-none place-items-center rounded-full text-white transition-transform active:scale-95 disabled:opacity-70"
                style={{
                  background: `linear-gradient(135deg, ${BRAND.magenta}, ${BRAND.purple})`,
                  boxShadow: `0 0 0 ${voice.phase === "recording" ? 6 : voice.handsFree ? 4 + Math.round(voice.level * 6) : 4}px ${ring}33`,
                  touchAction: "none",
                }}
              >
                {voice.phase === "recording" && <span className="absolute inset-0 animate-ping rounded-full" style={{ background: `${BRAND.orange}33` }} />}
                {voice.busy ? <Loader2 className="h-6 w-6 animate-spin" /> : voice.phase === "recording" && !voice.handsFree ? <Square className="h-5 w-5" /> : voice.phase === "speaking" ? <Volume2 className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </button>
              <p className="text-xs font-semibold leading-5" style={{ color: voice.phase === "recording" ? BRAND.orange : BRAND.purple }} data-testid="voice-fab-status">
                {voice.status}
              </p>
              {voice.phase === "speaking" && <Badge className="ms-auto text-[10px]" style={{ background: BRAND.orange }}>بتتكلم</Badge>}
            </div>

            <HandsFreeToggle compact on={voice.handsFree} phase={voice.phase} level={voice.level} onToggle={voice.toggleHandsFree} health={voice.health} wakeLock={voice.wakeLock} retryInSec={voice.retryInSec} onResume={voice.resumeSession} testIdPrefix="voice-fab" />
            {voice.notice && <p className="text-[11px] font-semibold text-muted-foreground" data-testid="voice-fab-notice">{voice.notice}</p>}

            <div className="flex flex-wrap gap-[8px]">
              {VOICE_SUGGESTIONS.slice(0, 3).map((s) => (
                <button key={s} type="button" disabled={voice.busy || (voice.phase === "recording" && !voice.handsFree)}
                  onClick={() => submitQuestion(s)}
                  className="rounded-full border px-[13px] py-[5px] text-[11px] font-semibold hover:bg-muted disabled:opacity-50"
                  style={{ borderColor: `${BRAND.purple}33`, color: BRAND.purple }}>
                  {s}
                </button>
              ))}
            </div>

            {canPull && (
              <button
                type="button"
                data-testid="hotline-pull-quick-fab"
                onClick={() => setHotlineOpen(true)}
                className="w-full rounded-full border px-[13px] py-[5px] text-[11px] font-semibold hover:bg-muted"
                style={{ borderColor: `${BRAND.magenta}55`, color: BRAND.magenta }}
              >
                سحب مكالمات الخط الساخن
              </button>
            )}
            {hotlineOpen && canPull && <HotlinePullCard onClose={() => setHotlineOpen(false)} />}

            <form className="flex gap-[8px]" onSubmit={(e) => { e.preventDefault(); const q = voice.text.trim(); if (q.length > 1) submitQuestion(q); }}>
              <Input value={voice.text} onChange={(e) => voice.setText(e.target.value)} placeholder="أو اكتب سؤالك…" disabled={voice.busy} maxLength={300} className="h-[34px] text-sm" />
              <Button type="submit" size="icon" className="h-[34px] w-[34px] shrink-0" disabled={voice.busy || voice.text.trim().length < 2} style={{ background: BRAND.purple }}>
                <Send className="h-4 w-4" />
              </Button>
            </form>

            {voice.error && (
              <p className="flex items-start gap-1 text-xs font-semibold text-destructive">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {voice.error}
              </p>
            )}

            <div className="space-y-[13px]" data-testid="voice-fab-turns">
              {voice.turns.map((t) => <VoiceTurnCard key={t.id} t={t} play={voice.play} />)}
            </div>
          </div>
          )}
        </div>
      )}

      {!open && voice.handsFree && voice.needsTap && (
        <button
          type="button"
          onClick={voice.resumeSession}
          data-testid="voice-fab-closed-resume"
          className="pointer-events-auto rounded-[21px] px-[34px] py-[21px] text-xl font-extrabold text-white shadow-xl"
          style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.magenta})` }}
        >
          كمل
        </button>
      )}

      {!open && (
        <div className="pointer-events-auto relative" style={{ width: FAB, height: FAB }}>
          {voice.handsFree ? (
            <button
              type="button"
              aria-label="إيقاف الاستماع المستمر"
              data-testid="voice-fab-stop"
              title="إيقاف الاستماع المستمر"
              onClick={voice.toggleHandsFree}
              className="absolute z-10 grid h-[28px] w-[28px] place-items-center rounded-full text-white shadow ring-2 ring-background"
              style={{ top: -10, insetInlineStart: -10, background: BRAND.orange }}
            >
              <Square className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="إخفاء المساعد الصوتي"
              data-testid="voice-fab-hide"
              title="إخفاء الزر"
              onClick={() => { voice.stopHandsFree(); setHidden(true); }}
              className="absolute z-10 grid h-[21px] w-[21px] place-items-center rounded-full bg-background text-muted-foreground shadow ring-1 ring-border hover:text-foreground"
              style={{ top: -8, insetInlineStart: -8 }}
            >
              <EyeOff className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            aria-label={voice.handsFree ? "فتح المساعد الصوتي (الاستماع المستمر شغال)" : "فتح المساعد الصوتي"}
            data-testid="voice-fab"
            onClick={() => setOpen(true)}
            className="relative grid h-full w-full place-items-center rounded-full text-white transition-transform hover:scale-105 active:scale-95"
            style={{
              background: `linear-gradient(135deg, ${BRAND.magenta}, ${BRAND.purple})`,
              boxShadow: voice.handsFree
                ? `0 0 0 ${3 + Math.round(voice.level * 6)}px ${handsFreeStateColor(voice.phase, voice.health)}66, 0 8px 21px ${BRAND.purple}55`
                : `0 8px 21px ${BRAND.purple}55`,
            }}
          >
            {voice.handsFree && <span className="absolute inset-0 animate-ping rounded-full" style={{ background: `${handsFreeStateColor(voice.phase, voice.health)}22` }} />}
            {voice.handsFree ? <Ear className="relative h-[26px] w-[26px]" /> : <Mic className="h-[26px] w-[26px]" />}
          </button>
          {voice.handsFree && (
            <span
              data-testid="voice-fab-indicator"
              data-phase={voice.phase}
              data-health={voice.health}
              className="absolute left-1/2 top-full mt-[5px] -translate-x-1/2 whitespace-nowrap rounded-full px-[8px] py-[2px] text-[10px] font-bold text-white shadow"
              style={{ background: handsFreeStateColor(voice.phase, voice.health) }}
            >
              {handsFreeStateLabel(voice.phase, voice.health)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
