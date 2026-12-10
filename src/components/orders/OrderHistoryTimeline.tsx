import { Bot, User as UserIcon } from "lucide-react";
import { AUDIT_BRAND, AuditEntry, formatAuditDateTime } from "@/lib/orderAudit";

export const kindColor = (e: AuditEntry): string => {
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

interface Props {
  entries: AuditEntry[];
  compact?: boolean;
}

/** عرض الـ timeline (مشترك بين الدرج داخل الطلب والقائمة المنسدلة داخل /orders). */
export default function OrderHistoryTimeline({ entries, compact = false }: Props) {
  return (
    <ol className={"relative border-r-2 pr-5 " + (compact ? "space-y-3" : "space-y-5")} style={{ borderColor: AUDIT_BRAND.purple + "40" }}>
      {entries.map((e) => {
        const strike = e.kind === "delete" || e.kind === "item_remove";
        return (
          <li key={e.key} className="relative">
            <span
              className={"absolute top-1 rounded-full ring-4 ring-background " + (compact ? "-right-[27px] w-3 h-3" : "-right-[29px] w-4 h-4")}
              style={{ backgroundColor: kindColor(e) }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className={"font-bold " + (compact ? "text-xs" : "")} style={{ color: e.actorKind === "system" ? undefined : kindColor(e) }}>
                {e.title}
              </span>
              {e.kind === "legacy" && <span className="text-[10px] rounded px-1.5 py-0.5 bg-muted text-muted-foreground">سجل سابق</span>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-0.5">
              <span className="flex items-center gap-1">
                {e.actorKind === "system" ? <Bot className="w-3.5 h-3.5" /> : <UserIcon className="w-3.5 h-3.5" />}
                {e.actorName}
              </span>
              <span dir="ltr">{formatAuditDateTime(e.at)}</span>
            </div>
            {e.lines && e.lines.length > 0 && (
              <ul className={"mt-1.5 space-y-0.5 " + (compact ? "text-xs" : "text-sm")}>
                {e.lines.map((l, i) => (
                  <li key={i} className={"rounded-md bg-muted/40 px-2 py-0.5 " + (strike ? "line-through text-muted-foreground" : "")}>
                    {l}
                  </li>
                ))}
              </ul>
            )}
            {e.changes.length > 0 && (
              <ul className={"mt-1.5 space-y-0.5 " + (compact ? "text-xs" : "text-sm")}>
                {e.changes.map((c) => (
                  <li key={c.field} className="rounded-md bg-muted/40 px-2 py-0.5">
                    <span className="font-semibold">{c.label}: </span>
                    {e.kind === "create" ? (
                      <span>{c.newValue}</span>
                    ) : strike ? (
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
        );
      })}
    </ol>
  );
}
