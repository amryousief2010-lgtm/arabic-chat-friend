// Strict Zodex UPLOAD eligibility (new shipments only).
// Pure functions — no Deno / Supabase imports — so frontend and Edge Functions share one rule.
// Historical waybill linking / tracking stays on isExpectedZodexShipment in zodexSync.ts.

/** Production Agouza warehouse UUID. Rehearsal DBs may use a different id; name match covers that. */
export const AGOUZA_WAREHOUSE_ID = "a970d469-37df-40e1-b99f-a49195a3778e";
/** Production main-warehouse UUID. Used only as a fallback when the warehouse name is missing. */
export const MAIN_WAREHOUSE_ID = "5ec781b5-685b-4806-b59a-83a79ea5662c";

export const PRIVATE_COURIER = "مندوب خاص";

/** The only two delivery methods that may be uploaded to Zodex. */
export const ZODEX_UPLOAD_PICKUP_AGOUZA_AR = "استلام من مخزن العجوزة";
export const ZODEX_UPLOAD_DELIVERY_AGOUZA_AR = "توصيل من منفذ العجوزة";

export const ZODEX_UPLOAD_INELIGIBLE_AR =
  "يُرفع إلى زودكس فقط الطلبات بطريقة «استلام من مخزن العجوزة» أو «توصيل من منفذ العجوزة»";

export type ZodexUploadOrder = {
  fulfillment_type?: string | null;
  shipping_company?: string | null;
  source_warehouse_id?: string | null;
  source_warehouse_name?: string | null;
};

const trim = (v: unknown): string => String(v ?? "").trim();

export function isPrivateCourierShipping(o: { shipping_company?: string | null }): boolean {
  return trim(o.shipping_company) === PRIVATE_COURIER;
}

/**
 * Identify مخزن فرع العجوزة across environments:
 * 1. Warehouse name contains «العجوزة» (same lookup NewOrder / edit dialog use).
 * 2. If the name is missing, fall back to the production UUID.
 * A present non-Agouza name always wins over the UUID so a renamed/mismatched row cannot sneak through.
 */
export function isAgouzaSourceWarehouse(o: Pick<ZodexUploadOrder, "source_warehouse_id" | "source_warehouse_name">): boolean {
  const name = trim(o.source_warehouse_name);
  if (name) return name.includes("العجوزة");
  return trim(o.source_warehouse_id) === AGOUZA_WAREHOUSE_ID;
}

export function isMainSourceWarehouse(o: Pick<ZodexUploadOrder, "source_warehouse_id" | "source_warehouse_name">): boolean {
  const name = trim(o.source_warehouse_name);
  if (name) return name.includes("الرئيسي") || name.includes("الرئيسى") || name.includes("المقر");
  return trim(o.source_warehouse_id) === MAIN_WAREHOUSE_ID;
}

/**
 * Map stored order fields to the four moderator delivery-method labels.
 * Returns null when the combination is not one of those four.
 */
export function resolveZodexDeliveryMethodAr(o: ZodexUploadOrder): string | null {
  const ft = trim(o.fulfillment_type);
  if (isPrivateCourierShipping(o) || (isMainSourceWarehouse(o) && ft === "delivery")) {
    return "توصيل بالمندوب الخاص (كيمو)";
  }
  if (isAgouzaSourceWarehouse(o) && ft === "pickup" && !trim(o.shipping_company)) {
    return ZODEX_UPLOAD_PICKUP_AGOUZA_AR;
  }
  if (isAgouzaSourceWarehouse(o) && ft === "delivery" && !trim(o.shipping_company)) {
    return ZODEX_UPLOAD_DELIVERY_AGOUZA_AR;
  }
  if (isMainSourceWarehouse(o) && ft === "pickup" && !trim(o.shipping_company)) {
    return "استلام من المخزن الرئيسي";
  }
  return null;
}

/**
 * New Zodex upload is allowed ONLY for:
 *   - استلام من مخزن العجوزة  (pickup + Agouza warehouse, no shipping company)
 *   - توصيل من منفذ العجوزة   (delivery + Agouza warehouse, no shipping company)
 * Private courier (مندوب خاص / كيمو) is never eligible, even if source_warehouse_id is Agouza.
 */
export function isZodexUploadEligible(o: ZodexUploadOrder): boolean {
  if (trim(o.shipping_company) !== "") return false;
  const ft = trim(o.fulfillment_type);
  if (ft !== "pickup" && ft !== "delivery") return false;
  return isAgouzaSourceWarehouse(o);
}

export function zodexUploadIneligibleReasonAr(o: ZodexUploadOrder): string | null {
  return isZodexUploadEligible(o) ? null : ZODEX_UPLOAD_INELIGIBLE_AR;
}
