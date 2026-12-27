// سحب سجل مكالمات الخط الساخن وتسجيلاتها من بوابة 010hotline بعد OTP.
// الصلاحية: JWT + دور general_manager أو sales_manager.
// بيانات البوابة من البيئة فقط. لا تُسجَّل كلمات المرور ولا أكواد OTP ولا تُرسل لأي سجل محادثة.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  isAuthResponse,
  requireVerifiedUser,
  userHasAnyRole,
} from "../_shared/require-user.ts";
import {
  mapHotlineCdrJson,
  portalRangeBounds,
  resolvePullRange,
} from "./mapper.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_ROLES = ["general_manager", "sales_manager"];
const PORTAL_BASE = "https://010hotline.vodafone.com.eg:443/api/";
const NO_OTP_TYPES = new Set(["SUPER", "LI", "CARE", "ADMIN", "AGENT"]);
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RECORDING_MAX_BYTES = 50 * 1024 * 1024;
const IMPORT_CHUNK = 400;

const MIME_BY_EXT: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/opus",
  webm: "audio/webm",
  amr: "audio/amr",
  "3gp": "audio/3gpp",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function waitUntil(job: Promise<unknown>) {
  const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(job);
  else void job;
}

function cookieHeaderFrom(res: Response, previous = ""): string {
  const jar = new Map<string, string>();
  for (const part of previous.split(";")) {
    const p = part.trim();
    const i = p.indexOf("=");
    if (i > 0) jar.set(p.slice(0, i), p.slice(i + 1));
  }
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const list = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")!] : []);
  for (const raw of list) {
    const nv = raw.split(";")[0] ?? "";
    const i = nv.indexOf("=");
    if (i > 0) jar.set(nv.slice(0, i).trim(), nv.slice(i + 1).trim());
  }
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function portalHeaders(cookies: string, token?: string | null): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (cookies) h.Cookie = cookies;
  if (token) h.Authorization = token;
  return h;
}

async function portalLogin(email: string, password: string) {
  const res = await fetch(`${PORTAL_BASE}v1/authenticate/login`, {
    method: "POST",
    headers: portalHeaders(""),
    body: JSON.stringify({ userEmail: email, userPassword: password }),
  });
  const cookies = cookieHeaderFrom(res);
  const body = await res.json().catch(() => ({} as Record<string, unknown>));
  const token = res.headers.get("Authorization");
  return { res, cookies, body, token };
}

async function portalVerifyMfa(userId: string, code: string, cookies: string) {
  const res = await fetch(`${PORTAL_BASE}v1/authenticate/verifyMFA`, {
    method: "POST",
    headers: portalHeaders(cookies),
    body: JSON.stringify({ userId, code }),
  });
  const nextCookies = cookieHeaderFrom(res, cookies);
  const body = await res.json().catch(() => ({} as Record<string, unknown>));
  const token = res.headers.get("Authorization");
  return { cookies: nextCookies, body, token };
}

async function portalLogout(token: string | null, cookies: string) {
  try {
    await fetch(`${PORTAL_BASE}v1/authenticate/logout`, {
      method: "POST",
      headers: portalHeaders(cookies, token),
      body: JSON.stringify({ sessionId: token ?? "" }),
    });
  } catch {
    /* الجلسة تُمسح محليًا حتى لو فشل الخروج من البوابة */
  }
}

async function portalGetJson(path: string, token: string, cookies: string) {
  const res = await fetch(`${PORTAL_BASE}${path}`, {
    method: "GET",
    headers: portalHeaders(cookies, token),
  });
  const nextCookies = cookieHeaderFrom(res, cookies);
  const body = await res.json().catch(() => ({} as Record<string, unknown>));
  return { body, cookies: nextCookies, statusCode: Number((body as { statusCode?: number }).statusCode) };
}

function sniffMime(bytes: Uint8Array, contentType: string | null, fileName: string): string | null {
  const ct = (contentType || "").split(";")[0].trim().toLowerCase();
  if (ct === "audio/mp3") return "audio/mpeg";
  if (ct === "audio/x-wav" || ct === "audio/wave") return "audio/wav";
  if (ct === "audio/x-m4a" || ct === "audio/m4a") return "audio/mp4";
  if (Object.values(MIME_BY_EXT).includes(ct) || ct === "audio/mpeg") return ct === "audio/mpeg" ? "audio/mpeg" : ct;
  if (bytes.length >= 12) {
    const ascii = String.fromCharCode(...bytes.slice(0, 4));
    if (ascii === "RIFF") return "audio/wav";
    if (ascii === "OggS") return "audio/ogg";
    if (ascii === "fLaC") return null;
    if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return "audio/mpeg";
    if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  }
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "audio/wav";
}

