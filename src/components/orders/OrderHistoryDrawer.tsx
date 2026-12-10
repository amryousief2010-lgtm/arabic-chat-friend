import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { History, Bot, User as UserIcon } from "lucide-react";
import {
  AUDIT_BRAND,
  AuditEntry,
  OrderAuditLogRow,
  SYSTEM_ACTOR_NAME,
  auditRowToEntry,
  formatAuditDateTime,
  formatAuditValue,
} from "@/lib/orderAudit";

interface OrderHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  createdByName: string | null;
  moderator: string | null;
}

const db = supabase as any;
const INITIAL_ITEMS_WINDOW_MS = 10 * 60 * 1000;

const kindColor = (e: AuditEntry): string => {
  if (e.actorKind === "system") return "#9CA3AF";
  switch (e.kind) {
    case "create":
      return AUDIT_BRAND.purple;
    case "item_add":
    case "item_remove":
    case "item_update":
      return AUDIT_BRAND.orange;
    case "delete":
      return "#DC2626";
    default:
      return AUDIT_BRAND.magenta;
  }
};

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
async function loadOrderHistory(orderId: string): Promise<{ log: AuditEntry[]; legacy: AuditEntry[] }> {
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

export default function OrderHistoryDrawer({ open, onOpenChange, orderId, orderNumber, createdAt, createdByName, moderator }: OrderHistoryDrawerProps) {
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-history", orderId],
    queryFn: () => loadOrderHistory(orderId),
    enabled: open && !!orderId,
    staleTime: 30_000,
  });

  const { entries, hiddenCount } = useMemo(() => {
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

    // الأصناف المضافة مع إنشاء الطلب تُعرض داخل حدث الإنشاء
    const initialItems: string[] = [];
    const rest: AuditEntry[] = [];
    for (const e of log) {
      if (e === creation) continue;
      const isInitial =
        e.kind === "item_add" &&
        e.actorName === creation.actorName &&
        new Date(e.at).getTime() - createdMs >= -60_000 &&
        new Date(e.at).getTime() - createdMs <= INITIAL_ITEMS_WINDOW_MS;
      if (isInitial) {
        const q = e.changes.find((c) => c.field === "quantity")?.newValue;
        const p = e.changes.find((c) => c.field === "unit_price")?.newValue;
        initialItems.push(e.title.replace("إضافة صنف ", "") + (q ? " × " + q : "") + (p ? " @ " + p : ""));
        continue;
      }
      rest.push(e);
    }

    const all = [...legacy, ...rest].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    const visible = showAll ? all : all.filter((e) => e.actorKind !== "system");
    const createEntry: AuditEntry = { ...creation, note: [creation.note, initialItems.length ? "الأصناف: " + initialItems.join(" ، ") : null].filter(Boolean).join(" — ") || null };
    return { entries: [createEntry, ...visible], hiddenCount: all.length - visible.length };
  }, [data, showAll, createdAt, createdByName, moderator, orderId, orderNumber]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" dir="rtl" className="w-full sm:max-w-xl overflow-y-auto font-cairo">
        <SheetHeader className="text-right">
          <SheetTitle className="flex items-center gap-2" style={{ color: AUDIT_BRAND.purple }}>
            <History className="w-5 h-5" style={{ color: AUDIT_BRAND.magenta }} />
            سجل الطلب <span className="font-mono text-sm" dir="ltr">{orderNumber}</span>
          </SheetTitle>
          <SheetDescription className="text-right">مين أنشأ الطلب ومين عدّل فيه، إمتى، وعدّل إيه.</SheetDescription>
        </SheetHeader>

        <div className="flex items-center justify-between gap-2 my-4 rounded-lg border p-2" style={{ borderColor: AUDIT_BRAND.purple + "33" }}>
          <Label htmlFor="order-history-show-all" className="text-sm">
            عرض الكل (يشمل تغييرات النظام والمزامنة)
            {!showAll && hiddenCount > 0 && <span className="text-muted-foreground"> — مخفي {hiddenCount}</span>}
          </Label>
          <Switch id="order-history-show-all" checked={showAll} onCheckedChange={setShowAll} />
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">جارٍ تحميل السجل...</div>
        ) : isError ? (
          <div className="text-center py-8 text-destructive">تعذّر تحميل السجل</div>
        ) : (
          <ol className="relative border-r-2 pr-5 space-y-5" style={{ borderColor: AUDIT_BRAND.purple + "40" }}>
            {entries.map((e) => (
              <li key={e.key} className="relative">
                <span
                  className="absolute -right-[29px] top-1 w-4 h-4 rounded-full ring-4 ring-background"
                  style={{ backgroundColor: kindColor(e) }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold" style={{ color: kindColor(e) === "#9CA3AF" ? undefined : kindColor(e) }}>{e.title}</span>
                  {e.kind === "legacy" && <span className="text-[10px] rounded px-1.5 py-0.5 bg-muted text-muted-foreground">سجل سابق</span>}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
                  <span className="flex items-center gap-1">
                    {e.actorKind === "system" ? <Bot className="w-3.5 h-3.5" /> : <UserIcon className="w-3.5 h-3.5" />}
                    {e.actorName}
                  </span>
                  <span dir="ltr">{formatAuditDateTime(e.at)}</span>
                </div>
                {e.changes.length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm">
                    {e.changes.map((c) => (
                      <li key={c.field} className="rounded-md bg-muted/40 px-2 py-1">
                        <span className="font-semibold">{c.label}: </span>
                        {e.kind === "create" || e.kind === "item_add" ? (
                          <span>{c.newValue}</span>
                        ) : e.kind === "delete" || e.kind === "item_remove" ? (
                          <span className="line-through text-muted-foreground">{c.oldValue}</span>
                        ) : (
                          <>
                            <span className="text-muted-foreground line-through">{c.oldValue}</span>
                            <span className="mx-1" style={{ color: AUDIT_BRAND.orange }}>←</span>
                            <span className="font-semibold">{c.newValue}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {e.note && <p className="mt-1 text-xs text-muted-foreground">{e.note}</p>}
              </li>
            ))}
          </ol>
        )}
        {!isLoading && (data?.log.length ?? 0) === 0 && (
          <p className="mt-6 text-xs text-muted-foreground">
            التعديلات قبل تفعيل سجل الطلب غير متاحة بالكامل؛ المعروض هو المتاح من السجلات السابقة فقط.
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
