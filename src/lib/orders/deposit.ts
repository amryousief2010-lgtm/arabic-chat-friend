/**
 * العربون / المدفوع مقدماً قبل التسليم (م. عمرو يوسف — t738u، «نفذ» t739u).
 * السيرفر (order_set_prepaid_deposit) هو المرجع؛ الدوال دي للتحقق المبكر في الواجهة بنفس القواعد.
 */
export type DepositMethod = "vodafone_cash" | "instapay" | "bank_transfer" | "cash_office" | "other";

export const DEPOSIT_METHOD_LABEL: Record<DepositMethod, string> = {
  vodafone_cash: "فودافون كاش",
  instapay: "إنستاباي",
  bank_transfer: "تحويل بنكي",
  cash_office: "نقدي في الشركة",
  other: "أخرى",
};

/** نفس سياسات UPDATE على orders: الإدارة/مدير المبيعات/المحاسب/مشرف المخزن، أو المودريتور صاحب الطلب. */
export function canRecordDeposit(a: {
  isGeneralManager?: boolean; isExecutiveManager?: boolean; isSalesManager?: boolean; isAccountant?: boolean;
  isWarehouseSupervisor?: boolean; isSalesModerator?: boolean; userId?: string | null; createdBy?: string | null;
}): boolean {
  if (a.isGeneralManager || a.isExecutiveManager || a.isSalesManager || a.isAccountant || a.isWarehouseSupervisor) return true;
  return !!a.isSalesModerator && !!a.userId && a.userId === a.createdBy;
}

/** قبل التسليم فقط: الطلب pending، مش محصَّل، ومش عليه توزيع تحصيل مختلط. */
export function depositEditable(o: { status: string; collection_status?: string | null; collection_method?: string | null }): boolean {
  return o.status === "pending" && o.collection_status !== "collected" && o.collection_method !== "mixed_payment";
}

/** يرجّع رسالة الخطأ بالعربي أو null لو سليم. */
export function validateDeposit(input: { amount: string | number; total: number; method: DepositMethod | ""; note?: string }): string | null {
  const raw = typeof input.amount === "number" ? String(input.amount) : input.amount.trim();
  if (raw === "") return "اكتب مبلغ العربون";
  const amt = Number(raw);
  if (!Number.isFinite(amt) || amt < 0) return "مبلغ العربون غير صحيح";
  if (amt > Number(input.total || 0) + 0.01) return "العربون أكبر من إجمالي الطلب";
  if (!input.method) return "اختر طريقة دفع العربون";
  if (input.method === "other" && !(input.note ?? "").trim()) return "اكتب ملاحظة لطريقة «أخرى»";
  return null;
}

/** الباقي اللي المندوب هيحصّله بعد العربون وأي مبالغ محوَّلة مسبقاً. */
export function remainingAfterPrepaid(o: { total: number; deposit_amount?: number | null; instapay_amount?: number | null; vodafone_cash_amount?: number | null; bank_transfer_amount?: number | null; payment_status?: string | null }): number {
  if (o.payment_status === "paid") return 0;
  const paid = Number(o.deposit_amount || 0) + Number(o.instapay_amount || 0) + Number(o.vodafone_cash_amount || 0) + Number(o.bank_transfer_amount || 0);
  return Math.max(Number(o.total || 0) - paid, 0);
}
