// Configuration for the sales moderator girls.
// `aliases` are matched (after Arabic normalization) against either the
// `orders.moderator` text or the creator's profile full_name, so historical
// data with different spellings still attributes correctly.

export interface ModeratorConfig {
  slug: string;
  displayName: string;
  // The canonical name to write into `orders.moderator` for NEW orders
  // created by this user. Keep matching how historical rows look.
  canonicalModerator: string;
  // المفتاح المستخدم في جداول القبض/الكميات (بيانات تاريخية محفوظة بهذا الاسم).
  payrollKey: string;
  // تاريخ بداية العمل (YYYY-MM-DD). لا تُحسب لها تارجت/بونص/قبض قبل هذا الشهر.
  startDate?: string;
  // آخر شهر عمل (YYYY-MM-DD، أي يوم داخل الشهر). لا تظهر في تارجت/بونص/قبض أي شهر بعده.
  // الشهور لحد endDate (شاملة) تفضل زي ما هي.
  endDate?: string;
  baseSalary: number;
  aliases: string[];
  gradient: string; // tailwind gradient classes for the card
  iconBg: string;
}

export const MODERATORS: ModeratorConfig[] = [
  {
    slug: "aya",
    displayName: "آية",
    canonicalModerator: "أية",
    payrollKey: "اية",
    baseSalary: 3000,
    aliases: ["اية", "آية", "أية", "ايه", "آيه", "أيه"],
    gradient: "from-primary to-primary/70",
    iconBg: "bg-primary",
  },
  {
    slug: "noura",
    displayName: "نورا",
    canonicalModerator: "نورا",
    payrollKey: "نورا",
    baseSalary: 2500,
    aliases: ["نورا", "نوره", "نورة"],
    gradient: "from-secondary to-secondary/70",
    iconBg: "bg-secondary",
  },
  {
    slug: "manal",
    // منال تركت الشركة وهاجر تشتغل مكانها على نفس الحساب.
    // الأوردرات الجديدة تتسجل باسم "هاجر"، والأوردرات التاريخية باسم "منال"
    // تفضل مرتبطة بنفس الخانة عن طريق aliases + matchesModeratorGroup.
    displayName: "هاجر",
    canonicalModerator: "هاجر",
    payrollKey: "منال",
    baseSalary: 2500,
    aliases: ["منال", "هاجر"],
    gradient: "from-chart-4 to-chart-4/70",
    iconBg: "bg-chart-4",
  },
  {
    slug: "mariam",
    displayName: "مريم",
    canonicalModerator: "مريم",
    payrollKey: "مريم",
    // بداية العمل الرسمية — لا قبض/تارجت/بونص عن أي شهر قبلها.
    startDate: "2026-09-01",
    baseSalary: 2500,
    aliases: ["مريم", "مريام"],
    gradient: "from-chart-2 to-chart-2/70",
    iconBg: "bg-chart-2",
  },
  {
    // سها — موديريتور جديدة بمرتب وتارجت من أكتوبر 2026، خانة مستقلة (مش مكان مريم).
    // الحساب: soha@coceg.net (user id 295046a4-aea0-4eb4-a069-85a68cc30cb3)، الربط بالاسم
    // في profiles.full_name / orders.moderator زي باقي البنات.
    slug: "soha",
    displayName: "سها",
    canonicalModerator: "سها",
    payrollKey: "سها",
    startDate: "2026-10-01",
    // أساسي خاص 3000 زي آية (قرار عمرو 23/10/2026)، مش الأساسي العام القابل للتعديل.
    baseSalary: 3000,
    aliases: ["سها"],
    gradient: "from-chart-5 to-chart-5/70",
    iconBg: "bg-chart-5",
  },
  {
    // TODO(م. عمرو): تاريخ البداية والمرتب الأساسي والتارجت لسه مش معتمدين.
    // startDate أدناه سقف مؤقت فقط عشان ما تتتحسبش في شهور قبل ديسمبر 2026؛ غيّره لتاريخ البداية الرسمي لما يتحدد.
    // baseSalary = DEFAULT_BASE_SALARY (2500) placeholder يتبع الأساسي العام القابل للتعديل — مش مرتب معتمد.
    // التارجت: ما اتسجلش في sales_targets ولا هنا إلى أن يحدد م. عمرو الرقم.
    slug: "eman",
    displayName: "إيمان",
    canonicalModerator: "إيمان",
    payrollKey: "إيمان",
    startDate: "2026-12-01", // TODO: official start date pending Amr
    baseSalary: 2500, // TODO: official base salary pending Amr (shared default placeholder)
    aliases: ["إيمان", "ايمان"],
    gradient: "from-chart-1 to-chart-1/70",
    iconBg: "bg-chart-1",
  },
];

// هل المسوقة كانت على رأس العمل خلال شهر معيّن؟ (month = 1..12)
export const isModeratorActiveInMonth = (
  m: ModeratorConfig,
  year: number,
  month: number,
): boolean => {
  if (m.startDate) {
    const [sy, sm] = m.startDate.split("-").map(Number);
    if (year < sy || (year === sy && month < sm)) return false;
  }
  if (m.endDate) {
    const [ey, em] = m.endDate.split("-").map(Number);
    if (year > ey || (year === ey && month > em)) return false;
  }
  return true;
};

// قائمة المسوقات الفعّالة في شهر معيّن (تُستخدم في التارجت/القبض/البونص/الإحصائيات).
export const moderatorsForMonth = (year: number, month: number): ModeratorConfig[] =>
  MODERATORS.filter((m) => isModeratorActiveInMonth(m, year, month));

