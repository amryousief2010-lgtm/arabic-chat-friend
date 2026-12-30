import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { belongsToShipper215, filterShipper215Rows } from "../../../supabase/functions/_shared/zodexShipperFilter";
import {
  parseWebhookPayload, readWebhookSecret, stripWebhookImages, webhookClientAllowed, webhookEventAt, webhookSecretOk,
} from "../../../supabase/functions/_shared/zodexWebhook";
import { handleZodexWebhook } from "../../../supabase/functions/zodex-status-webhook/handler";
import { classifyLoginPage, parseLoginForm } from "../../../supabase/functions/_shared/zodexPortalLogin";

describe("shipper 215 filtering", () => {
  it("keeps نعام العاصمة / 215 and discards other shippers", () => {
    expect(belongsToShipper215({ shipper_id: 215 })).toBe(true);
    expect(belongsToShipper215({ shipper_name: "نعام العاصمة" })).toBe(true);
    expect(belongsToShipper215({ shipper_id: 99, shipper_name: "تاجر آخر" })).toBe(false);
    const { kept, discarded } = filterShipper215Rows([
      { bill_no: "ZX1", shipper_id: 215 },
      { bill_no: "ZX2", shipper_id: 12 },
    ], { requireHint: true });
    expect(kept.map((r) => r.bill_no)).toEqual(["ZX1"]);
    expect(discarded).toBe(1);
  });
  it("fail-closed when a hint is required and missing", () => {
    expect(belongsToShipper215({}, { requireHint: true })).toBe(false);
  });
});

describe("webhook auth, payload, idempotency contract", () => {
  it("reads x-api-key and rejects a wrong secret", async () => {
    expect(readWebhookSecret(new Headers({ "x-api-key": "abc" }))).toBe("abc");
    expect(await webhookSecretOk("abc", "abc")).toBe(true);
    expect(await webhookSecretOk("nope", "abc")).toBe(false);
    expect(await webhookSecretOk("", "abc")).toBe(false);
  });
  it("strips images and parses documented fields", () => {
    const stripped = stripWebhookImages({ waybill: "ZX1", images: "aaaa", status_id: 5 });
    expect(stripped.images).toBeUndefined();
    const parsed = parseWebhookPayload({
      waybill: "zx8041", order_id: "99", client_id: "215", status_id: 18,
      status: { ar: "تسليم جزئي", en: "partial" }, actual_cod: 100, updated_cod: 80,
      images: "iVBORw0KGgo", timestamp: "2026-12-29 10:00:00",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.waybill).toBe("ZX8041");
      expect(parsed.payload.updated_cod).toBe(80);
      expect(JSON.stringify(parsed.stored)).not.toMatch(/iVBORw0KGgo/);
    }
  });
  it("interprets zoneless Zodex timestamps as Africa/Cairo, not UTC", () => {
    // 12:40 Cairo in December (UTC+2) is 10:40 UTC.
    expect(webhookEventAt("2026-12-29 12:40:00")).toBe("2026-12-29T10:40:00.000Z");
    expect(webhookEventAt("2026-12-29T12:40:00")).toBe("2026-12-29T10:40:00.000Z");
    // Explicit zone is left alone.
    expect(webhookEventAt("2026-12-29T12:40:00Z")).toBe("2026-12-29T12:40:00.000Z");
  });
  it("rejects other client_id values", () => {
    expect(webhookClientAllowed("215")).toBe(true);
    expect(webhookClientAllowed("12")).toBe(false);
  });
  it("handler returns 401 without the secret and 200 on a duplicate persist", async () => {
    const persistCalls: unknown[] = [];
    const deps = {
      expectedSecret: "s3cret",
      persist: async (row: Record<string, unknown>) => {
        persistCalls.push(row);
        return { linked: true, event_inserted: persistCalls.length === 1, order_id: "o1" };
      },
      applyLinked: async () => ({}),
      recordHealth: async () => {},
    };
    const unauth = await handleZodexWebhook(new Request("https://x/zodex-status-webhook", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ waybill: "ZX1", status_id: 5 }),
    }), deps);
    expect(unauth.status).toBe(401);

    const body = JSON.stringify({ waybill: "ZX1", status_id: 5, client_id: 215, timestamp: "2026-12-29T10:00:00Z" });
    const headers = { "content-type": "application/json", "x-api-key": "s3cret" };
    const first = await handleZodexWebhook(new Request("https://x", { method: "POST", headers, body }), deps);
    const second = await handleZodexWebhook(new Request("https://x", { method: "POST", headers, body }), deps);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ duplicate: true });
  });
  it("config.toml turns verify_jwt off for the webhook", () => {
    const toml = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");
    const block = (toml.split("[functions.zodex-status-webhook]")[1] ?? "").split("[")[0];
    expect(block).toMatch(/verify_jwt\s*=\s*false/);
  });
});

describe("portal login page classification", () => {
  it("detects slider captcha and csrf on the current Zodex login HTML shape", () => {
    const html = `<input id="login_csrf_token" value="tok"><div class="captcha-slider"></div>
      <input id="captcha_challenge" value="chal"><input id="email"><input id="password">`;
    expect(classifyLoginPage(html).hasCaptcha).toBe(true);
    expect(parseLoginForm(html)).toEqual({ csrf: "tok", challenge: "chal" });
  });
});
