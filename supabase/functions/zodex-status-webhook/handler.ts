// Zodex Instant Shipment Status webhook — pure handler for vitest + the edge function.
import {
  parseWebhookPayload, readWebhookSecret, webhookClientAllowed, webhookEventAt, webhookSecretOk,
} from "../_shared/zodexWebhook.ts";
import { belongsToShipper215 } from "../_shared/zodexShipperFilter.ts";

export interface WebhookDeps {
  expectedSecret: string;
  persist: (row: Record<string, unknown>) => Promise<{ linked?: boolean; event_inserted?: boolean; order_id?: string | null }>;
  applyLinked: (opts: { bill: string; status_id: number; status_ar: string | null; status_date: string; actual_cod: number | null }) => Promise<unknown>;
  recordHealth: (ok: boolean, error?: string | null, code?: string | null) => Promise<void>;
}

export async function handleZodexWebhook(req: Request, deps: WebhookDeps): Promise<Response> {
  const json = (o: unknown, status = 200) =>
    new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok");
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  if (!deps.expectedSecret) {
    await deps.recordHealth(false, "ZODEX_WEBHOOK_SECRET is not set", "ZODEX_WEBHOOK_SECRET_MISSING");
    return json({ error: "webhook secret is not configured", error_code: "ZODEX_WEBHOOK_SECRET_MISSING" }, 500);
  }
  const provided = readWebhookSecret(req.headers);
  if (!(await webhookSecretOk(provided, deps.expectedSecret))) {
    await deps.recordHealth(false, "invalid webhook secret", "ZODEX_WEBHOOK_UNAUTHORIZED");
    return json({ error: "Unauthorized", error_code: "ZODEX_WEBHOOK_UNAUTHORIZED" }, 401);
  }

  let body: unknown;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const parsed = parseWebhookPayload(body);
  if (parsed.ok === false) return json({ error: parsed.error }, 400);

  const p = parsed.payload;
  if (!webhookClientAllowed(p.client_id) || !belongsToShipper215({ client_id: p.client_id, shipper_id: p.client_id }, { requireHint: false })) {
    return json({ ok: true, discarded: true, reason: "shipper_not_215" });
  }

  const eventAt = webhookEventAt(p.timestamp);
  const stored = {
    bill_no: p.waybill,
    shipper_id: 215,
    status_id: p.status_id,
    status_ar: p.status_ar,
    status_en: p.status_en,
    source: "webhook",
    actual_cod: p.actual_cod,
    updated_cod: p.updated_cod,
    reason: p.reason,
    scheduled_date: p.scheduled_date,
    notes: p.notes,
    store: p.store,
    client_id: p.client_id,
    zodex_order_id: p.order_id,
    event_at: eventAt,
    payload: parsed.stored,
  };

  try {
    const saved = await deps.persist(stored);
    if (saved?.linked) {
      await deps.applyLinked({
        bill: p.waybill, status_id: p.status_id, status_ar: p.status_ar,
        status_date: eventAt, actual_cod: p.actual_cod,
      });
    }
    await deps.recordHealth(true);
    return json({
      ok: true,
      bill_no: p.waybill,
      linked: !!saved?.linked,
      duplicate: saved?.event_inserted === false,
      review: !saved?.linked,
    });
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await deps.recordHealth(false, msg, "ZODEX_WEBHOOK_STORE_FAILED");
    return json({ error: msg, error_code: "ZODEX_WEBHOOK_STORE_FAILED" }, 500);
  }
}
