// Strict shipper filter for Zodex portal reads.
// The approved ADMIN account (display name احمد الجمل, branch admin, user 343)
// can see other shippers. Every portal row that is not نعام العاصمة / shipper 215
// MUST be discarded and never stored.

export const ZODEX_SHIPPER_ID = 215;
export const ZODEX_SHIPPER_NAME = "نعام العاصمة";

const NAME_MARKERS = ["نعام العاصمة", "نعام العاصمه", "naam al asima", "capital ostrich"];

export function normalizeShipperName(s: string | null | undefined): string {
  return String(s || "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function shipperNameMatches(name: string | null | undefined): boolean {
  const n = normalizeShipperName(name);
  if (!n) return false;
  return NAME_MARKERS.some((m) => n.includes(normalizeShipperName(m)));
}

export interface ShipperHint {
  shipper_id?: number | string | null;
  shipper_name?: string | null;
  sender?: string | null;
  client_id?: number | string | null;
}

/** Fail closed: unknown shipper is discarded when the admin account is in use. */
export function belongsToShipper215(hint: ShipperHint, opts: { requireHint?: boolean } = {}): boolean {
  const ids = [hint.shipper_id, hint.client_id]
    .map((v) => (v == null || v === "" ? null : Number(v)))
    .filter((n): n is number => n != null && Number.isFinite(n));
  if (ids.length) return ids.every((id) => id === ZODEX_SHIPPER_ID);
  const names = [hint.shipper_name, hint.sender].filter((s) => String(s || "").trim());
  if (names.length) return names.every((n) => shipperNameMatches(n));
  return opts.requireHint ? false : true;
}

export function extractShipperHintFromText(text: string): ShipperHint {
  const t = String(text || "");
  const idMatch = t.match(/(?:shipper[_\s-]?id|client[_\s-]?id|sender[_\s-]?id|الراسل)\D{0,12}(\d{2,6})/i);
  const nameMatch = t.match(/نعام\s*العاصم[ةه]/);
  return {
    shipper_id: idMatch ? Number(idMatch[1]) : null,
    shipper_name: nameMatch ? ZODEX_SHIPPER_NAME : null,
  };
}

export function filterShipper215Rows<T extends ShipperHint>(
  rows: T[],
  opts: { requireHint?: boolean } = {},
): { kept: T[]; discarded: number } {
  const kept: T[] = [];
  let discarded = 0;
  for (const row of rows) {
    if (belongsToShipper215(row, opts)) kept.push(row);
    else discarded++;
  }
  return { kept, discarded };
}

/** Query params to pin the admin portal list to shipper 215. Harmless on a shipper login. */
export const ZODEX_SHIPPER_215_QUERY: Record<string, string> = {
  shipper_id: String(ZODEX_SHIPPER_ID),
  client_id: String(ZODEX_SHIPPER_ID),
  sender_id: String(ZODEX_SHIPPER_ID),
};
