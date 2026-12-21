/**
 * Installed-app separation between the main coc app (coceg.net) and cocgo (/go).
 *
 * The mark lives in sessionStorage, which is per window: the installed main app window and the
 * installed cocgo window each keep their own mark. localStorage is shared by both apps on the
 * same origin, so it must not be used for this.
 *
 * The inline script in index.html writes the mark:
 *  - "1": this window loaded a page outside /go → it belongs to the main coc app
 *  - "0": this window was launched at the cocgo start_url (/go?source=pwa) → it belongs to cocgo
 */
export const MAIN_APP_WINDOW_KEY = "coc-main-app-window";

export function isStandaloneWindow(win: Window = window): boolean {
  try {
    const nav = win.navigator as Navigator & { standalone?: boolean };
    if (nav.standalone) return true;
    const mm = win.matchMedia?.bind(win);
    if (!mm) return false;
    return (
      mm("(display-mode: standalone)").matches ||
      mm("(display-mode: fullscreen)").matches ||
      mm("(display-mode: minimal-ui)").matches
    );
  } catch {
    return false;
  }
}

export function isCocgoPath(pathname: string): boolean {
  return /^\/go(\/|$)/.test(pathname);
}

/** True when this window is the installed main coc app (never the cocgo app, never a browser tab). */
export function isInstalledMainAppWindow(win: Window = window): boolean {
  try {
    return isStandaloneWindow(win) && win.sessionStorage.getItem(MAIN_APP_WINDOW_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * The installed main coc app must never show the cocgo portal. Returns true when the current
 * page is /go inside the installed main app window and sends it back to the main app home.
 */
export function leaveCocgoIfInstalledMainApp(win: Window = window): boolean {
  if (!isCocgoPath(win.location.pathname)) return false;
  if (!isInstalledMainAppWindow(win)) return false;
  win.location.replace("/");
  return true;
}
