import { governorateFromWoo } from "@/lib/wooAddress";
import { normalizeGovText } from "@/lib/governorates";

/**
 * تنبيه للمودريتور: طلب جاي من الموقع فيه بوكس من فئات الشحن المجاني على الموقع (shipping class 516 أو 513)
 * والمحافظة مش القاهرة ولا الجيزة → الشحن مش مجاني للمنطقة دي، ومصاريف الشحن بتتحدد مع العميل.
 * عرض فقط: لا يغيّر أي مبلغ ولا أي بيانات.
 */
export const WEBSITE_FREE_SHIP_WARNING =
  "الشحن مش مجاني للمنطقة دي — حدد مصاريف الشحن مع العميل. (مركز زفتي وقراه شحنهم مجاني)";

/** منتجات الموقع في فئة الشحن 516 «بوكسات - شحن مجاني» (منشورة ومسودّات). */
export const FREE_SHIP_BOX_WOO_IDS: readonly number[] = [
  16137, // بوكس 6 كيلو
  16382, // عرض ١٠كيلو
  16201, // لانش بوكس للأولاد – 4 كيلو
  16393, // بوكس 1010 (مسودة)
  16346, // عرض الرقاب (مسودة)
];

/** منتجات الموقع في فئة الشحن 513 «بوكسات الشحن المجاني 1305 و1160» (نفس القاعدة من 16/12 بقرار م. عمرو). */
export const FREE_SHIP_BOX_513_WOO_IDS: readonly number[] = [
  16145, // بوكس نعام العاصمة الاقتصادي والسريع – 4 كيلو → coceg «عرض 1160»
  16144, // بوكس نعام العاصمة المتنوع – 4 كيلو → coceg «عرض 1305»
];

/** أسماء البوكسات دي على الموقع وفي coceg (بعد الربط). */
const FREE_SHIP_BOX_NAMES = [
  "بوكس 6 كيلو",
  "بوكس 1500", // = بوكس 6 كيلو في coceg
  "عرض ١٠كيلو",
  "عرض 10 كيلو",
  "لانش بوكس",
  "بوكس 1010",
  "عرض الرقاب",
].map((n) => normalizeGovText(n));

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const normName = (s: string | null | undefined) =>
  normalizeGovText(String(s ?? "").replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))));

export function isFreeShipBoxName(name: string | null | undefined): boolean {
  const n = normName(name);
  if (!n) return false;
  return ALL_FREE_SHIP_BOX_NAMES.some((b) => n === b || n.startsWith(b));
}

/** أسماء بوكسات فئة 513 على الموقع وفي coceg (بعد الربط). */
const FREE_SHIP_BOX_513_NAMES = [
  "بوكس نعام العاصمة الاقتصادي",
  "بوكس نعام العاصمة المتنوع",
  "عرض 1160",
  "عرض 1305",
].map((n) => normalizeGovText(n));

const ALL_FREE_SHIP_BOX_NAMES = [...FREE_SHIP_BOX_NAMES, ...FREE_SHIP_BOX_513_NAMES];

export function isFreeShipBoxWooId(id: number | string | null | undefined): boolean {
  const n = Number(id);
  return (
    id !== null && id !== undefined && Number.isFinite(n) &&
    (FREE_SHIP_BOX_WOO_IDS.includes(n) || FREE_SHIP_BOX_513_WOO_IDS.includes(n))
  );
}

type InboxLike = { woo_product_id?: number | null; name?: string | null };
type OfferLike = { offer_name?: string | null };

/** بنود طلب الموقع (website_inbox.items). */
export function inboxHasFreeShipBox(items: readonly InboxLike[] | null | undefined): boolean {
  return !!items?.some((it) => isFreeShipBoxWooId(it.woo_product_id) || isFreeShipBoxName(it.name));
}

/** طلب في coceg: أسماء العروض على البنود أو على نسخ العروض. */
export function orderHasFreeShipBox(
  items: readonly OfferLike[] | null | undefined,
  offers?: readonly OfferLike[] | null,
): boolean {
  return !!items?.some((it) => isFreeShipBoxName(it.offer_name)) || !!offers?.some((o) => isFreeShipBoxName(o.offer_name));
}

export function isWebsiteOrder(o: { source?: string | null; woo_order_id?: number | string | null }): boolean {
  if (o.woo_order_id !== null && o.woo_order_id !== undefined && String(o.woo_order_id) !== "") return true;
  return normalizeGovText(o.source) === normalizeGovText("ويب سايت");
}

/** القاهرة والجيزة شحنهم مجاني بالكامل. */
export function isCairoOrGiza(governorate: string | null | undefined): boolean {
  const name = governorateFromWoo(governorate);
  return name === "القاهرة" || name === "الجيزة";
}

/**
 * طلب موقع في صندوق الوارد. المحافظة المختارة في فورم الإسناد (لو موجودة) هي المعتمدة،
 * وإلا محافظة الموقع (رمز زي EGGH). المحافظة الفاضية أو غير المعروفة → يتنبّه برضه.
 */
export function inboxNeedsFreeShipWarning(
  row: { kind?: string | null; governorate?: string | null; items?: readonly InboxLike[] | null },
  chosenGovernorate?: string | null,
): boolean {
  if (row.kind && row.kind !== "order") return false;
  if (!inboxHasFreeShipBox(row.items)) return false;
  const gov = chosenGovernorate && chosenGovernorate.trim() ? chosenGovernorate : row.governorate;
  return !isCairoOrGiza(gov);
}

export function orderNeedsFreeShipWarning(o: {
  source?: string | null;
  woo_order_id?: number | string | null;
  governorate?: string | null;
  fulfillment_type?: string | null;
  items?: readonly OfferLike[] | null;
  offer_instances?: readonly OfferLike[] | null;
}): boolean {
  if (!isWebsiteOrder(o)) return false;
  if (o.fulfillment_type === "pickup") return false;
  if (!orderHasFreeShipBox(o.items, o.offer_instances)) return false;
  return !isCairoOrGiza(o.governorate);
}
