const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹";

/** تطبيع خفيف للمطابقة: همزات، تاء مربوطة، ألف مقصورة، ومسافات. */
export function normalizeHotlineIntentText(text: string): string {
  return text
    .replace(/[٠-٩۰-۹]/g, (d) => String(AR_DIGITS.indexOf(d) % 10))
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const ANALYTICS_RE = /(^|\s)(كم|كام|تقرير|تقارير|عدد|احصا|احصائيه|مؤشر|مؤشرات|تحليل|حلل)(\s|$)/;
const PULL_VERB_RE = /(اسحب|سحب|جلب|جيب|نزل|نزّل|تنزيل|تحميل|استورد|استيراد)/;
const CALLS_RE = /(مكالم|تسجيل)/;

/**
 * أوامر سحب مكالمات/تسجيلات الخط الساخن — تُعترض قبل إرسالها للمساعد.
 * لا تطابق أسئلة القراءة مثل «كم مكالمة فائتة» أو «تقرير المكالمات».
 */
export function isHotlinePullIntent(text: string): boolean {
  const n = normalizeHotlineIntentText(text);
  if (n.length < 4) return false;
  if (ANALYTICS_RE.test(n)) return false;
  if (!PULL_VERB_RE.test(n) || !CALLS_RE.test(n)) return false;
  return true;
}

export const HOTLINE_PULL_ROLES = ["general_manager", "sales_manager"] as const;
export const canPullHotlineCalls = (roles: readonly string[] | null | undefined) =>
  !!roles?.some((r) => (HOTLINE_PULL_ROLES as readonly string[]).includes(r));
