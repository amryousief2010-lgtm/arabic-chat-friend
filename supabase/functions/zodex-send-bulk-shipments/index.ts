// Edge Function: zodex-send-bulk-shipments   (PHASE 3 — SAFE BULK SEND + IMMEDIATE WAYBILL LINKING)
// Creates shipments in Zodex via POST https://zodex-eg.com/api/shipment.php?action=addBulkShipments
// and immediately links returned waybills onto orders.shipping_bill_no + zodex_bill_link_audit.
//
// Safety guards:
//   - Auth: verified JWT (verify_jwt=true) + user_roles in ALLOWED.
//   - dry_run defaults to true. No DB write and no Zodex call when dry_run !== false.
//   - Kill switch: live mode (dry_run === false) REQUIRES Deno.env.get("ZODEX_BULK_SEND_ENABLED") === "true";
//     otherwise returns HTTP 403 BEFORE any DB write or external call.
//   - Batch cap: ZODEX_BULK_SEND_MAX_PER_BATCH (default 100, hard cap 1000 per Zodex docs).
//   - Double-send guard: re-checks shipping_bill_no IS NULL AND zodex_sent_at IS NULL right before sending,
//     and updates orders with .is("shipping_bill_no", null).is("zodex_sent_at", null).
//   - Partial failure safe: every returned waybill is persisted; unmatched/failed orders get zodex_send_error
//     without setting zodex_sent_at or shipping_bill_no.
//   - Never logs credentials or full customer phone numbers.

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import {
  ADD_BULK_ACTION,
  buildBulkPayload,
  MAX_SHIPMENTS_PER_REQUEST,
  parseAddBulkResponse,
  type OrderSnap,
  type SectorSnap,
} from "../_shared/zodexPayload.ts";
import { itemsFingerprint, prepaidAmount } from "../_shared/zodexDeliveryConfirm.ts";
import {
  isZodexUploadEligible,
  ZODEX_UPLOAD_INELIGIBLE_AR,
} from "../_shared/zodexEligibility.ts";

async function loadWarehouseNames(
  // deno-lint-ignore no-explicit-any
  client: any,
  ids: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const unique = [...new Set(ids.map((id) => String(id ?? "").trim()).filter(Boolean))];
  const names = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 100) {
    const { data } = await client.from("warehouses").select("id, name").in("id", unique.slice(i, i + 100));
    // deno-lint-ignore no-explicit-any
    for (const w of (data || []) as any[]) {
      if (w?.id) names.set(String(w.id), String(w.name ?? ""));
    }
  }
  return names;
}

