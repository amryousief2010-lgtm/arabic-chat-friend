import { normalizePhone } from "@/lib/normalizePhone";

/** Restore Egyptian mobiles that Zodex Excel stored as numbers without the leading 0. */
export function normalizeImportPhone(value: string | number | null | undefined): string {
  if (value == null || value === "") return "";
  return normalizePhone(String(value));
}

export function senderDeliveryFee(
  senderFee: number | null | undefined,
  defaultFee: number | null | undefined,
): number | null {
  if (senderFee != null) return Number(senderFee);
  if (defaultFee != null) return Number(defaultFee);
  return null;
}

export function areaNeedsGovernorateReview(governorateId: string | null | undefined, name: string | null | undefined): boolean {
  return !governorateId || !String(name ?? "").trim();
}