// مفاتيح القبض/الكميات للمسوقات الفعّالة في شهر معيّن.
export const moderatorKeysForMonth = (year: number, month: number): string[] =>
  moderatorsForMonth(year, month).map((m) => m.payrollKey);

export const ALL_MODERATOR_KEYS: string[] = MODERATORS.map((m) => m.payrollKey);

// المرتب الأساسي الافتراضي. قابل للتعديل من "جدول التارجت الشهري" (target_bonus_settings: category 'أساسي', tier 1).
export const DEFAULT_BASE_SALARY = 2500;

// المرتب الأساسي لموديريتور معيّن. لو المسوقة ليها أساسي مختلف عن الافتراضي في الإعداد أعلاه (زي آية 3000)
// يفضل أساسيها الخاص، وإلا يُستخدم الأساسي العام `defaultBase` المحفوظ في جدول التارجت.
export const baseSalaryForKey = (key: string, defaultBase: number = DEFAULT_BASE_SALARY): number => {
  const own = MODERATORS.find((m) => m.payrollKey === key)?.baseSalary;
  if (own == null || own === DEFAULT_BASE_SALARY) return defaultBase;
  return own;
};

// الإعداد العام القابل للتعديل (أساسي / بونص العظم) يُطبَّق بعد نجاح تحميل الاعتمادات
// ولو الشهر لسه مفتوح. قبل كده، أو لو الشهر معتمد، نفضل على القيمة التاريخية
// عشان جدول القبض ما يعرضش الرقم الجديد مكان لقطة يوليو/أغسطس/سبتمبر.
export const payrollDefaultForMonth = (
  monthSettled: boolean,
  closed: boolean,
  current: number,
  historical: number,
): number => (monthSettled && !closed ? current : historical);


// اسم العرض للمسوقة استناداً إلى القيمة المخزّنة في orders.moderator أو مفاتيح التجميع.
// تُستخدم لعرض "هاجر" بدلاً من "منال" في الواجهات، مع الحفاظ على مفاتيح البيانات كما هي.
export const displayModeratorName = (name: string): string =>
  MODERATORS.find((m) => m.payrollKey === name || m.canonicalModerator === name)?.displayName || name;



// Normalize Arabic for fuzzy comparison.
export const normalizeAr = (s: string): string =>
  (s || "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();

// مسوقات إضافيات للتسجيل والفلاتر فقط — غير مشمولات في القبض/الرواتب/التارجت.
export interface ExtraMarketerConfig extends ModeratorConfig {
  userId: string;
  office?: string;
}

export const EXTRA_MARKETERS: ExtraMarketerConfig[] = [
  {
    slug: "fatma",
    displayName: "فاطمة",
    canonicalModerator: "فاطمة",
    payrollKey: "فاطمة",
    userId: "8c1c8fb3-6c1b-449d-9ea3-ce691becce5a",
    office: "مكتب العجوزة",
    baseSalary: 0,
    aliases: ["فاطمة", "فاطمه"],
    gradient: "from-chart-3 to-chart-3/70",
    iconBg: "bg-chart-3",
  },
];

// كل المسوقات لقوائم الفلاتر (الأربعة الأساسيات كما هن + الإضافيات).
export const FILTER_MARKETERS: ModeratorConfig[] = [...MODERATORS, ...EXTRA_MARKETERS];

export const findModeratorBySlug = (slug?: string): ModeratorConfig | undefined =>
  MODERATORS.find((m) => m.slug === slug) || EXTRA_MARKETERS.find((m) => m.slug === slug);

// Returns the moderator that matches a given name (from order.moderator
// text or a profile full_name). Used both to attribute existing orders
// and to auto-detect the logged-in girl from her profile.
export const findModeratorByName = (name?: string | null): ModeratorConfig | undefined => {
  if (!name) return undefined;
  const n = normalizeAr(name);
  return (
    MODERATORS.find((m) => m.aliases.some((a) => n.includes(normalizeAr(a)))) ||
    EXTRA_MARKETERS.find((m) => m.aliases.some((a) => n.includes(normalizeAr(a))))
  );
};

export const isOrderForModerator = (
  moderator: ModeratorConfig,
  orderModerator: string | null,
  creatorFullName: string | null,
): boolean => {
  const nameMatches = (c: string) => {
    const n = normalizeAr(c);
    return moderator.aliases.some((a) => n.includes(normalizeAr(a)));
  };
  // مصدر الحقيقة هو حقل "المسوقة المسؤولة" (orders.moderator).
  // لو تم نقل الأوردر لمسوقة أخرى أو للشركة، لا يُحتسب لمن سجّلته.
  const owner = (orderModerator || "").trim();
  if (owner) return nameMatches(owner);
  return creatorFullName ? nameMatches(creatorFullName) : false;
};


// مطابقة اسم مسوقة مع مفتاح تجميع مع مراعاة كل التسميات البديلة
// (مثال: "منال" و"هاجر" نفس الشخص).
export const matchesModeratorGroup = (name?: string | null, target?: string | null): boolean => {
  if (!name || !target) return false;
  const n = normalizeAr(name);
  const t = normalizeAr(target);
  const cfg = MODERATORS.find((m) =>
    m.aliases.some((a) => t.includes(normalizeAr(a))),
  );
  const candidates = cfg ? cfg.aliases : [target];
  return candidates.some((a) => n.includes(normalizeAr(a)));
};
