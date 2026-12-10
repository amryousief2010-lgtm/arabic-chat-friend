import { supabase } from "@/integrations/supabase/client";
import {
  AUDIT_BRAND,
  AuditEntry,
  OrderAuditLogRow,
  SYSTEM_ACTOR_NAME,
  auditRowToEntry,
  formatAuditValue,
} from "@/lib/orderAudit";

export { AUDIT_BRAND };

export interface OrderHistoryData {
  log: AuditEntry[];
  legacy: AuditEntry[];
}

const db = supabase as any;
const INITIAL_ITEMS_WINDOW_MS = 10 * 60 * 1000;

const safe = async <T,>(p: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> => {
  try {
    const { data, error } = await p;
    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
};

/** يحمّل السجل فقط عند فتح الدرج — لا استعلامات إضافية على القوائم. */
export async function loadOrderHistory(orderId: string): Promise<{ log: AuditEntry[]; legacy: AuditEntry[] }> {
  const [logRows, statusRows, ownerRows, payRows, boxRows, billRows] = await Promise.all([
    safe<OrderAuditLogRow>(
      db.from("order_audit_log").select("*").eq("order_id", orderId).order("at", { ascending: true }).limit(1000),
    ),
    safe<any>(db.from("order_status_audit").select("id, field_name, old_value, new_value, changed_by, changed_by_name, changed_at").eq("order_id", orderId)),
    safe<any>(db.from("order_owner_reassignment_audit").select("id, old_owner_name, new_owner_name, reason, changed_by_name, changed_at").eq("order_id", orderId)),
    safe<any>(db.from("order_payment_breakdown_audit").select("*").eq("order_id", orderId)),
    safe<any>(db.from("order_box_copy_audit").select("id, acted_by, acted_at, operation, source_offer_name, previous_total, new_total").eq("order_id", orderId)),
    safe<any>(db.from("zodex_bill_link_audit").select("id, bill_no, previous_bill_no, linked_by, linked_by_name, created_at").eq("order_id", orderId)),
  ]);

  const log = logRows.map(auditRowToEntry);

  // التدقيقات القديمة تُعرض فقط لما قبل تفعيل السجل الجديد على هذا الطلب (لمنع التكرار)
  const cutoff = logRows.length ? new Date(logRows[0].at).getTime() : Number.POSITIVE_INFINITY;
  const before = (iso: string) => new Date(iso).getTime() < cutoff;

  const unnamed = new Set<string>();
  payRows.forEach((r) => r.changed_by && unnamed.add(r.changed_by));
  boxRows.forEach((r) => r.acted_by && unnamed.add(r.acted_by));
  const names = new Map<string, string>();
  if (unnamed.size) {
    const profs = await safe<any>(db.from("profile_directory").select("id, full_name").in("id", Array.from(unnamed)));
    profs.forEach((p) => names.set(p.id, p.full_name));
  }

  const legacy: AuditEntry[] = [];
  const legacyEntry = (key: string, at: string, title: string, actor: string | null | undefined, changes: AuditEntry["changes"], note?: string | null) => {
    if (!at || !before(at)) return;
    legacy.push({
      key,
      at,
      kind: "legacy",
      title,
      actorName: actor || SYSTEM_ACTOR_NAME,
      actorKind: actor ? "user" : "system",
      orderId,
      orderNumber: null,
      changes,
      note,
    });
  };

  const statusLabel: Record<string, string> = {
    status: "حالة الطلب",
    payment_status: "حالة الدفع",
    collection_status: "حالة التحصيل",
    delivered_at: "تاريخ التسليم",
  };
  statusRows.forEach((r) =>
    legacyEntry("st-" + r.id, r.changed_at, "تغيير " + (statusLabel[r.field_name] ?? r.field_name), r.changed_by_name, [
      {
        field: r.field_name,
        label: statusLabel[r.field_name] ?? r.field_name,
        oldValue: formatAuditValue(r.field_name, r.old_value),
        newValue: formatAuditValue(r.field_name, r.new_value),
      },
    ]),
  );
  ownerRows.forEach((r) =>
    legacyEntry("own-" + r.id, r.changed_at, "نقل الطلب لمودريتور آخر", r.changed_by_name, [
      { field: "moderator", label: "المودريتور", oldValue: r.old_owner_name || "—", newValue: r.new_owner_name || "—" },
    ], r.reason ? "السبب: " + r.reason : null),
  );
  payRows.forEach((r) => {
    const pairs: [string, string][] = [
      ["collection_method", "طريقة التحصيل"],
      ["cash_amount", "نقدي"],
      ["vodafone_cash_amount", "فودافون كاش"],
      ["instapay_amount", "إنستاباي"],
      ["bank_transfer_amount", "تحويل بنكي"],
      ["free_amount", "مجاني"],
      ["other_amount", "مبالغ أخرى"],
      ["deposit_amount", "العربون"],
    ];
    const changes = pairs
      .filter(([f]) => (r["old_" + f] ?? null) !== (r["new_" + f] ?? null))
      .map(([f, label]) => ({ field: f, label, oldValue: formatAuditValue(f, r["old_" + f]), newValue: formatAuditValue(f, r["new_" + f]) }));
    legacyEntry("pay-" + r.id, r.changed_at, "تعديل تفاصيل الدفع", names.get(r.changed_by) ?? null, changes, r.note);
  });
  boxRows.forEach((r) =>
    legacyEntry("box-" + r.id, r.acted_at, "تعديل صناديق العرض" + (r.source_offer_name ? " «" + r.source_offer_name + "»" : ""), names.get(r.acted_by) ?? null, [
      { field: "total", label: "الإجمالي", oldValue: formatAuditValue("total", r.previous_total), newValue: formatAuditValue("total", r.new_total) },
    ]),
  );
  billRows.forEach((r) =>
    legacyEntry("bill-" + r.id, r.created_at, "ربط بوليصة الشحن", r.linked_by_name, [
      { field: "shipping_bill_no", label: "رقم البوليصة", oldValue: r.previous_bill_no || "—", newValue: r.bill_no || "—" },
    ]),
  );

  return { log, legacy };
}



export interface TimelineInput {
  data: OrderHistoryData | undefined;
  showAll: boolean;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  createdByName: string | null;
  moderator: string | null;
}

/** يبني الـ timeline النهائي: حدث الإنشاء (مع الأصناف الأولى كأسطر) ثم التعديلات بالترتيب الزمني. */
export function buildTimeline({ data, showAll, orderId, orderNumber, createdAt, createdByName, moderator }: TimelineInput): { entries: AuditEntry[]; hiddenCount: number } {
  const log = data?.log ?? [];
  const legacy = data?.legacy ?? [];

  let creation = log.find((e) => e.kind === "create");
  if (!creation) {
    creation = {
      key: "create-fallback",
      at: createdAt,
      kind: "create",
      title: "إنشاء الطلب",
      actorName: createdByName || moderator || "غير معروف",
      actorKind: "user",
      orderId,
      orderNumber,
      changes: [],
      note: createdByName ? null : moderator ? "منسوب للمودريتور المسجّل على الطلب" : null,
    };
  }
  const createdMs = new Date(creation.at).getTime();

  const initialLines: string[] = [];
  const rest: AuditEntry[] = [];
  for (const e of log) {
    if (e === creation) continue;
    const dt = new Date(e.at).getTime() - createdMs;
    const isInitial = e.kind === "item_add" && e.actorName === creation.actorName && dt >= -60_000 && dt <= INITIAL_ITEMS_WINDOW_MS;
    if (isInitial) {
      initialLines.push(...(e.lines ?? []));
      continue;
    }
    rest.push(e);
  }

  const all = [...legacy, ...rest].sort((x, y) => new Date(x.at).getTime() - new Date(y.at).getTime());
  const visible = showAll ? all : all.filter((e) => e.actorKind !== "system");
  const createEntry: AuditEntry = { ...creation, lines: [...(creation.lines ?? []), ...initialLines] };
  return { entries: [createEntry, ...visible], hiddenCount: all.length - visible.length };
}
