// Edge Function: sync-zodex-sectors
// Refreshes public.zodex_sectors from the official Zodex API (action getAllSectors only — READ ONLY, ONE call per run).
// Never calls addBulkShipments or any write action: zodexCall() itself rejects every action outside the read allow-list.
// Auth: header x-zodex-cron-secret == env ZODEX_CRON_SECRET, OR a verified JWT of general_manager / executive_manager.
// Credentials: env ZODEX_API_USERNAME / ZODEX_API_PASSWORD (never logged or returned).
// Rate limit: Zodex documents 50/min, we stay at <= 8/min (RateLimiter(8, 7500)); a "Limit exceeded" answer ends the run, nothing is retried.
// Safety: sectors missing from the answer are only deactivated when the answer has >= 400 sectors.

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { matchesCronSecret, readCronSecretHeader, ZODEX_CRON_SECRET_ENV } from "../_shared/cron-secret.ts";
import { createServiceClient, isAuthResponse, requireVerifiedUser, userHasAnyRole } from "../_shared/require-user.ts";
import { chunk, RateLimiter, zodexCall, ZodexAuthError, ZodexRateLimitError } from "../_shared/zodexApiStatus.ts";

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const MANAGERS = ["general_manager", "executive_manager"] as const;
const MIN_FOR_DEACTIVATE = 400;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const admin = createServiceClient();
  const cronOk = await matchesCronSecret(readCronSecretHeader(req.headers), Deno.env.get(ZODEX_CRON_SECRET_ENV) || "");
  if (!cronOk) {
    const v = await requireVerifiedUser(req, corsHeaders, admin);
    if (isAuthResponse(v)) return v;
    if (!(await userHasAnyRole(admin, v.user.id, MANAGERS))) return json({ error: "Forbidden" }, 403);
  }

  const user = Deno.env.get("ZODEX_API_USERNAME") || "";
  const password = Deno.env.get("ZODEX_API_PASSWORD") || "";
  if (!user || !password) return json({ error: "Zodex API credentials are not configured" }, 500);

  const limiter = new RateLimiter(8, 7500);
  let sectors: any[];
  try {
    sectors = await zodexCall("getAllSectors", {}, { user, password }, limiter);
  } catch (e) {
    if (e instanceof ZodexRateLimitError) return json({ success: false, status: "rate_limited" }, 429);
    if (e instanceof ZodexAuthError) return json({ success: false, status: "auth_failed" }, 502);
    return json({ success: false, status: "failed", error: String((e as Error)?.message || e).slice(0, 200) }, 502);
  }

  const now = new Date().toISOString();
  const rows = new Map<number, Record<string, unknown>>();
  for (const s of sectors) {
    const id = Number(s?.id);
    const name = String(s?.name ?? "").trim();
    if (!Number.isFinite(id) || !name) continue;
    rows.set(id, {
      sector_id: id, name, key_words: s.key_words ?? null,
      gov_id: s.gov_id != null ? String(s.gov_id) : null, gov_name: s.gov_name ?? null,
      is_active: true, refreshed_at: now,
    });
  }
  if (rows.size === 0) return json({ success: false, status: "empty_answer" }, 502);

  for (const part of chunk([...rows.values()], 200)) {
    const { error } = await admin.from("zodex_sectors").upsert(part, { onConflict: "sector_id" });
    if (error) return json({ success: false, status: "db_error", error: error.message }, 500);
  }
  let deactivated = 0;
  if (rows.size >= MIN_FOR_DEACTIVATE) {
    const { data, error } = await admin.from("zodex_sectors").update({ is_active: false })
      .lt("refreshed_at", now).eq("is_active", true).select("sector_id");
    if (!error) deactivated = data?.length ?? 0;
  }
  return json({ success: true, status: "ok", zodex_calls: 1, sectors: rows.size, deactivated });
});
