// Zodex secret lookup: env var first, then Supabase Vault via the
// service_role-only RPC public.get_zodex_secret, with a short in-memory cache.
// Never log the returned values.

export const ZODEX_SECRET_ENV = {
  zodex_webhook_secret: "ZODEX_WEBHOOK_SECRET",
  zodex_portal_session: "ZODEX_PORTAL_SESSION",
  zodex_portal_username: "ZODEX_USERNAME",
  zodex_portal_password: "ZODEX_PASSWORD",
} as const;

export type ZodexSecretName = keyof typeof ZODEX_SECRET_ENV;

export const ZODEX_SECRET_CACHE_TTL_MS = 60_000;

type CacheEntry = { value: string; expiresAt: number };
const cache = new Map<ZodexSecretName, CacheEntry>();

export function clearZodexSecretCache() {
  cache.clear();
}

export interface ZodexSecretLookupDeps {
  // deno-lint-ignore no-explicit-any
  admin: any;
  readEnv?: (name: string) => string | undefined;
  nowMs?: () => number;
  ttlMs?: number;
}

export async function getZodexSecret(
  name: ZodexSecretName,
  deps: ZodexSecretLookupDeps,
): Promise<string> {
  const readEnv = deps.readEnv ?? ((n: string) =>
    (globalThis as { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env.get(n));
  const now = deps.nowMs ?? (() => Date.now());
  const ttl = deps.ttlMs ?? ZODEX_SECRET_CACHE_TTL_MS;

  const fromEnv = (readEnv(ZODEX_SECRET_ENV[name]) ?? "").trim();
  if (fromEnv) return fromEnv;

  const hit = cache.get(name);
  if (hit && hit.expiresAt > now()) return hit.value;

  try {
    const { data, error } = await deps.admin.rpc("get_zodex_secret", { p_name: name });
    if (error) {
      console.error("zodex secret lookup failed:", name, error.message ?? error);
      return hit?.value ?? "";
    }
    const value = typeof data === "string" ? data.trim() : "";
    cache.set(name, { value, expiresAt: now() + ttl });
    return value;
  } catch (err) {
    console.error("zodex secret lookup error:", name, (err as Error)?.message ?? err);
    return hit?.value ?? "";
  }
}
