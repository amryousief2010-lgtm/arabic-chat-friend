import { supabase } from "@/integrations/supabase/client";

const FIRST_COLUMNS = "id, waybill, recipient_name, phone1, phone2, address, status_code, cod, shipping_fee, product_text, notes, created_at, updated_at, branch_id, courier_id, sender_name, order_id, area_id, governorate_id, service_type_id, postpone_date, pieces, failure_reason_id";

let firstPage: Promise<{ data: unknown[] | null; error: { message?: string } | null }> | null = null;

export function prefetchShippingEntry(withQuery = false) {
  void import("@/pages/shipping/ShippingModule");
  if (!withQuery) return null;
  void import("@/lib/shipping/lookups").then((mod) => mod.prefetchShippingLookups());
  if (!firstPage) {
    firstPage = (supabase as any)
      .from("shipping_shipments")
      .select(FIRST_COLUMNS)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, 49);
  }
  return firstPage;
}

export function takeFirstShipmentsPage() {
  const pending = firstPage;
  firstPage = null;
  return pending;
}
