/**
 * سجل الطلب (order_audit_log) — تسميات عربية وتنسيق موحّد للقيم.
 * الأرقام دائماً لاتينية (en-GB).
 */

export const AUDIT_BRAND = {
  magenta: "#A4288A",
  purple: "#662D8C",
  orange: "#F37346",
} as const;

export type AuditActorKind = "user" | "system";

export interface OrderAuditLogRow {
  id: number;
  order_id: string | null;
  order_number: string | null;
  entity: "order" | "item";
  entity_id: string | null;
  action: "insert" | "update" | "delete";
  changes: Record<string, { old: unknown; new: unknown } | unknown> | null;
  actor_id: string | null;
  actor_name: string | null;
  actor_kind: AuditActorKind;
  at: string;
}

export interface AuditChange {
  field: string;
  label: string;
  oldValue: string;
  newValue: string;
}

export type AuditEntryKind =
  | "create"
  | "update"
  | "delete"
  | "item_add"
  | "item_remove"
  | "item_update"
  | "legacy";

export interface AuditEntry {
  key: string;
  at: string;
  kind: AuditEntryKind;
  title: string;
  actorName: string;
  actorKind: AuditActorKind;
  orderId: string | null;
  orderNumber: string | null;
  changes: AuditChange[];
  note?: string | null;
  /** أسطر مقروءة (مثلاً الأصناف عند الإنشاء): «الصنف: الكمية × السعر» */
  lines?: string[];
}

export const ORDER_FIELD_LABELS: Record<string, string> = {
  order_number: "رقم الطلب",
  customer_id: "العميل",
  status: "حالة الطلب",
  payment_method: "طريقة الدفع",
  payment_status: "حالة الدفع",
  subtotal: "الإجمالي قبل الخصم",
  discount: "الخصم",
  delivery_fee: "مصاريف الشحن",
  total: "الإجمالي",
  notes: "الملاحظات",
  delivery_address: "عنوان التوصيل",
  created_by: "منشئ الطلب",
  source: "مصدر الطلب",
  shipping_company: "شركة الشحن",
  moderator: "المودريتور",
  collection_status: "حالة التحصيل",
  delivered_at: "تاريخ التسليم",
  total_at_delivery: "الإجمالي عند التسليم",
  extra_charge: "مبلغ إضافي",
  extra_charge_reason: "سبب المبلغ الإضافي",
  source_warehouse_id: "المخزن",
  fulfillment_type: "نوع التنفيذ",
  collected_by: "حصّله",
  collection_batch_id: "دفعة التحصيل",
  deposit_receipt_url: "إيصال الإيداع",
  deposit_receipt_name: "اسم إيصال الإيداع",
  delivered_by: "سلّمه",
  duplicate_approval_id: "موافقة التكرار",
  is_duplicate_approved: "موافقة على التكرار",
  duplicate_approved_by: "وافق على التكرار",
  duplicate_approval_reason: "سبب الموافقة على التكرار",
  route_id: "خط التوزيع",
  update_status_marker: "علامة التحديث",
  collection_method: "طريقة التحصيل",
  courier_cash_due: "نقدي مستحق على المندوب",
  collection_note: "ملاحظة التحصيل",
  vodafone_cash_amount: "فودافون كاش",
  instapay_amount: "إنستاباي",
  free_amount: "مجاني",
  bank_transfer_amount: "تحويل بنكي",
  other_amount: "مبالغ أخرى",
  transfer_reference: "مرجع التحويل",
  shipping_bill_no: "رقم البوليصة",
  zodex_sector_id: "قطاع زودكس",
  zodex_sector_confirmed: "تأكيد قطاع زودكس",
  zodex_return_amount: "مبلغ مرتجع زودكس",
  deposit_amount: "العربون",
  shipping_bill_source: "مصدر البوليصة",
  woo_order_id: "رقم طلب الموقع",
};

export const ITEM_FIELD_LABELS: Record<string, string> = {
  product_id: "الصنف",
  product_name: "اسم الصنف",
  quantity: "الكمية",
  unit_price: "سعر الوحدة",
  total_price: "إجمالي الصنف",
  is_half_kg: "نصف كيلو",
  is_gift: "هدية",
  offer_name: "العرض",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "قيد الانتظار",
  processing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  cancelled: "ملغي",
  returned: "مرتجع",
};
const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "قيد الانتظار",
  paid: "مدفوع",
  failed: "فشل",
};
const COLLECTION_STATUS_LABELS: Record<string, string> = {
  collected: "تم التحصيل",
  not_collected: "لم يتم التحصيل",
};
const FULFILLMENT_LABELS: Record<string, string> = {
  delivery: "توصيل",
  pickup: "استلام",
};
const COLLECTION_METHOD_LABELS: Record<string, string> = {
  mixed_payment: "دفع مختلط",
  cash_courier: "نقدي مع المندوب",
  prepaid: "مدفوع مسبقاً",
  none: "بدون",
};
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "نقدي",
};

