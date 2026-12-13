import { describe, expect, it } from "vitest";
import { COCGO_INSTALL_RESHOW_MS, isInstallDismissed, isIosDevice, isIosInAppBrowser, isStandaloneDisplay } from "./pwaInstall";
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
