import { describe, expect, it } from "vitest";
import { moduleSections } from "@/components/layout/SidebarMenuSections";

const COLLECTIONS_PATH = "/private-courier/collections";
const REQUIRED_ROLES = [
  "general_manager",
  "executive_manager",
  "sales_manager",
  "accountant",
  "financial_manager",
  "main_treasury_approver",
] as const;

describe("cocgo collections report access", () => {
  it("keeps تقرير التحصيل visible to cash approvers including financial_manager and main_treasury_approver", () => {
    const section = moduleSections.find((s) => s.id === "private-delivery");
    expect(section).toBeDefined();
    const item = section!.items.find((i) => i.path === COLLECTIONS_PATH);
    expect(item).toBeDefined();
    expect(item!.label).toBe("تقرير التحصيل");
    for (const role of REQUIRED_ROLES) {
      expect(item!.roles).toContain(role);
      expect(section!.roles).toContain(role);
    }
  });
});
