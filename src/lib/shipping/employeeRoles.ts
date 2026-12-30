import type { AppRole } from "@/hooks/useAuth";

/** Shipping roles that Employees and create-employee may assign. */
export const SHIPPING_ASSIGNABLE_ROLES = [
  "shipping_clerk",
  "shipping_courier",
  "shipping_ops_manager",
  "shipping_helpdesk",
] as const satisfies readonly AppRole[];

export type ShippingAssignableRole = (typeof SHIPPING_ASSIGNABLE_ROLES)[number];

export const AGOUZA_WAREHOUSE_ID = "a970d469-37df-40e1-b99f-a49195a3778e";
export const MOHANDESEEN_BRANCH_NAME = "فرع المهندسين";

export function isShippingAssignableRole(role: string | null | undefined): role is ShippingAssignableRole {
  return !!role && (SHIPPING_ASSIGNABLE_ROLES as readonly string[]).includes(role);
}

/** Unset scope means every branch. A scoped user still sees rows with no branch yet. */
export function visibleForShippingScope(
  rowBranchId: string | null | undefined,
  scopeBranchId: string | null | undefined,
): boolean {
  if (!scopeBranchId) return true;
  if (!rowBranchId) return true;
  return rowBranchId === scopeBranchId;
}

export function warehouseForShippingBranch(branchName: string | null | undefined, warehouseId: string | null | undefined): string | null {
  if (warehouseId) return warehouseId;
  if (branchName === MOHANDESEEN_BRANCH_NAME) return AGOUZA_WAREHOUSE_ID;
  return null;
}
