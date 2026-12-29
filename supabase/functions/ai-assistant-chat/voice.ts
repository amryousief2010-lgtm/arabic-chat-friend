// المساعد الصوتي للمديرين (نموذج أولي — موافقة م. عمرو «نفذ» 28-11-2026، على قاعدة التجربة).
// صوت → نص (ElevenLabs scribe-v2) → نموذج لغة بأدوات قراءة ثابتة (ai_tool_* بصلاحية المستخدم) → صوت ياسمين (ElevenLabs eleven-v4).
// كل النداءات عن طريق Vercel AI Gateway من السيرفر بس؛ المفتاح عمره ما بيوصل للمتصفح.
// - مفيش SQL حر: 68 أداة قراءة ثابتة (8 + 3 محادثات + 39 المرحلة 1 + 14 تغطية كل الأقسام + 4 تقارير مودريتور). موجّه المواضيع بيختار مجموعة أو اتنين ويبعت للنموذج 12 أداة بالكتير.
//   السيرفر بيتحقق من الدور قبل أي نداء، والقاعدة بتتحقق تاني (ai_asst_guard، ولأدوات المحادثات والمكالمات cm_can_read_all).
// - كل أداة بترجّع data_until، والإجابة لازم تقول تاريخ آخر بيانات (السيرفر بيضيفه لو النموذج نسيه).
// - المصدر (الصفحة والفترة) بيتحط من الكود من الأداة اللي اتنادت، مش من كلام النموذج.
// - كل رقم في الإجابة بيتراجع على نتايج الأدوات؛ أي رقم مش موجود بيتعلّم «غير متحقق».
// - سجل مراجعة كامل في ai_assistant_query_log (المدير العام بس بيقراه)، وحد يومي لكل مستخدم وسقف شهري للتكلفة.

// Browser-side tests import this module; Deno supplies the same global at runtime.
declare const Deno: {
  env: { get(name: string): string | undefined };
};

import { extractNumbers, toLatinDigits, toSpeechText } from "../_shared/ar-speech-numbers.ts";

const GW = "https://ai-gateway.vercel.sh";

export const VOICE_ALLOWED_ROLES = ["general_manager", "executive_manager", "sales_manager"];
const MGR = VOICE_ALLOWED_ROLES;
// قرار م. عمرو 28-11-2026: التلات أدوار بيشوفوا الأدوات الـ8 كلها (والخزنة كمان). المدير المالي مالوش وصول.
const SALES_OPS = MGR;
const TREASURY = MGR;

const envNum = (k: string, d: number) => {
  const v = Number(Deno.env.get(k));
  return Number.isFinite(v) && v > 0 ? v : d;
};
export const VOICE_PER_USER_DAILY = envNum("AI_VOICE_PER_USER_DAILY", 20);
export const VOICE_GLOBAL_DAILY = envNum("AI_VOICE_GLOBAL_DAILY", 60);
export const VOICE_MONTHLY_BUDGET_USD = envNum("AI_VOICE_MONTHLY_BUDGET_USD", 8);
const LLM_MODEL = Deno.env.get("AI_VOICE_MODEL") || "google/gemini-3.5-flash-lite";
const STT_MODEL = Deno.env.get("AI_VOICE_STT_MODEL") || "elevenlabs/scribe-v2";
const TTS_MODEL = Deno.env.get("AI_VOICE_TTS_MODEL") || "elevenlabs/eleven-v4";
const TTS_VOICE = Deno.env.get("AI_VOICE_TTS_VOICE") || "L10lEremDiJfPicq5CPh"; // ياسمين (مصرية)
const MAX_AUDIO_BYTES = 1_500_000; // ~ دقيقة صوت webm/opus
const MAX_ANSWER_CHARS = 420;
const HISTORY_WINDOW_MS = 10 * 60 * 1000; // المتابعة القصيرة بتشتغل لو السؤال اللي قبلها من أقل من 10 دقايق
const HISTORY_TURNS = 3;

type ToolDef = {
  name: string;
  rpc: string;
  roles: string[];
  source: { label: string; path: string };
  topic: string; // اسم الموضوع بالعربي، بيتقال للمدير لما سؤاله مش متاح
  description: string;
  params: Record<string, unknown>;
  required: string[];
  args: (a: Record<string, unknown>, ctx: { asOf: string | null }) => Record<string, unknown>;
};

