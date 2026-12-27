/** Display-only metadata for order update markers and collection methods. */

export type UpdateStatusMarker =
  | "cash"
  | "delivered"
  | "distribution"
  | "correction"
  | "cancelled"
  | "gift"
  | "returned"
  | "cocgo";

export type CollectionMethod =
  | "cash_courier"
  | "vodafone_cash"
  | "instapay"
  | "bank_transfer"
  | "other"
  | "mixed_payment"
  | "prepaid"
  | "none";

export type UpdateMarkerMeta = { label: string; className: string };
export type CollectionMethodMeta = { label: string; short: string; className: string };

export const NEUTRAL_ORDER_BADGE_CLASS =
  "bg-muted text-muted-foreground border-border";

export const updateMarkerMeta: Record<UpdateStatusMarker, UpdateMarkerMeta> = {
  cash: { label: "كاش ✅", className: "bg-emerald-500 text-white border-emerald-600" },
  delivered: { label: "تسليم ✅", className: "bg-sky-500 text-white border-sky-600" },
  distribution: { label: "توزيع 🚚", className: "bg-violet-500 text-white border-violet-600" },
  correction: { label: "تصحيح 🔧", className: "bg-orange-500 text-white border-orange-600" },
  cancelled: { label: "إلغاء ❌", className: "bg-slate-500 text-white border-slate-600" },
  gift: { label: "مجاني 🎁", className: "bg-pink-500 text-white border-pink-600" },
  returned: { label: "مرتجع ↩️", className: "bg-red-600 text-white border-red-700" },
  cocgo: { label: "كوك جو 🚚", className: "bg-teal-600 text-white border-teal-700" },
};

export const collectionMethodMeta: Record<CollectionMethod, CollectionMethodMeta> = {
  cash_courier: {
    label: "تحصيل نقدي مع المندوب",
    short: "كاش من المندوب",
    className: "bg-emerald-500 text-white border-emerald-600",
  },
  vodafone_cash: {
    label: "تحويل فودافون كاش",
    short: "Vodafone Cash",
    className: "bg-rose-500 text-white border-rose-600",
  },
  instapay: {
    label: "تحويل إنستاباي",
    short: "InstaPay",
    className: "bg-violet-500 text-white border-violet-600",
  },
  bank_transfer: {
    label: "تحويل بنكي",
    short: "تحويل بنكي 🏦",
    className: "bg-blue-600 text-white border-blue-700",
  },
  other: {
    label: "أخرى",
    short: "أخرى",
    className: "bg-zinc-500 text-white border-zinc-600",
  },
  mixed_payment: {
    label: "تحصيل مختلط",
    short: "مختلط 🧩",
    className: "bg-amber-500 text-white border-amber-600",
  },
  prepaid: {
    label: "مدفوع مسبقاً",
    short: "مدفوع مسبقاً",
    className: "bg-sky-500 text-white border-sky-600",
  },
  none: {
    label: "لا يوجد تحصيل",
    short: "لا يوجد تحصيل",
    className: "bg-slate-500 text-white border-slate-600",
  },
};

const lookupMeta = <T extends { label: string; className: string }>(
  map: Record<string, T>,
  value: string | null | undefined,
  fallback: (raw: string) => T,
): T => {
  const key = (value ?? "").trim();
  if (!key) return fallback("");
  return map[key] ?? fallback(key);
};

/** Safe lookup for `orders.update_status_marker`. Unknown DB values never throw. */
export function getUpdateMarkerMeta(
  marker: string | null | undefined,
): UpdateMarkerMeta {
  return lookupMeta(updateMarkerMeta, marker, (raw) => ({
    label: raw || "تحديث",
    className: NEUTRAL_ORDER_BADGE_CLASS,
  }));
}

/** Safe lookup for `orders.collection_method`. Unknown DB values never throw. */
export function getCollectionMethodMeta(
  method: string | null | undefined,
): CollectionMethodMeta {
  return lookupMeta(collectionMethodMeta, method, (raw) => ({
    label: raw || "تحصيل",
    short: raw || "تحصيل",
    className: NEUTRAL_ORDER_BADGE_CLASS,
  }));
}
