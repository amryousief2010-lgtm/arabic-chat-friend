// Zodex portal login (admin-area). Credentials: env first, then Vault:
//   ZODEX_USERNAME / zodex_portal_username
//   ZODEX_PASSWORD / zodex_portal_password
// Optional session (staff logs in, stores PHPSESSID):
//   ZODEX_PORTAL_SESSION / zodex_portal_session
// Never log credential values.

import { getZodexSecret } from "./zodexSecrets.ts";

export const ZODEX_PORTAL_BASE = "https://zodex-eg.com/admin-area";
export const ZODEX_PORTAL_USERNAME_ENV = "ZODEX_USERNAME";
export const ZODEX_PORTAL_PASSWORD_ENV = "ZODEX_PASSWORD";
export const ZODEX_PORTAL_SESSION_ENV = "ZODEX_PORTAL_SESSION";

function envGet(name: string): string {
  try {
    const deno = (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno;
    return (deno?.env.get(name) || "").trim();
  } catch {
    return "";
  }
}

export type ZodexLoginErrorCode =
  | "ZODEX_LOGIN_CREDENTIALS_MISSING"
  | "ZODEX_LOGIN_CAPTCHA_REQUIRED"
  | "ZODEX_LOGIN_OTP_REQUIRED"
  | "ZODEX_LOGIN_CSRF"
  | "ZODEX_LOGIN_WEAK_PASSWORD"
  | "ZODEX_LOGIN_STILL_ON_LOGIN_PAGE"
  | "ZODEX_LOGIN_SESSION_EXPIRED"
  | "ZODEX_LOGIN_FAILED";

export class ZodexLoginError extends Error {
  code: ZodexLoginErrorCode;
  constructor(code: ZodexLoginErrorCode, message: string) {
    super(message);
    this.name = "ZodexLoginError";
    this.code = code;
  }
}

export function classifyLoginPage(html: string): {
  onLogin: boolean;
  hasCaptcha: boolean;
  hasOtp: boolean;
  weakPassword: boolean;
} {
  const h = String(html || "");
  return {
    onLogin: h.includes('id="email"') && h.includes('id="password"'),
    hasCaptcha: /captcha-slider|captcha_verified|captcha_challenge/.test(h),
    hasOtp: /login-otp-form|otp_required|رمز واتساب/.test(h),
    weakPassword: /كلمة السر ضعيفة|weak password|يجب تغيير/.test(h),
  };
}

export function parseLoginForm(html: string): { csrf: string; challenge: string } {
  const csrf = html.match(/id="login_csrf_token"[^>]*value="([^"]+)"/)?.[1]
    || html.match(/name="csrf_token"[^>]*value="([^"]+)"/)?.[1]
    || "";
  const challenge = html.match(/id="captcha_challenge"[^>]*value="([^"]+)"/)?.[1]
    || html.match(/name="captcha_challenge"[^>]*value="([^"]+)"/)?.[1]
    || "";
  return { csrf, challenge };
}

export function classifyLoginJson(data: Record<string, unknown> | null): ZodexLoginError | null {
  if (!data) return new ZodexLoginError("ZODEX_LOGIN_FAILED", "Zodex login returned a non-JSON body");
  const type = String(data.type || data.otp_status || "");
  if (type === "otp_required" || type === "otp_restart" || type.startsWith("otp_")) {
    return new ZodexLoginError("ZODEX_LOGIN_OTP_REQUIRED", "ZODEX_LOGIN_OTP_REQUIRED: Zodex asked for a WhatsApp OTP; unattended login cannot continue");
  }
  if (type === "csrf_expired") {
    return new ZodexLoginError("ZODEX_LOGIN_CSRF", "ZODEX_LOGIN_CSRF: Zodex CSRF token expired");
  }
  if (/captcha/i.test(type) || data.captcha_required === true || data.new_captcha_challenge) {
    if (type !== "success") {
      return new ZodexLoginError(
        "ZODEX_LOGIN_CAPTCHA_REQUIRED",
        "ZODEX_LOGIN_CAPTCHA_REQUIRED: Zodex login requires the slide-to-verify captcha, which is not reliably scriptable from the Edge Function",
      );
    }
  }
  if (type && type !== "success") {
    return new ZodexLoginError("ZODEX_LOGIN_FAILED", "ZODEX_LOGIN_FAILED: " + type.slice(0, 80));
  }
  return null;
}

type CookieJar = Map<string, string>;

