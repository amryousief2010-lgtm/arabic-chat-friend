// Pure Zodex status-webhook helpers (no Deno globals) so vitest can import them.
import { timingSafeEqualText } from "./cron-secret.ts";

export const ZODEX_WEBHOOK_SECRET_ENV = "ZODEX_WEBHOOK_SECRET";
/** Custom API-key header Zodex should send. Also accepted: x-zodex-webhook-secret. */
export const ZODEX_WEBHOOK_HEADER = "x-api-key";
export const ZODEX_WEBHOOK_HEADER_ALT = "x-zodex-webhook-secret";

export function readWebhookSecret(headers: { get(name: string): string | null }): string {
  const a = (headers.get(ZODEX_WEBHOOK_HEADER) || "").trim();
  if (a) return a;
  const b = (headers.get(ZODEX_WEBHOOK_HEADER_ALT) || "").trim();
  if (b) return b;
  const auth = (headers.get("authorization") || "").trim();
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

export async function webhookSecretOk(provided: string, expected: string): Promise<boolean> {
  const got = (provided || "").trim();
  const want = (expected || "").trim();
  if (!got || !want) return false;
  return timingSafeEqualText(got, want);
}

export interface ZodexWebhookPayload {
  waybill: string;
  order_id: string | null;
  client_id: string | null;
  status_id: number;
  status_ar: string | null;
  status_en: string | null;
  store: string | null;
  reason: string | null;
  scheduled_date: string | null;
  notes: string | null;
  actual_cod: number | null;
  updated_cod: number | null;
  timestamp: string;
}

const nNum = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function normalizeWaybill(s: unknown): string {
  return String(s || "").trim().toUpperCase().replace(/\s+/g, "");
}

/** Strip images / base64 blobs. Never persist them. */
export function stripWebhookImages(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (/image|photo|picture|base64/i.test(k)) continue;
    if (typeof v === "string" && v.length > 400 && /^[A-Za-z0-9+/=\s]+$/.test(v.slice(0, 80))) continue;
    out[k] = v;
  }
  return out;
}

export function parseWebhookPayload(body: unknown): { ok: true; payload: ZodexWebhookPayload; stored: Record<string, unknown> } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "invalid_json" };
  const raw = stripWebhookImages(body as Record<string, unknown>);
  const waybill = normalizeWaybill(raw.waybill ?? raw.bill_no ?? raw.awb);
  if (!/^ZX\d+$/.test(waybill)) return { ok: false, error: "invalid_waybill" };
  const status_id = nNum(raw.status_id ?? raw.statusId);
  if (status_id == null) return { ok: false, error: "missing_status_id" };
  const ts = String(raw.timestamp ?? raw.updated_at ?? raw.status_date ?? raw.date ?? "").trim();
  const timestamp = ts || new Date().toISOString();
  const statusObj = raw.status && typeof raw.status === "object" ? raw.status as Record<string, unknown> : null;
  const payload: ZodexWebhookPayload = {
    waybill,
    order_id: raw.order_id != null ? String(raw.order_id) : null,
    client_id: raw.client_id != null ? String(raw.client_id) : null,
    status_id,
    status_ar: (statusObj?.ar ?? raw.status_ar ?? (typeof raw.status === "string" ? raw.status : null)) as string | null,
    status_en: (statusObj?.en ?? raw.status_en ?? raw.status_en) as string | null,
    store: raw.store != null ? String(raw.store) : null,
    reason: raw.reason != null ? String(raw.reason) : null,
    scheduled_date: raw.scheduled_date != null ? String(raw.scheduled_date) : (raw.schedule_date != null ? String(raw.schedule_date) : null),
    notes: raw.notes != null ? String(raw.notes) : null,
    actual_cod: nNum(raw.actual_cod),
    updated_cod: (status_id === 18 || status_id === 20) ? nNum(raw.updated_cod) : nNum(raw.updated_cod),
    timestamp,
  };
  return { ok: true, payload, stored: raw };
}

export function webhookEventAt(timestamp: string): string {
  const d = new Date(timestamp);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  // Zodex often sends "YYYY-MM-DD HH:MM:SS" Cairo wall clock.
  const m = timestamp.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/);
  if (m) {
    const iso = `${m[1]}T${m[2].length === 5 ? m[2] + ":00" : m[2]}+02:00`;
    const d2 = new Date(iso);
    if (!Number.isNaN(d2.getTime())) return d2.toISOString();
  }
  return new Date().toISOString();
}

/** client_id, when present, must be shipper 215. Missing client_id is allowed (waybill still has to be ours or go to review). */
export function webhookClientAllowed(clientId: string | null): boolean {
  if (clientId == null || clientId === "") return true;
  const n = Number(clientId);
  if (Number.isFinite(n)) return n === 215;
  return /215/.test(clientId) || /نعام/.test(clientId);
}
