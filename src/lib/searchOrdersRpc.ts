import {
  isAbortedOrderSearchError,
  isRunnableOrderSearch,
  replaceOrderSearchAbort,
  trimmedOrderSearch,
} from "@/lib/orderListSearch";

export const SEARCH_ORDERS_RESULT_CAP = 1000;

export type SearchOrdersRpcArgs = {
  p_query: string;
  p_limit: number;
  p_offset: number;
  p_from?: string;
  p_to?: string;
};

export type SearchOrdersRpcResult = {
  data: unknown;
  error: { message?: string; hint?: string; code?: string; name?: string } | null;
};

type SearchOrdersRpcBuilder = PromiseLike<SearchOrdersRpcResult> & {
  abortSignal?: (signal: AbortSignal) => PromiseLike<SearchOrdersRpcResult>;
};

export type SearchOrdersRpcClient = {
  rpc: (
    fn: "search_orders",
    args: SearchOrdersRpcArgs,
  ) => SearchOrdersRpcBuilder;
};

export type SearchOrdersRunResult =
  | { status: "skipped" }
  | { status: "aborted" }
  | { status: "ok"; data: unknown }
  | { status: "error"; error: NonNullable<SearchOrdersRpcResult["error"]> };

/**
 * Runs `search_orders` only for queries of at least 3 characters.
 * A newer call aborts the previous in-flight request via AbortController.
 */
export function createSearchOrdersRunner(client: SearchOrdersRpcClient) {
  let controller: AbortController | null = null;
  let seq = 0;

  const abort = () => {
    controller?.abort();
    controller = null;
  };

  const run = async (
    rawQuery: string,
    extra: Omit<SearchOrdersRpcArgs, "p_query" | "p_limit" | "p_offset"> & {
      p_limit?: number;
      p_offset?: number;
    } = {},
  ): Promise<SearchOrdersRunResult> => {
    const query = trimmedOrderSearch(rawQuery);
    if (!query) {
      abort();
      return { status: "skipped" };
    }
    if (!isRunnableOrderSearch(query)) {
      return { status: "skipped" };
    }

    controller = replaceOrderSearchAbort(controller);
    const signal = controller.signal;
    const mySeq = ++seq;

    try {
      const builder = client.rpc("search_orders", {
        p_query: query,
        p_limit: extra.p_limit ?? SEARCH_ORDERS_RESULT_CAP,
        p_offset: extra.p_offset ?? 0,
        p_from: extra.p_from,
        p_to: extra.p_to,
      });
      const pending =
        typeof builder.abortSignal === "function" ? builder.abortSignal(signal) : builder;
      const { data, error } = await pending;
      if (signal.aborted || mySeq !== seq || isAbortedOrderSearchError(error)) {
        return { status: "aborted" };
      }
      if (error) return { status: "error", error };
      return { status: "ok", data };
    } catch (error) {
      if (signal.aborted || mySeq !== seq || isAbortedOrderSearchError(error)) {
        return { status: "aborted" };
      }
      throw error;
    }
  };

  return { run, abort };
}

/** Attach `.abortSignal` when the installed supabase-js builder supports it. */
export function withSearchOrdersAbortSignal<R>(
  builder: PromiseLike<R> & { abortSignal?: (signal: AbortSignal) => PromiseLike<R> },
  signal: AbortSignal | undefined,
): PromiseLike<R> {
  if (signal && typeof builder.abortSignal === "function") {
    return builder.abortSignal(signal);
  }
  return builder;
}
