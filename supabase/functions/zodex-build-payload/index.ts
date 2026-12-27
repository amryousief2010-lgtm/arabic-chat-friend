// Edge Function: zodex-build-payload   (PHASE 2 — DRY RUN ONLY)
// Builds the exact addBulkShipments request body for the selected orders and validates every order, returning per-order errors.
// It NEVER calls Zodex: no fetch, no credentials, no import of the Zodex client. It only SELECTs (through the caller's own JWT, so
// row-level security applies) and writes NOTHING. Pickup orders are excluded until Amr decides. delivery_fee and offer prices are read only.
// Auth: verified JWT (verify_jwt=true) + role in ALLOWED. Body: {"order_ids": ["<uuid>", ...]} (max 1000).

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { buildBulkPayload, MAX_SHIPMENTS_PER_REQUEST, type OrderSnap, type SectorSnap } from "../_shared/zodexPayload.ts";

const ALLOWED = ["general_manager", "executive_manager", "sales_manager", "marketing_sales_manager", "sales_moderator", "accountant"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const auth = req.headers.get("Authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return json({ error: "Unauthorized" }, 401);

  // Caller-scoped client: RLS decides which orders are visible. No service role here.
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: u, error: uErr } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, "").trim());
  if (uErr || !u?.user) return json({ error: "Unauthorized" }, 401);
  const { data: roles } = await sb.from("user_roles").select("role").eq("user_id", u.user.id);
  if (!(roles || []).some((r: { role: string }) => ALLOWED.includes(r.role))) return json({ error: "Forbidden" }, 403);

  let body: { order_ids?: unknown } = {};
  try { body = await req.json(); } catch { /* handled below */ }
  const ids = Array.isArray(body.order_ids) ? [...new Set(body.order_ids.map(String))] : [];
  if (ids.length === 0) return json({ error: "order_ids is required" }, 400);
  if (ids.length > MAX_SHIPMENTS_PER_REQUEST) return json({ error: "max " + MAX_SHIPMENTS_PER_REQUEST + " orders" }, 400);
  if (!ids.every((i) => UUID.test(i))) return json({ error: "order_ids must be UUIDs" }, 400);

  const orders: OrderSnap[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const { data, error } = await sb.from("orders").select(
      "id, order_number, status, shipping_company, fulfillment_type, source_warehouse_id, shipping_bill_no, subtotal, discount, delivery_fee, extra_charge, total, " +
      "deposit_amount, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount, notes, delivery_address, " +
      "zodex_sector_id, zodex_sector_confirmed, zodex_sector_basis, " +
      "customers(name, phone, phone2, address, governorate, city), order_items(quantity, product_name, product_id, offer_name, is_gift, products(unit, pack_weight_kg)), order_offer_instances(offer_name, quantity)",
    ).in("id", part);
    if (error) return json({ error: "read failed" }, 500);
    const warehouseIds = [...new Set(((data || []) as { source_warehouse_id?: string | null }[]).map((r) => r.source_warehouse_id).filter(Boolean))] as string[];
    const warehouseNames = new Map<string, string>();
    if (warehouseIds.length) {
      const { data: whs } = await sb.from("warehouses").select("id, name").in("id", warehouseIds);
      for (const w of (whs || []) as { id: string; name: string | null }[]) warehouseNames.set(String(w.id), String(w.name ?? ""));
    }
    // deno-lint-ignore no-explicit-any
    for (const r of (data || []) as any[]) {
      const c = r.customers || {};
      const warehouseId = r.source_warehouse_id ?? null;
      orders.push({
        id: r.id, order_number: r.order_number, status: r.status, shipping_company: r.shipping_company, fulfillment_type: r.fulfillment_type,
        source_warehouse_id: warehouseId, source_warehouse_name: warehouseId ? warehouseNames.get(String(warehouseId)) ?? null : null,
        shipping_bill_no: r.shipping_bill_no, subtotal: r.subtotal, discount: r.discount, delivery_fee: r.delivery_fee, extra_charge: r.extra_charge, total: r.total,
        deposit_amount: r.deposit_amount, vodafone_cash_amount: r.vodafone_cash_amount, instapay_amount: r.instapay_amount,
        bank_transfer_amount: r.bank_transfer_amount, other_amount: r.other_amount, notes: r.notes, delivery_address: r.delivery_address,
        customer_name: c.name ?? null, customer_phone: c.phone ?? null, customer_phone2: c.phone2 ?? null, customer_address: c.address ?? null,
        customer_governorate: c.governorate ?? null, customer_city: c.city ?? null,
        zodex_sector_id: r.zodex_sector_id, zodex_sector_confirmed: !!r.zodex_sector_confirmed, zodex_sector_basis: r.zodex_sector_basis,
        // deno-lint-ignore no-explicit-any
        offer_instances: Array.isArray(r.order_offer_instances) ? r.order_offer_instances : [],
        items: (r.order_items || []).map((it: any) => ({ quantity: Number(it.quantity), product_name: it.product_name, unit: it.products?.unit ?? null, pack_weight_kg: it.products?.pack_weight_kg ?? null, product_id: it.product_id ?? null, is_gift: !!it.is_gift, offer_name: it.offer_name ?? null })),
      });
    }
  }
  const found = new Set(orders.map((o) => o.id));
  const missing = ids.filter((i) => !found.has(i));

  const sectorIds = [...new Set(orders.map((o) => o.zodex_sector_id).filter((x): x is number => x != null))];
  const sectors = new Map<number, SectorSnap>();
  if (sectorIds.length) {
    const { data } = await sb.from("zodex_sectors").select("sector_id, is_active").in("sector_id", sectorIds);
    for (const s of (data || []) as SectorSnap[]) sectors.set(s.sector_id, s);
  }
  return json(buildBulkPayload(orders, missing, sectors));
});
