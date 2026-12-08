import { Badge } from "@/components/ui/badge";
import type { CocgoFeeBadge } from "@/lib/cocgo/api";

const FEE_TONE: Record<string, string> = {
  ok: "bg-emerald-100 text-emerald-800 border-emerald-300",
  warn: "bg-[#FDE7DD] text-[#F37346] border-[#F37346]",
  wait: "bg-[#F3E3EF] text-[#A4288A] border-[#A4288A]",
  none: "",
};
const STATE_TONE: Record<string, string> = {
  assigned: "bg-[#F3E3EF] text-[#662D8C] border-[#662D8C]",
  out_for_delivery: "bg-[#F3E3EF] text-[#662D8C] border-[#662D8C]",
  postponed: "bg-[#FDE7DD] text-[#F37346] border-[#F37346]",
  cancel_requested: "bg-red-50 text-red-700 border-red-300",
  return_pending_sales: "bg-red-50 text-red-700 border-red-300",
  returned: "bg-red-50 text-red-700 border-red-300",
  delivered_cash_with_courier: "bg-[#FDE7DD] text-[#F37346] border-[#F37346]",
  delivered_handover_pending: "bg-[#FDE7DD] text-[#F37346] border-[#F37346]",
  collected: "bg-emerald-100 text-emerald-800 border-emerald-300",
};

/** Compact cocgo badges for one order in the orders list (renders nothing for non-courier orders). */
export function CocgoOrderBadges({ b }: { b?: CocgoFeeBadge }) {
  if (!b) return null;
  return (
    <div className="flex flex-wrap gap-1" dir="rtl">
      {b.courier_state_label && (
        <Badge variant="outline" className={`text-[10px] py-0 ${STATE_TONE[b.courier_state ?? ""] ?? ""}`} title={`المندوب: ${b.courier_name}`}>
          {b.courier_state_label}
        </Badge>
      )}
      {b.badge && (
        <Badge variant="outline" className={`text-[10px] py-0 ${FEE_TONE[b.tone] ?? ""}`}>{b.badge}</Badge>
      )}
    </div>
  );
}

export default CocgoOrderBadges;
