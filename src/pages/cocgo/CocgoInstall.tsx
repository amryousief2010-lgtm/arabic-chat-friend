import { useCallback, useEffect, useState } from "react";
import { Download, MoreVertical, Share, X } from "lucide-react";
import { COCGO_COLORS as C, GOLDEN as G } from "@/lib/cocgo/format";
import {
  COCGO_MANUAL_FALLBACK_MS, chromeIntentUrl, isAndroidDevice, isIosDevice, isIosInAppBrowser, isStandaloneDisplay,
  type BeforeInstallPromptEvent,
} from "@/lib/cocgo/pwaInstall";
import { Btn } from "./ui";

/** Shared install state for the /go portal: banner, header button, «حسابي» row and the install sheet all use it. */

export const OPEN_INSTALL_EVENT = "cocgo-open-install";

export function isStandaloneNow(): boolean {
  return isStandaloneDisplay({
    matchMedia: (q) => window.matchMedia(q),
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
}

export function useCocgoInstall() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(() => window.__cocgoBIP ?? null);
  const [installed, setInstalled] = useState(false);
  const [standalone, setStandalone] = useState<boolean>(() => isStandaloneNow());
  const [waited, setWaited] = useState(false);
  const ua = navigator.userAgent;
  const ios = isIosDevice(ua, navigator.maxTouchPoints);
  const android = isAndroidDevice(ua);

  useEffect(() => {
    const onBip = (e: Event) => { e.preventDefault(); window.__cocgoBIP = e as BeforeInstallPromptEvent; setEvt(e as BeforeInstallPromptEvent); };
    const onCustom = () => setEvt(window.__cocgoBIP ?? null);
    const onInstalled = () => { window.__cocgoBIP = null; setEvt(null); setInstalled(true); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("cocgo-bip", onCustom);
    window.addEventListener("appinstalled", onInstalled);
    const mq = window.matchMedia?.("(display-mode: standalone)");
    const onMq = () => setStandalone(isStandaloneNow());
    mq?.addEventListener?.("change", onMq);
    const t = window.setTimeout(() => setWaited(true), COCGO_MANUAL_FALLBACK_MS);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("cocgo-bip", onCustom);
      window.removeEventListener("appinstalled", onInstalled);
      mq?.removeEventListener?.("change", onMq);
      window.clearTimeout(t);
    };
  }, []);

  /** One-tap install when Chrome gave us the prompt; returns the outcome (null = no prompt available / failed). */
  const install = useCallback(async (): Promise<"accepted" | "dismissed" | null> => {
    const e = evt;
    if (!e) return null;
    try {
      await e.prompt();
      const choice = await e.userChoice;
      window.__cocgoBIP = null; // a prompt can only be used once
      setEvt(null);
      return choice.outcome;
    } catch { return null; }
  }, [evt]);

  return { evt, installed, standalone: standalone || installed, waited, ios, android, install };
}

/** Manual steps per platform (install sheet). */
export function ManualSteps({ ios, android }: { ios: boolean; android: boolean }) {
  const li = { marginBottom: G.xs, lineHeight: 1.8 } as const;
  if (ios) {
    return (
      <ol className="list-decimal" style={{ paddingInlineStart: G.lg - 2, fontSize: 14 }}>
        {isIosInAppBrowser(navigator.userAgent) && <li style={li}>افتح الرابط في Safari الأول.</li>}
        <li style={li}>اضغط <Share size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> «مشاركة».</li>
        <li style={li}>اختار «إضافة إلى الشاشة الرئيسية».</li>
      </ol>
    );
  }
  if (android) {
    return (
      <ol className="list-decimal" style={{ paddingInlineStart: G.lg - 2, fontSize: 14 }}>
        <li style={li}>من Chrome اضغط القائمة <MoreVertical size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> (النقط التلاتة فوق).</li>
        <li style={li}>اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li>
        <li style={li}>اضغط «تثبيت».</li>
      </ol>
    );
  }
  return <p style={{ fontSize: 14, lineHeight: 1.8 }}>افتح الرابط ده من موبايلك (Chrome على أندرويد أو Safari على آيفون) وبعدين ثبّت التطبيق.</p>;
}

export function openInstallSheet() { window.dispatchEvent(new Event(OPEN_INSTALL_EVENT)); }

/** Install sheet: opened from the banner / header button / «حسابي» row. Ignores the 3-day banner dismissal. */
export function CocgoInstallSheet() {
  const [open, setOpen] = useState(false);
  const st = useCocgoInstall();
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN_INSTALL_EVENT, on);
    return () => window.removeEventListener(OPEN_INSTALL_EVENT, on);
  }, []);
  useEffect(() => { if (st.installed) setOpen(false); }, [st.installed]);
  if (!open) return null;

  const close = () => setOpen(false);
  const go = async () => { const o = await st.install(); if (o === "accepted") close(); };
  const chromeHref = chromeIntentUrl(window.location.origin + "/go");

  return (
    <div role="dialog" aria-modal="true" aria-label="تثبيت التطبيق" className="fixed inset-0 z-[60] flex items-end justify-center pointer-events-auto" dir="rtl"
      style={{ background: "rgba(43,31,54,0.55)", fontFamily: "Cairo, sans-serif" }} onClick={close}>
      <div className="w-full bg-white" onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 460, borderRadius: G.md + "px " + G.md + "px 0 0", padding: G.md, paddingBottom: G.lg, color: "#2b1f36" }}>
        <div className="flex items-center justify-between" style={{ marginBottom: G.sm }}>
          <div className="flex items-center" style={{ gap: G.sm }}>
            <img src="/cocgo-icon-v2-192.png" alt="" width={G.xl} height={G.xl} style={{ borderRadius: G.sm }} />
            <b style={{ fontSize: G.md + 2, color: C.purple }}>تثبيت تطبيق cocgo</b>
          </div>
          <button onClick={close} aria-label="إغلاق" style={{ padding: G.xs }}><X size={22} /></button>
        </div>

        {st.standalone ? (
          <div style={{ fontSize: 14, lineHeight: 1.8 }}>
            <p style={{ marginBottom: G.sm }}>✅ إنت فاتح من تطبيق مثبّت على الموبايل (مفيش شريط عنوان).</p>
            {st.android && (
              <>
                <p style={{ marginBottom: G.sm, color: "#6b5b78" }}>
                  لو الأيقونة اللي فتحت منها هي أيقونة <b>coc</b> مش <b>cocgo</b>، يبقى الرابط اتفتح جوّه تطبيق coc. افتحه في Chrome وثبّت منه:
                </p>
                <a href={chromeHref} className="rounded-xl font-bold inline-flex items-center justify-center w-full"
                  style={{ background: C.orange, color: "#fff", minHeight: G.xl, fontSize: G.md }}>فتح في Chrome</a>
              </>
            )}
          </div>
        ) : st.evt ? (
          <>
            <p style={{ fontSize: 14, lineHeight: 1.8, marginBottom: G.sm }}>يفتح من الشاشة الرئيسية زي أي تطبيق، وبيتحدّث لوحده.</p>
            <Btn tone="orange" className="w-full" onClick={() => void go()}>
              <span className="inline-flex items-center justify-center" style={{ gap: G.xs }}><Download size={18} />ثبّت التطبيق</span>
            </Btn>
          </>
        ) : (
          <>
            <ManualSteps ios={st.ios} android={st.android} />
            {st.android && (
              <p style={{ fontSize: 13, color: "#6b5b78", lineHeight: 1.8, marginTop: G.xs }}>
                لو فتحت الرابط من واتساب أو من تطبيق coc: افتحه في Chrome الأول —{" "}
                <a href={chromeHref} style={{ color: C.magenta, fontWeight: 700 }}>فتح في Chrome</a>.
                ولو التطبيق متثبّت قبل كده هتلاقي أيقونة cocgo على الشاشة الرئيسية.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Header icon: always reachable, hidden only when the app already runs as an installed window. */
export function CocgoInstallHeaderButton() {
  const st = useCocgoInstall();
  if (st.standalone) return null;
  return (
    <button onClick={openInstallSheet} aria-label="تثبيت التطبيق" title="تثبيت التطبيق" style={{ padding: G.xs }}>
      <Download size={22} />
    </button>
  );
}

/** «حسابي» row: permanent install entry (also reachable when the banner was dismissed). */
export function CocgoInstallRow() {
  const st = useCocgoInstall();
  return (
    <button onClick={openInstallSheet} className="w-full bg-white rounded-2xl flex items-center justify-between text-start"
      style={{ marginTop: G.md, padding: G.md, fontSize: G.md, color: C.purple }}>
      <span className="inline-flex items-center font-bold" style={{ gap: G.sm }}><Download size={20} />تثبيت التطبيق</span>
      <span style={{ fontSize: 12, color: "#6b5b78" }}>{st.standalone ? "مثبّت ✓" : "على الشاشة الرئيسية"}</span>
    </button>
  );
}