const VALUE_MAPS: Record<string, Record<string, string>> = {
  status: STATUS_LABELS,
  payment_status: PAYMENT_STATUS_LABELS,
  collection_status: COLLECTION_STATUS_LABELS,
  fulfillment_type: FULFILLMENT_LABELS,
  collection_method: COLLECTION_METHOD_LABELS,
  payment_method: PAYMENT_METHOD_LABELS,
};

const ID_FIELDS = new Set([
  "customer_id",
  "created_by",
  "source_warehouse_id",
  "collected_by",
  "collection_batch_id",
  "delivered_by",
  "duplicate_approval_id",
  "duplicate_approved_by",
  "route_id",
  "product_id",
]);

const DATE_FIELDS = new Set(["delivered_at"]);

export const formatAuditDateTime = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const numberFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const formatAuditValue = (field: string, value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (field in VALUE_MAPS && typeof value === "string") return VALUE_MAPS[field][value] ?? value;
  if (DATE_FIELDS.has(field) && typeof value === "string") return formatAuditDateTime(value);
  if (ID_FIELDS.has(field)) return "تم التغيير";
  if (typeof value === "number") return numberFmt.format(value);
  if (typeof value === "string") {
    if (/^-?\d+(\.\d+)?$/.test(value.trim())) return numberFmt.format(Number(value));
    return value;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

/** «اسم الصنف: الكمية × السعر ج.م» */
export const formatItemLine = (name: string | undefined, qty: unknown, price: unknown): string => {
  const n = name?.trim() || "صنف";
  const q = qty === undefined || qty === null ? "—" : formatAuditValue("quantity", qty);
  const p = price === undefined || price === null ? "—" : formatAuditValue("unit_price", price);
  return n + ": " + q + " × " + p + " ج.م";
};

const isChangePair = (v: unknown): v is { old: unknown; new: unknown } =>
  !!v && typeof v === "object" && ("old" in (v as object) || "new" in (v as object));

const fieldLabel = (entity: "order" | "item", field: string) =>
  (entity === "item" ? ITEM_FIELD_LABELS[field] : ORDER_FIELD_LABELS[field]) ?? field;

export const SYSTEM_ACTOR_NAME = "النظام";

/** حقول فنية بتتسجّل مع تأكيد قطاع زودكس ومالهاش لازمة في السجل المعروض. */
const HIDDEN_AUDIT_FIELDS = new Set(["zodex_sector_basis", "zodex_sector_confirmed_by", "zodex_sector_confirmed_at"]);

/** تحويل صف من order_audit_log إلى عنصر في الـ timeline. */
export const auditRowToEntry = (row: OrderAuditLogRow): AuditEntry => {
  const raw = (row.changes ?? {}) as Record<string, unknown>;
  const productName =
    (raw._product_name as string | undefined) ??
    (isChangePair(raw.product_name) ? ((raw.product_name.new ?? raw.product_name.old) as string | undefined) : undefined);

  const changes: AuditChange[] = [];
  for (const [field, v] of Object.entries(raw)) {
    if (field.startsWith("_") || !isChangePair(v) || HIDDEN_AUDIT_FIELDS.has(field)) continue;
    if (row.entity === "item" && row.action !== "update" && field === "product_id") continue;
    changes.push({
      field,
      label: fieldLabel(row.entity, field),
      oldValue: formatAuditValue(field, v.old),
      newValue: formatAuditValue(field, v.new),
    });
  }

  let kind: AuditEntryKind;
  let title: string;
  if (row.entity === "order") {
    kind = row.action === "insert" ? "create" : row.action === "delete" ? "delete" : "update";
    title = kind === "create" ? "إنشاء الطلب" : kind === "delete" ? "حذف الطلب" : "تعديل الطلب";
  } else {
    kind = row.action === "insert" ? "item_add" : row.action === "delete" ? "item_remove" : "item_update";
    const p = productName ? " «" + productName + "»" : "";
    title = (kind === "item_add" ? "إضافة صنف" : kind === "item_remove" ? "حذف صنف" : "تعديل صنف") + p;
  }

  let lines: string[] | undefined;
  if (row.entity === "item" && row.action !== "update") {
    const pick = (f: string) => {
      const v = raw[f];
      return isChangePair(v) ? (row.action === "insert" ? v.new : v.old) : undefined;
    };
    lines = [formatItemLine(productName, pick("quantity"), pick("unit_price"))];
    changes.length = 0;
  }

  return {
    key: "log-" + row.id,
    at: row.at,
    kind,
    title,
    actorName: row.actor_kind === "system" ? SYSTEM_ACTOR_NAME : row.actor_name || "مستخدم غير معروف",
    actorKind: row.actor_kind,
    orderId: row.order_id,
    orderNumber: row.order_number,
    changes,
    lines,
  };
};
