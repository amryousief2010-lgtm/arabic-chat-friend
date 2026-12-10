import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { History } from "lucide-react";
import { AUDIT_BRAND } from "@/lib/orderAudit";
import { buildTimeline, loadOrderHistory } from "@/lib/orderHistory";
import OrderHistoryTimeline from "@/components/orders/OrderHistoryTimeline";

interface OrderHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  createdByName: string | null;
  moderator: string | null;
}

export default function OrderHistoryDrawer({ open, onOpenChange, orderId, orderNumber, createdAt, createdByName, moderator }: OrderHistoryDrawerProps) {
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-history", orderId],
    queryFn: () => loadOrderHistory(orderId),
    enabled: open && !!orderId,
    staleTime: 30_000,
  });

  const { entries, hiddenCount } = useMemo(
    () => buildTimeline({ data, showAll, orderId, orderNumber, createdAt, createdByName, moderator }),
    [data, showAll, orderId, orderNumber, createdAt, createdByName, moderator],
  );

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
          <OrderHistoryTimeline entries={entries} />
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
