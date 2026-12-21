import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";
import { COCGO_COLORS as C, GOLDEN as G } from "@/lib/cocgo/format";
import { subscribeToUpdateAvailable } from "@/lib/updateChecker";
import { COCGO_INSTALL_DISMISS_KEY, installBannerMode, isInstallDismissed } from "@/lib/cocgo/pwaInstall";
import { UPDATE_RELOAD_KEY, applyCocgoUpdate, isCocgoIdle, mayAutoReload } from "@/lib/cocgo/pwaUpdate";
import { Btn, font } from "./ui";
import { CocgoInstallSheet, openInstallSheet, useCocgoInstall } from "./CocgoInstall";

/** Install-to-home-screen banner + new-version bar for the /go portal (rendered once in CocgoApp). */

function readDismissed(): boolean {
  try { return isInstallDismissed(Date.now(), localStorage.getItem(COCGO_INSTALL_DISMISS_KEY)); } catch { return false; }
}

function InstallBar({ stacked }: { stacked: boolean }) {
  const st = useCocgoInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());

  const dismiss = useCallback(() => {
    try { localStorage.setItem(COCGO_INSTALL_DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setDismissed(true);
  }, []);

  const install = useCallback(async () => {
    const outcome = await st.install();
    if (outcome === "dismissed") dismiss();
  }, [st, dismiss]);

  // Android: the one-tap prompt when Chrome fired it, otherwise (after `3s) the same banner with manual steps.
  const mode = installBannerMode({
    standalone: st.standalone, dismissed, ios: st.ios, android: st.android, hasPrompt: !!st.evt, waited: st.waited,
  });
  if (mode === "hidden") return null;

  return (
    <div role="region" aria-label="تثبيت التطبيق" className="rounded-2xl text-white shadow-lg"
      style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.magenta})`, padding: G.sm + 2, marginTop: stacked ? G.sm : 0 }}>
      <div className="flex items-start" style={{ gap: G.sm }}>
        <img src="/cocgo-icon-v2-192.png" alt="" width={G.xl} height={G.xl} style={{ borderRadius: G.sm, flexShrink: 0 }} />
        <div className="flex-1" style={{ minWidth: 0 }}>
          <div className="font-extrabold" style={{ fontSize: G.md }}>ثبّت تطبيق cocgo</div>
          {mode === "prompt" ? (
            <div style={{ fontSize: 13, opacity: 0.92 }}>يفتح من الشاشة الرئيسية زي أي تطبيق، وبيتحدّث لوحده.</div>
          ) : (
            <div style={{ fontSize: 13, opacity: 0.95, lineHeight: 1.7 }}>
              {mode === "ios"
                ? "من Safari: اضغط «مشاركة» ← «إضافة إلى الشاشة الرئيسية»."
                : "من قائمة Chrome ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."}
            </div>
          )}
        </div>
        <button onClick={dismiss} aria-label="لاحقًا" style={{ padding: G.xs, opacity: 0.9 }}><X size={20} /></button>
      </div>
      {mode === "prompt" ? (
        <Btn tone="orange" className="w-full" style={{ marginTop: G.sm }} onClick={() => void install()}>
          <span className="inline-flex items-center justify-center" style={{ gap: G.xs }}><Download size={18} />ثبّت التطبيق</span>
        </Btn>
      ) : (
        <Btn tone="orange" className="w-full" style={{ marginTop: G.sm }} onClick={openInstallSheet}>طريقة التثبيت</Btn>
      )}
    </div>
  );
}

function UpdateBar({ onVisible }: { onVisible: (v: boolean) => void }) {
  const [pending, setPending] = useState<string | null>(null);
  const idleTicks = useRef(0);

  useEffect(() => {
    const unsub = subscribeToUpdateAvailable((info) => setPending(info.remoteVersion));
    return () => { unsub(); };
  }, []);
  useEffect(() => { onVisible(!!pending); }, [pending, onVisible]);

  // New version found: reload by itself as soon as the courier is idle (2 quiet ticks in a row), else keep the bar.
  useEffect(() => {
    if (!pending) return;
    const tick = () => {
      let last: string | null = null;
      try { last = sessionStorage.getItem(UPDATE_RELOAD_KEY); } catch { /* ignore */ }
      if (!mayAutoReload(Date.now(), last)) return;
      if (isCocgoIdle()) { idleTicks.current += 1; } else { idleTicks.current = 0; }
      if (idleTicks.current >= 2) applyCocgoUpdate();
    };
    tick();
    const id = window.setInterval(tick, 3000);
    return () => window.clearInterval(id);
  }, [pending]);

  if (!pending) return null;
  return (
    <div role="status" className="flex items-center justify-between rounded-2xl text-white shadow-lg"
      style={{ background: C.orange, padding: `${G.sm}px ${G.md}px`, gap: G.sm }}>
      <div className="flex items-center font-bold" style={{ gap: G.sm, fontSize: G.md - 1 }}>
        <RefreshCw size={20} />في تحديث جديد
      </div>
      <button onClick={applyCocgoUpdate} className="rounded-xl font-extrabold"
        style={{ background: "#fff", color: C.orange, minHeight: G.xl - 6, padding: `0 ${G.md}px`, fontSize: G.md - 1 }}>
        حدّث
      </button>
    </div>
  );
}

export function CocgoPwaBars() {
  const [updateShown, setUpdateShown] = useState(false);
  return (
    <div dir="rtl" className="fixed inset-x-0 z-50 mx-auto flex flex-col pointer-events-none"
      style={{ ...font, bottom: G.xxl + G.sm + 2, maxWidth: 460, padding: `0 ${G.sm}px` }}>
      <div className="pointer-events-auto">
        <UpdateBar onVisible={setUpdateShown} />
        <InstallBar stacked={updateShown} />
      </div>
      <CocgoInstallSheet />
    </div>
  );
}
