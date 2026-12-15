import { describe, expect, it } from "vitest";
import {
  ZODEX_REVIEW_CONFIRM_ROLES, ZODEX_REVIEW_READ_ROLES, groupReviewsByOrder, hasAnyRoleOf, readReviewPendingParam,
  type ZodexReviewRow,
} from "./zodexDeliveryReview";

const row = (o: Partial<ZodexReviewRow>): ZodexReviewRow => ({
  id: "r", kind: "delivery", order_id: "o1", bill_no: "ZX1", status: "pending", reasons: [], order_number: "ORD-20261213-985932",
  customer_name: null, moderator_name: null, original_amount: 1550, delivered_amount: 1500, original_items: null, delivered_items: null,
  zodex_status_ar: null, created_at: "2026-12-15T10:00:00Z", confirmed_at: null, ...o,
});

describe("zodexDeliveryReview helpers", () => {
  it("groups pending reviews per order, skips confirmed, counts unlinked", () => {
    const g = groupReviewsByOrder([
      row({ id: "a", order_id: "o1" }), row({ id: "b", order_id: "o1", kind: "sync_conflict" }),
      row({ id: "c", order_id: "o2" }), row({ id: "d", order_id: null }), row({ id: "e", order_id: "o3", status: "confirmed" }),
    ]);
    expect([...g.byOrder.keys()]).toEqual(["o1", "o2"]);
    expect(g.byOrder.get("o1")).toHaveLength(2);
    expect(g.unlinked).toBe(1);
  });
  it("reads ?review=pending", () => {
    expect(readReviewPendingParam("?review=pending")).toBe(true);
    expect(readReviewPendingParam("?review=other")).toBe(false);
    expect(readReviewPendingParam("?q=ORD-20261213-985932")).toBe(false);
    expect(readReviewPendingParam(null)).toBe(false);
  });
  it("roles: moderators cannot read; confirm is a subset of read", () => {
    expect(hasAnyRoleOf(["sales_moderator"], ZODEX_REVIEW_READ_ROLES)).toBe(false);
    expect(hasAnyRoleOf(["marketing_sales_manager"], ZODEX_REVIEW_CONFIRM_ROLES)).toBe(true);
    expect(hasAnyRoleOf(["accountant"], ZODEX_REVIEW_READ_ROLES)).toBe(true);
    expect(hasAnyRoleOf(["accountant"], ZODEX_REVIEW_CONFIRM_ROLES)).toBe(false);
    for (const r of ZODEX_REVIEW_CONFIRM_ROLES) expect(ZODEX_REVIEW_READ_ROLES as readonly string[]).toContain(r);
  });
});
