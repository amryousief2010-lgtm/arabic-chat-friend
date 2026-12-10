import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { AUDIT_BRAND } from "@/lib/orderAudit";
import { buildTimeline, loadOrderHistory } from "@/lib/orderHistory";
import OrderHistoryTimeline from "@/components/orders/OrderHistoryTimeline";

/** السهم الصغير في رأس كارت الطلب. الحالة (مفتوح/مغلق) تُدار من الصفحة. */
export function OrderHistoryChevron({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onToggle();
      }}
      aria-expanded={open}
      aria-label="سجل الطلب"
      title="سجل الطلب: مين عمل إيه وإمتى"
      className="inline-flex items-center justify-center h-6 w-6 rounded border bg-background/70 hover:bg-background shrink-0"
      style={{ borderColor: AUDIT_BRAND.magenta + "66", color: AUDIT_BRAND.magenta }}
    >
      {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
    </button>
  );
}

interface PanelProps {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  createdByName: string | null;
}

/**
 * القسم المنسدل داخل الكارت. لا يُركَّب إلا عند الفتح، فالاستعلام يحدث عند أول فتح فقط
 * (ويُخزَّن في react-query، فإعادة الفتح بدون استعلام جديد).
 */
export function OrderHistoryPanel({ orderId, orderNumber, createdAt, createdByName }: PanelProps) {
  const [showAll, setShowAll] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-history", orderId],
    queryFn: () => loadOrderHistory(orderId),
    staleTime: 5 * 60_000,
  });
  const { entries, hiddenCount } = useMemo(
    () => buildTimeline({ data, showAll, orderId, orderNumber, createdAt, createdByName, moderator: null }),
    [data, showAll, orderId, orderNumber, createdAt, createdByName],
  );

  return (
    <div
      dir="rtl"
      className="font-cairo rounded-md border bg-background/80 p-2.5 space-y-2"
      style={{ borderColor: AUDIT_BRAND.purple + "33" }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold" style={{ color: AUDIT_BRAND.purple }}>سجل الطلب</span>
        <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
          عرض الكل
          {!showAll && hiddenCount > 0 && <span>({hiddenCount} مخفي)</span>}
          <Switch checked={showAll} onCheckedChange={setShowAll} className="scale-75" />
        </label>
      </div>
      {isLoading ? (
        <div className="text-center py-3 text-xs text-muted-foreground">جارٍ تحميل السجل...</div>
      ) : isError ? (
        <div className="text-center py-3 text-xs text-destructive">تعذّر تحميل السجل</div>
      ) : (
        <OrderHistoryTimeline entries={entries} compact />
      )}
      {!isLoading && (data?.log.length ?? 0) === 0 && (
        <p className="text-[11px] text-muted-foreground">التعديلات قبل تفعيل سجل الطلب غير متاحة بالكامل؛ المعروض هو المتاح من السجلات السابقة فقط.</p>
      )}
    </div>
  );
}
