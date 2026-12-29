// Dev-mode assistant secret lookup: env var first, then Supabase Vault via the
// service_role-only RPC public.get_dev_assistant_secret, with a short in-memory cache.
// Never log the returned values.

export const DEV_ASSISTANT_SECRET_ENV = {
  dev_assistant_webhook_url: "DEV_ASSISTANT_WEBHOOK_URL",
  dev_assistant_webhook_secret: "DEV_ASSISTANT_WEBHOOK_SECRET",
  dev_assistant_bot_secret: "DEV_ASSISTANT_BOT_SECRET",
} as const;

export type DevAssistantSecretName = keyof typeof DEV_ASSISTANT_SECRET_ENV;

export const DEV_ASSISTANT_SECRET_CACHE_TTL_MS = 60_000;

type CacheEntry = { value: string; expiresAt: number };
const cache = new Map<DevAssistantSecretName, CacheEntry>();

export function clearDevAssistantSecretCache() {
  cache.clear();
}

export interface SecretLookupDeps {
  // deno-lint-ignore no-explicit-any
  admin: any;
  readEnv?: (name: string) => string | undefined;
  nowMs?: () => number;
  ttlMs?: number;
}

export async function getDevAssistantSecret(
  name: DevAssistantSecretName,
  deps: SecretLookupDeps,
): Promise<string> {
  const readEnv = deps.readEnv ?? ((n: string) =>
      (globalThis as { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env.get(n));
  const now = deps.nowMs ?? (() => Date.now());
  const ttl = deps.ttlMs ?? DEV_ASSISTANT_SECRET_CACHE_TTL_MS;

  const fromEnv = (readEnv(DEV_ASSISTANT_SECRET_ENV[name]) ?? "").trim();
  if (fromEnv) return fromEnv;

  const hit = cache.get(name);
  if (hit && hit.expiresAt > now()) return hit.value;

  try {
    const { data, error } = await deps.admin.rpc("get_dev_assistant_secret", { p_name: name });
    if (error) {
      // Do not cache failures, so a transient DB error is retried on the next call.
      console.error("dev assistant secret lookup failed:", name, error.message ?? error);
      return hit?.value ?? "";
    }
    const value = typeof data === "string" ? data.trim() : "";
    cache.set(name, { value, expiresAt: now() + ttl });
    return value;
  } catch (err) {
    console.error("dev assistant secret lookup error:", name, (err as Error)?.message ?? err);
    return hit?.value ?? "";
  }
}
