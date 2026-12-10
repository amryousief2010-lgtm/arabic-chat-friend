import { describe, it, expect } from "vitest";
import { auditRowToEntry, formatAuditValue, type OrderAuditLogRow } from "./orderAudit";

const base: OrderAuditLogRow = {
  id: 1,
  order_id: "o1",
  order_number: "ORD-1",
  entity: "order",
  entity_id: "o1",
  action: "update",
  changes: {},
  actor_id: "u1",
  actor_name: "م. آلاء حامد",
  actor_kind: "user",
  at: "2026-12-10T10:00:00Z",
};

describe("orderAudit", () => {
  it("maps an order update with Arabic labels and values", () => {
    const e = auditRowToEntry({ ...base, changes: { status: { old: "pending", new: "delivered" }, total: { old: 100, new: "150.5" } } });
    expect(e.kind).toBe("update");
    expect(e.title).toBe("تعديل الطلب");
    expect(e.changes).toEqual([
      { field: "status", label: "حالة الطلب", oldValue: "قيد الانتظار", newValue: "تم التسليم" },
      { field: "total", label: "الإجمالي", oldValue: "100", newValue: "150.5" },
    ]);
  });

  it("labels system rows as النظام", () => {
    const e = auditRowToEntry({ ...base, actor_id: null, actor_name: "x", actor_kind: "system" });
    expect(e.actorName).toBe("النظام");
    expect(e.actorKind).toBe("system");
  });

  it("names the product on item rows and hides internal keys", () => {
    const e = auditRowToEntry({
      ...base,
      entity: "item",
      changes: { quantity: { old: 1, new: 2 }, _product_name: "نخاع" },
    });
    expect(e.kind).toBe("item_update");
    expect(e.title).toBe("تعديل صنف «نخاع»");
    expect(e.changes.map((c) => c.field)).toEqual(["quantity"]);
  });

  it("uses Latin numerals and dashes for empty values", () => {
    expect(formatAuditValue("discount", 1234.5)).toBe("1,234.5");
    expect(formatAuditValue("notes", null)).toBe("—");
    expect(formatAuditValue("is_gift", true)).toBe("نعم");
  });

  it("renders added/removed items as readable lines (name: qty × price)", () => {
    const add = auditRowToEntry({
      ...base,
      entity: "item",
      action: "insert",
      changes: {
        product_name: { old: null, new: "نخاع" },
        quantity: { old: null, new: 2 },
        unit_price: { old: null, new: "150.5" },
        total_price: { old: null, new: 301 },
      },
    });
    expect(add.kind).toBe("item_add");
    expect(add.lines).toEqual(["نخاع: 2 × 150.5 ج.م"]);
    expect(add.changes).toEqual([]);
    const del = auditRowToEntry({
      ...base,
      entity: "item",
      action: "delete",
      changes: { product_name: { old: "كبدة", new: null }, quantity: { old: 1, new: null }, unit_price: { old: 80, new: null } },
    });
    expect(del.kind).toBe("item_remove");
    expect(del.lines).toEqual(["كبدة: 1 × 80 ج.م"]);
  });
});
