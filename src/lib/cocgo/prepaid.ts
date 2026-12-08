import type { CocgoOrder } from "./api";

/**
 * المدفوع مقدماً (عربون / إنستاباي / فودافون كاش / تحويل بنكي) والباقي اللي المندوب يحصّله.
 * المصدر هو الحقول اللي cocgo_my_orders بترجعها؛ remaining_due = cocgo_expected_amount (نفس حساب السيرفر).
 */
export interface PrepaidSummary { total: number; prepaid: number; remaining: number; hasPrepaid: boolean; parts: { label: string; amount: number }[] }

type PrepaidFields = Pick<CocgoOrder, "order_total" | "expected_amount" | "payment_status"> &
  Partial<Pick<CocgoOrder, "deposit_amount" | "instapay_amount" | "vodafone_cash_amount" | "bank_transfer_amount" | "remaining_due">>;

const n = (v: unknown) => { const x = Number(v ?? 0); return Number.isFinite(x) ? x : 0; };

export function prepaidSummary(o: PrepaidFields): PrepaidSummary {
  const total = n(o.order_total);
  const parts = [
    { label: "عربون", amount: n(o.deposit_amount) },
    { label: "إنستاباي", amount: n(o.instapay_amount) },
    { label: "فودافون كاش", amount: n(o.vodafone_cash_amount) },
    { label: "تحويل بنكي", amount: n(o.bank_transfer_amount) },
  ].filter((p) => p.amount > 0);
  const remaining = o.remaining_due != null ? n(o.remaining_due) : n(o.expected_amount);
  const paidInFull = o.payment_status === "paid";
  const prepaid = paidInFull ? total : parts.reduce((s, p) => s + p.amount, 0);
  if (paidInFull && parts.length === 0) parts.push({ label: "مدفوع بالكامل", amount: total });
  return { total, prepaid, remaining, hasPrepaid: prepaid > 0.009, parts };
}
