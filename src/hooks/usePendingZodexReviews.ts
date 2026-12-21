import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { fetchPendingZodexReviews, groupReviewsByOrder, type ZodexReviewRow } from "@/lib/zodexDeliveryReview";

/**
 * Pending Zodex delivery reviews for the Orders page: ONE query for all of them, grouped per order on the client
 * (no per-card requests). `enabled` = the user's role can read zodex_delivery_reviews (RLS).
 */
export function usePendingZodexReviews(enabled: boolean) {
  const [rows, setRows] = useState<ZodexReviewRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const seq = useRef(0);

  const reload = useCallback(async (): Promise<ZodexReviewRow[]> => {
    if (!enabled) return [];
    const my = ++seq.current;
    const { rows: list, error } = await fetchPendingZodexReviews();
    if (my !== seq.current) return list;
    if (error) { toast.error("تعذر تحميل مراجعات التسليم: " + error); setLoaded(true); return []; }
    setRows(list);
    setLoaded(true);
    return list;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) { setRows([]); setLoaded(false); return; }
    void reload();
  }, [enabled, reload]);

  const { byOrder, unlinked } = useMemo(() => groupReviewsByOrder(rows), [rows]);
  return { byOrder, orderCount: byOrder.size, unlinkedCount: unlinked, loaded, reload };
}
