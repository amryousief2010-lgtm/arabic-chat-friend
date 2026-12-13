import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Share, X } from "lucide-react";
import { COCGO_COLORS as C, GOLDEN as G } from "@/lib/cocgo/format";
import { subscribeToUpdateAvailable } from "@/lib/updateChecker";
import {
  COCGO_INSTALL_DISMISS_KEY, isInstallDismissed, isIosDevice, isIosInAppBrowser, isStandaloneDisplay,
  type BeforeInstallPromptEvent,
} from "@/lib/cocgo/pwaInstall";
import { UPDATE_RELOAD_KEY, applyCocgoUpdate, isCocgoIdle, mayAutoReload } from "@/lib/cocgo/pwaUpdate";
import { Btn, font } from "./ui";

/** Install-to-home-screen banner + new-version bar for the /go portal (rendered once in CocgoApp). */

function standalone(): boolean {
  return isStandaloneDisplay({
    matchMedia: (q) => window.matchMedia(q),
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
}

function readDismissed(): boolean {
  try { return isInstallDismissed(Date.now(), localStorage.getItem(COCGO_INSTALL_DISMISS_KEY)); } catch { return false; }
}

function InstallBar({ stacked }: { stacked: boolean }) {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(() => window.__cocgoBIP ?? null);
  const [hidden, setHidden] = useState<boolean>(() => standalone() || readDismissed());
  const ios = isIosDevice(navigator.userAgent, navigator.maxTouchPoints);

  useEffect(() => {
    const onBip = (e: Event) => { e.preventDefault(); window.__cocgoBIP = e as BeforeInstallPromptEvent; setEvt(e as BeforeInstallPromptEvent); };
    const onCustom = () => setEvt(window.__cocgoBIP ?? null);
    const onInstalled = () => { window.__cocgoBIP = null; setEvt(null); setHidden(true); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("cocgo-bip", onCustom);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("cocgo-bip", onCustom);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = useCallback(() => {
    try { localStorage.setItem(COCGO_INSTALL_DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setHidden(true);
  }, []);

  const install = useCallback(async () => {
    const e = evt;
    if (!e) return;
    try {
      await e.prompt();
      const choice = await e.userChoice;
      window.__cocgoBIP = null; // a prompt can only be used once
      setEvt(null);
      if (choice.outcome === "dismissed") dismiss();
    } catch { /* prompt already used / blocked */ }
  }, [evt, dismiss]);

  if (hidden) return null;
  const showAndroid = !!evt;
  const showIos = !evt && ios;
  if (!showAndroid && !showIos) return null;

  return (
    <div role="region" aria-label="تثبيت التطبيق" className="rounded-2xl text-white shadow-lg"
      style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.magenta})`, padding: G.sm + 2, marginTop: stacked ? G.sm : 0 }}>
      <div className="flex items-start" style={{ gap: G.sm }}>
        <img src="/cocgo-icon-v2-192.png" alt="" width={G.xl} height={G.xl} style={{ borderRadius: G.sm, flexShrink: 0 }} />
        <div className="flex-1" style={{ minWidth: 0 }}>
          <div className="font-extrabold" style={{ fontSize: G.md }}>ثبّت تطبيق cocgo</div>
          {showAndroid ? (
            <div style={{ fontSize: 13, opacity: 0.92 }}>يفتح من الشاشة الرئيسية زي أي تطبيق، وبيتحدّث لوحده.</div>
          ) : (
            <div style={{ fontSize: 13, opacity: 0.95, lineHeight: 1.7 }}>
              {isIosInAppBrowser(navigator.userAgent)
                ? "افتح الرابط في Safari الأول، وبعدين: "
                : "من Safari: "}
              اضغط <Share size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> «مشاركة» ← «إضافة إلى الشاشة الرئيسية».
            </div>
          )}
        </div>
        <button onClick={dismiss} aria-label="لاحقًا" style={{ padding: G.xs, opacity: 0.9 }}><X size={20} /></button>
      </div>
      {showAndroid && (
        <Btn tone="orange" className="w-full" style={{ marginTop: G.sm }} onClick={() => void install()}>
          <span className="inline-flex items-center justify-center" style={{ gap: G.xs }}><Download size={18} />ثبّت التطبيق</span>
        </Btn>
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
    </div>
  );
}
