import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, PhoneIncoming } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BRAND } from "@/config/aiReports";
import { CHAT_CALLS_PATH } from "@/config/chatManagement";
import { toCairoDateString } from "@/lib/cairoDate";

type RangePreset = "today" | "last3" | "last5";
type PullStatus = "idle" | "pending_otp" | "running" | "completed" | "failed" | "expired";

interface ResultSummary {
  calls_imported?: number;
  calls_updated?: number;
  calls_unchanged?: number;
  calls_rejected?: number;
  recordings_uploaded?: number;
  recordings_skipped?: number;
  recordings_failed?: number;
}

function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function rangeFor(preset: RangePreset): { fromDate: string; toDate: string } {
  const today = toCairoDateString(new Date());
  if (preset === "today") return { fromDate: today, toDate: today };
  if (preset === "last5") return { fromDate: addDays(today, -4), toDate: today };
  return { fromDate: addDays(today, -2), toDate: today };
}

async function invokeHotline(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("hotline-pull", { body });
  if (error) {
    let msg: string | null = null;
    const ctx = (error as { context?: { json?: () => Promise<{ error?: string }>; body?: string } })?.context;
    try {
      if (ctx?.json) msg = (await ctx.json())?.error ?? null;
      else if (ctx?.body) msg = JSON.parse(ctx.body)?.error ?? null;
    } catch { /* ignore */ }
    throw new Error(msg || "تعذّر الاتصال بخدمة سحب المكالمات.");
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}

function formatRemain(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function HotlinePullCard({ onClose }: { onClose?: () => void }) {
  const [preset, setPreset] = useState<RangePreset>("last3");
  const range = useMemo(() => rangeFor(preset), [preset]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [status, setStatus] = useState<PullStatus>("idle");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [now, setNow] = useState(Date.now());
  const [progress, setProgress] = useState("");
  const [summary, setSummary] = useState<ResultSummary | null>(null);

  useEffect(() => {
    if (status !== "pending_otp" || !expiresAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [status, expiresAt]);

  useEffect(() => {
    if (status !== "running" || !sessionId) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await invokeHotline({ action: "status", sessionId });
        if (cancelled) return;
        setStatus(data.status);
        setProgress(data.progressMessage || "");
        if (data.resultSummary) setSummary(data.resultSummary);
        if (data.errorMessage) setError(data.errorMessage);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "تعذّر متابعة حالة السحب.");
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [status, sessionId]);

  const remainMs = expiresAt ? new Date(expiresAt).getTime() - now : 0;
  const otpExpired = status === "pending_otp" && remainMs <= 0;

  const start = async () => {
    setBusy(true);
    setError("");
    setSummary(null);
    setOtp("");
    try {
      const data = await invokeHotline({ action: "start", fromDate: range.fromDate, toDate: range.toDate });
      setSessionId(data.sessionId);
      setExpiresAt(data.expiresAt);
      if (data.needsOtp) setStatus("pending_otp");
      else setStatus(data.status === "running" ? "running" : "pending_otp");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر طلب كود الدخول.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!sessionId) return;
    setBusy(true);
    setError("");
    try {
      const data = await invokeHotline({
        action: "verify",
        sessionId,
        code: otp,
        fromDate: range.fromDate,
        toDate: range.toDate,
      });
      setOtp("");
      setStatus(data.status === "running" ? "running" : "pending_otp");
    } catch (e) {
      setOtp("");
      setError(e instanceof Error ? e.message : "تعذّر تأكيد الكود.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card dir="rtl" className="border-[#662D8C]/30" data-testid="hotline-pull-card">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <PhoneIncoming className="h-4 w-4" style={{ color: BRAND.purple }} />
              سحب مكالمات الخط الساخن
            </CardTitle>
            <CardDescription>
              يُطلب كود الدخول على رقم البوابة، ثم تُستورد المكالمات والتسجيلات المتاحة (حتى 5 أيام).
            </CardDescription>
          </div>
          {onClose && (
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>إغلاق</Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {([
            ["today", "اليوم"],
            ["last3", "آخر 3 أيام"],
            ["last5", "آخر 5 أيام"],
          ] as const).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={preset === key ? "default" : "outline"}
              disabled={busy || status === "running" || status === "pending_otp"}
              onClick={() => setPreset(key)}
              style={preset === key ? { background: BRAND.purple } : undefined}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          الفترة: {range.fromDate} → {range.toDate}
        </p>

        {status === "idle" || status === "failed" || status === "expired" || status === "completed" ? (
          <Button type="button" disabled={busy} onClick={() => void start()} style={{ background: BRAND.magenta }}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            طلب كود الدخول (OTP)
          </Button>
        ) : null}

        {status === "pending_otp" && (
          <div className="space-y-2 rounded-md border p-3">
            <p className="text-sm font-semibold">أدخل كود الدخول المكوّن من 6 أرقام</p>
            <p className="text-xs text-muted-foreground">
              {otpExpired ? "انتهت صلاحية الكود. اطلب كودًا جديدًا." : `الوقت المتبقي: ${formatRemain(remainMs)}`}
            </p>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              disabled={busy || otpExpired}
              dir="ltr"
              className="max-w-[12rem] tracking-[0.4em]"
              data-testid="hotline-otp-input"
            />
            <Button
              type="button"
              disabled={busy || otp.length !== 6 || otpExpired}
              onClick={() => void verify()}
              style={{ background: BRAND.purple }}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              تأكيد الكود وسحب المكالمات
            </Button>
          </div>
        )}

        {status === "running" && (
          <p className="flex items-center gap-2 text-sm" data-testid="hotline-pull-progress">
            <Loader2 className="h-4 w-4 animate-spin" />
            {progress || "جارٍ سحب المكالمات والتسجيلات…"}
          </p>
        )}

        {status === "completed" && summary && (
          <div className="rounded-md bg-muted/40 p-3 text-sm" data-testid="hotline-pull-summary">
            <p>تم استيراد {summary.calls_imported ?? 0} مكالمة جديدة
              {(summary.calls_updated ?? 0) > 0 ? `، وتحديث ${summary.calls_updated}` : ""}
              {(summary.calls_unchanged ?? 0) > 0 ? `، وبدون تغيير ${summary.calls_unchanged}` : ""}.</p>
            <p>التسجيلات: رُفع {summary.recordings_uploaded ?? 0}، تُخطّي {summary.recordings_skipped ?? 0}، فشل {summary.recordings_failed ?? 0}.</p>
            <Link to={CHAT_CALLS_PATH} className="mt-2 inline-block font-semibold" style={{ color: BRAND.purple }}>
              فتح صفحة مكالمات الخط الساخن
            </Link>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
