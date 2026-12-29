// Edge Function: zodex-status-webhook
// Receives Zodex Instant Shipment Status POSTs. verify_jwt=false.
// Auth: shared secret in header x-api-key (Zodex custom API-key header) or
// x-zodex-webhook-secret. Secret: env ZODEX_WEBHOOK_SECRET, else Vault
// zodex_webhook_secret. Never logged.
// Images/base64 are stripped and never stored. Unknown waybills go to
// zodex_unknown_waybill_reviews (no auto-create). Linked waybills reuse the
// existing delivery-confirmation / auto-status rules.

import { createClient } from "npm:@supabase/supabase-js@2";
import { handleZodexWebhook } from "./handler.ts";
import { applyLinkedWaybillStatus, persistWaybillStatus, recordSyncHealth } from "../_shared/zodexStatusApply.ts";
import { getZodexSecret } from "../_shared/zodexSecrets.ts";

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return handleZodexWebhook(req, {
    expectedSecret: await getZodexSecret("zodex_webhook_secret", { admin: sb }),
    persist: async (row) => {
      const data = await persistWaybillStatus(sb, row);
      return (data && typeof data === "object") ? data as { linked?: boolean; event_inserted?: boolean; order_id?: string | null } : {};
    },
    applyLinked: (opts) => applyLinkedWaybillStatus(sb, { ...opts, source: "zodex-status-webhook" }),
    recordHealth: (ok, error, code) => recordSyncHealth(sb, "webhook", ok, error, code),
  });
});