const ALLOWED = [
  "general_manager",
  "executive_manager",
  "sales_manager",
  "marketing_sales_manager",
  "sales_moderator",
  "accountant",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ZODEX_BULK_URL = "https://zodex-eg.com/api/shipment.php?action=" + ADD_BULK_ACTION;

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return json({ error: "Unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Caller-scoped client for auth + RLS-respecting order reads
  const sb = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: auth } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: u, error: uErr } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, "").trim());
  if (uErr || !u?.user) return json({ error: "Unauthorized" }, 401);
  const callerId = u.user.id;

  const { data: roles } = await sb.from("user_roles").select("role").eq("user_id", callerId);
  if (!(roles || []).some((r: { role: string }) => ALLOWED.includes(r.role))) {
    return json({ error: "غير مصرح لك بإرسال الشحنات إلى زودكس" }, 403);
  }

  let body: { order_ids?: unknown; dry_run?: unknown; allow_pickup?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const dryRun = body.dry_run !== false;
  const allowPickup = body.allow_pickup === true;
  const killSwitchEnabled = Deno.env.get("ZODEX_BULK_SEND_ENABLED") === "true";

  // Kill switch MUST run before any DB write or external call in live mode
  if (!dryRun && !killSwitchEnabled) {
    return json(
      {
        error: "إرسال الشحنات التلقائي إلى زودكس غير مفعّل حالياً (kill switch)",
        code: "KILL_SWITCH_DISABLED",
      },
      403,
    );
  }

  const rawCap = Number(Deno.env.get("ZODEX_BULK_SEND_MAX_PER_BATCH") || "100");
  const maxPerBatch = Math.min(
    MAX_SHIPMENTS_PER_REQUEST,
    Math.max(1, Number.isFinite(rawCap) ? Math.floor(rawCap) : 100),
  );

  const ids = Array.isArray(body.order_ids) ? [...new Set(body.order_ids.map(String))] : [];
  if (ids.length === 0) return json({ error: "order_ids is required" }, 400);
  if (ids.length > maxPerBatch) {
    return json({ error: `الحد الأقصى للدفعة الواحدة هو ${maxPerBatch} طلب` }, 400);
  }
  if (!ids.every((i) => UUID.test(i))) return json({ error: "order_ids must be UUIDs" }, 400);


  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Read orders via caller-scoped client (RLS applies); product weights are read via service_role since products is restricted
  // deno-lint-ignore no-explicit-any
  const rawOrders: any[] = [];
  const productIds = new Set<string>();
  const metaByOrderId = new Map<string, { customer_name: string; sector_id: number | null }>();
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const { data, error } = await sb
      .from("orders")
      .select(
        "id, order_number, status, shipping_company, fulfillment_type, source_warehouse_id, shipping_bill_no, zodex_sent_at, subtotal, discount, delivery_fee, extra_charge, total, " +
          "deposit_amount, vodafone_cash_amount, instapay_amount, bank_transfer_amount, other_amount, notes, delivery_address, " +
          "zodex_sector_id, zodex_sector_confirmed, zodex_sector_basis, " +
          "customers(name, phone, phone2, address, governorate, city), order_items(quantity, product_name, offer_name, is_gift, product_id), order_offer_instances(offer_name, quantity)",
      )
      .in("id", part);
    if (error) return json({ error: "تعذّر قراءة بيانات الطلبات" }, 500);
    // deno-lint-ignore no-explicit-any
    for (const r of (data || []) as any[]) {
      rawOrders.push(r);
      for (const it of r.order_items || []) {
        if (it?.product_id) productIds.add(String(it.product_id));
      }
    }
  }

  const prodMap = new Map<string, { unit: string | null; pack_weight_kg: number | null }>();
  const pidList = [...productIds];
  for (let i = 0; i < pidList.length; i += 100) {
    const { data: prods } = await admin
      .from("products")
      .select("id, unit, pack_weight_kg")
      .in("id", pidList.slice(i, i + 100));
    // deno-lint-ignore no-explicit-any
    for (const p of (prods || []) as any[]) {
      prodMap.set(String(p.id), { unit: p.unit ?? null, pack_weight_kg: p.pack_weight_kg ?? null });
    }
  }

  // Sent-COD record inputs (delivery confirmation for addBulkShipments waybills, 2026-12-21)
  const sentInfoByOrderId = new Map<string, { total: number | null; prepaid: number; delivery_fee: number | null; items_fingerprint: string }>();
  for (const r of rawOrders) {
    sentInfoByOrderId.set(r.id, {
      total: r.total == null ? null : Number(r.total),
      prepaid: prepaidAmount(r),
      delivery_fee: r.delivery_fee == null ? null : Number(r.delivery_fee),
      items_fingerprint: itemsFingerprint((r.order_items || []) as any[]),
    });
  }

  const warehouseNames = await loadWarehouseNames(
    sb,
    rawOrders.map((r) => r.source_warehouse_id),
  );

  const orders: OrderSnap[] = rawOrders.map((r) => {
    const c = r.customers || {};
    metaByOrderId.set(r.id, {
      customer_name: String(c.name ?? "").trim(),
      sector_id: r.zodex_sector_id ?? null,
    });
    const warehouseId = r.source_warehouse_id ?? null;
    return {
      id: r.id,
      order_number: r.order_number,
      status: r.status,
      shipping_company: r.shipping_company,
      fulfillment_type: r.fulfillment_type,
      source_warehouse_id: warehouseId,
      source_warehouse_name: warehouseId ? warehouseNames.get(String(warehouseId)) ?? null : null,
      shipping_bill_no: r.shipping_bill_no,
      zodex_sent_at: r.zodex_sent_at ?? null,
      subtotal: r.subtotal,
      discount: r.discount,
      delivery_fee: r.delivery_fee,
      extra_charge: r.extra_charge,
      total: r.total,
      deposit_amount: r.deposit_amount,
      vodafone_cash_amount: r.vodafone_cash_amount,
      instapay_amount: r.instapay_amount,
      bank_transfer_amount: r.bank_transfer_amount,
      other_amount: r.other_amount,
      notes: r.notes,
      delivery_address: r.delivery_address,
      customer_name: c.name ?? null,
      customer_phone: c.phone ?? null,
      customer_phone2: c.phone2 ?? null,
      customer_address: c.address ?? null,
      customer_governorate: c.governorate ?? null,
      customer_city: c.city ?? null,
      zodex_sector_id: r.zodex_sector_id,
      zodex_sector_confirmed: !!r.zodex_sector_confirmed,
      zodex_sector_basis: r.zodex_sector_basis,
      offer_instances: Array.isArray(r.order_offer_instances) ? r.order_offer_instances : [],
      // deno-lint-ignore no-explicit-any
      items: (r.order_items || []).map((it: any) => {
        const pm = it?.product_id ? prodMap.get(String(it.product_id)) : undefined;
        return {
          quantity: Number(it.quantity),
          product_name: it.product_name,
          unit: pm?.unit ?? null,
          pack_weight_kg: pm?.pack_weight_kg ?? null,
          product_id: it.product_id ?? null,
          is_gift: !!it.is_gift,
          offer_name: it.offer_name ?? null,
        };
      }),
    };
  });

  const found = new Set(orders.map((o) => o.id));
  const missing = ids.filter((i) => !found.has(i));

  const sectorIds = [...new Set(orders.map((o) => o.zodex_sector_id).filter((x): x is number => x != null))];
  const sectors = new Map<number, SectorSnap>();
  const sectorNames = new Map<number, string>();
  if (sectorIds.length) {
    const { data } = await sb
      .from("zodex_sectors")
      .select("sector_id, name, gov_name, is_active")
      .in("sector_id", sectorIds);
    // deno-lint-ignore no-explicit-any
    for (const s of (data || []) as any[]) {
      sectors.set(s.sector_id, { sector_id: s.sector_id, is_active: !!s.is_active });
      sectorNames.set(s.sector_id, s.gov_name ? `${s.name} (${s.gov_name})` : String(s.name || s.sector_id));
    }
  }

  const built = buildBulkPayload(orders, missing, sectors, { allow_pickup: allowPickup });

  // Safe per-order preview metadata (never exposing raw phone numbers)
  const enrichedResults = built.results.map((r) => {
    const meta = metaByOrderId.get(r.order_id);
    const sid = meta?.sector_id ?? null;
    return {
      order_id: r.order_id,
      order_number: r.order_number,
      customer_name: meta?.customer_name || "",
      sector_id: sid,
      sector_name: sid != null ? sectorNames.get(sid) || String(sid) : null,
      ok: r.ok,
      cod: r.cod ?? null,
      weight_kg: r.weight_kg ?? null,
      errors: r.errors,
      warnings: r.warnings,
    };
  });

  // DRY RUN: return validation results without calling Zodex or writing to DB
  if (dryRun) {
    return json({
      dry_run: true,
      kill_switch_enabled: killSwitchEnabled,
      max_per_batch: maxPerBatch,
      requested: built.requested,
      ready: built.ready,
      failed: built.failed,
      results: enrichedResults,
    });
  }

  // LIVE MODE
  const zodexUser = (Deno.env.get("ZODEX_API_USERNAME") || "").trim();
  const zodexPass = (Deno.env.get("ZODEX_API_PASSWORD") || "").trim();
  if (!zodexUser || !zodexPass) {
    return json({ error: "بيانات دخول Zodex API غير مضبوطة على السيرفر" }, 500);
  }

  const readyRows = built.results.filter((r) => r.ok && r.shipment);
  if (readyRows.length === 0) {
    const blockedByMethod = built.results.some((r) =>
      r.errors.some((e) => e.code === "NOT_ZODEX_UPLOAD_ELIGIBLE" || e.code === "NOT_ZODEX_CARRIER"),
    );
    return json(
      {
        error: blockedByMethod
          ? ZODEX_UPLOAD_INELIGIBLE_AR
          : "لا توجد طلبات جاهزة للإرسال في هذه الدفعة",
        requested: built.requested,
        ready: 0,
        failed: built.failed,
        results: enrichedResults,
      },
      400,
    );
  }



  // Final race-condition guard right before sending
  const readyIds = readyRows.map((r) => r.order_id);
  const { data: freshOrders, error: freshErr } = await admin
    .from("orders")
    .select("id, order_number, shipping_bill_no, zodex_sent_at, shipping_company, status, fulfillment_type, source_warehouse_id")
    .in("id", readyIds);
  if (freshErr) return json({ error: "تعذّر التحقق النهائي من حالة الطلبات" }, 500);

  const freshWarehouseNames = await loadWarehouseNames(
    admin,
    // deno-lint-ignore no-explicit-any
    ((freshOrders || []) as any[]).map((fo) => fo.source_warehouse_id),
  );

  const stillEligibleIds = new Set<string>();
  // deno-lint-ignore no-explicit-any
  for (const fo of (freshOrders || []) as any[]) {
    const hasBill = String(fo.shipping_bill_no ?? "").trim() !== "";
    const alreadySent = String(fo.zodex_sent_at ?? "").trim() !== "";
    const hasOtherCarrier = String(fo.shipping_company ?? "").trim() !== "";
    const isFinal = ["delivered", "cancelled", "returned", "draft"].includes(String(fo.status ?? ""));
    const warehouseId = fo.source_warehouse_id ?? null;
    const uploadOk = isZodexUploadEligible({
      fulfillment_type: fo.fulfillment_type,
      shipping_company: fo.shipping_company,
      source_warehouse_id: warehouseId,
      source_warehouse_name: warehouseId ? freshWarehouseNames.get(String(warehouseId)) ?? null : null,
    });
    if (!hasBill && !alreadySent && !hasOtherCarrier && !isFinal && uploadOk) {
      stillEligibleIds.add(fo.id);
    }
  }

  const eligibleRows = readyRows.filter((r) => stillEligibleIds.has(r.order_id));
  if (eligibleRows.length === 0) {
    const blockedByMethod = ((freshOrders || []) as { fulfillment_type?: string | null; shipping_company?: string | null; source_warehouse_id?: string | null }[]).some((fo) => {
      const warehouseId = fo.source_warehouse_id ?? null;
      return !isZodexUploadEligible({
        fulfillment_type: fo.fulfillment_type,
        shipping_company: fo.shipping_company,
        source_warehouse_id: warehouseId,
        source_warehouse_name: warehouseId ? freshWarehouseNames.get(String(warehouseId)) ?? null : null,
      });
    });
    return json(
      {
        error: blockedByMethod
          ? ZODEX_UPLOAD_INELIGIBLE_AR
          : "تم ربط أو إرسال جميع الطلبات المختارة بالفعل قبل تنفيذ الدفعة",
        requested: built.requested,
        eligible: 0,
        succeeded: 0,
        failed: built.requested,
        results: enrichedResults,
      },
      409,
    );
  }

  // Create batch tracking row
  const { data: batchRow, error: batchErr } = await admin
    .from("zodex_bulk_send_batches")
    .insert({
      created_by: callerId,
      requested_count: built.requested,
      eligible_count: eligibleRows.length,
      succeeded_count: 0,
      failed_count: 0,
      dry_run: false,
      status: "sending",
    })
    .select("id")
    .single();
  if (batchErr || !batchRow?.id) {
    return json({ error: "تعذّر إنشاء سجل الدفعة قبل الإرسال" }, 500);
  }
  const batchId: string = batchRow.id;

  // Send ONE bulk request to Zodex
  const shipmentsPayload = eligibleRows.map((r) => r.shipment!);
  let httpStatus = 0;
  let rawResp: unknown = null;
  let fetchError: string | null = null;
  try {
    const resp = await fetch(ZODEX_BULK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        user: zodexUser,
        password: zodexPass,
        shipments: shipmentsPayload,
      }),
    });
    httpStatus = resp.status;
    const text = await resp.text();
    try {
      rawResp = JSON.parse(text);
    } catch {
      rawResp = { raw_text: text.slice(0, 500) };
    }
    if (!resp.ok) {
      const apiErr =
        rawResp && typeof rawResp === "object" && "error" in (rawResp as Record<string, unknown>)
          ? String((rawResp as Record<string, unknown>).error)
          : `HTTP ${resp.status}`;
      fetchError = `فشل الاتصال بزودكس: ${apiErr}`;
    }
  } catch (e) {
    fetchError = `تعذّر الوصول إلى خادم زودكس: ${e instanceof Error ? e.message : String(e)}`;
  }

  const parsedRows = fetchError ? [] : parseAddBulkResponse(rawResp);
  const byOrderNumber = new Map(parsedRows.map((r) => [r.order_id, r]));
  const nowIso = new Date().toISOString();

  let succeededCount = 0;
  let failedCount = 0;
  const sendOutcomes: Array<{
    order_id: string;
    order_number: string;
    ok: boolean;
    waybill: string | null;
    zodex_shipment_id: string | null;
    sector_store_name: string | null;
    error: string | null;
  }> = [];

  for (const r of eligibleRows) {
    const matched = byOrderNumber.get(r.order_number);
    if (matched && matched.waybill) {
      const { error: updErr } = await admin
        .from("orders")
        .update({
          shipping_bill_no: matched.waybill,
          zodex_shipment_id: matched.id,
          zodex_store_name: matched.sector_store_name,
          zodex_sent_at: nowIso,
          zodex_batch_id: batchId,
          zodex_send_error: null,
        })
        .eq("id", r.order_id)
        .is("shipping_bill_no", null)
        .is("zodex_sent_at", null);

      if (updErr) {
        failedCount++;
        sendOutcomes.push({
          order_id: r.order_id,
          order_number: r.order_number,
          ok: false,
          waybill: matched.waybill,
          zodex_shipment_id: matched.id,
          sector_store_name: matched.sector_store_name,
          error: "تم إنشاء البوليصة في زودكس لكن تعذّر حفظها على الطلب: " + updErr.message,
        });
      } else {
        succeededCount++;
        // Record the exact COD / total / prepaid / items sent, so sync-zodex-api-status can auto-confirm code 5
        // when the order is unchanged (and route any later edit to م. آلاء). Failure is non-fatal → amount_unknown review.
        try {
          const info = sentInfoByOrderId.get(r.order_id);
          const sentCod = r.shipment?.price ?? r.cod ?? null;
          if (sentCod != null) {
            const { error: scErr } = await admin.from("zodex_bulk_sent_cod").upsert({
              order_id: r.order_id,
              bill_no: String(matched.waybill).trim().toUpperCase(),
              batch_id: batchId,
              sent_cod: Number(sentCod),
              order_total_at_send: info?.total ?? null,
              prepaid_at_send: info?.prepaid ?? 0,
              delivery_fee_at_send: info?.delivery_fee ?? null,
              items_fingerprint: info?.items_fingerprint ?? null,
              product_desc: r.shipment?.product_desc ?? null,
            }, { onConflict: "order_id,bill_no" });
            if (scErr) console.error("zodex_bulk_sent_cod upsert failed", scErr.message);
          }
        } catch (e) {
          console.error("zodex_bulk_sent_cod upsert failed", e instanceof Error ? e.message : String(e));
        }
        // Record in zodex_bill_link_audit so sync-zodex-api-status knows linked_at
        try {
          await admin.from("zodex_bill_link_audit").insert({
            bill_no: matched.waybill,
            order_id: r.order_id,
            linked_by: callerId,
            match_score: 100,
            match_reason: "zodex_api_bulk_create",
            previous_bill_no: null,
          });
        } catch {
          // non-fatal
        }
        // Mirror into shipping_shipments (idempotent by waybill). Trigger also covers this write.
        try {
          const { error: shipErr } = await admin.rpc("shipping_upsert_from_order", {
            p_order_id: r.order_id,
            p_waybill: matched.waybill,
            p_source: "coc_order",
            p_actor: callerId,
            p_product_text: r.shipment?.product_desc ?? null,
            p_status_code: 1,
          });
          if (shipErr) {
            console.error("shipping_upsert_from_order failed", shipErr.message);
            await admin.rpc("shipping_record_sync_state", {
              p_ok: false, p_mirrored: 0, p_pulled: 0, p_error: shipErr.message, p_backfill_done: false,
            });
          } else {
            await admin.rpc("shipping_record_sync_state", {
              p_ok: true, p_mirrored: 1, p_pulled: 0, p_error: null, p_backfill_done: false,
            });
          }
        } catch (e) {
          console.error("shipping_upsert_from_order failed", e instanceof Error ? e.message : String(e));
        }
        sendOutcomes.push({
          order_id: r.order_id,
          order_number: r.order_number,
          ok: true,
          waybill: matched.waybill,
          zodex_shipment_id: matched.id,
          sector_store_name: matched.sector_store_name,
          error: null,
        });
      }
    } else {
      failedCount++;
      const errMsg = fetchError || "لم يُرجع زودكس رقم بوليصة لهذا الطلب";
      await admin
        .from("orders")
        .update({
          zodex_batch_id: batchId,
          zodex_send_error: errMsg,
        })
        .eq("id", r.order_id)
        .is("zodex_sent_at", null);
      sendOutcomes.push({
        order_id: r.order_id,
        order_number: r.order_number,
        ok: false,
        waybill: null,
        zodex_shipment_id: null,
        sector_store_name: null,
        error: errMsg,
      });
    }
  }

  // Report orders that failed the Agouza-only upload rule so a mixed batch is not silent.
  for (const r of built.results) {
    if (eligibleRows.some((e) => e.order_id === r.order_id)) continue;
    const methodErr = r.errors.find((e) => e.code === "NOT_ZODEX_UPLOAD_ELIGIBLE" || e.code === "NOT_ZODEX_CARRIER");
    if (!methodErr) continue;
    failedCount++;
    sendOutcomes.push({
      order_id: r.order_id,
      order_number: r.order_number,
      ok: false,
      waybill: null,
      zodex_shipment_id: null,
      sector_store_name: null,
      error: methodErr.message,
    });
  }

  const finalStatus =
    succeededCount === 0 ? "failed" : failedCount > 0 ? "partial" : "completed";

  await admin
    .from("zodex_bulk_send_batches")
    .update({
      succeeded_count: succeededCount,
      failed_count: failedCount,
      status: finalStatus,
      error_message: fetchError,
      response_summary: {
        http_status: httpStatus,
        returned_count: parsedRows.length,
        outcomes: sendOutcomes.map((o) => ({
          order_number: o.order_number,
          ok: o.ok,
          waybill: o.waybill,
          zodex_shipment_id: o.zodex_shipment_id,
          sector_store_name: o.sector_store_name,
          error: o.error,
        })),
      },
    })
    .eq("id", batchId);

  return json({
    dry_run: false,
    batch_id: batchId,
    status: finalStatus,
    requested: built.requested,
    eligible: eligibleRows.length,
    succeeded: succeededCount,
    failed: failedCount,
    error_message: fetchError,
    outcomes: sendOutcomes,
    validation_results: enrichedResults,
  });
});
