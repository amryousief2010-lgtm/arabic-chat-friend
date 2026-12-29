/** Zodex-style shipping clerk permissions, including scoped «فقط» flags. */

export const SHIPPING_MODULE_ROLES = [
  "shipping_clerk",
  "general_manager",
  "executive_manager",
  "warehouse_supervisor",
  "agouza_warehouse_keeper",
] as const;

export type ShippingPerm =
  | "view_shipment"
  | "view_all_shipments"
  | "add_shipment"
  | "edit_shipment"
  | "delete_shipment"
  | "own_shipments_only"
  | "branch_shipments_only"
  | "change_status"
  | "print_label"
  | "view_pickup"
  | "view_sheets"
  | "add_sheet"
  | "edit_sheet"
  | "scan_receive"
  | "view_returns"
  | "view_notes"
  | "add_note"
  | "edit_note"
  | "delete_note"
  | "edit_cod"
  | "view_areas"
  | "view_branches"
  | "inventory_count";

/** Default «موظفة الشحن» / متابعة شحنات: operational on, destructive off, no branch-only silo unless assigned. */
export const SHIPPING_CLERK_DEFAULTS: Record<ShippingPerm, boolean> = {
  view_shipment: true,
  view_all_shipments: true,
  add_shipment: true,
  edit_shipment: true,
  delete_shipment: false,
  own_shipments_only: false,
  branch_shipments_only: false,
  change_status: true,
  print_label: true,
  view_pickup: true,
  view_sheets: true,
  add_sheet: true,
  edit_sheet: true,
  scan_receive: true,
  view_returns: true,
  view_notes: true,
  add_note: true,
  edit_note: false,
  delete_note: false,
  edit_cod: true,
  view_areas: true,
  view_branches: true,
  inventory_count: true,
};

export function shippingCan(
  roles: readonly string[] | null | undefined,
  perm: ShippingPerm,
  overrides?: Partial<Record<ShippingPerm, boolean>> | null,
): boolean {
  if (!roles?.length) return false;
  const manager = roles.some((r) => r === "general_manager" || r === "executive_manager");
  if (manager) return perm !== "delete_shipment" && perm !== "delete_note";
  if (!roles.includes("shipping_clerk") && !roles.includes("warehouse_supervisor") && !roles.includes("agouza_warehouse_keeper")) {
    return false;
  }
  if (overrides && perm in overrides) return !!overrides[perm];
  return SHIPPING_CLERK_DEFAULTS[perm];
}

export function maskShippingPhone(phone: string | null | undefined, full: boolean): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "—";
  if (full) return digits;
  if (digits.length < 7) return "***";
  return `${digits.slice(0, 3)}*****${digits.slice(-3)}`;
}