function cookieHeader(cookies: CookieJar): string {
  return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function captureCookies(cookies: CookieJar, res: Response) {
  const list: string[] = (res.headers as { getSetCookie?: () => string[] }).getSetCookie?.() ??
    (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")!] : []);
  for (const line of list) {
    const m = line.match(/^\s*([^=;]+)=([^;]*)/);
    if (m) cookies.set(m[1].trim(), m[2].trim());
  }
}

export class ZodexPortalClient {
  cookies: CookieJar = new Map();
  cookieHeader() { return cookieHeader(this.cookies); }
  capture(res: Response) { captureCookies(this.cookies, res); }

  async get(path: string, params?: Record<string, string | number>) {
    const url = new URL(`${ZODEX_PORTAL_BASE}${path}`);
    if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
    const r = await fetch(url.toString(), {
      headers: { "User-Agent": "Mozilla/5.0", Cookie: this.cookieHeader() },
    });
    this.capture(r);
    return await r.text();
  }

  // deno-lint-ignore no-explicit-any
  async loginFromEnv(admin?: any) {
    const lookup = admin
      ? {
        session: await getZodexSecret("zodex_portal_session", { admin }),
        email: await getZodexSecret("zodex_portal_username", { admin }),
        password: await getZodexSecret("zodex_portal_password", { admin }),
      }
      : {
        session: envGet(ZODEX_PORTAL_SESSION_ENV),
        email: envGet(ZODEX_PORTAL_USERNAME_ENV),
        password: envGet(ZODEX_PORTAL_PASSWORD_ENV),
      };
    const session = lookup.session;
    if (session.trim()) {
      this.cookies.set("PHPSESSID", session.trim());
      const idx = await this.get("/index.php");
      const c = classifyLoginPage(idx);
      if (c.onLogin) {
        throw new ZodexLoginError("ZODEX_LOGIN_SESSION_EXPIRED", "ZODEX_LOGIN_SESSION_EXPIRED: ZODEX_PORTAL_SESSION / zodex_portal_session is no longer valid");
      }
      if (c.weakPassword) {
        throw new ZodexLoginError("ZODEX_LOGIN_WEAK_PASSWORD", "ZODEX_LOGIN_WEAK_PASSWORD: Zodex is blocking the account until the password is changed");
      }
      return;
    }

    const email = lookup.email.trim();
    const password = lookup.password.trim();
    if (!email || !password) {
      throw new ZodexLoginError(
        "ZODEX_LOGIN_CREDENTIALS_MISSING",
        "ZODEX_LOGIN_CREDENTIALS_MISSING: set ZODEX_USERNAME/ZODEX_PASSWORD or Vault zodex_portal_username/zodex_portal_password",
      );
    }
    await this.login(email, password);
  }

  async login(email: string, password: string) {
    const g = await fetch(`${ZODEX_PORTAL_BASE}/login.php`, {
      headers: { "User-Agent": "Mozilla/5.0" }, redirect: "manual",
    });
    this.capture(g);
    const loginHtml = await g.text();
    const page = classifyLoginPage(loginHtml);
    const { csrf, challenge } = parseLoginForm(loginHtml);

    // New portal login is AJAX JSON + CSRF + slide captcha. Completing the slider
    // from an Edge Function is not reliable (trajectory signature + bot checks +
    // optional WhatsApp OTP). We still POST the CSRF-aware form so the error code
    // is specific, then fail loudly.
    const body = new URLSearchParams({
      email,
      password,
      location: "",
      authorize: "1",
      ajax_login: "1",
      lang: "ar",
      return_to: "/admin-area/index.php",
      csrf_token: csrf,
      captcha_verified: "0",
      captcha_challenge: challenge,
      captcha_trajectory: "",
      captcha_duration: "0",
      captcha_samples: "0",
      captcha_automated: "1",
      username_confirm: "",
    });
    const p = await fetch(`${ZODEX_PORTAL_BASE}/login.php`, {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: this.cookieHeader(),
        Accept: "application/json, text/javascript, */*; q=0.01",
        "X-Requested-With": "XMLHttpRequest",
      },
      body,
      redirect: "manual",
    });
    this.capture(p);
    const raw = await p.text();
    let json: Record<string, unknown> | null = null;
    try { json = JSON.parse(raw.replace(/^\uFEFF/, "").trim()); } catch { json = null; }
    const classified = classifyLoginJson(json);
    if (classified) throw classified;

    if (json && String(json.type) === "success") {
      const adminId = json.admin_id != null ? String(json.admin_id) : "";
      try {
        await fetch(`${ZODEX_PORTAL_BASE}/add_user_token.php`, {
          method: "POST",
          headers: {
            "User-Agent": "Mozilla/5.0",
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: this.cookieHeader(),
          },
          body: new URLSearchParams({
            adminId,
            token: "coceg-edge",
            device: "web",
            location: "",
          }),
        });
      } catch { /* token registration is best-effort; session cookies already set */ }
    }

    const idx = await this.get("/index.php");
    const after = classifyLoginPage(idx);
    if (after.hasOtp) {
      throw new ZodexLoginError("ZODEX_LOGIN_OTP_REQUIRED", "ZODEX_LOGIN_OTP_REQUIRED: Zodex asked for a WhatsApp OTP");
    }
    if (after.weakPassword) {
      throw new ZodexLoginError("ZODEX_LOGIN_WEAK_PASSWORD", "ZODEX_LOGIN_WEAK_PASSWORD: Zodex requires a password change");
    }
    if (after.onLogin) {
      if (page.hasCaptcha || after.hasCaptcha) {
        throw new ZodexLoginError(
          "ZODEX_LOGIN_CAPTCHA_REQUIRED",
          "ZODEX_LOGIN_CAPTCHA_REQUIRED: Zodex login page requires slide-to-verify captcha (and CSRF). Password POST without a completed slider stays on the login page. Use ZODEX_PORTAL_SESSION after a manual login, or Excel export once a session exists. Official API + webhook still update statuses.",
        );
      }
      throw new ZodexLoginError("ZODEX_LOGIN_STILL_ON_LOGIN_PAGE", "ZODEX_LOGIN_STILL_ON_LOGIN_PAGE: Zodex login failed - still on login page");
    }
  }
}

export function loginErrorPayload(e: unknown): { error: string; error_code: string } {
  if (e instanceof ZodexLoginError) return { error: e.message, error_code: e.code };
  const msg = String((e as Error)?.message || e);
  if (msg.includes("still on login page")) {
    return { error: msg, error_code: "ZODEX_LOGIN_STILL_ON_LOGIN_PAGE" };
  }
  return { error: msg, error_code: "ZODEX_LOGIN_FAILED" };
}
