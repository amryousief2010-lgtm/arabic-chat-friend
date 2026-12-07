/**
 * cocgo — helpers for the external courier portal.
 * Latin numerals everywhere (Amr's standing rule), golden-ratio scale.
 */

/** Golden-ratio scale derived from the logo height (42px): 42 / φ ≈ 26, 26 / φ ≈ 16, 16 / φ ≈ 10. */
export const PHI = 1.618;
export const GOLDEN = { xs: 6, sm: 10, md: 16, lg: 26, xl: 42, xxl: 68 } as const;

export const COCGO_COLORS = {
  magenta: "#A4288A",
  purple: "#662D8C",
  orange: "#F37346",
} as const;

/** Digits only, Arabic-Indic and Persian digits converted to Latin. */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Egyptian mobile -> canonical 10 digits after the country code (1XXXXXXXXX).
 * Accepts 01XXXXXXXXX, +201XXXXXXXXX, 00201XXXXXXXXX, 201XXXXXXXXX.
 * Returns null when it does not look like an Egyptian mobile.
 */
export function normalizeEgyptMobile(input: string): string | null {
  const d = toLatinDigits(input).replace(/\D/g, "");
  let core = d;
  if (core.startsWith("0020")) core = core.slice(4);
  else if (core.startsWith("20") && core.length === 12) core = core.slice(2);
  if (core.startsWith("0")) core = core.slice(1);
  return /^1[0125]\d{8}$/.test(core) ? core : null;
}

/** Login identity for a courier account: mobile -> alias e-mail (no SMS provider, data stays in-house). */
export function courierLoginEmail(identifier: string): string | null {
  const v = identifier.trim();
  if (v.includes("@")) return v.toLowerCase();
  const core = normalizeEgyptMobile(v);
  return core ? `go${core}@cocgo.coceg.net` : null;
}

const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function formatEGP(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : n ?? 0;
  return `${money.format(Number.isFinite(v) ? v : 0)} ج.م`;
}

export function formatKg(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : n ?? 0;
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(Number.isFinite(v) ? v : 0)} كجم`;
}

export type CocgoStatus = "assigned" | "out_for_delivery" | "delivered" | "postponed" | "cancelled" | "returned" | "unassigned";

export const STATUS_LABEL: Record<CocgoStatus, string> = {
  assigned: "مُسنَد إليك",
  out_for_delivery: "في الطريق",
  delivered: "تم التسليم",
  postponed: "مؤجَّل",
  cancelled: "لم يُسلَّم",
  returned: "مرتجع",
  unassigned: "سُحب الإسناد",
};

/** Postgres/RPC error -> short Arabic message for the courier. */
export function rpcErrorMessage(err: unknown): string {
  const raw = (err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : String(err ?? "")).trim();
  if (!raw) return "حدث خطأ غير متوقع";
  if (/permission denied|42501/i.test(raw)) return "ليست لديك صلاحية لهذه العملية";
  if (/Failed to fetch|NetworkError/i.test(raw)) return "تعذّر الاتصال — تأكد من الإنترنت";
  return raw;
}
