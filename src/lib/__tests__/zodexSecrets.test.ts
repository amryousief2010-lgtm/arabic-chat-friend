import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  clearZodexSecretCache,
  getZodexSecret,
} from "../../../supabase/functions/_shared/zodexSecrets.ts";

function adminWith(impl: (args: { p_name: string }) => unknown) {
  const rpc = vi.fn(async (_fn: string, args: { p_name: string }) => impl(args));
  return { admin: { rpc }, rpc };
}

describe("getZodexSecret", () => {
  beforeEach(() => clearZodexSecretCache());

  it("prefers the env var and never calls the vault RPC", async () => {
    const { admin, rpc } = adminWith(() => ({ data: "from-vault", error: null }));
    const v = await getZodexSecret("zodex_webhook_secret", {
      admin,
      readEnv: (n) => (n === "ZODEX_WEBHOOK_SECRET" ? " from-env " : undefined),
    });
    expect(v).toBe("from-env");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("falls back to the vault RPC when env is empty", async () => {
    const { admin, rpc } = adminWith(() => ({ data: "vault-value", error: null }));
    const v = await getZodexSecret("zodex_portal_username", { admin, readEnv: () => "" });
    expect(v).toBe("vault-value");
    expect(rpc).toHaveBeenCalledWith("get_zodex_secret", { p_name: "zodex_portal_username" });
  });

  it("maps portal password and session to the documented env names", async () => {
    const { admin, rpc } = adminWith(() => ({ data: "vault", error: null }));
    expect(await getZodexSecret("zodex_portal_password", {
      admin, readEnv: (n) => (n === "ZODEX_PASSWORD" ? "pw" : ""),
    })).toBe("pw");
    expect(await getZodexSecret("zodex_portal_session", {
      admin, readEnv: (n) => (n === "ZODEX_PORTAL_SESSION" ? "sess" : ""),
    })).toBe("sess");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns empty string and does not cache when the RPC errors", async () => {
    const { admin, rpc } = adminWith(() => ({ data: null, error: { message: "boom" } }));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getZodexSecret("zodex_webhook_secret", { admin, readEnv: () => undefined })).toBe("");
    expect(await getZodexSecret("zodex_webhook_secret", { admin, readEnv: () => undefined })).toBe("");
    expect(rpc).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});

describe("zodex vault migration allowlist", () => {
  it("is service_role only and allowlists the four zodex vault names", () => {
    const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261229133000_zodex_vault_secrets.sql"), "utf8");
    expect(sql).toMatch(/zodex_webhook_secret/);
    expect(sql).toMatch(/zodex_portal_session/);
    expect(sql).toMatch(/zodex_portal_username/);
    expect(sql).toMatch(/zodex_portal_password/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.get_zodex_secret\(text\) TO service_role/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.get_zodex_secret\(text\) FROM anon, authenticated/);
    expect(sql).not.toMatch(/GRANT EXECUTE ON FUNCTION public\.get_zodex_secret\(text\) TO authenticated/);
  });

  it("webhook and portal login use env-then-vault lookup and never log secret values", () => {
    const webhook = readFileSync(resolve(process.cwd(), "supabase/functions/zodex-status-webhook/index.ts"), "utf8");
    const portal = readFileSync(resolve(process.cwd(), "supabase/functions/_shared/zodexPortalLogin.ts"), "utf8");
    const helper = readFileSync(resolve(process.cwd(), "supabase/functions/_shared/zodexSecrets.ts"), "utf8");
    expect(webhook).toMatch(/getZodexSecret\("zodex_webhook_secret"/);
    expect(portal).toMatch(/getZodexSecret\("zodex_portal_username"/);
    expect(portal).toMatch(/getZodexSecret\("zodex_portal_password"/);
    expect(portal).toMatch(/getZodexSecret\("zodex_portal_session"/);
    expect(helper).not.toMatch(/console\.(log|info|debug|warn|error)\([^)]*value/);
  });

  it("portal health failures are counted from zodex_sync_runs since last success", () => {
    const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261229140000_zodex_health_failures_from_runs.sql"), "utf8");
    expect(sql).toMatch(/zodex_portal_failures_since_success/);
    expect(sql).toMatch(/FROM public\.zodex_sync_runs/);
    expect(sql).toMatch(/last_successful_zodex_sync_at/);
  });

  it("counts failed and completed_with_errors portal runs, not only status failed", () => {
    const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261229143000_zodex_portal_failures_include_incomplete.sql"), "utf8");
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.zodex_portal_failures_since_success/);
    expect(sql).toMatch(/status IS DISTINCT FROM 'success'/);
    expect(sql).toMatch(/status IS DISTINCT FROM 'running'/);
    expect(sql).not.toMatch(/status = 'failed'/);
    expect(sql).toMatch(/last_successful_zodex_sync_at/);
    const ship = readFileSync(resolve(process.cwd(), "supabase/functions/sync-zodex-shipments/index.ts"), "utf8");
    expect(ship).toMatch(/completed_with_errors/);
    const closeIdx = ship.indexOf('status: fullyComplete ? "success" : "completed_with_errors"');
    const healthIdx = ship.indexOf('recordSyncHealth(supabase, "portal_pull", false');
    expect(closeIdx).toBeGreaterThan(0);
    expect(healthIdx).toBeGreaterThan(closeIdx);
  });
});
