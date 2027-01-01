import { lazy, type ComponentType, type LazyExoticComponent } from "react";

// Reload once when a deployed chunk hash is gone, instead of crashing the route tree.
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() =>
    factory().catch((err: unknown) => {
      const message = String((err as { message?: string })?.message || err || "");
      const isChunkErr =
        message.includes("dynamically imported module") ||
        message.includes("Failed to fetch dynamically imported") ||
        message.includes("Importing a module script failed") ||
        (err as { name?: string })?.name === "ChunkLoadError";
      if (isChunkErr && typeof window !== "undefined") {
        const key = "__lov_chunk_reload__";
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return { default: (() => null) as unknown as T };
        }
      }
      throw err;
    }),
  );
}
