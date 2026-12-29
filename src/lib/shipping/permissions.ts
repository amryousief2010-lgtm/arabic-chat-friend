/** Zodex-style shipping permissions, including scoped «فقط» flags. */

export const SHIPPING_STAFF_ROLES = [
  "shipping_clerk",
  "shipping_ops_manager",
  "shipping_helpdesk",
  "accountant",
  "general_manager",
  "executive_manager",
  "warehouse_supervisor",
  "agouza_warehouse_keeper",
] as const;

export const SHIPPING_MODULE_ROLES = [
  ...SHIPPING_STAFF_ROLES,
  "shipping_courier",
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
  | "inventory_count"
  | "view_members"
  | "add_member"
  | "edit_member"
  | "delete_member"
  | "view_courier_location"
  | "view_courier_kpis"
  | "dispatch_shipments"
  | "receive_from_couriers"
  | "view_work_areas"
  | "edit_work_areas";

/** Default «موظفة الشحن» / متابعة: operational on, destructive off. */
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
  view_members: true,
  add_member: true,
  edit_member: true,
  delete_member: false,
  view_courier_location: true,
  view_courier_kpis: true,
  dispatch_shipments: true,
  receive_from_couriers: true,
  view_work_areas: true,
  edit_work_areas: true,
};

const OPS_DEFAULTS: Record<ShippingPerm, boolean> = {
  ...SHIPPING_CLERK_DEFAULTS,
};

const HELPDESK_DEFAULTS: Record<ShippingPerm, boolean> = {
  ...SHIPPING_CLERK_DEFAULTS,
  add_shipment: false,
  edit_shipment: false,
  add_member: false,
  edit_member: false,
  dispatch_shipments: false,
  scan_receive: false,
  inventory_count: false,
  edit_work_areas: false,
  edit_cod: false,
};

const ACCOUNTANT_DEFAULTS: Record<ShippingPerm, boolean> = {
  ...SHIPPING_CLERK_DEFAULTS,
  add_shipment: false,
  edit_shipment: false,
  change_status: false,
  add_member: false,
  edit_member: false,
  dispatch_shipments: false,
  scan_receive: false,
  inventory_count: false,
  edit_work_areas: false,
  edit_cod: false,
  add_sheet: false,
  edit_sheet: false,
  add_note: false,
};

const COURIER_DEFAULTS: Record<ShippingPerm, boolean> = {
  view_shipment: true,
  view_all_shipments: false,
  add_shipment: false,
  edit_shipment: false,
  delete_shipment: false,
  own_shipments_only: true,
  branch_shipments_only: false,
  change_status: true,
  print_label: false,
  view_pickup: false,
  view_sheets: true,
  add_sheet: false,
  edit_sheet: false,
  scan_receive: false,
  view_returns: false,
  view_notes: true,
  add_note: true,
  edit_note: false,
  delete_note: false,
  edit_cod: false,
  view_areas: false,
  view_branches: false,
  inventory_count: false,
  view_members: false,
  add_member: false,
  edit_member: false,
  delete_member: false,
  view_courier_location: false,
  view_courier_kpis: false,
  dispatch_shipments: false,
  receive_from_couriers: false,
  view_work_areas: false,
  edit_work_areas: false,
};

function defaultsFor(roles: readonly string[]): Record<ShippingPerm, boolean> | null {
  if (roles.some((r) => r === "general_manager" || r === "executive_manager" || r === "shipping_ops_manager")) {
    return OPS_DEFAULTS;
  }
  if (roles.includes("shipping_clerk") || roles.includes("warehouse_supervisor") || roles.includes("agouza_warehouse_keeper")) {
    return SHIPPING_CLERK_DEFAULTS;
  }
  if (roles.includes("shipping_helpdesk")) return HELPDESK_DEFAULTS;
  if (roles.includes("accountant")) return ACCOUNTANT_DEFAULTS;
  if (roles.includes("shipping_courier")) return COURIER_DEFAULTS;
  return null;
}

export function shippingCan(
  roles: readonly string[] | null | undefined,
  perm: ShippingPerm,
  overrides?: Partial<Record<ShippingPerm, boolean>> | null,
): boolean {
  if (!roles?.length) return false;
  const manager = roles.some((r) => r === "general_manager" || r === "executive_manager");
  if (manager) return perm !== "delete_shipment" && perm !== "delete_note" && perm !== "delete_member";
  const defaults = defaultsFor(roles);
  if (!defaults) return false;
  if (overrides && perm in overrides) return !!overrides[perm];
  return defaults[perm];
}

export function maskShippingPhone(phone: string | null | undefined, full: boolean): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "—";
  if (full) return digits;
  if (digits.length < 7) return "***";
  return `${digits.slice(0, 3)}*****${digits.slice(-3)}`;
}

export function isShippingCourierOnly(roles: readonly string[] | null | undefined): boolean {
  return !!roles?.length && roles.every((r) => r === "shipping_courier");
}
