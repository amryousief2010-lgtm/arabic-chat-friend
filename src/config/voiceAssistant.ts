import type { AppRole } from "@/hooks/useAuth";

/**
 * المساعد الصوتي للمديرين (نموذج أولي — موافقة م. عمرو «نفذ» 28-11-2026).
 * لازم تطابق VOICE_ALLOWED_ROLES في supabase/functions/ai-assistant-chat/voice.ts.
 * التلات أدوار بيشوفوا الأدوات الـ8 كلها بما فيها الخزنة؛ المدير المالي مالوش وصول (قرار م. عمرو 28-11-2026).
 */
export const VOICE_ASSISTANT_ROLES: AppRole[] = ["general_manager", "executive_manager", "sales_manager"];
export const canUseVoiceAssistant = (roles: readonly string[] | null | undefined) =>
  !!roles?.some((r) => (VOICE_ASSISTANT_ROLES as string[]).includes(r));

/** أقصى مدة تسجيل (ثانية) قبل الإيقاف التلقائي. */
export const VOICE_MAX_SECONDS = 45;

export const VOICE_SUGGESTIONS = [
  "مبيعات امبارح كانت كام؟",
  "الإعلانات الشهر ده مقابل سقف 6%؟",
  "مين أحسن مودريتور الأسبوع اللي فات؟",
  "فيه طلبات معلّقة أكتر من 72 ساعة؟",
  "إيه الأصناف اللي رصيدها صفر؟",
] as const;

export function pickRecorderMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return "";
}

/**
 * وضع الاستماع المستمر (نموذج أولي — موافقة م. عمرو 28-11-2026).
 * الضبط الافتراضي للـVAD في src/lib/voiceActivity.ts: صمت 1.5 ث = إرسال، أقل من 0.6 ث نطق = ضجيج.
 * من 28-11-2026 (طلب م. عمرو): الجلسة بتفضل شغالة لحد ما هو يقفلها، مفيش إيقاف تلقائي بعد صمت أو خلفية أو فشل.
 * الاستثناءات الوحيدة: حد الأسئلة اليومي/الميزانية، وانتهاء تسجيل الدخول.
 */
/** كل قد إيه نبدّل مسجّل المقطع وإحنا ساكتين، عشان مانبعتش صمت طويل قبل الجملة. */
export const HANDS_FREE_SEGMENT_ROTATE_MS = 2000;
/** تأخير إعادة المحاولة (ms) بعد خطأ مؤقت (شبكة/سيرفر): بيتضاعف لحد آخر قيمة وبيفضل عليها. مفيش إيقاف تلقائي بعد فشل. */
export const HANDS_FREE_RETRY_BACKOFF_MS = [2000, 4000, 8000, 15000, 30000] as const;
/** كام مرة نعيد إرسال نفس الجملة بعد خطأ مؤقت قبل ما نتخطاها ونرجع نسمع (كل محاولة ممكن تتحسب على الحد اليومي). */
export const HANDS_FREE_UTTERANCE_RETRIES = 2;
/** فحص صحة المايك وسياق الصوت كل قد إيه. */
export const HANDS_FREE_HEALTH_CHECK_MS = 1000;
/** لو مرّ أكتر من كده بين نبضتين (النظام جمّد الصفحة) نعتبرها استئناف ونعيد المعايرة. */
export const HANDS_FREE_STALL_MS = 3000;
/** فاصل محاولات استعادة المايك التلقائية لما تفشل. */
export const HANDS_FREE_RECOVER_RETRY_MS = 5000;
