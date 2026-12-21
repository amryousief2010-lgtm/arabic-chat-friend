import { describe, expect, it } from "vitest";
import {
  COCGO_INSTALL_RESHOW_MS, COCGO_MANUAL_FALLBACK_MS, chromeIntentUrl, installBannerMode, isAndroidDevice, isInstallDismissed, isIosDevice,
  isIosInAppBrowser, isStandaloneDisplay,
} from "./pwaInstall";
import { mayAutoReload } from "./pwaUpdate";

describe("install banner dismissal", () => {
  const now = 1_800_000_000_000;
  it("hidden within 3 days, shown again after", () => {
    expect(isInstallDismissed(now, String(now - 1000))).toBe(true);
    expect(isInstallDismissed(now, String(now - COCGO_INSTALL_RESHOW_MS + 1))).toBe(true);
    expect(isInstallDismissed(now, String(now - COCGO_INSTALL_RESHOW_MS))).toBe(false);
  });
  it("ignores missing / bad / future values", () => {
    expect(isInstallDismissed(now, null)).toBe(false);
    expect(isInstallDismissed(now, "abc")).toBe(false);
    expect(isInstallDismissed(now, String(now + 5000))).toBe(false);
  });
});

describe("platform detection", () => {
  it("iOS", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126")).toBe(false);
  });
  it("in-app browsers", () => {
    expect(isIosInAppBrowser("Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/450]")).toBe(true);
    expect(isIosInAppBrowser("Mozilla/5.0 (iPhone) Version/17.0 Safari/604.1")).toBe(false);
  });
  it("standalone", () => {
    expect(isStandaloneDisplay({ navigatorStandalone: true })).toBe(true);
    expect(isStandaloneDisplay({ matchMedia: (q) => ({ matches: q.includes("standalone") }) })).toBe(true);
    expect(isStandaloneDisplay({ matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isStandaloneDisplay({})).toBe(false);
  });
});

describe("auto-reload loop guard", () => {
  it("blocks a second automatic reload within 90s", () => {
    const now = 1_800_000_000_000;
    expect(mayAutoReload(now, null)).toBe(true);
    expect(mayAutoReload(now, String(now - 10_000))).toBe(false);
    expect(mayAutoReload(now, String(now - 91_000))).toBe(true);
  });
});

describe("install banner mode (Android fallback)", () => {
  const base = { standalone: false, dismissed: false, ios: false, android: true, hasPrompt: false, waited: false };
  it("android waits ~3s for beforeinstallprompt, then shows the manual steps", () => {
    expect(COCGO_MANUAL_FALLBACK_MS).toBe(3000);
    expect(installBannerMode(base)).toBe("hidden");
    expect(installBannerMode({ ...base, waited: true })).toBe("manual");
  });
  it("uses the one-tap prompt as soon as the event exists", () => {
    expect(installBannerMode({ ...base, hasPrompt: true })).toBe("prompt");
    expect(installBannerMode({ ...base, hasPrompt: true, waited: true })).toBe("prompt");
  });
  it("hidden in standalone mode and while dismissed", () => {
    expect(installBannerMode({ ...base, standalone: true, hasPrompt: true, waited: true })).toBe("hidden");
    expect(installBannerMode({ ...base, dismissed: true, hasPrompt: true, waited: true })).toBe("hidden");
    expect(installBannerMode({ ...base, standalone: true, ios: true, android: false })).toBe("hidden");
  });
  it("iPhone shows the Safari steps at once; desktop shows nothing", () => {
    expect(installBannerMode({ ...base, ios: true, android: false })).toBe("ios");
    expect(installBannerMode({ ...base, android: false, waited: true })).toBe("hidden");
  });
  it("android detection", () => {
    expect(isAndroidDevice("Mozilla/5.0 (Linux; Android 13; SM-A546B) Chrome/131 Mobile Safari/537.36")).toBe(true);
    expect(isAndroidDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(false);
  });
  it("opens the page in Chrome itself via an intent URL", () => {
    const u = chromeIntentUrl("https://coceg.net/go");
    expect(u.startsWith("intent://coceg.net/go#Intent;scheme=https;package=com.android.chrome;")).toBe(true);
    expect(u).toContain("S.browser_fallback_url=https%3A%2F%2Fcoceg.net%2Fgo;end");
  });
});
