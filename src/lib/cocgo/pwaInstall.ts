/** cocgo (/go) install-to-home-screen helpers (pure, unit-tested). */

export const COCGO_INSTALL_DISMISS_KEY = "cocgo-install-dismissed-at";
/** After «لاحقًا» the install banner comes back after 3 days. */
export const COCGO_INSTALL_RESHOW_MS = 3 * 24 * 60 * 60 * 1000;

/** True while the dismissal is still fresh (banner must stay hidden). Bad / future values count as not dismissed. */
export function isInstallDismissed(now: number, raw: string | null, windowMs = COCGO_INSTALL_RESHOW_MS): boolean {
  if (!raw) return false;
  const at = Number(raw);
  if (!Number.isFinite(at) || at <= 0 || at > now) return false;
  return now - at < windowMs;
}

/** iPhone / iPad (iPadOS reports itself as a Mac with touch). */
export function isIosDevice(ua: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && maxTouchPoints > 1;
}

/** Running as an installed app (Android display-mode or iOS home-screen launch). */
export function isStandaloneDisplay(env: {
  matchMedia?: (q: string) => { matches: boolean };
  navigatorStandalone?: boolean;
}): boolean {
  if (env.navigatorStandalone === true) return true;
  try {
    return !!env.matchMedia?.("(display-mode: standalone)").matches || !!env.matchMedia?.("(display-mode: fullscreen)").matches;
  } catch {
    return false;
  }
}

/** Browsers where iOS «Add to Home Screen» is not available (in-app webviews). */
export function isIosInAppBrowser(ua: string): boolean {
  return /FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|MicroMessenger|GSA\//i.test(ua);
}

/** Android phone / tablet browser. */
export function isAndroidDevice(ua: string): boolean {
  return /Android/i.test(ua);
}

/** If Chrome never fires beforeinstallprompt, Android still gets the banner (with manual steps) after this delay. */
export const COCGO_MANUAL_FALLBACK_MS = 3000;

export type InstallBannerMode = "hidden" | "prompt" | "ios" | "manual";

/**
 * What the install banner shows.
 * - standalone (already an installed app) → nothing
 * - dismissed within the last 3 days → nothing (the header / حسابي «تثبيت التطبيق» entry ignores this)
 * - Android with the early beforeinstallprompt event → one-tap install
 * - iPhone → Safari steps
 * - Android without the event after the wait → manual steps (⋮ menu)
 */
export function installBannerMode(s: {
  standalone: boolean; dismissed: boolean; ios: boolean; android: boolean; hasPrompt: boolean; waited: boolean;
}): InstallBannerMode {
  if (s.standalone || s.dismissed) return "hidden";
  if (s.hasPrompt) return "prompt";
  if (s.ios) return "ios";
  if (s.android && s.waited) return "manual";
  return "hidden";
}

/** Opens the same page in Chrome itself (leaves an installed coc / cocgo app window that captured the link). */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  const fallback = encodeURIComponent(u.href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

/** Subset of the (non-standard) BeforeInstallPromptEvent we use. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
}

declare global {
  interface Window {
    /** Captured early by the inline script in index.html (only on /go loads). */
    __cocgoBIP?: BeforeInstallPromptEvent | null;
  }
}
