import { ZodexReviewConfirmRow, ZodexReviewDetails } from "@/components/warehouses/ZodexReviewParts";
import type { ZodexReviewRow } from "@/lib/zodexDeliveryReview";

/**
 * Pending Zodex delivery review(s) shown inside an order card on /orders: same facts and the same confirm action
 * as the Zodex review tab «تسليم قيد المراجعة». `canConfirm` follows the RPC's roles; others see it read-only.
 */
export default function ZodexDeliveryReviewPanel({ reviews, orderStatus, collectionStatus, canConfirm, onConfirmed }: {
  reviews: ZodexReviewRow[];
  orderStatus: string | null;
  collectionStatus: string | null;
  canConfirm: boolean;
  onConfirmed: () => void;
}) {
  return (
    <div dir="rtl" data-testid="zodex-review-panel" className="rounded-md border-2 p-2.5 space-y-2 text-sm bg-background/90"
      style={{ borderColor: "#F37346", fontFamily: "Cairo, sans-serif" }} onClick={(e) => e.stopPropagation()}>
      <div className="font-bold text-xs" style={{ color: "#662D8C" }}>
        محتاج مراجعة تسليم (زودكس){!canConfirm && " — للعرض فقط"}
      </div>
      {reviews.map((r) => (
        <div key={r.id} className="space-y-2 border-t first:border-t-0 pt-2 first:pt-0">
          <ZodexReviewDetails r={r} showOrderLink={false} orderState={{ status: orderStatus, collection_status: collectionStatus }} />
          {canConfirm && <ZodexReviewConfirmRow r={r} onConfirmed={onConfirmed} />}
        </div>
      ))}
    </div>
  );
}