function extForMime(mime: string): string {
  const hit = Object.entries(MIME_BY_EXT).find(([, m]) => m === mime);
  return hit?.[0] ?? "wav";
}

type Admin = ReturnType<typeof createClient>;
type UserClient = ReturnType<typeof createClient>;

async function patchSession(admin: Admin, id: string, patch: Record<string, unknown>) {
  await admin.from("hotline_pull_sessions").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
}

async function runImportJob(opts: {
  admin: Admin;
  userClient: UserClient;
  sessionId: string;
  token: string;
  cookies: string;
  fromDate: string;
  toDate: string;
}) {
  const { admin, userClient, sessionId, fromDate, toDate } = opts;
  let token = opts.token;
  let cookies = opts.cookies;
  const summary = {
    calls_imported: 0,
    calls_updated: 0,
    calls_unchanged: 0,
    calls_rejected: 0,
    recordings_uploaded: 0,
    recordings_skipped: 0,
    recordings_failed: 0,
  };

  try {
    await patchSession(admin, sessionId, { status: "running", progress_message: "جارٍ جلب سجل المكالمات من البوابة…" });
    const bounds = portalRangeBounds(fromDate, toDate);
    const fromEnc = encodeURIComponent(bounds.from);
    const toEnc = encodeURIComponent(bounds.to);

    const cdrRes = await portalGetJson(`cdr/from/${fromEnc}/to/${toEnc}`, token, cookies);
    cookies = cdrRes.cookies;
    if (cdrRes.statusCode && cdrRes.statusCode !== 0) {
      throw new Error("تعذّر قراءة سجل المكالمات من البوابة.");
    }
    const swRes = await portalGetJson(`cdr/switch/from/${fromEnc}/to/${toEnc}`, token, cookies);
    cookies = swRes.cookies;

    const mapped = mapHotlineCdrJson(cdrRes.body, swRes.body);
    await patchSession(admin, sessionId, {
      progress_message: `جارٍ استيراد ${mapped.rows.length} مكالمة…`,
    });

    for (let i = 0; i < mapped.rows.length; i += IMPORT_CHUNK) {
      const chunk = mapped.rows.slice(i, i + IMPORT_CHUNK);
      const { data, error } = await userClient.rpc("cm_import_hotline_cdr", { _rows: chunk });
      if (error) throw new Error("تعذّر حفظ المكالمات في النظام.");
      const r = (data ?? {}) as {
        inserted?: number; updated?: number; unchanged?: number; rejected?: unknown[];
      };
      summary.calls_imported += Number(r.inserted || 0);
      summary.calls_updated += Number(r.updated || 0);
      summary.calls_unchanged += Number(r.unchanged || 0);
      summary.calls_rejected += Array.isArray(r.rejected) ? r.rejected.length : 0;
    }

    const wanted = mapped.recordings.filter((r) => !r.expired);
    await patchSession(admin, sessionId, {
      progress_message: `جارٍ تنزيل التسجيلات (${wanted.length})…`,
    });

    if (wanted.length) {
      const { data: calls } = await userClient
        .from("cm_calls")
        .select("id, external_call_id, recording_path, status")
        .in("external_call_id", wanted.map((w) => w.cdrId));
      const byExt = new Map((calls ?? []).map((c: { id: string; external_call_id: string; recording_path: string | null; status: string }) => [c.external_call_id, c]));

      for (const rec of mapped.recordings) {
        if (rec.expired) {
          summary.recordings_skipped += 1;
          continue;
        }
        const call = byExt.get(rec.cdrId);
        if (!call) {
          summary.recordings_failed += 1;
          continue;
        }
        if (call.recording_path) {
          summary.recordings_skipped += 1;
          continue;
        }
        if (call.status !== "answered") {
          summary.recordings_skipped += 1;
          continue;
        }
        try {
          const fileRes = await fetch(
            `${PORTAL_BASE}v1/file/downloadCallRecord/fileId/${encodeURIComponent(rec.cdrId)}`,
            { method: "GET", headers: portalHeaders(cookies, token) },
          );
          cookies = cookieHeaderFrom(fileRes, cookies);
          const ct = fileRes.headers.get("Content-Type") || "";
          if (!fileRes.ok || ct.includes("application/json")) {
            summary.recordings_failed += 1;
            continue;
          }
          const buf = new Uint8Array(await fileRes.arrayBuffer());
          if (buf.byteLength <= 0 || buf.byteLength > RECORDING_MAX_BYTES) {
            summary.recordings_failed += 1;
            continue;
          }
          const mime = sniffMime(buf, ct, rec.cdrId);
          if (!mime) {
            summary.recordings_failed += 1;
            continue;
          }
          const fileName = `${rec.cdrId}.${extForMime(mime)}`;
          const begin = await userClient.rpc("cm_begin_recording_upload", {
            _call_id: call.id,
            _mime: mime,
            _size_bytes: buf.byteLength,
            _original_name: fileName,
          });
          if (begin.error) {
            const msg = String(begin.error.message || "");
            if (/already|duplicate|موجود|CM_UPLOAD/i.test(msg) && call.recording_path) {
              summary.recordings_skipped += 1;
            } else {
              summary.recordings_failed += 1;
            }
            continue;
          }
          const ticket = begin.data as { upload_id: string; bucket: string; path: string };
          const up = await userClient.storage.from(ticket.bucket || "cm-call-recordings").upload(
            ticket.path,
            buf,
            { contentType: mime, upsert: false },
          );
          if (up.error) {
            summary.recordings_failed += 1;
            continue;
          }
          const done = await userClient.rpc("cm_complete_recording_upload", { _upload_id: ticket.upload_id });
          if (done.error) {
            summary.recordings_failed += 1;
            continue;
          }
          summary.recordings_uploaded += 1;
        } catch {
          summary.recordings_failed += 1;
        }
        await patchSession(admin, sessionId, {
          progress_message: `التسجيلات: رُفع ${summary.recordings_uploaded}، تُخطّي ${summary.recordings_skipped}، فشل ${summary.recordings_failed}`,
          result_summary: summary,
        });
      }
    } else {
      summary.recordings_skipped += mapped.recordings.filter((r) => r.expired).length;
    }

    await patchSession(admin, sessionId, {
      status: "completed",
      progress_message: "اكتمل سحب المكالمات والتسجيلات.",
      result_summary: summary,
      error_message: null,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "فشل سحب المكالمات.";
    await patchSession(admin, sessionId, {
      status: "failed",
      progress_message: "توقف السحب بسبب خطأ.",
      error_message: msg,
      result_summary: summary,
    });
  } finally {
    await portalLogout(token, cookies);
    token = "";
    cookies = "";
    await patchSession(admin, sessionId, { portal_cookies: null });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "الطريقة غير مسموحة." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const portalEmail = (Deno.env.get("HOTLINE_PORTAL_EMAIL") || "").trim();
    const portalPassword = Deno.env.get("HOTLINE_PORTAL_PASSWORD") || "";

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const verified = await requireVerifiedUser(req, corsHeaders, admin);
    if (isAuthResponse(verified)) return verified;
    const user = verified.user;

    const allowed = await userHasAnyRole(admin, user.id, ALLOWED_ROLES);
    if (!allowed) {
      return json({ error: "سحب مكالمات الخط الساخن متاح فقط للمدير العام ومدير المبيعات." }, 403);
    }

    if (!portalEmail || !portalPassword) {
      return json({
        error: "بيانات دخول بوابة الخط الساخن غير مُعدّة على الخادم (HOTLINE_PORTAL_EMAIL / HOTLINE_PORTAL_PASSWORD). تواصل مع مدير النظام.",
      }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${verified.token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const action = String(body?.action || "");

    if (action === "start") {
      const range = resolvePullRange(
        typeof body.fromDate === "string" ? body.fromDate : undefined,
        typeof body.toDate === "string" ? body.toDate : undefined,
      );
      const login = await portalLogin(portalEmail, portalPassword);
      const statusCode = Number((login.body as { statusCode?: number }).statusCode);
      const entity = ((login.body as { ivrCustomEntityObject?: Record<string, unknown> }).ivrCustomEntityObject) || {};
      if (statusCode === -1 || statusCode !== 0) {
        return json({ error: "تعذّر تسجيل الدخول إلى بوابة الخط الساخن. تحقق من إعداد الحساب." }, 502);
      }
      const portalUserId = String(entity.userId ?? "");
      const userType = String(entity.userType ?? "").toUpperCase();
      const token = login.token;
      const needsOtp = !token || !NO_OTP_TYPES.has(userType);
      const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

      const { data: session, error: insErr } = await admin.from("hotline_pull_sessions").insert({
        user_id: user.id,
        portal_user_id: portalUserId || null,
        portal_cookies: login.cookies || null,
        status: needsOtp ? "pending_otp" : "running",
        attempts: 0,
        from_date: range.fromDate,
        to_date: range.toDate,
        progress_message: needsOtp ? "بانتظار كود الدخول." : "جارٍ سحب المكالمات…",
        expires_at: expiresAt,
      }).select("id").single();
      if (insErr || !session?.id) return json({ error: "تعذّر إنشاء جلسة السحب." }, 500);

      if (!needsOtp && token) {
        waitUntil(runImportJob({
          admin,
          userClient,
          sessionId: session.id,
          token,
          cookies: login.cookies,
          fromDate: range.fromDate,
          toDate: range.toDate,
        }));
        return json({
          sessionId: session.id,
          needsOtp: false,
          status: "running",
          expiresAt,
          fromDate: range.fromDate,
          toDate: range.toDate,
        });
      }

      if (!portalUserId) {
        await patchSession(admin, session.id, {
          status: "failed",
          error_message: "البوابة لم تُرجع معرّف المستخدم.",
          portal_cookies: null,
        });
        return json({ error: "تعذّر بدء التحقق بخطوتين من البوابة." }, 502);
      }

      return json({
        sessionId: session.id,
        needsOtp: true,
        expiresAt,
        fromDate: range.fromDate,
        toDate: range.toDate,
      });
    }

    if (action === "verify") {
      const sessionId = String(body.sessionId || "");
      const code = String(body.code || "").trim();
      if (!sessionId) return json({ error: "معرّف الجلسة ناقص." }, 400);
      if (!/^\d{6}$/.test(code)) return json({ error: "كود الدخول يجب أن يكون 6 أرقام." }, 400);

      const { data: session } = await admin.from("hotline_pull_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (!session || session.user_id !== user.id) return json({ error: "جلسة السحب غير موجودة." }, 404);

      if (session.status !== "pending_otp") {
        return json({ error: "هذه الجلسة لم تعد بانتظار الكود." }, 409);
      }
      if (new Date(session.expires_at).getTime() < Date.now()) {
        await patchSession(admin, sessionId, { status: "expired", portal_cookies: null, error_message: "انتهت صلاحية الكود." });
        return json({ error: "انتهت صلاحية كود الدخول. اطلب كودًا جديدًا." }, 410);
      }
      if ((session.attempts ?? 0) >= MAX_ATTEMPTS) {
        await patchSession(admin, sessionId, { status: "failed", portal_cookies: null, error_message: "تجاوزت عدد المحاولات." });
        return json({ error: "تجاوزت عدد محاولات إدخال الكود. ابدأ من جديد." }, 429);
      }

      const range = resolvePullRange(
        typeof body.fromDate === "string" ? body.fromDate : session.from_date,
        typeof body.toDate === "string" ? body.toDate : session.to_date,
      );

      await patchSession(admin, sessionId, { attempts: (session.attempts ?? 0) + 1 });

      const verifiedMfa = await portalVerifyMfa(String(session.portal_user_id || ""), code, String(session.portal_cookies || ""));
      const mfaStatus = Number((verifiedMfa.body as { statusCode?: number }).statusCode);
      if (mfaStatus !== 0 || !verifiedMfa.token) {
        const left = MAX_ATTEMPTS - ((session.attempts ?? 0) + 1);
        return json({ error: left > 0 ? `الكود غير صحيح. تبقّى ${left} محاولات.` : "الكود غير صحيح." }, 401);
      }

      await patchSession(admin, sessionId, {
        status: "running",
        from_date: range.fromDate,
        to_date: range.toDate,
        progress_message: "تم التحقق. جارٍ سحب المكالمات…",
        portal_cookies: verifiedMfa.cookies || session.portal_cookies,
      });

      waitUntil(runImportJob({
        admin,
        userClient,
        sessionId,
        token: verifiedMfa.token,
        cookies: verifiedMfa.cookies || String(session.portal_cookies || ""),
        fromDate: range.fromDate,
        toDate: range.toDate,
      }));

      return json({ sessionId, status: "running" });
    }

    if (action === "status") {
      const sessionId = String(body.sessionId || "");
      if (!sessionId) return json({ error: "معرّف الجلسة ناقص." }, 400);
      const { data: session } = await admin.from("hotline_pull_sessions").select(
        "id, user_id, status, progress_message, result_summary, error_message, from_date, to_date, expires_at",
      ).eq("id", sessionId).maybeSingle();
      if (!session || session.user_id !== user.id) return json({ error: "جلسة السحب غير موجودة." }, 404);

      let status = session.status as string;
      if (status === "pending_otp" && new Date(session.expires_at).getTime() < Date.now()) {
        status = "expired";
        await patchSession(admin, sessionId, { status: "expired", portal_cookies: null });
      }

      return json({
        sessionId: session.id,
        status,
        progressMessage: session.progress_message,
        resultSummary: session.result_summary,
        errorMessage: session.error_message,
        fromDate: session.from_date,
        toDate: session.to_date,
        expiresAt: session.expires_at,
      });
    }

    return json({ error: "إجراء غير معروف." }, 400);
  } catch {
    return json({ error: "خطأ غير متوقع أثناء سحب المكالمات." }, 500);
  }
});
