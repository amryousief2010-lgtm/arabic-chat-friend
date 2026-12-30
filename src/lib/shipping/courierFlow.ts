import { canTransition } from "./statusModel";

/** Courier cannot self-set out-for-delivery or warehouse receive. Staff dispatch does that. */
export const COURIER_BLOCKED_TARGETS = [3, 4, 16, 26, 27] as const;

export const COURIER_TODAY_STATUSES = [4, 6, 13, 17, 18, 19, 20, 25, 800] as const;

export function courierCanTransition(from: number, to: number): boolean {
  if ((COURIER_BLOCKED_TARGETS as readonly number[]).includes(to)) return false;
  return canTransition(from, to);
}

export function courierNextStatuses(from: number, next: number[]): number[] {
  return next.filter((code) => courierCanTransition(from, code));
}

export function whatsappLink(phone: string | null | undefined): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const intl = digits.startsWith("20") ? digits : digits.startsWith("0") ? `2${digits}` : `20${digits}`;
  return `https://wa.me/${intl}`;
}

export function telLink(phone: string | null | undefined): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `tel:${digits}`;
}

export const EXTERNAL_COURIER_COMPANIES = ["وان اكسبريس", "ايجل الصعيد", "دهب للشحن"] as const;

export const SEED_COURIERS: { name: string; branch: string; type: "delivery" | "external_company" }[] = [
  { name: "ادم عبدالعال", branch: "فرع المهندسين", type: "delivery" },
  { name: "محمد سمير", branch: "فرع المهندسين", type: "delivery" },
  { name: "مازن", branch: "فرع المهندسين", type: "delivery" },
  { name: "مازن عاطف", branch: "فرع المهندسين", type: "delivery" },
  { name: "كيرلس حربى (عربية)", branch: "فرع المهندسين", type: "delivery" },
  { name: "هانى حسام (جوكر)", branch: "فرع المهندسين", type: "delivery" },
  { name: "على السيد (عربية)", branch: "فرع المهندسين", type: "delivery" },
  { name: "عمر خالد", branch: "فرع المهندسين", type: "delivery" },
  { name: "احمد صلاح محمد", branch: "فرع المهندسين", type: "delivery" },
  { name: "ابو بكر على احمد", branch: "فرع المهندسين", type: "delivery" },
  { name: "مصطفي محمود", branch: "فرع المهندسين", type: "delivery" },
  { name: "وان اكسبريس", branch: "فرع المهندسين", type: "external_company" },
  { name: "ايجل الصعيد", branch: "فرع المهندسين", type: "external_company" },
  { name: "فريد الخواجة", branch: "فرع المهندسين", type: "delivery" },
  { name: "دهب للشحن", branch: "فرع المهندسين", type: "external_company" },
  { name: "احمد خالد", branch: "فرع المهندسين", type: "delivery" },
  { name: "عماد الشاعر", branch: "فرع المهندسين", type: "delivery" },
  { name: "محمد رافت مندوب", branch: "مصر", type: "delivery" },
  { name: "محمد حسين", branch: "مصر", type: "delivery" },
  { name: "تامر راضي", branch: "مصر", type: "delivery" },
  { name: "كريم", branch: "مصر", type: "delivery" },
  { name: "محمود مجدي", branch: "مصر", type: "delivery" },
];

export const STAFF_ROLE_MAP = [
  { zodex: "متابعة", coc: "shipping_clerk", label: "موظفة الشحن" },
  { zodex: "Operations Manager", coc: "shipping_ops_manager", label: "مدير التشغيل" },
  { zodex: "حسابات", coc: "accountant", label: "محاسب" },
  { zodex: "Admin", coc: "general_manager", label: "المدير العام" },
  { zodex: "Help Desk", coc: "shipping_helpdesk", label: "مكتب المساعدة" },
  { zodex: "مندوب توصيل", coc: "shipping_courier", label: "مندوب الشحن" },
] as const;
