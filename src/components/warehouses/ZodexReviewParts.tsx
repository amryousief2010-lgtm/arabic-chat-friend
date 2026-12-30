import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ordersPageHref } from "@/lib/ordersPageLink";
import {
  ORDER_STATUS_AR, ORDER_STATUS_COLOR, confirmZodexDeliveryReview, fmtReviewAmount as fmt, reasonLabel,
  type ZodexReviewOrderState, type ZodexReviewRow,
} from "@/lib/zodexDeliveryReview";

/** Review facts (waybill, Zodex status, coc status + collection, amounts, reason, items). Shared by the Zodex tab and the Orders page. */
export function ZodexReviewDetails({ r, orderState, showOrderLink = true }: {
  r: ZodexReviewRow; orderState?: ZodexReviewOrderState | null; showOrderLink?: boolean;
}) {
  const collected = orderState?.collection_status === "collected";
  return (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        <Badge style={{ background: r.status === "pending" ? "#F37346" : "#662D8C", color: "#fff" }}>
          {r.status === "pending" ? "قيد المراجعة" : "تم التأكيد"}
        </Badge>
        <span className="font-bold" dir="ltr">{r.bill_no || "—"}</span>
        {showOrderLink && r.order_id && r.order_number && (
          <Link to={ordersPageHref(r.order_number)} className="underline" style={{ color: "#A4288A" }} dir="ltr"
            title="فتح الأوردر في صفحة الطلبات">{r.order_number}</Link>
        )}
        {r.zodex_status_ar && <span className="text-muted-foreground">زودكس: {r.zodex_status_ar}</span>}
      </div>
      {orderState && (
        <div className="flex items-center gap-2 flex-wrap text-xs" data-testid={"order-state-" + (r.order_number || r.id)}>
          <span className="text-muted-foreground">حالة الأوردر في coc:</span>
          <Badge variant="outline" style={{ borderColor: ORDER_STATUS_COLOR[orderState.status || ""] || "#662D8C", color: ORDER_STATUS_COLOR[orderState.status || ""] || "#662D8C" }}>
            {ORDER_STATUS_AR[orderState.status || ""] || orderState.status || "—"}
          </Badge>
          <Badge variant="outline" style={{ borderColor: collected ? "#15803D" : "#9CA3AF", color: collected ? "#15803D" : "#6B7280" }}>
            {collected ? "تم التحصيل" : "لم يتم التحصيل"}
          </Badge>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        <div>العميل: <b>{r.customer_name || "—"}</b></div>
        <div>الموديريتور: <b>{r.moderator_name || "—"}</b></div>
        {(r.kind === "delivery" || r.kind === "order_edit") && (
          <div>المبلغ: الشحنة <b dir="ltr">{fmt(r.original_amount)}</b> ← الأوردر <b dir="ltr" style={{ color: "#A4288A" }}>{fmt(r.delivered_amount)}</b> ج</div>
        )}
        <div>السبب: {(r.reasons || []).map(reasonLabel).join("، ") || "—"}</div>
      </div>
      {(r.kind === "delivery" || r.kind === "order_edit") && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
          <div>{r.kind === "order_edit" ? "القيم على الشحنة" : "الأصناف الأصلية"}: {r.original_items || "—"}</div>
          <div>{r.kind === "order_edit" ? "القيم بعد تعديل الأوردر" : "الأصناف على زودكس"}: {r.delivered_items || "غير متاحة من زودكس"}</div>
        </div>
      )}
    </>
  );
}

/** Optional note + «تأكيد الاستلام رغم الاختلاف». Calls the existing RPC confirm_zodex_delivery_review (no other write path). */
export function ZodexReviewConfirmRow({ r, onConfirmed }: { r: ZodexReviewRow; onConfirmed: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    const { error } = await confirmZodexDeliveryReview(r.id, note || null);
    setBusy(false);
    if (error) { toast.error("تعذر التأكيد: " + error); return; }
    toast.success(r.kind === "delivery" ? "تم تأكيد الاستلام رغم الاختلاف" : "تم إغلاق التعارض");
    onConfirmed();
  };
  return (
    <div className="flex gap-2 items-center">
      <Input className="h-8 text-xs" placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button size="sm" disabled={busy} onClick={confirm} style={{ background: "#A4288A", color: "#fff" }}>
        {busy ? "جارٍ..." : r.kind === "delivery" ? "تأكيد الاستلام رغم الاختلاف" : r.kind === "order_edit" ? "تم التصحيح على زودكس" : "تمت المراجعة"}
      </Button>
    </div>
  );
}