const dateParam = (d: string) => ({ type: "string", description: d + " بصيغة YYYY-MM-DD" });
const range = (a: Record<string, unknown>) => ({ _from: String(a.date_from ?? ""), _to: String(a.date_to ?? a.date_from ?? "") });
const rangeModerator = (a: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  ...range(a),
  _moderator: a.moderator != null && String(a.moderator).trim() !== "" ? String(a.moderator).trim() : null,
  ...extra,
});
const P2 = { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") };
const P2M = {
  ...P2,
  moderator: { type: "string", description: "اسم المودريتور أو الـ slug (اختياري). لو فاضي، التقرير لكل المودريتورز النشطين." },
};
const R2 = ["date_from", "date_to"];

export const TOOLS: ToolDef[] = [
  {
    name: "sales_summary", rpc: "ai_tool_sales_summary", roles: MGR,
    topic: "المبيعات",
    source: { label: "كل الطلبات", path: "/orders" },
    description: "صافي المبيعات وعدد الطلبات والملغي لفترة، ومقارنة بالفترة اللي قبلها بنفس الطول.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "top_products", rpc: "ai_tool_top_products", roles: MGR,
    topic: "الأصناف الأكتر مبيعًا",
    source: { label: "التقارير", path: "/reports" },
    description: "أكتر الأصناف مبيعًا بالقيمة والكمية لفترة.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة"), limit: { type: "integer", description: "عدد الأصناف (1 إلى 15)" } },
    required: ["date_from", "date_to"],
    args: (a) => ({ ...range(a), _limit: Math.min(15, Math.max(1, Number(a.limit) || 5)) }),
  },
  {
    name: "ads_vs_cap", rpc: "ai_tool_ads_vs_cap", roles: SALES_OPS,
    topic: "الإعلانات",
    source: { label: "الإعلانات والإنفاق", path: "/chat-management/ad-spend" },
    description: "صرف الإعلانات لفترة ونسبته من صافي المبيعات مقابل سقف 6%، وأكتر الحملات صرفًا.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "moderator_orders", rpc: "ai_tool_moderator_orders", roles: SALES_OPS,
    topic: "طلبات مودريتور",
    source: { label: "أداء المودريتورز", path: "/moderator-performance" },
    description: "حصر طلبات مودريتور (أو الكل لو الاسم فاضي) في فترة: الحالات (انتظار/تجهيز/شحن/توصيل/ملغي)، المسجّل، صافي المبيعات، متوسط الطلب، الملغي ونسبته، التوصيل، التحصيل (اتحصل / لأ من غير تفاصيل خزنة)، وأعمار المعلّق. مرّري الاسم في moderator. لو رجع error=ambiguous اسألي توضيح بالأسماء. لو not_found قولي الاسم مش موجود.",
    params: P2M, required: R2,
    args: (a) => rangeModerator(a),
  },
  {
    name: "moderator_products", rpc: "ai_tool_moderator_products", roles: SALES_OPS,
    topic: "أصناف مودريتور",
    source: { label: "أداء المودريتورز", path: "/moderator-performance" },
    description: "الأصناف اللي باعها مودريتور في الفترة (من غير الملغي والهدايا): كمية، مبيعات، عدد طلبات، والرصيد الحالي (متاح/محجوز/ناقص). حد 1 إلى 20 صنف لكل مودريتور.",
    params: { ...P2M, limit: { type: "integer", description: "عدد الأصناف لكل مودريتور (1 إلى 20، الافتراضي 15)" } }, required: R2,
    args: (a) => rangeModerator(a, { _limit: Math.min(20, Math.max(1, Number(a.limit) || 15)) }),
  },
  {
    name: "moderator_ops", rpc: "ai_tool_moderator_ops", roles: SALES_OPS,
    topic: "تشغيل مودريتور",
    source: { label: "أداء المودريتورز", path: "/moderator-performance" },
    description: "تشغيل المودريتور في الفترة: طلبات الموقع المنسوبة ليها (لو الجدول موجود)، الطلبات المكررة ومراجعتها، المرتجع، ومتابعة المكالمات الفايتة (ولو المتابعة غير مقاسة لازم تقولي كده ومتقوليش صفر متابعة).",
    params: P2M, required: R2,
    args: (a) => rangeModerator(a),
  },
  {
    name: "moderator_section_report", rpc: "ai_tool_moderator_section_report", roles: SALES_OPS,
    topic: "تقرير مودريتور",
    source: { label: "أداء المودريتورز", path: "/moderator-performance" },
    description: "تقرير قسم كامل لمودريتور (أو الكل): الطلبات والأصناف والتشغيل + كيلو/محادثات/مكالمات. استخدمها لما يطلب «تقرير» أو «بالتفصيل» أو «نزّلي/ابعثي تقرير». حطي for_export=true عشان الملف يوصل في الشات. الرد الصوتي ملخص قصير من غير ما تقري الجدول ولا أرقام الطلبات ولا تليفونات.",
    params: { ...P2M, for_export: { type: "boolean", description: "true لتنزيل الإكسل (يسمح بفترة أطول حدها 366 يوم). الافتراضي true." }, limit: { type: "integer", description: "عدد الأصناف (1 إلى 20)" } }, required: R2,
    args: (a) => rangeModerator(a, { _for_export: a.for_export === false ? false : true, _limit: Math.min(20, Math.max(1, Number(a.limit) || 15)) }),
  },

  {
    name: "moderator_ranking", rpc: "ai_tool_moderator_ranking", roles: SALES_OPS,
    topic: "المودريتورز",
    source: { label: "أداء المودريتورز", path: "/moderator-performance" },
    description: "ترتيب المودريتورز بصافي المبيعات وعدد الطلبات والملغي لفترة.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "pending_orders", rpc: "ai_tool_pending_orders", roles: MGR,
    topic: "الطلبات المعلّقة",
    source: { label: "كل الطلبات (المعلّق)", path: "/orders" },
    description: "عدد الطلبات المعلّقة الأقدم من عدد ساعات معيّن (الافتراضي 72 ساعة)، وأقدمها.",
    params: { older_than_hours: { type: "integer", description: "عدد الساعات، الافتراضي 72" } }, required: [],
    args: (a, ctx) => ({ _older_than_hours: Math.max(1, Number(a.older_than_hours) || 72), _as_of: ctx.asOf }),
  },
  {
    name: "zero_stock", rpc: "ai_tool_zero_stock", roles: MGR,
    topic: "المخزون الصفري",
    source: { label: "أرصدة المخازن", path: "/warehouse-stock" },
    description: "الأصناف النشطة اللي رصيدها صفر، والطلبات المعلّقة عليها.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "treasury_balance", rpc: "ai_tool_treasury_balance", roles: TREASURY,
    topic: "رصيد الخزنة",
    source: { label: "الخزنة الرئيسية", path: "/main-treasury" },
    description: "رصيد الخزنة الرئيسية الحالي بالحسابات والحركات المعلّقة.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "calls_quality", rpc: "ai_tool_calls_quality", roles: SALES_OPS,
    topic: "المكالمات",
    source: { label: "سجل المكالمات", path: "/chat-management/calls" },
    description: "مكالمات الخط الساخن لفترة: المردود عليها والفايتة، ومتوسط تقييم التعامل، وأكتر اعتراضات العملاء.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "chat_response_by_moderator", rpc: "ai_tool_chat_response_by_moderator", roles: MGR,
    source: { label: "مؤشرات المحادثات", path: "/chat-management/kpis" },
    topic: "سرعة الرد على الواتساب",
    description: "محادثات الواتساب لفترة: لكل مودريتور عدد المحادثات ومتوسط أول رد بالدقايق (بساعات الخدمة) وعدد غير المردود عليه، ومين الأبطأ (slowest_moderator_by_avg) ومين عنده أكتر محادثات من غير رد.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "chat_summary", rpc: "ai_tool_chat_summary", roles: MGR,
    source: { label: "مؤشرات المحادثات", path: "/chat-management/kpis" },
    topic: "ملخص المحادثات",
    description: "ملخص محادثات الواتساب لفترة: العدد، المردود عليه وغير المردود عليه، متوسط ووسيط أول رد بالدقايق، نسبة الرد في 15 دقيقة، من الإعلانات مقابل الطبيعي، ومقارنة بالفترة اللي قبلها.",
    params: { date_from: dateParam("بداية الفترة"), date_to: dateParam("نهاية الفترة") }, required: ["date_from", "date_to"],
    args: range,
  },
  {
    name: "chats_waiting_now", rpc: "ai_tool_chats_waiting_now", roles: MGR,
    source: { label: "صندوق المحادثات", path: "/chat-management/inbox" },
    topic: "المحادثات المستنية رد",
    description: "عدد محادثات الواتساب المستنية رد دلوقتي لأكتر من عدد دقايق معيّن (الافتراضي 30)، وأقدمها، وتوزيعها على المودريتورز.",
    params: { older_than_minutes: { type: "integer", description: "عدد الدقايق، الافتراضي 30" } }, required: [],
    args: (a, ctx) => ({ _older_than_minutes: Math.max(1, Number(a.older_than_minutes) || 30), _as_of: ctx.asOf }),
  },
  // ═════ المرحلة 1 (موافقة م. عمرو «موافق» 28-11-2026): 39 أداة قراءة بس، SECURITY DEFINER بحماية الدور جوه القاعدة ═════
  // ── المحادثات ──
  {
    name: "chat_delay_patterns", rpc: "ai_tool_chat_delay_patterns", roles: MGR,
    source: { label: "مؤشرات المحادثات", path: "/chat-management/kpis" }, topic: "أوقات تأخير الردود",
    description: "إمتى الردود على الواتساب بتتأخر: أبطأ الساعات وأزحم الساعات ومتوسط أول رد لكل يوم في الأسبوع، وعدد غير المردود عليه والمهجور.",
    params: P2, required: R2, args: (a, ctx) => ({ ...range(a), _as_of: ctx.asOf }),
  },
  {
    name: "chat_conversion", rpc: "ai_tool_chat_conversion", roles: MGR,
    source: { label: "مؤشرات المحادثات", path: "/chat-management/kpis" }, topic: "تحويل المحادثات لطلبات",
    description: "كام محادثة واتساب اتحولت لطلب (نفس رقم العميل عمل طلب غير ملغي خلال 7 أيام)، النسبة وقيمة الطلبات، ولكل مودريتور مع الأحسن والأضعف.",
    params: P2, required: R2, args: range,
  },
  {
    name: "chat_conversion_by_campaign", rpc: "ai_tool_chat_conversion_by_campaign", roles: MGR,
    source: { label: "مؤشرات المحادثات", path: "/chat-management/kpis" }, topic: "تحويل محادثات الحملات",
    description: "محادثات الإعلانات مقابل الطبيعي ونسبة تحويل كل حملة لطلبات، وأحسن حملة تحويلًا.",
    params: P2, required: R2, args: range,
  },
  {
    name: "chat_quality", rpc: "ai_tool_chat_quality", roles: MGR,
    source: { label: "تحليل المحادثات", path: "/chat-management/conversations" }, topic: "جودة ردود الواتساب",
    description: "متوسط تقييم جودة ردود الواتساب (من 1 لـ 5) ونتايج المحادثات، من عيّنة المحادثات المحلَّلة بالذكاء الاصطناعي بس (analysed_in_period).",
    params: P2, required: R2, args: range,
  },
  {
    name: "chat_objections", rpc: "ai_tool_chat_objections", roles: MGR,
    source: { label: "تحليل المحادثات", path: "/chat-management/conversations" }, topic: "اعتراضات عملاء الواتساب",
    description: "أكتر اعتراضات العملاء وأنواع الاستفسارات في الواتساب، من عيّنة المحادثات المحلَّلة بس.",
    params: P2, required: R2, args: range,
  },
  {
    name: "chat_shift_coverage", rpc: "ai_tool_chat_shift_coverage", roles: MGR,
    source: { label: "الشيفتات", path: "/chat-management/shifts" }, topic: "الشيفتات",
    description: "مين في أي شيفت ليوم معيّن (الافتراضي النهارده)، ومين على الشيفت دلوقتي، ومين أجازة.",
    params: { date: dateParam("اليوم (اختياري)") }, required: [],
    args: (a, ctx) => ({ _date: a.date ? String(a.date) : null, _as_of: ctx.asOf }),
  },
  // ── المكالمات ──
  {
    name: "calls_summary", rpc: "ai_tool_calls_summary", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "ملخص المكالمات",
    description: "المكالمات الواردة والمردود عليها والفايتة ونسبة الرد، وأزحم الساعات وأكتر ساعات فيها مكالمات فايتة، وحسب الخط والمودريتور.",
    params: P2, required: R2, args: range,
  },
  {
    name: "calls_missed", rpc: "ai_tool_calls_missed", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "المكالمات الفايتة",
    description: "المكالمات الفايتة في فترة، وهل متابعتها مقاسة (followup_status). لو مقاسة: كام واحدة اتعمل لها متابعة (مكالمة راجعة أو تسجيل متابعة) وكام لأ ووسيط الوقت. لو «غير مقاسة» مفيش نسبة متابعة أبدًا (التسجيل مش شغال)، ومعاها called_back_and_answered_24h = العميل اتصل تاني واترد عليه. متابعة الواتساب مش محسوبة.",
    params: P2, required: R2, args: range,
  },
  {
    name: "calls_followup_backlog", rpc: "ai_tool_calls_followup_backlog", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "مكالمات محتاجة رد",
    description: "المكالمات الفايتة اللي محدش رجع عليها بمكالمة صادرة ولا اتردّ عليها لما اتصلت تاني (آخر X ساعة، الافتراضي 48)، وأقدمها. لو followup_status «غير مقاسة» التسجيل مش شغال فممكن حد يكون كلّمهم بره النظام.",
    params: { hours: { type: "integer", description: "عدد الساعات اللي نبص عليها، الافتراضي 48" } }, required: [],
    args: (a, ctx) => ({ _hours: Math.max(1, Number(a.hours) || 48), _as_of: ctx.asOf }),
  },
  {
    name: "calls_ratings", rpc: "ai_tool_calls_ratings", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "تقييم المكالمات",
    description: "متوسط تقييم تعامل كل مودريتور في المكالمات (من 1 لـ 5) من عيّنة المكالمات المحلَّلة بس (analysed_calls).",
    params: P2, required: R2, args: range,
  },
  {
    name: "calls_objections", rpc: "ai_tool_calls_objections", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "اعتراضات المكالمات",
    description: "أكتر اعتراضات العملاء في المكالمات ومقارنتها بالفترة اللي قبلها، من عيّنة المكالمات المحلَّلة بس.",
    params: P2, required: R2, args: range,
  },
  {
    name: "calls_to_orders", rpc: "ai_tool_calls_to_orders", roles: MGR,
    source: { label: "سجل المكالمات", path: "/chat-management/calls" }, topic: "المكالمات اللي جابت طلبات",
    description: "كام مكالمة جابت طلب (نفس الرقم عمل طلب غير ملغي خلال 7 أيام بعد المكالمة)، النسبة والقيمة، ولكل مودريتور.",
    params: P2, required: R2, args: range,
  },
  // ── الطلبات ──
  {
    name: "orders_status_summary", rpc: "ai_tool_orders_status_summary", roles: MGR,
    source: { label: "كل الطلبات", path: "/orders" }, topic: "حالة الطلبات",
    description: "طلبات فترة حسب الحالة (معلق/اتسلّم/ملغي) بالعدد والقيمة، والمسلّم ومش متحصّل، واللي ماتصرفش من المخزن، والاستلام من المقر.",
    params: P2, required: R2, args: range,
  },
  {
    name: "orders_by_source", rpc: "ai_tool_orders_by_source", roles: MGR,
    source: { label: "كل الطلبات", path: "/orders" }, topic: "مصادر الطلبات",
    description: "الطلبات وقيمتها ونسبة الإلغاء حسب المصدر (إعلان، واتساب، مكالمة، فيسبوك، تلجرام…).",
    params: P2, required: R2, args: range,
  },
  {
    name: "orders_cancellations", rpc: "ai_tool_orders_cancellations", roles: MGR,
    source: { label: "كل الطلبات", path: "/orders" }, topic: "الإلغاءات",
    description: "عدد ونسبة وقيمة الطلبات الملغية، ومقارنة بالفترة اللي قبلها، وأكتر مصادر ومودريتورز فيهم إلغاء.",
    params: P2, required: R2, args: range,
  },
  {
    name: "orders_duplicates", rpc: "ai_tool_orders_duplicates", roles: MGR,
    source: { label: "موافقات الطلبات المكررة", path: "/duplicate-order-approvals" }, topic: "الطلبات المكررة",
    description: "الطلبات اللي ممكن تكون مكررة (نفس العميل خلال 24 ساعة): العدد، المراجَع وغير المراجَع، وقيمته.",
    params: P2, required: R2, args: range,
  },
  {
    name: "website_b2b_summary", rpc: "ai_tool_website_b2b_summary", roles: MGR,
    source: { label: "طلبات الموقع", path: "/website-orders" }, topic: "طلبات الموقع والشركات",
    description: "طلبات الموقع الإلكتروني الجديدة والمتوزعة واللي اتحولت لطلبات، وطلبات عروض أسعار الشركات (B2B).",
    params: P2, required: R2, args: range,
  },
  {
    name: "chick_orders_summary", rpc: "ai_tool_chick_orders_summary", roles: MGR,
    source: { label: "طلبات الكتاكيت", path: "/chick-orders" }, topic: "طلبات الكتاكيت",
    description: "طلبات الكتاكيت في فترة: العدد وعدد الكتاكيت والقيمة وحسب الحالة.",
    params: P2, required: R2, args: range,
  },
  // ── الشحن وزودكس ──
  {
    name: "shipping_by_company", rpc: "ai_tool_shipping_by_company", roles: MGR,
    source: { label: "كل الطلبات", path: "/orders" }, topic: "شركات الشحن",
    description: "الطلبات حسب طريقة الشحن (زودكس، مندوب خاص، استلام من المقر): المسلّم والمعلق والملغي والقيمة ومتوسط أيام التسليم.",
    params: P2, required: R2, args: range,
  },
  {
    name: "shipping_delays", rpc: "ai_tool_shipping_delays", roles: MGR,
    source: { label: "كل الطلبات (المعلّق)", path: "/orders" }, topic: "تأخير الشحن",
    description: "الطلبات المتأخرة في الشحن (معلقة أكتر من X ساعة، الافتراضي 72) حسب طريقة الشحن، وقيمتها، ومحاولات التسليم الفاشلة.",
    params: { older_than_hours: { type: "integer", description: "عدد الساعات، الافتراضي 72" } }, required: [],
    args: (a, ctx) => ({ _older_than_hours: Math.max(1, Number(a.older_than_hours) || 72), _as_of: ctx.asOf }),
  },
  {
    name: "private_courier_status", rpc: "ai_tool_private_courier_status", roles: MGR,
    source: { label: "المندوب الخاص", path: "/private-courier" }, topic: "المندوب الخاص",
    description: "حالة طلبات المندوب الخاص: الطلبات مع المندوبين دلوقتي، والحالات، وفروق التحصيل (آخر X يوم، الافتراضي 30).",
    params: { days: { type: "integer", description: "عدد الأيام، الافتراضي 30" } }, required: [],
    args: (a, ctx) => ({ _days: Math.max(1, Number(a.days) || 30), _as_of: ctx.asOf }),
  },
  {
    name: "zodex_reconciliation", rpc: "ai_tool_zodex_reconciliation", roles: MGR,
    source: { label: "مراجعة زودكس", path: "/modules/warehouses/zodex-review" }, topic: "مطابقة زودكس",
    description: "مطابقة زودكس لفترة: الطلبات اللي عليها بوليصة واللي اتزامنت، الفواتير المقفولة، والطلبات الناقصة ومبالغها.",
    params: P2, required: R2, args: range,
  },
  {
    name: "zodex_sync_health", rpc: "ai_tool_zodex_sync_health", roles: MGR,
    source: { label: "مراجعة زودكس", path: "/modules/warehouses/zodex-review" }, topic: "مزامنة زودكس",
    description: "صحة المزامنة مع زودكس: آخر تشغيل وهل بتشتغل بانتظام (كل 5 دقايق)، وعمليات آخر 24 ساعة حسب الحالة والمعلق منها، وآخر تاريخ اتسجّل فيه تحصيل لزودكس، وعدد الشحنات اللي لسه مالقتش طلب مطابق (مش طلبات معلقة). «مفيش مزامنة كاملة ناجحة» مش معناها إنها واقفة.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  // ── التحصيل والمرتجعات ──
  {
    name: "collection_summary", rpc: "ai_tool_collection_summary", roles: MGR,
    source: { label: "تحصيل التوصيل", path: "/private-delivery-collection" }, topic: "التحصيل",
    description: "تحصيل الطلبات المسلّمة في فترة: زودكس (المتحصَّل وغير المتحصَّل ونسبة التحصيل، قابل للمتابعة) منفصل عن collection_not_recorded (المندوب الخاص والاستلام من المقر: التحصيل فيهم غير مسجّل لكل طلب، مع نسبة الطلبات المسجّل تحصيلها وآخر تاريخ تسجيل، ودي مش نسبة التحصيل الفعلي). كل رقم لازم يتنسب لصاحبه، ومتجمعيش الرقمين.",
    params: P2, required: R2, args: range,
  },
  {
    name: "collection_outstanding", rpc: "ai_tool_collection_outstanding", roles: MGR,
    source: { label: "تحصيل التوصيل", path: "/private-delivery-collection" }, topic: "الفلوس اللي لسه ماتحصّلتش",
    description: "الفلوس اللي لسه ماتحصّلتش من طلبات مسلّمة (آخر 120 يوم): zodex_outstanding هو الرقم القابل للمتابعة (بالعمر ومنه الأقدم من 90 يوم)، وcollection_not_recorded طلبات المندوب الخاص والاستلام اللي التحصيل فيها غير مسجّل لكل طلب (مش معناه إن الفلوس ماتحصّلتش). متجمعيش الرقمين.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  {
    name: "collection_deposits", rpc: "ai_tool_collection_deposits", roles: MGR,
    source: { label: "عهدة المندوبين", path: "/courier-order-custody" }, topic: "توريدات المندوبين",
    description: "التوريدات النقدية المسجّلة من المندوبين في فترة: العدد والمبلغ والطلبات، وحسب المندوب، وآخر توريد مسجّل. لو التسجيل واقف من فترة مفيش معناه إن مفيش توريد.",
    params: P2, required: R2, args: range,
  },
  {
    name: "returns_summary", rpc: "ai_tool_returns_summary", roles: MGR,
    source: { label: "سجل حركات المخزن", path: "/modules/warehouses/movements-log" }, topic: "المرتجعات",
    description: "المرتجعات في فترة من كل مصدر لوحده: حركات مرتجع المبيعات وأكتر الأصناف، ومرتجعات المندوب وزودكس، ومرتجعات العلف. ماتجمعش المصادر على بعض.",
    params: P2, required: R2, args: range,
  },
  // ── المخزون ──
  {
    name: "stock_level", rpc: "ai_tool_stock_level", roles: MGR,
    source: { label: "أرصدة المخازن", path: "/warehouse-stock" }, topic: "رصيد صنف",
    description: "رصيد صنف معيّن بالاسم (مثلًا برجر، سجق، مفروم) في كل مخزن، والمتاح والمحجوز.",
    params: { product: { type: "string", description: "اسم الصنف بالعربي" } }, required: ["product"],
    args: (a) => ({ _query: String(a.product ?? "").slice(0, 60) }),
  },
  {
    name: "low_stock", rpc: "ai_tool_low_stock", roles: MGR,
    source: { label: "نواقص المخزون", path: "/low-stock" }, topic: "نواقص المخزون",
    description: "الأصناف اللي رصيدها وصل لحد النواقص أو أقل، والطلبات المعلقة عليها.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "stock_movements", rpc: "ai_tool_stock_movements", roles: MGR,
    source: { label: "سجل حركات المخزن", path: "/modules/warehouses/movements-log" }, topic: "حركة المخزون",
    description: "حركة المخزون في فترة حسب النوع (صرف مبيعات، وارد، تحويل، تسوية…) والمخزن، وأكتر الأصناف صرفًا.",
    params: P2, required: R2, args: range,
  },
  {
    name: "stock_reconciliation_gaps", rpc: "ai_tool_stock_reconciliation_gaps", roles: MGR,
    source: { label: "مطابقة المخزون", path: "/stock-reconciliation" }, topic: "فروق المخزون",
    description: "فروق مطابقة المخزون (الرصيد القديم مقابل المخازن) وأكبر الفروق، واقتراحات التسوية، وحالة الجرد.",
    params: {}, required: [], args: () => ({}),
  },
  // ── المصانع والمشتريات ──
  {
    name: "meat_factory_purchases", rpc: "ai_tool_meat_factory_purchases", roles: MGR,
    source: { label: "فواتير شراء مصنع اللحوم", path: "/meat-factory/purchase-invoices" }, topic: "مشتريات مصنع اللحوم",
    description: "مشتريات مصنع اللحوم في فترة: العدد والمبلغ ومقارنة بالفترة اللي قبلها وأكبر الموردين.",
    params: P2, required: R2, args: range,
  },
  {
    name: "meat_factory_production", rpc: "ai_tool_meat_factory_production", roles: MGR,
    source: { label: "تصنيع مصنع اللحوم", path: "/meat-factory/manufacturing" }, topic: "إنتاج مصنع اللحوم",
    description: "إنتاج مصنع اللحوم في فترة: فواتير التصنيع وتكلفتها وأكتر المنتجات كمية وتكلفة الكيلو.",
    params: P2, required: R2, args: range,
  },
  {
    name: "meat_cost_variance", rpc: "ai_tool_meat_cost_variance", roles: MGR,
    source: { label: "فرق تكلفة اللحوم", path: "/costs-and-margins?tab=variance" }, topic: "فرق تكلفة اللحوم",
    description: "فرق التكلفة الفعلية لمنتجات اللحوم عن سعر التكلفة المسجّل، وأكبر الفروق.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "feed_factory_summary", rpc: "ai_tool_feed_factory_summary", roles: MGR,
    source: { label: "مصنع العلف", path: "/feed-factory/dashboard" }, topic: "مصنع العلف",
    description: "مصنع العلف في فترة: الإنتاج بالكيلو والتكلفة، والمبيعات والربح، والمرتجعات، ورصيد العلف الجاهز.",
    params: P2, required: R2, args: range,
  },
  {
    name: "feed_raw_purchases", rpc: "ai_tool_feed_raw_purchases", roles: MGR,
    source: { label: "مصنع العلف", path: "/feed-factory/dashboard" }, topic: "خامات العلف",
    description: "مشتريات خامات العلف في فترة وأكبر الموردين، والخامات اللي تحت حد الأمان.",
    params: P2, required: R2, args: range,
  },
  // ── العملاء (أعداد وشرائح بس) ──
  {
    name: "customers_overview", rpc: "ai_tool_customers_overview", roles: MGR,
    source: { label: "العملاء", path: "/customers" }, topic: "العملاء الجداد والراجعين",
    description: "العملاء في فترة: الجداد والراجعين ونسبتهم، وطلباتهم ومتوسط قيمة الطلب. أعداد بس من غير أسماء.",
    params: P2, required: R2, args: range,
  },
  {
    name: "customers_geography", rpc: "ai_tool_customers_geography", roles: MGR,
    source: { label: "العملاء", path: "/customers" }, topic: "توزيع العملاء على المحافظات",
    description: "عدد العملاء في كل محافظة واللي طلبوا في الفترة (المحافظات الصغيرة مجمّعة في «أخرى»).",
    params: P2, required: R2, args: range,
  },
  {
    name: "customers_segments", rpc: "ai_tool_customers_segments", roles: MGR,
    source: { label: "العملاء", path: "/customers" }, topic: "شرائح العملاء",
    description: "شرائح العملاء حسب عدد الطلبات وآخر طلب والقناة، ونسبة العملاء المتكررين. شرائح بس من غير أسماء ولا ترتيب عملاء.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  // ── تغطية كل أقسام التطبيق (طلب م. عمرو 28-11-2026: يقرا كل حاجة) — 14 أداة قراءة ──
  {
    name: "farm_eggs", rpc: "ai_tool_farm_eggs", roles: MGR,
    source: { label: "إدارة المزرعة", path: "/farm" }, topic: "إنتاج بيض مزرعة الأمهات",
    description: "مزرعة الأمهات في فترة: إجمالي البيض ومتوسط اليوم وأحسن يوم، أعلى وأقل العائلات، الهالك والمكسور، والبيض المحوّل للمعمل واللي اتستلم أو مستني، ومقارنة بالفترة اللي قبلها.",
    params: P2, required: R2, args: range,
  },
  {
    name: "farm_flocks", rpc: "ai_tool_farm_flocks", roles: MGR,
    source: { label: "إدارة المزرعة", path: "/farm" }, topic: "عائلات مزرعة الأمهات",
    description: "عائلات (قطيع) مزرعة الأمهات دلوقتي: النشطة والمتوقفة، عدد الإناث والذكور، والعائلات اللي مباضتش آخر 7 أيام. العدد الصحيح في الحقل العربي «العائلات_النشطة_اللي_مباضتش_آخر_7_أيام» أو active_no_eggs_last_7_days (مش عدد الأسماء في القائمة). والعلف المسجّل. مفيش سجل نافق للمزرعة في التطبيق.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  {
    name: "hatchery_batches", rpc: "ai_tool_hatchery_batches", roles: MGR,
    source: { label: "معمل التفريخ والحضانات", path: "/modules/hatchery-lab" }, topic: "دفعات المعمل والتفريخ",
    description: "المعمل والتفريخ في فترة: دفعات العملاء والدفعات الداخلية اللي دخلت، والكتاكيت اللي فقست، ونسبة الخصوبة والفقس، والدفعات المفتوحة دلوقتي واللي عليها فرز أو نقل للمفقس خلال 7 أيام.",
    params: P2, required: R2, args: (a, ctx) => ({ ...range(a), _as_of: ctx.asOf }),
  },
  {
    name: "hatchery_client_balances", rpc: "ai_tool_hatchery_client_balances", roles: MGR,
    source: { label: "معمل التفريخ والحضانات", path: "/modules/hatchery-lab" }, topic: "مستحقات عملاء المعمل",
    description: "مستحقات عملاء المعمل من فواتير التفريخ: المفوتر والمدفوع والمتبقي وعدد العملاء اللي عليهم فلوس (مبالغ بس من غير أسماء)، وفواتير وتحصيل آخر 30 يوم.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  {
    name: "brooding_summary", rpc: "ai_tool_brooding_summary", roles: MGR,
    source: { label: "لوحة التحضين والتسمين", path: "/modules/brooding" }, topic: "التحضين والتسمين",
    description: "التحضين والتسمين: الدفعات النشطة وعدد الطيور دلوقتي حسب المكان، والنافق والمبيعات والعلف المصروف في الفترة.",
    params: P2, required: R2, args: range,
  },
  {
    name: "slaughter_summary", rpc: "ai_tool_slaughter_summary", roles: MGR,
    source: { label: "إدارة المجزر", path: "/modules/slaughterhouse" }, topic: "المجزر",
    description: "المجزر في فترة: عدد الدفعات والنعام المدبوح والوزن الحي واللحم ونسبة التصافي وتكلفة الكيلو وأكتر القطعيات، والنعام الحي اللي اتستلم، والمخرجات المستنية استلام المخزن، ومواد التغليف الناقصة.",
    params: P2, required: R2, args: range,
  },
  {
    name: "live_ostrich_stock", rpc: "ai_tool_live_ostrich_stock", roles: MGR,
    source: { label: "إدارة المجزر", path: "/modules/slaughterhouse" }, topic: "رصيد النعام الحي",
    description: "رصيد النعام الحي دلوقتي: في حظيرة المجزر (العدد والوزن التقريبي والتكلفة)، وفي التحضين، وأمهات المزرعة.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "dept_treasuries", rpc: "ai_tool_dept_treasuries", roles: MGR,
    source: { label: "الخزنة الرئيسية وخزن الأقسام", path: "/main-treasury" }, topic: "خزن الأقسام",
    description: "خزن الأقسام في فترة: خزنة المعمل (الرصيد والوارد والمصروف وأكبر البنود)، عهدة المجزر (الرصيد والمصروف المعتمد والمعلّق والتجاوزات)، خزنة مصنع اللحوم، وخزنة مصنع العلف. الخزنة الرئيسية في treasury_balance.",
    params: P2, required: R2, args: range,
  },
  {
    name: "meat_factory_stock", rpc: "ai_tool_meat_factory_stock", roles: MGR,
    source: { label: "المخزون الموحد لمصنع اللحوم", path: "/meat-factory/unified-inventory" }, topic: "مخزون خامات مصنع اللحوم",
    description: "مخزون خامات مصنع اللحوم دلوقتي: عدد الخامات، اللي تحت حد الأمان أو رصيدها صفر، قيمة المخزون، والعجينة المرحّلة.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "website_store", rpc: "ai_tool_website_store", roles: MGR,
    source: { label: "منتجات الموقع", path: "/website-products" }, topic: "المتجر الإلكتروني",
    description: "المتجر = الموقع الإلكتروني: المنتجات المعروضة والمتاحة والخلصانة والمربوطة بالنظام، تعديلات المزامنة وأخطاؤها، وطلبات الموقع في الفترة واللي مستنية توزيع.",
    params: P2, required: R2, args: range,
  },
  {
    name: "hr_overview", rpc: "ai_tool_hr_overview", roles: MGR,
    source: { label: "لوحة شؤون الموظفين", path: "/hr" }, topic: "الموارد البشرية",
    description: "الموظفين: النشطين وغير النشطين والموقوفين، التوزيع على الأقسام وأماكن العمل، إجمالي المرتبات الأساسية الشهرية، والتعيينات والتنقلات والخصومات في الفترة. إجماليات بس من غير مرتب أو بيانات أي موظف. مفيش حضور وانصراف في التطبيق.",
    params: P2, required: R2, args: range,
  },
  {
    name: "employee_activity", rpc: "ai_tool_employee_activity", roles: MGR,
    source: { label: "سجلات التدقيق في الأقسام", path: "/order-status-audit" }, topic: "نشاط الموظفين",
    description: "نشاط الموظفين في فترة: مين عمل إيه وإمتى في كل الأقسام (الطلبات، المخازن، المحادثات والمكالمات، المزرعة، المعمل، التحضين، المجزر والعهدة، مصنع اللحوم والعلف، الخزن، الموارد البشرية، المتجر). بيرجّع عدد العمليات لكل موظف ولكل قسم وآخر العمليات ومين فاتح السيستم دلوقتي. أسماء الموظفين مسموح تتقال. ممكن تحدد اسم موظف أو قسم.",
    params: { ...P2, employee: { type: "string", description: "اسم الموظف أو جزء منه (اختياري)" }, section: { type: "string", description: "اسم القسم (اختياري) زي المجزر أو المخازن أو المبيعات" } },
    required: R2,
    args: (a, ctx) => ({ ...range(a), _employee: a.employee ? String(a.employee).slice(0, 60) : null, _section: a.section ? String(a.section).slice(0, 60) : null, _as_of: ctx.asOf }),
  },
  {
    name: "pending_approvals", rpc: "ai_tool_pending_approvals", roles: MGR,
    source: { label: "مركز الاعتمادات", path: "/approvals-center" }, topic: "الحاجات المعلّقة والاعتمادات",
    description: "كل الحاجات المعلّقة دلوقتي في الأقسام: موافقات الطلبات المكررة، حركات خزنة المعمل والعهدة والخزنة الرئيسية، دفعات الدبح، مخرجات المجزر وشحنات البيض المستنية استلام، فواتير مصنع اللحوم، الخصومات، طلبات التصحيح، وطلبات الموقع، مع أقدم عمر بالأيام.",
    params: {}, required: [], args: (_a, ctx) => ({ _as_of: ctx.asOf }),
  },
  {
    name: "social_media_summary", rpc: "ai_tool_social_media_summary", roles: MGR,
    source: { label: "لوحة السوشيال ميديا", path: "/social-media/dashboard" }, topic: "السوشيال ميديا",
    description: "السوشيال ميديا في فترة: تقارير الفريق اليومية (بوستات وريلز ووصول ومهتمين ومتابعين جداد) منفصلة عن أرقام إعلانات ميتا. لو مفيش تقارير في الفترة قولي كده بصراحة، ومتخلطش تاريخ آخر تقرير مع عدد البوستات، ومتخلطش صرف الإعلانات مع شغل الفريق. فيه speech_note جاهزة استخدمها بصياغتها.",
    params: P2, required: R2, args: range,
  },
  // ── التارجت والقبض المتوقع وتغطية الأقسام الناقصة (29-12-2026) ──
  {
    name: "moderator_expected_pay", rpc: "ai_tool_moderator_expected_pay", roles: MGR,
    source: { label: "جدول قبض الموديريتور في صفحة التارجت", path: "/sales-targets" }, topic: "القبض المتوقع والتارجت",
    description: "القبض المتوقع لكل موديريتور (بنت) في شهر: إجمالي القبض زي «جدول قبض الموديريتور» في صفحة التارجت = الأساسي + بونص المصنعات + بونص اللحوم + بونص العظم + بونص الكتاكيت + بونص المرحّل − الخصومات، مع تفصيل كل بند وكيلو المصنعات. الشهر لو مش معتمد يبقى متوقع لحد آخر أوردر متسلّم. اذكري المبلغ زي ما هو بخانتين عشريتين لو فيه كسور، وقولي إنه متوقع لو الشهر لسه مش معتمد. فيه must_say فيه الأرقام استخدمه لوحده.",
    params: {
      year: { type: "integer", description: "السنة، مثل 2026" },
      month: { type: "integer", description: "رقم الشهر من 1 لـ 12. ديسمبر = 12" },
      moderator: { type: "string", description: "اسم موديريتور واحدة (اختياري). فاضي = كل البنات." },
    },
    required: [],
    args: (a) => ({
      _year: Number.isFinite(Number(a.year)) && Number(a.year) > 0 ? Number(a.year) : null,
      _month: Number.isFinite(Number(a.month)) && Number(a.month) >= 1 && Number(a.month) <= 12 ? Number(a.month) : null,
      _moderator: a.moderator != null && String(a.moderator).trim() !== "" ? String(a.moderator).trim().slice(0, 60) : null,
    }),
  },
  {
    name: "sales_targets", rpc: "ai_tool_sales_targets", roles: MGR,
    source: { label: "التارجت", path: "/sales-targets" }, topic: "التارجت الشهري",
    description: "التارجت الشهري لكل موديريتور مقابل المحقق من الأوردرات المسلّمة ونسبة التحقيق، زي جدول الأهداف في صفحة التارجت.",
    params: {
      year: { type: "integer", description: "السنة، مثل 2026" },
      month: { type: "integer", description: "رقم الشهر من 1 لـ 12" },
    },
    required: [],
    args: (a) => ({
      _year: Number.isFinite(Number(a.year)) && Number(a.year) > 0 ? Number(a.year) : null,
      _month: Number.isFinite(Number(a.month)) && Number(a.month) >= 1 && Number(a.month) <= 12 ? Number(a.month) : null,
    }),
  },
  {
    name: "products_catalog", rpc: "ai_tool_products_catalog", roles: MGR,
    source: { label: "المنتجات", path: "/products" }, topic: "المنتجات",
    description: "كتالوج المنتجات: العدد، النشط وغير النشط، اللي رصيده صفر، اللي من غير باركود، التوزيع على التصنيفات، وعيّنة بالأسعار والأرصدة.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "offer_boxes", rpc: "ai_tool_offer_boxes", roles: MGR,
    source: { label: "صناديق العروض", path: "/offer-boxes" }, topic: "صناديق العروض",
    description: "صناديق العروض: العدد والنشط منها، وسعر كل عرض والشحن ومدة الصلاحية.",
    params: {}, required: [], args: () => ({}),
  },
  {
    name: "internal_messages", rpc: "ai_tool_internal_messages", roles: MGR,
    source: { label: "الرسائل الداخلية", path: "/internal-messages" }, topic: "الرسائل الداخلية",
    description: "الرسائل الداخلية في فترة: العدد، اللي محتاجة رد، المستلمين اللي لسه ما قروش، وآخر العناوين ومين بعتها. العناوين من غير أرقام تليفون.",
    params: P2, required: R2, args: range,
  },
  {
    name: "notifications_summary", rpc: "ai_tool_notifications_summary", roles: MGR,
    source: { label: "الإشعارات", path: "/notifications" }, topic: "الإشعارات",
    description: "الإشعارات في فترة: العدد وغير المقروء، والتوزيع حسب النوع.",
    params: P2, required: R2, args: range,
  },
  {
    name: "correction_requests", rpc: "ai_tool_correction_requests", roles: MGR,
    source: { label: "طلبات التصحيح", path: "/correction-requests" }, topic: "طلبات التصحيح",
    description: "طلبات التصحيح في فترة: العدد والحالات والأقسام، وكام طلب مستني دلوقتي.",
    params: P2, required: R2, args: range,
  },
];

const DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** فترة للعرض بالعربي وأرقام لاتينية: «18–24 أكتوبر 2026» أو «28 سبتمبر – 4 أكتوبر 2026». */
export function formatPeriod(from: string, to: string): string {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (!fy || !ty) return `${from} – ${to}`;
  if (from === to) return `${td} ${MONTHS_AR[tm - 1]} ${ty}`;
  if (fy === ty && fm === tm) return `${fd}–${td} ${MONTHS_AR[tm - 1]} ${ty}`;
  if (fy === ty) return `${fd} ${MONTHS_AR[fm - 1]} – ${td} ${MONTHS_AR[tm - 1]} ${ty}`;
  return `${fd} ${MONTHS_AR[fm - 1]} ${fy} – ${td} ${MONTHS_AR[tm - 1]} ${ty}`;
}

function cairoToday(): string {
  const sim = Deno.env.get("AI_ASSISTANT_TODAY"); // للتجربة بس: قاعدة التجربة بياناتها لحد تاريخ معيّن
  if (sim && /^\d{4}-\d{2}-\d{2}$/.test(sim)) return sim;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}

/** مواضيع الأدوات المتاحة لحساب السائل، بالعربي (للرد لما السؤال مش متاح). */
export function voiceTopics(roles: string[]): string {
  return Object.entries(TOOL_GROUPS).filter(([k]) => toolsForGroups([k], roles).length).map(([, g]) => g.label).join("، ");
}

/** لو مفيش أي أداة اتنادت، ممنوع رد فيه «صلاحيات»: الرد الصحيح «مش متاح لسه» بصياغة طبيعية. */
export function guardNoToolAnswer(answer: string, toolCalled: boolean, roles: string[]): string {
  if (!toolCalled && /صلاحي/.test(answer)) return `للأسف ده مش متاح في المساعد لسه. أقدر أجاوبك عن ${voiceTopics(roles)}، تحب أي واحدة فيهم؟`;
  return answer;
}

export type VoiceMode = "data" | "chat" | "clarify";
export type VoiceTurn = { q: string; a: string; tools: string[] };

/** أمثلة قصيرة لكل موضوع، بتتحط في الرد لما السؤال مش واضح (الخيارات من الأدوات الحقيقية بس). */
const CLARIFY_HINTS: Record<string, string> = {
  chats: "ردود الواتساب وسرعة الرد والمحادثات المستنية",
  calls: "المكالمات والفايت منها وتقييمها",
  sales: "المبيعات وحالة الطلبات والإلغاءات",
  shipping: "الشحن وزودكس والتحصيل والمرتجعات",
  stock: "المخزون والنواقص",
  factories: "المصانع والمشتريات والإنتاج",
  customers: "العملاء وتوزيعهم وشرائحهم",
  marketing: "الإعلانات والحملات وسقف الصرف",
  treasury: "الخزنة والفلوس",
  team: "أداء الفريق والمودريتورز",
  farm: "بيض مزرعة الأمهات والعائلات",
  hatchery: "دفعات المعمل ونسب الخصوبة والفقس",
  brooding: "التحضين والنافق",
  slaughter: "المجزر والتصافي والنعام الحي",
  store: "منتجات المتجر الإلكتروني وطلبات الموقع",
  hr: "عدد الموظفين وتوزيعهم",
  activity: "نشاط الموظفين ومين سجّل إيه",
  approvals: "الحاجات المستنية اعتماد",
  social: "شغل فريق السوشيال",
};

/** سؤال عام جدًا عن «الطلبات/الدنيا/الشغل» من غير ما يحدد المطلوب: لازم سؤال توضيح (مش إجابة متخمّنة). بيرجّع اقتراحات الخيارات من الأدوات الحقيقية. */
export function vagueAskFocus(q: string): string | null {
  const t = normAr(q).replace(/[؟?!.,،:؛"«»]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 40) return null;
  if (/^(طيب |طب )?(ال)?(طلبات|اوردرات|الطلبيات) ?(عامل[هي]?|ماشي[هي]?|حالتها)? ?(ايه|ازاي|عامله ايه|ماشيه ازاي)?( النهارده| دلوقتي)?$/.test(t) && /طلبات|اوردرات|الطلبيات/.test(t) && /(ايه|ازاي)/.test(t))
    return "مبيعات وطلبات امبارح، حالة الطلبات (معلّق واتسلّم وملغي)، أو الإلغاءات والمكرر";
  if (/^(طيب |طب )?(الدنيا|الشغل|الحال|الاحوال|الوضع|كله|كل حاجه) ?(عامل[هي]?|ماشي[هي]?)? ?(ايه|ازاي)( النهارده| عندنا| معانا)?$/.test(t))
    return "مبيعات امبارح، أو الواتساب والمحادثات المستنية، أو المكالمات الفايتة، أو الشحن وزودكس";
  return null;
}

/** متابعة قصيرة على السؤال اللي فات («والنهارده؟»، «طب والشهر اللي فات؟»، «وامبارح؟»): بتغيّر الفترة بس. */
export function isFollowUp(q: string): boolean {
  const t = normAr(q).replace(/[؟?!.,،:؛"«»]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 32) return false;
  return /^((طب|طيب|ماشي|اوكي) )*(و|ف)?(بالنسبه )?(ل|لل)?(ال)?(نهارده|امبارح|اول امبارح|اسبوع|اسبوعين|شهر|سنه|يوم|فتره|اخر)( .*)?$/.test(t);
}

/** موضوع المتابعة: نفس موضوع السؤال اللي فات (من كلماته، وإلا من الأدوات اللي اتنادت فيه). */
export function followUpGroups(prev: VoiceTurn | null | undefined): string[] {
  if (!prev) return [];
  const byWords = keywordGroups(prev.q);
  if (byWords.length) return byWords;
  const scored = Object.entries(TOOL_GROUPS)
    .map(([k, g]) => [k, g.tools.filter((t) => prev.tools.includes(t)).length] as [string, number])
    .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return scored.slice(0, 1).map(([k]) => k);
}

/** تحية/شكر/كلام عام (من غير أي سؤال بيانات): من غير أدوات ولا موجّه نموذج. */
export function isSmallTalk(q: string): boolean {
  const t = normAr(q).replace(/[؟?!.,،:؛"«»]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 40) return false;
  return /^(يا )?(ياسمين )?((صباح|مساء) (ال)?(خير|نور|فل|ورد)|ازيك|ازيكم|اخبارك|اخبارك ايه|عامله ايه|عامل ايه|السلام عليكم|سلام عليكم|اهلا|اهلا بيكي|مرحبا|هاي|هلو|الو|شكرا|متشكر|تسلمي|تسلم ايدك|تسلم|مع السلامه|سلام|تمام|ماشي|اوك|اوكي|حلو|جميل|برافو)( (يا )?(ياسمين|بشمهندس|فندم|يا ياسمين|جميل|جدا|قوي|اوي|كتير|ايه|ازيك|وحضرتك|وانتي))?( شكرا| شكرا ليكي)?$/.test(t);
}

/** تاريخ آخر أسئلة المدير (آخر 10 دقايق، 3 أدوار بالكتير) من سجل المراجعة، عشان المتابعات القصيرة («والنهارده؟»). */
export async function loadVoiceHistory(auditAdmin: SupabaseClient, userId: string): Promise<VoiceTurn[]> {
  try {
    const since = new Date(Date.now() - HISTORY_WINDOW_MS).toISOString();
    const { data } = await auditAdmin.from("ai_assistant_query_log")
      .select("question, answer, tools, created_at")
      .eq("user_id", userId).in("module", ["voice:ok", "voice:ok_unverified", "voice:no_tool"])
      .gte("created_at", since).order("created_at", { ascending: false }).limit(HISTORY_TURNS);
    return (data || []).reverse().map((r: any) => ({
      q: String(r.question ?? "").slice(0, 200),
      a: String(r.answer ?? "").slice(0, 400),
      tools: Array.isArray(r.tools) ? r.tools.map((t: any) => String(t?.tool ?? "")).filter(Boolean) : [],
    })).filter((t: VoiceTurn) => t.q && t.a);
  } catch (e) {
    console.error("history failed", (e as Error).message);
    return [];
  }
}

export function systemPrompt(today: string, roles: string[], routed: ToolDef[], mode: VoiceMode = "data", history: VoiceTurn[] = [], focus: string | null = null) {
  const d = new Date(today + "T12:00:00Z");
  const mine = routed;
  const allowed = mine.map((t) => t.name).join("، ");
  const topics = voiceTopics(roles);
  const addressRule = roles.includes("general_manager")
    ? "- السائل هو المدير العام (م. عمرو). نادي عليه «يا بشمهندس» أحيانًا بشكل طبيعي (مش في كل رد)، وممنوع تقولي «المالك» أو «الأستاذ». ومن غير أفعال مؤنثة أو مذكرة موجهة ليه."
    : "- خاطبي السائل بـ«حضرتك» وبشكل طبيعي، من غير أفعال مؤنثة أو مذكرة موجهة ليه، وممنوع «المالك» و«الأستاذ».";
  const hints = Object.entries(CLARIFY_HINTS).filter(([k]) => toolsForGroups([k], roles).length).map(([, v]) => v).join("، ");
  const modeBlock = mode === "chat"
    ? "\nوضع الرد الحالي: كلام عادي (تحية أو شكر). من غير أدوات ومن غير أرقام. ردّي جملة أو اتنين دافيين وبعدها عرض مساعدة قصير."
    : mode === "clarify"
      ? `\nوضع الرد الحالي: مفيش أداة اتحددت للسؤال ده. اقري السؤال: لو غامض اسألي سؤال توضيح واحد بخيارين أو تلاتة من الدول بس: ${focus || hints}. ولو واضح إنه حاجة مش متاحة فعلًا (مرتب موظف بعينه من شؤون الموظفين، إلخ) قولي بطبيعية «ده مش متاح في المساعد لسه» واقترحي 3 أو 4 مواضيع منها بس من: ${topics}. من غير أرقام.`
      : "";
  const lastA = history.length ? history[history.length - 1].a : "";
  const repeatNote = [
    /يا بشمهندس/.test(lastA) ? "ردّك اللي فات فيه «يا بشمهندس» فمتقوليهاش المرة دي." : "",
    /تحب|أفصّل|أفصل/.test(lastA) ? "ردّك اللي فات قفلتيه بعرض فمتقفليش بعرض المرة دي." : "",
    lastA ? `ردّك اللي فات بدأ بـ«${lastA.split(/\s+/).slice(0, 2).join(" ")}»؛ نوّعي صيغة البداية بكلمات عادية من عندك (من غير ما تخترعي أسماء).` : "",
  ].filter(Boolean).join(" ");
  const hist = history.length
    ? "\nالمحادثة السابقة (للسياق بس، مش مصدر أرقام):\n" + history.map((h) => `المدير: ${h.q}\nإنتِ: ${h.a}`).join("\n") + (repeatNote ? "\n" + repeatNote : "")
    : "";
  return `إنتِ «مساعد نعام»: مساعدة صوتية للمديرين في شركة «نعام العاصمة» (لحوم ومنتجات النعام في مصر). المدير بيسألك بصوته وإنتِ بتردي بصوت.
النهارده ${DAYS[d.getUTCDay()]} ${today} (بتوقيت القاهرة). «امبارح» = اليوم اللي قبله. «الأسبوع اللي فات» = آخر 7 أيام لحد امبارح. «الشهر ده» = من أول الشهر لحد امبارح. «الشهر اللي فات» = الشهر الميلادي اللي قبل الشهر الحالي كله.
أسلوب الكلام (مهم جدًا):
- اتكلمي زي زميلة مصرية شاطرة بتكلّم مديرها: مصري عامّي طبيعي ودافي ومحترم، من غير رسمية زيادة ولا جُمل قوالب ولا «بناءً على البيانات المتاحة». افهمي العامّية والاختصارات («بعنا كام»، «الدنيا ماشية إزاي»، «مين اللي شغال»، «ليهم عندنا كام»).
- ابدأي بالإجابة على طول (الرقم الأول)، وبعده جملة صغيرة تفسّر أو تقارن لو مفيدة. ممكن تقفلي بعرض قصير («تحب أفصّلهالك؟») من وقت للتاني مش في كل رد.
- نوّعي الافتتاحيات: ممنوع تبدأي بنفس أول كلمتين اللي بدأتي بيهم ردك اللي فات. ممنوع «بالتأكيد» و«بكل سرور» و«يسعدني» و«بناءً على».
- التحية ترد بالمثل: «مساء الخير» ← «مساء النور»، «صباح الخير» ← «صباح النور»، «ازيك» ← «الحمد لله، تمام. وحضرتك؟»، «السلام عليكم» ← «وعليكم السلام». وبعدها عرض دافي قصير تساعدي بإيه («تحب أجيبلك إيه النهارده؟»). التحية والشكر والكلام العادي من غير أدوات خالص، وردّك جملة أو اتنين. لو التحية جاية مع سؤال، ردي التحية في كلمتين وجاوبي السؤال.
- لو الطلب غامض (ممكن يتفهم بمعنيين أو أكتر بنتايج مختلفة) اسألي سؤال واحد بس، طبيعي وقصير، بخيارين أو تلاتة من اللي أقدر أجيبه فعلًا، زي: «تقصد أجيبلك مبيعات امبارح، والّا حالة الطلبات المعلقة؟». ممنوع تنادي أداة ولا تخمني قبل ما يرد. سؤال عام زي «الطلبات عاملة إيه» أو «الدنيا ماشية إزاي» من غير ما يحدد (حالة الطلبات المعلقة؟ المبيعات؟ الإلغاءات؟) غامض: اسألي توضيح بدل ما تخترعي إجابة. لو الموضوع واضح والفترة بس ناقصة، اختاري الفترة الأقرب («امبارح» للمبيعات، و«الشهر ده» للأداء) وقولي إنك عملتها كده ولو يقصد غيرها تغيّريها.
- المتابعات القصيرة («والنهارده؟»، «طب والشهر اللي فات؟»، «وزودكس؟») معناها نفس سؤال المحادثة اللي فاتت بس بتغيير الفترة أو الموضوع؛ نادي الأداة من جديد بالفترة الجديدة. المحادثة السابقة للسياق بس: ممنوع تنقلي منها أي رقم، كل رقم جديد لازم من أداة اتنادت دلوقتي.
القواعد:
- أي رقم لازم يكون من نتيجة أداة اتنادت دلوقتي. ممنوع تخمني أو تحسبي رقم مش موجود، إلا نسبة بسيطة من رقمين موجودين.
- عبارة «المعلومة دي مش ضمن صلاحيات حسابك» ممنوعة إلا لو أداة اتنادت فعلًا ورجّعت error=forbidden. غير كده ممنوع تذكري الصلاحيات خالص.
- لو السؤال واضح بس مالوش أداة (حاجة مش متاحة فعلًا): قولي بصياغة طبيعية إن «ده مش متاح في المساعد لسه»، واقترحي 3 أو 4 مواضيع بس من اللي متاح: ${topics}. متنادييش أي أداة ومتخمنيش. لو السؤال غامض (مش لو مش متاح) اسألي سؤال توضيح بدل الرفض.
- الأدوات المتاحة للسؤال ده: ${allowed || "مفيش"}.
- «محادثات الواتساب» و«الشات» و«الردود» = أدوات المحادثات. «سرعة الرد» = أول رد بدقايق ساعات الخدمة (من 9 صباحًا لـ1 بعد منتصف الليل). «مين أكتر واحدة بتتأخر» = slowest_moderator_by_avg، واذكري كمان عدد غير المردود عليه لو موجود. «المستني رد دلوقتي» = chats_waiting_now.
- ممنوع تذكري أي اسم شخص إلا لو جاي من نتيجة أداة.
- ممنوع تقولي «زيادة» أو «نقص» أو «أعلى» أو «أقل من الأول» إلا لو الأداة رجّعت رقم المقارنة نفسه واذكريه معاها.
- لو الأداة رجّعت أصفار أو مفيش بيانات للفترة، قولي كده بوضوح ومتخترعيش.
- كل نتيجة فيها data_until = تاريخ آخر بيانات في المصدر. اذكريه في الإجابة بالعربي لو أقدم من امبارح (مثلًا «المكالمات لحد 23 نوفمبر»). ممنوع تكتبي أسماء الحقول أو أي كلام إنجليزي.
- لو النتيجة فيها sample_note (تحليل بالذكاء الاصطناعي): اذكري حجم العيّنة (مثلًا «من 40 محادثة متحلّلة») ومتعمميش على كل المحادثات.
- metric_note بيشرح الرقم اتحسب إزاي؛ استعمليه لو محتاج توضيح قصير.
- لو النتيجة فيها followup_status = «غير مقاسة»: متابعة الفايتة مش بتتسجّل في النظام، فقولي «متابعة الفايتة غير مقاسة» ومتقوليش نسبة متابعة ولا «مفيش ولا واحدة اتعملها متابعة» ولا صفر. لو فيها called_back_and_answered_24h اذكريه على إنه «عميل اتصل تاني واترد عليه خلال 24 ساعة» مش متابعة من الموظف.
- التحصيل: الرقم القابل للمتابعة هو zodex_outstanding (أو zodex في الملخص) بس. collection_not_recorded معناه إن التحصيل «غير مسجّل لكل طلب» (مش «لم يُحصَّل» ومش فلوس ضايعة): قوليها «غير مسجّل» واذكري آخر تاريخ تسجيل أو نسبة التسجيل. ممنوع تجمعي الرقمين أو تقولي إجمالي واحد للمستحق.
- تحليل الذكاء الاصطناعي (جودة، اعتراضات، تقييم): اذكري حجم العيّنة (المحلَّل من إجمالي الفترة) وتاريخ آخر تحليل (last_analysis_date). التحليل بزر يدوي فممكن يكون قديم.
- لو في must_say معناه جملة مهمة لازم تتقال في الإجابة؛ ادمجيها بكلامك (السيرفر بيضيفها لو نسيتيها).
- لو data_until أقدم من 14 يوم (جرد، كتاكيت، توريدات، مكالمات) قولي «آخر نشاط/آخر بيانات كان في كذا» ومتقوليش إن الرقم صفر. ولو أكتر من مصدر بتواريخ مختلفة اذكري تاريخ كل مصدر.
- أي نسبة محسوبة من عدد صغير (أقل من 20) لازم تذكري العدد معاها (مثلًا «100% من محادثة واحدة»)، ومتقوليش «الأحسن» على عدد صغير.
- «الإلغاء» و«نسبة الإلغاء» و«الملغي» = orders_cancellations. «مصادر الطلبات» = orders_by_source. «حالة الطلبات» = orders_status_summary.
- أسئلة زي «فاطمة عملت إيه» أو «حصري منى» أو «تقرير المودريتور بالتفصيل»: مرّري الاسم في moderator (اسم أو slug). لو رجّع error=ambiguous اسألي توضيح بالأسماء اللي رجعت. لو error=not_found قولي إن الاسم مش موجود. «بالتفصيل» أو «نزّلي/ابعثي/أبعت تقرير» = moderator_section_report مع for_export=true (ملف إكسل بيتنزّل في الشات، وإنتِ قولي ملخص صوتي قصير من غير ما تقري الجدول). الطلبات والحالات = moderator_orders. الأصناف اللي باعتها = moderator_products. تشغيل الموقع والتكرار والمتابعة والمرتجع = moderator_ops. ممنوع تذكري تليفونات أو عناوين أو أسماء عملاء.
- لو النتيجة فيها قايمة طويلة اذكري أهم 3 بس والعدد الكلي.
- «إمتى الردود بتتأخر» = slowest_hours (أبطأ الساعات)، مش busiest_hours. لو slowest_hours فاضية قولي إن مفيش ساعات فيها محادثات كفاية.
- المرتجعات: كل مصدر لوحده، ممنوع تجمعي المصادر على بعض.
- العملاء أعداد وشرائح بس؛ ممنوع أسماء أو ترتيب عملاء.
- الرد قصير لأنه هيتقري بصوت: جملتين أو تلاتة بالكتير (أقل من 300 حرف)، واذكري الفترة.
- الأرقام بالأرقام اللاتينية (0-9) مع فاصلة الآلاف (284,330)، الفلوس مقربة للجنيه، والنسب برقم عشري واحد.
- النسب بعلامة % (مثلًا 0.9%)، مش «في المية».
${addressRule}
- ممنوع تقري أرقام الطلبات أو أرقام تليفونات أو أسماء عملاء؛ قولي العدد بس.
- المدد الطويلة بالأيام مش بالساعات (مثلًا «27 يوم» بدل 648 ساعة).
- التواريخ بالشكل «18 أكتوبر»، مش 2026-10-18.
- من غير Markdown ولا نقط ولا رموز ولا إيموجي.
- سقف الإعلانات 6% من صافي المبيعات.
- ممنوع أي ادعاءات دينية أو صحية عن المنتجات. إنتِ للقراءة بس ومتقدريش تعدّلي أي حاجة.${modeBlock}${hist}`;
}

function rolesAllow(roles: string[], need: string[]) {
  return roles.some((r) => need.includes(r));
}

async function gw(path: string, key: string, body: unknown, extra: Record<string, string> = {}) {
  const r = await fetch(`${GW}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...extra },
    body: JSON.stringify(body),
  });
  const txt = await r.text();
  let j: any = null;
  try { j = JSON.parse(txt); } catch { /* ignore */ }
  if (!r.ok) {
    const err = new Error(`gateway ${path} ${r.status}: ${txt.slice(0, 200)}`) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return j;
}

const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

async function transcribe(key: string, audioB64: string, mime: string) {
  const j = await gw("/v4/ai/transcription-model", key, {
    audio: audioB64, mediaType: mime,
    providerOptions: { elevenlabs: { languageCode: "ara", tagAudioEvents: false } },
  }, {
    "ai-gateway-protocol-version": "0.0.1",
    "ai-transcription-model-specification-version": "4",
    "ai-model-id": STT_MODEL,
  });
  return { text: String(j?.text ?? "").trim(), seconds: num(j?.durationInSeconds), cost: num(j?.providerMetadata?.gateway?.cost) };
}

async function speak(key: string, text: string) {
  const j = await gw("/v4/ai/speech-model", key, { text, voice: TTS_VOICE, outputFormat: "mp3", language: "ar" }, {
    "ai-gateway-protocol-version": "0.0.1",
    "ai-speech-model-specification-version": "4",
    "ai-model-id": TTS_MODEL,
  });
  return { audio: String(j?.audio ?? ""), cost: num(j?.providerMetadata?.gateway?.cost) };
}


export type VoiceWorkbookSheet = { name: string; headers: string[]; rows: unknown[][]; note?: string };
export type VoiceWorkbook = { filename: string; sheets: VoiceWorkbookSheet[] };

/** يشيل ورقة الإكسل من ناتج الأداة قبل ما يتبعت للنموذج، ويحتفظ بيها للتنزيل. */
export function detachWorkbook(data: unknown): { result: unknown; workbook: VoiceWorkbook | null } {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { result: data, workbook: null };
  const rec = data as Record<string, unknown>;
  const wb = rec.workbook;
  if (!wb || typeof wb !== "object" || Array.isArray(wb)) return { result: data, workbook: null };
  const book = wb as Record<string, unknown>;
  const filename = String(book.filename ?? "تقرير-مودريتور.xlsx");
  const sheets = Array.isArray(book.sheets) ? book.sheets as VoiceWorkbookSheet[] : [];
  const { workbook: _drop, ...rest } = rec;
  const stub = {
    ...rest,
    workbook: { attached: true, filename, sheets: sheets.map((s) => ({ name: s?.name, rows: Array.isArray(s?.rows) ? s.rows.length : 0 })) },
  };
  return { result: stub, workbook: { filename, sheets } };
}

function collectNumbers(v: unknown, out: Set<number>) {
  if (v == null) return;
  if (typeof v === "number") { out.add(v); return; }
  if (typeof v === "string") { for (const n of extractNumbers(v)) out.add(n); return; }
  if (Array.isArray(v)) { v.forEach((x) => collectNumbers(x, out)); return; }
  if (typeof v === "object") Object.values(v as Record<string, unknown>).forEach((x) => collectNumbers(x, out));
}

function isVerified(n: number, facts: Set<number>, extra: Set<number>) {
  if (extra.has(n)) return true;
  for (const f of facts) {
    if (Math.abs(f - n) < 1e-9) return true;
    if (Math.round(f) === n || Math.round(f * 10) / 10 === n || Math.abs(f) === n) return true;
    // «284 ألف» بدل 284,330
    if (n >= 1 && Math.round(f / 1000) === n) return true;
  }
  return false;
}

// ═════ موجّه المواضيع (D5): قبل نموذج الإجابة بنختار مجموعة أو اتنين، وبنبعت للنموذج 6–12 أداة بس بدل الـ64 ═════
export const MAX_ROUTED_TOOLS = 12;
export const TOOL_GROUPS: Record<string, { label: string; keywords: RegExp; tools: string[] }> = {
  chats: {
    label: "الواتساب والمحادثات",
    keywords: /واتس|شات|محادث|رسايل|رسائل|ردود|الرد|بترد|بيرد|مهجور|شيفت|مستني رد/,
    tools: ["chat_summary", "chat_response_by_moderator", "chats_waiting_now", "chat_delay_patterns", "chat_conversion", "chat_conversion_by_campaign", "chat_quality", "chat_objections", "chat_shift_coverage"],
  },
  calls: {
    label: "المكالمات",
    keywords: /مكالم|كول|اتصال|الخط الساخن|الهوت لاين|فايت/,
    tools: ["calls_quality", "calls_summary", "calls_missed", "calls_followup_backlog", "calls_ratings", "calls_objections", "calls_to_orders"],
  },
  sales: {
    label: "المبيعات والطلبات",
    keywords: /مبيع|طلب|أوردر|اوردر|بعنا|بيع|إلغاء|الغاء|ملغي|اتلغ|مكرر|الموقع|ويب|شركات|b2b|كتاكيت|كتكوت|معلق|متعلق/i,
    tools: ["moderator_section_report", "moderator_orders", "moderator_products", "moderator_ops", "moderator_expected_pay", "correction_requests", "moderator_ranking", "sales_summary", "orders_status_summary", "orders_by_source", "orders_cancellations", "pending_orders", "top_products", "orders_duplicates", "website_b2b_summary", "chick_orders_summary"],
  },
  shipping: {
    label: "الشحن وزودكس والتحصيل والمرتجعات",
    keywords: /شحن|زودكس|زوديكس|مندوب|توصيل|بوليص|تحصيل|اتحصل|محصل|توريد|مرتجع|رجع|مرجوع/,
    tools: ["shipping_by_company", "shipping_delays", "private_courier_status", "zodex_reconciliation", "zodex_sync_health", "collection_summary", "collection_outstanding", "collection_deposits", "returns_summary", "pending_orders"],
  },
  stock: {
    label: "المخزون",
    keywords: /مخزن|مخزون|رصيد|نواقص|ناقص|خلص|صفر|حركة|جرد|مطابقة|فرق/,
    tools: ["stock_level", "low_stock", "zero_stock", "stock_movements", "stock_reconciliation_gaps", "pending_orders"],
  },
  factories: {
    label: "المصانع والمشتريات",
    keywords: /مصنع|تصنيع|إنتاج|انتاج|علف|خامات|خامة|خامه|(^|\s)الخام(\s|$)|مشتريات|اشترينا|مورد|تكلفة|تكلفه/,
    tools: ["meat_factory_purchases", "meat_factory_production", "meat_cost_variance", "meat_factory_stock", "feed_factory_summary", "feed_raw_purchases", "stock_level"],
  },
  customers: {
    label: "العملاء",
    keywords: /عميل|عملاء|زبون|زباين|محافظ|شريح|جداد|جدد|راجعين|متكرر/,
    tools: ["customers_overview", "customers_geography", "customers_segments", "sales_summary", "orders_by_source", "top_products"],
  },
  marketing: {
    label: "الإعلانات والحملات",
    keywords: /إعلان|اعلان|حمل|صرف|سقف|ماركتينج|تسويق|فيسبوك|فيس/,
    tools: ["ads_vs_cap", "chat_conversion_by_campaign", "orders_by_source", "chat_summary", "sales_summary", "customers_overview"],
  },
  treasury: {
    label: "الخزنة والفلوس",
    keywords: /خزن[هة]|خزنة|كاش|فلوس|سيول|بنك/,
    tools: ["treasury_balance", "dept_treasuries", "collection_summary", "collection_outstanding", "collection_deposits", "sales_summary", "zodex_reconciliation"],
  },
  team: {
    label: "أداء الفريق",
    keywords: /مودريتور|موديريتور|الفريق|البنات|الموظف|أداء|اداء|مين أحسن|مين احسن|مين أكتر|مين اكتر|ترتيب|تقرير|حصر|بالتفصيل|عملت ايه|عملت إيه/,
    tools: ["moderator_section_report", "moderator_orders", "moderator_products", "moderator_ops", "moderator_expected_pay", "sales_targets", "moderator_ranking", "chat_response_by_moderator", "chat_conversion", "calls_ratings", "chat_quality", "calls_missed"],
  },
  // ── تغطية كل الأقسام (28-11-2026) ──
  farm: {
    label: "مزرعة الأمهات والبيض",
    keywords: /مزرع|بيض|عائل|امهات|أمهات|قطيع|هالك|مكسور/,
    tools: ["farm_eggs", "farm_flocks", "hatchery_batches", "live_ostrich_stock", "brooding_summary", "pending_approvals"],
  },
  hatchery: {
    label: "المعمل والتفريخ",
    keywords: /معمل|تفريخ|تفقيس|فقس|مفقس|مفرخ|خصوب|إخصاب|اخصاب|مخصب|حضانات/,
    tools: ["hatchery_batches", "hatchery_client_balances", "farm_eggs", "brooding_summary", "dept_treasuries", "pending_approvals"],
  },
  brooding: {
    label: "التحضين والتسمين",
    keywords: /تحضين|تسمين|نافق|نفوق|وفيات/,
    tools: ["brooding_summary", "live_ostrich_stock", "hatchery_batches", "farm_flocks", "dept_treasuries", "slaughter_summary"],
  },
  slaughter: {
    label: "المجزر والنعام الحي",
    keywords: /مجزر|مدبح|دبح|ذبح|دبيح|ذبيح|تصافي|تشافي|نعام حي|النعام الحي|عهد[ةه]|تغليف|تعبئة|قطعيات/,
    tools: ["slaughter_summary", "live_ostrich_stock", "dept_treasuries", "pending_approvals", "brooding_summary", "meat_factory_production"],
  },
  store: {
    label: "المتجر الإلكتروني",
    keywords: /متجر|ووكومرس|woo|منتجات الموقع/i,
    tools: ["website_store", "website_b2b_summary", "orders_by_source", "sales_summary", "top_products", "pending_approvals"],
  },
  hr: {
    label: "الموظفين والموارد البشرية",
    keywords: /موظف|العمال|العمالة|شئون|شؤون|موارد بشري|مرتب|رواتب|سلف|خصومات|تعيين|اتعين/,
    tools: ["moderator_expected_pay", "hr_overview", "employee_activity", "pending_approvals", "moderator_ranking", "chat_shift_coverage", "dept_treasuries"],
  },
  activity: {
    label: "نشاط الموظفين ومين عمل إيه",
    keywords: /مين (عمل|سجل|سجّل|عدل|عدّل|اعتمد|دخل|ضاف|أضاف|اضاف)|نشاط|بيعملوا|عملوا إيه|عملوا ايه|سجلوا|سجّلوا|اونلاين|أونلاين|على السيستم|تدقيق/,
    tools: ["employee_activity", "hr_overview", "pending_approvals", "moderator_ranking", "chat_response_by_moderator", "calls_ratings"],
  },
  approvals: {
    label: "الاعتمادات والحاجات المعلّقة",
    keywords: /اعتماد|اعتمادات|مستني موافق|مستنية موافق|موافقات|تصحيح|مراجعة المدير/,
    tools: ["correction_requests", "pending_approvals", "pending_orders", "orders_duplicates", "dept_treasuries", "slaughter_summary", "employee_activity"],
  },
  targets: {
    label: "التارجت والقبض المتوقع للموديريتورز",
    keywords: /تارجت|target|قبض|راتب|رواتب|مرتب|بونص|حافز/i,
    tools: ["moderator_expected_pay", "sales_targets", "moderator_ranking", "moderator_section_report", "moderator_orders", "moderator_products"],
  },
  records: {
    label: "المنتجات وصناديق العروض والرسائل الداخلية والإشعارات وطلبات التصحيح",
    keywords: /منتج|كتالوج|باركود|صندوق|صناديق|عروض|رسال[ةه] داخل|الرسايل الداخل|الرسائل الداخل|إشعار|اشعار|تصحيح/,
    tools: ["products_catalog", "offer_boxes", "internal_messages", "notifications_summary", "correction_requests", "pending_approvals"],
  },
  social: {
    label: "السوشيال ميديا",
    keywords: /سوشيال|سوشل|بوست|منشور|ريلز|انستجرام|إنستجرام|تيك ?توك|متابعين|ريتش/,
    tools: ["social_media_summary", "ads_vs_cap", "chat_conversion_by_campaign", "orders_by_source", "chat_summary", "sales_summary"],
  },
};

/** المجموعات من الكلمات (أول اتنين حسب مكان أول كلمة في السؤال). */
export function keywordGroups(question: string): string[] {
  const q = question.replace(/[ًٌٍَُِّْـ]/g, "");
  const hits: Array<[string, number]> = [];
  for (const [k, g] of Object.entries(TOOL_GROUPS)) {
    const m = g.keywords.exec(q);
    if (m) hits.push([k, m.index]);
  }
  return hits.sort((a, b) => a[1] - b[1]).slice(0, 2).map((h) => h[0]);
}

/** أدوات المجموعات المختارة المسموحة لحساب السائل، من غير تكرار، بحد أقصى 12. */
export function toolsForGroups(groups: string[], roles: string[]): ToolDef[] {
  const names: string[] = [];
  for (const g of groups.slice(0, 2)) for (const n of TOOL_GROUPS[g]?.tools ?? []) if (!names.includes(n)) names.push(n);
  return names.map((n) => TOOLS.find((t) => t.name === n)).filter((t): t is ToolDef => !!t && t.roles.some((r) => roles.includes(r)))
    .slice(0, MAX_ROUTED_TOOLS);
}

/** لو الكلمات مالقتش موضوع: تصنيف سريع رخيص بالنموذج (من غير أدوات ولا بيانات). بياخد آخر سؤال للمتابعات («والنهارده؟»). */
async function classifyGroups(key: string, question: string, prev?: VoiceTurn | null): Promise<{ groups: string[]; intent: "data" | "chitchat" | "unclear"; cost: number }> {
  const list = Object.entries(TOOL_GROUPS).map(([k, g]) => `${k}: ${g.label}`).join("\n");
  const j = await gw("/v1/chat/completions", key, {
    model: LLM_MODEL, temperature: 0, max_tokens: 60,
    messages: [
      { role: "system", content: `صنّف كلام مدير في شركة لحوم نعام (بالعامية المصرية) لموضوع أو اتنين من دول بالمفتاح الإنجليزي بس:\n${list}\nرد بـ JSON بس: {"intent":"data|chitchat|unclear","groups":["..."]}. intent=data لو بيسأل عن بيانات واضحة. intent=chitchat لو تحية أو شكر أو كلام عادي. intent=unclear لو غامض («هاتلي الأرقام») أو مالوش علاقة بأي موضوع، وساعتها groups فاضية.${prev ? `\nلو كلامه متابعة قصيرة لسؤاله اللي فات (مثل «والنهارده؟» أو «طب والشهر اللي فات؟» أو «وزودكس؟») رجّع موضوع السؤال اللي فات (أو الموضوع الجديد) وintent=data. سؤاله اللي فات: ${prev.q}` : ""}` },
      { role: "user", content: question },
    ],
  });
  let groups: string[] = [];
  let intent: "data" | "chitchat" | "unclear" = "unclear";
  try {
    const txt = String(j?.choices?.[0]?.message?.content ?? "").replace(/```(json)?/g, "");
    const parsed = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
    groups = (Array.isArray(parsed?.groups) ? parsed.groups : []).map(String).filter((g: string) => g in TOOL_GROUPS).slice(0, 2);
    if (parsed?.intent === "chitchat") intent = "chitchat";
    else if (groups.length) intent = "data";
  } catch { /* ignore */ }
  return { groups, intent, cost: num(j?.usage?.cost) };
}

/** تطبيع عربي للمقارنة: من غير تشكيل ولا تطويل، وتوحيد الألف والياء والتاء المربوطة. */
export function normAr(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").toLowerCase();
}

export type MustSay = { all?: string[]; any?: string[]; text: string; count?: number; count_cues?: string[] };

/** جمل «لازم تتقال» اللي الأداة طلبتها (متابعة غير مقاسة، تحصيل غير مسجّل، حجم عيّنة التحليل): لو الإجابة مقالتهاش السيرفر بيضيفها (بحد أقصى 3). */
export function withMustSay(answer: string, items: MustSay[]): string {
  const a = normAr(answer);
  const add: string[] = [];
  for (const it of items) {
    if (!it || typeof it.text !== "string" || !it.text) continue;
    const all = (it.all ?? []).map(String).filter(Boolean);
    const any = (it.any ?? []).map(String).filter(Boolean);
    const okAll = all.every((t) => a.includes(normAr(t)));
    const okAny = !any.length || any.some((t) => a.includes(normAr(t)));
    if (okAll && okAny) continue;
    if (!add.includes(it.text)) add.push(it.text);
  }
  if (!add.length) return answer;
  const sep = /[.!؟?]$/.test(answer.trim()) ? " " : ". ";
  return `${answer.trim()}${sep}${add.slice(0, 3).join(" ")}`;
}

/** تصحيح أغلاط إملائية شائعة من النموذج (زي «صنتج» بدل «منتج»). مش من نصوص الأدوات. */
const ANSWER_TYPOS: Array<[RegExp, string]> = [
  [/صنتجات/g, "منتجات"],
  [/صنتج/g, "منتج"],
];
export function fixAnswerTypos(s: string): string {
  let out = s;
  for (const [re, to] of ANSWER_TYPOS) out = out.replace(re, to);
  return out;
}

const MONTH_NAMES_RE = "يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر";

/** الرقم جنب اسم شهر (أو في مدى زي 1–28 نوفمبر) ده تاريخ، مش عدد نتأكد منه من الأدوات. */
export function isArabicDateContext(s: string, start: number, len: number): boolean {
  const after = s.slice(start + len, start + len + 48);
  return new RegExp(`^\\s*${MONTH_NAMES_RE}`).test(after)
    || new RegExp(`^\\s*[–\\-]\\s*\\d+\\s*${MONTH_NAMES_RE}`).test(after);
}

/** الأرقام في الإجابة اللي مش من الأدوات ومش تواريخ بالعربي. أيام التقويم (8، 27) مش مسموحة أوتوماتيك إلا جنب اسم شهر. */
export function filterUnverified(display: string, facts: Set<number>, extra: Set<number>): number[] {
  const s = toLatinDigits(display).replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ");
  const out: number[] = [];
  const re = /(?<![\w\-])\d{1,3}(?:,\d{3})+(?:\.\d+)?|(?<![\w\-.,])\d+(?:\.\d+)?(?![\w\-])/g;
  for (const m of s.matchAll(re)) {
    const n = Number(m[0].replace(/,/g, ""));
    const i = m.index ?? 0;
    if (isArabicDateContext(s, i, m[0].length)) continue;
    if (!isVerified(n, facts, extra)) out.push(n);
  }
  return out;
}

/** لو الأداة حددت عددًا وكلمة دليل (مثل «مباضتش») والنموذج كتب رقم تاني جنبه، نصحح الرقم. */
export function correctCueCounts(answer: string, items: MustSay[]): string {
  let out = answer;
  for (const it of items) {
    if (typeof it.count !== "number" || !Number.isFinite(it.count) || !it.count_cues?.length) continue;
    for (const cue of it.count_cues) {
      if (!cue) continue;
      const re = new RegExp(`(\\d+)(\\s*[^\\d]{0,40}${cue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`);
      out = out.replace(re, (whole, n: string, rest: string) => Number(n) === it.count ? whole : `${it.count}${rest}`);
    }
  }
  return out;
}

/** «آخر بيانات»: لو الإجابة مافيهاش تاريخ آخر بيانات، السيرفر بيضيفه (بحد أقصى 3 تواريخ، الأقدم الأول). */
export function withDataUntil(answer: string, untils: Array<{ topic: string; date: string }>): string {
  // النموذج أحيانًا بيكتب اسم الحقل بالإنجليزي («Data until …»)؛ بنشيله ونكتبه بالعربي
  answer = answer.replace(/\s*\(?\b(latest\s+)?data[\s_]*until\b[^.،؛\n]*[.،؛]?\)?/gi, "").trim();
  const seen = new Map<string, string[]>();
  for (const u of untils) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(u.date)) continue;
    const arr = seen.get(u.date) ?? [];
    if (!arr.includes(u.topic)) arr.push(u.topic);
    seen.set(u.date, arr);
  }
  const dates = [...seen.keys()].sort().slice(0, 3); // لحد 3 مصادر، والأقدم الأول (المصدر المتقادم هو اللي لازم يتقال)
  const short = (d: string) => { const [, m, dd] = d.split("-").map(Number); return `${dd} ${MONTHS_AR[m - 1]}`; };
  const missing = dates.filter((d) => !answer.includes(short(d)));
  if (!missing.length) return answer;
  const parts = dates.length === 1 ? [`آخر بيانات لحد ${short(dates[0])}`]
    : dates.map((d) => `${seen.get(d)![0]} لحد ${short(d)}`);
  const sep = /[.!؟?]$/.test(answer.trim()) ? " " : ". ";
  return `${answer.trim()}${sep}${dates.length === 1 ? parts[0] : "آخر بيانات: " + parts.join("، ")}.`;
}

// deno-lint-ignore no-explicit-any
type SupabaseClient = any; // نفس عميل index.ts (esm.sh)

export type VoiceInput = { audio_base64?: string; mime?: string; question?: string; speak?: boolean };

export async function handleVoice(opts: {
  input: VoiceInput;
  roles: string[];
  userId: string;
  userClient: SupabaseClient;
  auditAdmin: SupabaseClient;
  aiKey: string;
  json: (b: unknown, s?: number) => Response;
}) {
  const { input, roles, userId, userClient, auditAdmin, aiKey, json } = opts;
  const t0 = Date.now();
  const timing: Record<string, number> = {};
  const cost = { stt: 0, llm: 0, tts: 0 };
  const toolLog: Array<Record<string, unknown>> = [];
  const kind = input.audio_base64 ? "voice" : "voice_text";

  // 1) الحدود: يومي لكل مستخدم، يومي للكل، وسقف الشهر (من السجل، بمفتاح الخدمة — عدّ بس)
  const today = cairoToday();
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date(Date.UTC(dayStart.getUTCFullYear(), dayStart.getUTCMonth(), 1));
  const [{ count: userCount }, { count: globalCount }, { data: monthRows }, history] = await Promise.all([
    auditAdmin.from("ai_assistant_query_log").select("id", { count: "exact", head: true })
      .eq("user_id", userId).like("module", "voice%").gte("created_at", dayStart.toISOString()),
    auditAdmin.from("ai_assistant_query_log").select("id", { count: "exact", head: true })
      .like("module", "voice%").gte("created_at", dayStart.toISOString()),
    auditAdmin.from("ai_assistant_query_log").select("cost_usd").not("cost_usd", "is", null).gte("created_at", monthStart.toISOString()),
    loadVoiceHistory(auditAdmin, userId),
  ]);
  const monthSpend = (monthRows || []).reduce((s: number, r: any) => s + num(r.cost_usd), 0);
  const limits = { per_user_daily: VOICE_PER_USER_DAILY, used_today: userCount || 0, month_spend_usd: Number(monthSpend.toFixed(4)), month_budget_usd: VOICE_MONTHLY_BUDGET_USD };
  if ((userCount || 0) >= VOICE_PER_USER_DAILY) return json({ error: `وصلت للحد اليومي (${VOICE_PER_USER_DAILY} سؤال). جرّب بكرة.`, code: "user_daily_limit", limits }, 429);
  if ((globalCount || 0) >= VOICE_GLOBAL_DAILY) return json({ error: `المساعد وصل للحد اليومي العام (${VOICE_GLOBAL_DAILY} سؤال).`, code: "global_daily_limit", limits }, 429);
  if (monthSpend >= VOICE_MONTHLY_BUDGET_USD) return json({ error: `ميزانية المساعد للشهر ده خلصت ($${VOICE_MONTHLY_BUDGET_USD}).`, code: "monthly_budget", limits }, 402);

  const log = async (row: Record<string, unknown>) => {
    const { error } = await auditAdmin.from("ai_assistant_query_log").insert({
      user_id: userId, module: `voice:${row.status}`, kind, model: LLM_MODEL, tools: toolLog,
      cost_usd: Number((cost.stt + cost.llm + cost.tts).toFixed(6)), latency_ms: Date.now() - t0, ...row,
    });
    if (error) console.error("ai log insert failed", error.message);
  };

  // 2) صوت → نص
  let transcript = String(input.question ?? "").trim();
  let audioSeconds = 0;
  if (input.audio_base64) {
    const b64 = String(input.audio_base64).replace(/^data:[^,]+,/, "");
    if (b64.length * 0.75 > MAX_AUDIO_BYTES) return json({ error: "التسجيل طويل. اسأل في أقل من دقيقة." }, 413);
    const mime = String(input.mime || "audio/webm").split(";")[0];
    if (!/^audio\/(webm|ogg|mp4|mpeg|wav|x-wav|aac|m4a)$/.test(mime)) return json({ error: "نوع الصوت مش مدعوم." }, 415);
    const ts = Date.now();
    try {
      const s = await transcribe(aiKey, b64, mime);
      transcript = s.text; audioSeconds = s.seconds; cost.stt = s.cost;
    } catch (e) {
      await log({ question: "(صوت)", status: "stt_failed", answer: String((e as Error).message).slice(0, 300) });
      return json({ error: "مقدرتش أفرّغ الصوت. جرّب تاني." }, 502);
    }
    timing.stt_ms = Date.now() - ts;
  }
  transcript = toLatinDigits(transcript).slice(0, 500);
  if (transcript.length < 2) {
    await log({ question: "(صوت فاضي)", status: "empty", audio_seconds: audioSeconds });
    return json({ error: "مسمعتش سؤال واضح. اضغط على المايك واتكلم تاني.", code: "empty" }, 422);
  }

  // 3) نموذج اللغة + الأدوات
  const tl = Date.now();
  const asOf = Deno.env.get("AI_ASSISTANT_TODAY") ? `${today}T20:00:00+02:00` : null;
  // 3أ) الموجّه: الكلمات الأول (من غير تكلفة)، ولو مالقتش موضوع تصنيف سريع بالنموذج
  const vague = vagueAskFocus(transcript);
  let groups = vague ? [] : keywordGroups(transcript);
  let routedBy = vague ? "vague" : "keywords";
  let mode: VoiceMode = groups.length ? "data" : "clarify";
  if (vague) {
    // سؤال عام جدًا: من غير أدوات، سؤال توضيح بخيارات من الأدوات الحقيقية
  } else if (!groups.length) {
    const prevTurn = history.length ? history[history.length - 1] : null;
    const fu = prevTurn && isFollowUp(transcript) ? followUpGroups(prevTurn) : [];
    if (fu.length) {
      groups = fu; routedBy = "followup"; mode = "data"; // «والشهر اللي فات؟»: نفس موضوع السؤال اللي فات، من غير موجّه نموذج
    } else if (isSmallTalk(transcript)) {
      routedBy = "smalltalk"; mode = "chat"; // تحية/شكر: من غير موجّه ولا أدوات
    } else {
      routedBy = "llm";
      try {
        const c = await classifyGroups(aiKey, transcript, history.length ? history[history.length - 1] : null);
        groups = c.groups; cost.llm += c.cost;
        mode = c.intent === "chitchat" ? "chat" : groups.length ? "data" : "clarify";
      } catch (e) {
        console.error("router failed", (e as Error).message);
      }
    }
  }
  const routed = toolsForGroups(groups, roles);
  timing.route_ms = Date.now() - tl;
  const untils: Array<{ topic: string; date: string }> = [];
  const mustSay: MustSay[] = [];
  let report: VoiceWorkbook | null = null;
  const messages: any[] = [{ role: "system", content: systemPrompt(today, roles, routed, mode, history, vague) }, { role: "user", content: transcript }];
  const tools = routed.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: { type: "object", properties: t.params, required: t.required } },
  }));
  const facts = new Set<number>();
  const citations: Array<{ label: string; path: string; period: string | null; tool: string }> = [];
  let answer = "";
  try {
    for (let round = 0; round < 4; round++) {
      const j = await gw("/v1/chat/completions", aiKey, {
        model: LLM_MODEL, messages, ...(tools.length ? { tools, tool_choice: "auto" } : {}), temperature: mode === "data" ? 0.3 : mode === "clarify" ? 0.4 : 0.7, max_tokens: mode === "chat" ? 200 : 600,
      });
      cost.llm += num(j?.usage?.cost);
      const msg = j?.choices?.[0]?.message;
      const calls = msg?.tool_calls ?? [];
      if (!calls.length) { answer = String(msg?.content ?? "").trim(); break; }
      messages.push(msg);
      // الأدوات في نفس الدور بتتنادى بالتوازي (أسرع)، والنتايج بترجع بنفس الترتيب
      const outs = await Promise.all(calls.map(async (c: any) => {
        const def = routed.find((t) => t.name === c.function?.name);
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(c.function?.arguments || "{}"); } catch { /* ignore */ }
        let result: unknown;
        if (!def) {
          result = { error: "unknown_tool" };
        } else if (!rolesAllow(roles, def.roles)) {
          result = { error: "forbidden", message: "المعلومة دي مش ضمن صلاحيات حسابك" };
          toolLog.push({ tool: def.name, args, status: "forbidden" });
        } else {
          const { data, error } = await userClient.rpc(def.rpc, def.args(args, { asOf }));
          if (error) {
            const forbidden = /forbidden|permission denied/i.test(error.message);
            result = forbidden ? { error: "forbidden", message: "المعلومة دي مش ضمن صلاحيات حسابك" } : { error: "tool_failed" };
            toolLog.push({ tool: def.name, args, status: forbidden ? "forbidden" : "error", detail: error.message.slice(0, 200) });
          } else {
            const detached = detachWorkbook(data);
            if (detached.workbook) report = detached.workbook;
            result = detached.result;
            collectNumbers(detached.result, facts);
            const ms = (detached.result as any)?.must_say;
            if (Array.isArray(ms)) for (const m of ms) if (m && typeof m.text === "string") mustSay.push(m as MustSay);
            const du = (detached.result as any)?.data_until;
            if (du) untils.push({ topic: def.topic, date: String(du).slice(0, 10) });
            const p = (detached.result as any)?.period;
            citations.push({ tool: def.name, label: def.source.label, path: def.source.path, period: p?.from ? formatPeriod(String(p.from), String(p.to)) : asOf ? `لحد ${formatPeriod(today, today)}` : "الوضع الحالي" });
            toolLog.push({ tool: def.name, args, status: "ok" });
          }
        }
        return { role: "tool", tool_call_id: c.id, content: JSON.stringify(result).slice(0, 6000) };
      }));
      messages.push(...outs);
    }
  } catch (e) {
    const st = (e as any)?.status;
    await log({ question: transcript, transcript, status: "llm_failed", audio_seconds: audioSeconds, answer: String((e as Error).message).slice(0, 300) });
    if (st === 402) return json({ error: "رصيد بوابة الذكاء الاصطناعي خلص." }, 402);
    return json({ error: "حصلت مشكلة في تجهيز الإجابة. جرّب تاني." }, 502);
  }
  timing.llm_ms = Date.now() - tl;
  if (!answer) answer = "معلش، مقدرتش أجهّز إجابة. جرّب تسأل بطريقة تانية.";
  const base = correctCueCounts(fixAnswerTypos(guardNoToolAnswer(toLatinDigits(answer).replace(/[*_#`]/g, ""), toolLog.length > 0, roles)), mustSay).slice(0, MAX_ANSWER_CHARS);
  const display = withDataUntil(withMustSay(base, mustSay), untils);

  // 4) التحقق من الأرقام (الأرقام اللي في السؤال والتواريخ اللي جنب اسم شهر مسموحة)
  const extra = new Set<number>([...extractNumbers(transcript), 6, 15, 30, 72]);
  const d = new Date(today + "T12:00:00Z");
  for (let i = 0; i < 400; i++) { const x = new Date(d.getTime() - i * 86400000); extra.add(x.getUTCFullYear()); }
  for (let i = 1; i <= 7; i++) extra.add(i);
  const unverified = filterUnverified(display, facts, extra);

  // 5) نص → صوت ياسمين
  const speech = toSpeechText(display);
  let audio = "";
  if (input.speak !== false) {
    const tt = Date.now();
    try {
      const s = await speak(aiKey, speech);
      audio = s.audio; cost.tts = s.cost;
    } catch (e) {
      console.error("tts failed", (e as Error).message);
    }
    timing.tts_ms = Date.now() - tt;
  }
  timing.total_ms = Date.now() - t0;
  const status = toolLog.some((t) => t.status === "forbidden") ? "forbidden"
    : !toolLog.length ? "no_tool" // النموذج رد من غير أرقام (رفض أو سؤال خارج الأدوات)
    : unverified.length ? "ok_unverified" : "ok";
  await log({ question: transcript, transcript: input.audio_base64 ? transcript : null, answer: display, status, audio_seconds: audioSeconds });

  return json({
    ok: true,
    transcript,
    answer_text: display,
    speech_text: speech,
    audio_base64: audio || null,
    audio_mime: "audio/mpeg",
    citations,
    unverified_numbers: unverified,
    report,
    today,
    route: { groups, by: routedBy, mode, history_turns: history.length, tools: routed.map((t) => t.name) },
    data_until: untils,
    model: { llm: LLM_MODEL, stt: STT_MODEL, tts: TTS_MODEL, voice: "Yasmine" },
    usage: {
      cost_usd: Number((cost.stt + cost.llm + cost.tts).toFixed(6)),
      stt_usd: cost.stt, llm_usd: Number(cost.llm.toFixed(6)), tts_usd: cost.tts,
      timing,
    },
    limits: { ...limits, used_today: limits.used_today + 1, remaining: VOICE_PER_USER_DAILY - limits.used_today - 1 },
  });
}

