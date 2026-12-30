/** Zodex accounts: 38 operation types, 5 payment methods, collection and supply math. */

export const PAYMENT_METHODS = [
  { id: "cash", name: "كاش" },
  { id: "fawry", name: "فوري" },
  { id: "bank", name: "تحويل بنكي" },
  { id: "wallet", name: "محفظة موبايل" },
  { id: "cheque", name: "شيك بنكي" },
] as const;

export type FinNature = "payment" | "revenue" | "expense" | "transfer";

export const FIN_OP_TYPES: { id: number; name: string; nature: FinNature; paymentMethod?: string }[] = [
  { id: 1, name: "كاش", nature: "payment", paymentMethod: "كاش" },
  { id: 2, name: "فوري", nature: "payment", paymentMethod: "فوري" },
  { id: 3, name: "تحويل بنكي", nature: "payment", paymentMethod: "تحويل بنكي" },
  { id: 4, name: "محفظة موبايل", nature: "payment", paymentMethod: "محفظة موبايل" },
  { id: 5, name: "شيك بنكي", nature: "payment", paymentMethod: "شيك بنكي" },
  { id: 6, name: "فاتورة خدمات اضافية", nature: "revenue" },
  { id: 7, name: "رسوم المتجر الإلكتروني", nature: "revenue" },
  { id: 8, name: "تكلفة التوصيل", nature: "revenue" },
  { id: 9, name: "تكلفة الارتجاع", nature: "revenue" },
  { id: 10, name: "أجور و مرتبات", nature: "expense" },
  { id: 11, name: "عمولات مناديب", nature: "expense" },
  { id: 12, name: "ايجار", nature: "expense" },
  { id: 13, name: "مرافق", nature: "expense" },
  { id: 14, name: "مصروفات اخرى", nature: "expense" },
  { id: 15, name: "سلف", nature: "transfer" },
  { id: 16, name: "توزيعات ارباح", nature: "expense" },
  { id: 17, name: "تكلفة وزن زائد", nature: "revenue" },
  { id: 18, name: "تسليم جزئي أو استبدال", nature: "revenue" },
  { id: 19, name: "ايرادات اخرى", nature: "revenue" },
  { id: 20, name: "عمولات المرتجعات", nature: "expense" },
  { id: 21, name: "دفعة مقدمة", nature: "transfer" },
  { id: 22, name: "بنزين و سولار", nature: "expense" },
  { id: 23, name: "مصروف عمولات البيك أب", nature: "expense" },
  { id: 24, name: "مصروفات صيانة", nature: "expense" },
  { id: 25, name: "خامات تغليف", nature: "expense" },
  { id: 26, name: "عهدة توريد نقدية", nature: "transfer" },
  { id: 27, name: "مصروفات - دعاية و اعلانات", nature: "expense" },
  { id: 28, name: "سداد مستحقات", nature: "transfer" },
  { id: 29, name: "مواد و خامات", nature: "expense" },
  { id: 30, name: "مكافاه", nature: "expense" },
  { id: 31, name: "عمولات مبيعات", nature: "expense" },
  { id: 32, name: "kpi مصروفات", nature: "expense" },
  { id: 33, name: "فرق عموله لمندوب", nature: "expense" },
  { id: 34, name: "مرتبات", nature: "expense" },
  { id: 35, name: "مصروفات مرتبات العربيات", nature: "expense" },
  { id: 36, name: "توريد رد عهده", nature: "transfer" },
  { id: 37, name: "نسبة تحصيل", nature: "revenue" },
  { id: 38, name: "مديونية عهدة", nature: "transfer" },
];

export function paymentMethodForType(typeName: string): string | null {
  return FIN_OP_TYPES.find((t) => t.name === typeName)?.paymentMethod ?? null;
}

export function collectionLine(cod: number, commission: number, shipping: number) {
  return {
    cod,
    commission,
    shipping,
    netToCompany: cod - commission,
    margin: shipping - commission,
  };
}

export function supplyLine(input: {
  cod: number;
  shipping: number;
  statusCode: number;
  returnFee?: number | null;
}) {
  const returnCost = input.statusCode === 8 ? Number(input.returnFee || 0) : 0;
  return {
    cod: input.cod,
    shipping: input.shipping,
    returnCost,
    net: input.cod - input.shipping - returnCost,
    cashReceived: false,
  };
}

export function supplyReportTotals(rows: { cod: number; shipping: number; returnCost?: number }[]) {
  const cod = rows.reduce((s, r) => s + r.cod, 0);
  const shipping = rows.reduce((s, r) => s + r.shipping, 0);
  const returns = rows.reduce((s, r) => s + (r.returnCost || 0), 0);
  return { cod, shipping, returns, net: cod - shipping - returns, headerGross: cod };
}

export function cashReport(input: {
  shipping: number;
  returns: number;
  exchange: number;
  overweight: number;
  extra: number;
  other: number;
  commissions: number;
  expenses: number;
}) {
  const revenue = input.shipping + input.returns + input.exchange + input.overweight + input.extra + input.other;
  const margin = revenue - input.commissions;
  return { revenue, margin, commissions: input.commissions, expenses: input.expenses, netProfit: revenue - input.expenses };
}

export function isExpenseOp(opType: string, dataset?: string | null) {
  if (dataset === "expenses") return true;
  if (FIN_OP_TYPES.some((t) => t.name === opType && t.nature === "expense")) return true;
  return opType.startsWith("مصروف");
}

export function safeSourceKey(kind: string, memberCode: string | null | undefined, displayName: string) {
  const code = (memberCode || "").trim();
  return `${kind}:${code || `name:${displayName}`}`;
}

export const ACCOUNTANT_REVIEW_FLAGS = [
  { flag: "fin_ops_blank_source_2074", label: "عمليات بلا مصدر", count: 2074 },
  { flag: "cash_report_vs_supply_reports_12156", label: "فرق تقرير الخزنة عن تقارير التوريد", count: 12156 },
  { flag: "courier_commission_88472_vs_unpaid_0", label: "عمولة المناديب 88,472 مقابل غير مدفوع 0", count: 88472 },
  { flag: "expenses_blank_source_10", label: "10 مصروفات بلا مصدر وقيمتها صفر", count: 10 },
] as const;
