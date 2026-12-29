import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearDevAssistantSecretCache,
  getDevAssistantSecret,
} from "../../../../supabase/functions/_shared/dev-assistant-secrets.ts";

function adminWith(impl: (args: { p_name: string }) => unknown) {
  const rpc = vi.fn(async (_fn: string, args: { p_name: string }) => impl(args));
  return { admin: { rpc }, rpc };
}

describe("getDevAssistantSecret", () => {
  beforeEach(() => clearDevAssistantSecretCache());

  it("prefers the env var and never calls the vault RPC", async () => {
    const { admin, rpc } = adminWith(() => ({ data: "from-vault", error: null }));
    const v = await getDevAssistantSecret("dev_assistant_bot_secret", {
      admin,
      readEnv: (n) => (n === "DEV_ASSISTANT_BOT_SECRET" ? " from-env " : undefined),
    });
    expect(v).toBe("from-env");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("falls back to the vault RPC when env is empty", async () => {
    const { admin, rpc } = adminWith(() => ({ data: "vault-value", error: null }));
    const v = await getDevAssistantSecret("dev_assistant_webhook_url", { admin, readEnv: () => "" });
    expect(v).toBe("vault-value");
    expect(rpc).toHaveBeenCalledWith("get_dev_assistant_secret", { p_name: "dev_assistant_webhook_url" });
  });

  it("caches the vault value for the TTL and refetches after it", async () => {
    let now = 1_000_000;
    const { admin, rpc } = adminWith(() => ({ data: "vault-value", error: null }));
    const deps = { admin, readEnv: () => undefined, nowMs: () => now, ttlMs: 60_000 };
    await getDevAssistantSecret("dev_assistant_webhook_secret", deps);
    await getDevAssistantSecret("dev_assistant_webhook_secret", deps);
    expect(rpc).toHaveBeenCalledTimes(1);
    now += 60_001;
    await getDevAssistantSecret("dev_assistant_webhook_secret", deps);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("returns empty string and does not cache when the RPC errors", async () => {
    const { admin, rpc } = adminWith(() => ({ data: null, error: { message: "boom" } }));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getDevAssistantSecret("dev_assistant_bot_secret", { admin, readEnv: () => undefined })).toBe("");
    expect(await getDevAssistantSecret("dev_assistant_bot_secret", { admin, readEnv: () => undefined })).toBe("");
    expect(rpc).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("returns empty string when the vault has no such secret", async () => {
    const { admin } = adminWith(() => ({ data: null, error: null }));
    expect(await getDevAssistantSecret("dev_assistant_webhook_url", { admin, readEnv: () => undefined })).toBe("");
  });
});
