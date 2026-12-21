// «كارت المنتج الموحّد» — قواعد مشتركة بين شاشة المنتجات والتكاليف والمجزر.
// نفس قواعد الداتابيز (products_enforce_required_fields / approve_suggested_cost).

export const DEFAULT_MIN_MARGIN_PERCENT = 15;

/** باركود الشركة المسجل: 13 رقم يبدأ بـ 622400320 */
export const COMPANY_BARCODE_RE = /^622400320\d{4}$/;

export function isCompanyBarcode(v: string | null | undefined): boolean {
  return COMPANY_BARCODE_RE.test((v ?? "").trim());
}

/** الكود الداخلي للأصناف اللي مش من إنتاج الشركة (بيض، بطاطس…) */
export function internalCodeError(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (s.length > 30) return "الكود الداخلي أقصاه 30 حرف";
  if (s.startsWith("622400320")) return "الكود الداخلي لا يبدأ بـ 622400320 — ده مكان باركود الشركة";
  return null;
}

/** هامش الربح كنسبة من سعر البيع: (السعر − التكلفة) ÷ السعر × 100 */
export function marginPercent(price: number | null | undefined, cost: number | null | undefined): number | null {
  const p = Number(price);
  const c = Number(cost);
  if (!Number.isFinite(p) || p <= 0) return null;
  if (!Number.isFinite(c) || c <= 0) return null;
  return ((p - c) / p) * 100;
}

export type MarginLevel = "ok" | "low" | "loss" | "unknown";

export function marginLevel(price: number | null | undefined, cost: number | null | undefined, minPercent: number): MarginLevel {
  const m = marginPercent(price, cost);
  if (m === null) return "unknown";
  if (Number(cost) >= Number(price)) return "loss";
  if (m < minPercent) return "low";
  return "ok";
}

export function formatMargin(m: number | null): string {
  return m === null ? "—" : `${m.toFixed(1)}%`;
}

export function formatMoney2(n: number | null | undefined): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export interface SuggestedCostRow {
  product_id: string;
  product_name: string;
  current_cost: number | null;
  price: number | null;
  mf_cost: number | null;
  mf_ref: string | null;
  mf_at: string | null;
  sh_cost: number | null;
  sh_ref: string | null;
  sh_at: string | null;
}

export const PRODUCT_ADMIN_HINT = "إضافة المنتجات وتعديل السعر والتكلفة والأكواد والتفعيل والإيقاف لمسؤولي المنتجات فقط (عمرو يوسف، أحمد الجمل، م. آلاء حامد، محمد شعلة).";
