import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAIN_APP_WINDOW_KEY,
  isCocgoPath,
  isInstalledMainAppWindow,
  leaveCocgoIfInstalledMainApp,
} from "./mainAppWindow";
import { getLandingForCurrentWindow, getLandingForRole, isCourierOnlySession } from "@/constants/roleLandings";

function fakeWindow(opts: { path: string; standalone: boolean; mark?: string }) {
  const store = new Map<string, string>();
  if (opts.mark !== undefined) store.set(MAIN_APP_WINDOW_KEY, opts.mark);
  const replace = vi.fn();
  const win = {
    location: { pathname: opts.path, replace },
    navigator: { standalone: false },
    matchMedia: (q: string) => ({ matches: opts.standalone && q.includes("standalone") }),
    sessionStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  } as unknown as Window;
  return { win, replace };
}

describe("main coc app vs cocgo window separation", () => {
  it("detects /go paths only", () => {
    expect(isCocgoPath("/go")).toBe(true);
    expect(isCocgoPath("/go/orders")).toBe(true);
    expect(isCocgoPath("/")).toBe(false);
    expect(isCocgoPath("/governance")).toBe(false);
  });

  it("installed main app resumed on /go goes back to /", () => {
    const { win, replace } = fakeWindow({ path: "/go", standalone: true, mark: "1" });
    expect(leaveCocgoIfInstalledMainApp(win)).toBe(true);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("installed cocgo app stays on /go (marked 0 at launch)", () => {
    const { win, replace } = fakeWindow({ path: "/go", standalone: true, mark: "0" });
    expect(leaveCocgoIfInstalledMainApp(win)).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });

  it("installed cocgo app from before the marker stays on /go (no mark)", () => {
    const { win, replace } = fakeWindow({ path: "/go", standalone: true });
    expect(leaveCocgoIfInstalledMainApp(win)).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });

  it("browser tab may open /go even if it visited the main app first", () => {
    const { win, replace } = fakeWindow({ path: "/go", standalone: false, mark: "1" });
    expect(leaveCocgoIfInstalledMainApp(win)).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });

  it("main app pages are never redirected", () => {
    const { win, replace } = fakeWindow({ path: "/orders", standalone: true, mark: "1" });
    expect(leaveCocgoIfInstalledMainApp(win)).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("role landing in the main app never auto-redirects to /go", () => {
  beforeEach(() => sessionStorage.clear());

  it("getLandingForRole still maps the courier role to /go (used by cocgo itself)", () => {
    expect(getLandingForRole("cocgo_courier")).toBe("/go");
  });

  it("main-app landing for a courier is / in a browser tab and in the installed window", () => {
    expect(getLandingForCurrentWindow("cocgo_courier")).toBe("/");
    sessionStorage.setItem(MAIN_APP_WINDOW_KEY, "1");
    const spy = vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) => ({ matches: q.includes("standalone") }) as MediaQueryList,
    );
    expect(isInstalledMainAppWindow()).toBe(true);
    expect(getLandingForCurrentWindow("cocgo_courier")).toBe("/");
    expect(getLandingForCurrentWindow("general_manager")).toBe("/");
    expect(getLandingForCurrentWindow("sales_moderator")).toBe("/orders");
    spy.mockRestore();
  });

  it("isCourierOnlySession: only when every role is cocgo_courier", () => {
    expect(isCourierOnlySession("cocgo_courier", ["cocgo_courier"])).toBe(true);
    expect(isCourierOnlySession("cocgo_courier", null)).toBe(true);
    expect(isCourierOnlySession("general_manager", ["general_manager"])).toBe(false);
    expect(isCourierOnlySession("sales_moderator", ["cocgo_courier", "sales_moderator"])).toBe(false);
    expect(isCourierOnlySession(null, [])).toBe(false);
  });
});

describe("manifests and index.html keep the two installs separate", () => {
  const root = resolve(__dirname, "../..");
  const main = JSON.parse(readFileSync(resolve(root, "public/manifest.webmanifest"), "utf8"));
  const go = JSON.parse(readFileSync(resolve(root, "public/cocgo.webmanifest"), "utf8"));
  const html = readFileSync(resolve(root, "index.html"), "utf8");

  it("main manifest: own id, start_url /, scope /, original coc icons and name", () => {
    expect(main.id).toBe("/");
    expect(main.start_url).toBe("/");
    expect(main.scope).toBe("/");
    expect(main.short_name).toBe("شركة نعام العاصمة");
    for (const ic of main.icons) expect(ic.src).toMatch(/^\/pwa-(192x192|512x512)\.png$/);
  });

  it("cocgo manifest: id /go, start_url under /go, scope /go, cocgo icons and name", () => {
    expect(go.id).toBe("/go");
    expect(go.start_url.startsWith("/go")).toBe(true);
    expect(go.scope).toBe("/go");
    expect(go.short_name).toBe("cocgo");
    for (const ic of go.icons) expect(ic.src).toMatch(/^\/cocgo-icon-v2-/);
  });

  it("index.html declares the main manifest statically and never writes manifest tags via document.write", () => {
    expect(html).toContain('<link id="app-manifest" rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"');
    expect(html).not.toContain("document.write");
    const staticPart = html.replace(/<script>[\s\S]*?<\/script>/g, "");
    expect(staticPart).not.toContain("cocgo.webmanifest");
  });
});
