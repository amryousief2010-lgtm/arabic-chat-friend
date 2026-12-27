import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useOrderListSearch } from "@/hooks/useOrderListSearch";
import { ORDER_SEARCH_DEBOUNCE_MS } from "@/lib/orderListSearch";
import {
  createSearchOrdersRunner,
  type SearchOrdersRpcClient,
  withSearchOrdersAbortSignal,
} from "@/lib/searchOrdersRpc";

afterEach(() => {
  vi.useRealTimers();
});

type Inflight = {
  query: string;
  signal?: AbortSignal;
  resolve: (value: { data: unknown; error: { message?: string; hint?: string; code?: string } | null }) => void;
};

function createMockClient() {
  const calls: Array<{ fn: string; query: string; signal?: AbortSignal }> = [];
  const inflight: Inflight[] = [];

  const client: SearchOrdersRpcClient = {
    rpc: (fn, args) => {
      let signal: AbortSignal | undefined;
      let resolveFn: Inflight["resolve"] = () => {};
      const promise = new Promise<{ data: unknown; error: { message?: string; hint?: string; code?: string } | null }>((resolve) => {
        resolveFn = resolve;
      });
      const entry: Inflight = { query: args.p_query, resolve: resolveFn };
      inflight.push(entry);

      const settleAbort = () => {
        resolveFn({
          data: null,
          error: {
            message: "AbortError: The user aborted a request.",
            hint: "The request was aborted locally via the provided AbortSignal.",
            code: "",
          },
        });
      };

      return {
        abortSignal(next: AbortSignal) {
          signal = next;
          entry.signal = next;
          calls.push({ fn, query: args.p_query, signal });
          if (next.aborted) settleAbort();
          else next.addEventListener("abort", settleAbort, { once: true });
          return promise;
        },
        then: promise.then.bind(promise),
      };
    },
  };

  const finish = (query: string, data: unknown = [{ id: query }]) => {
    const match = [...inflight].reverse().find((item) => item.query === query);
    if (!match) throw new Error(`no pending search for ${query}`);
    match.resolve({ data, error: null });
  };

  return { client, calls, finish };
}

describe("search_orders request policy", () => {
  it("does not call search_orders for 1–2 character input", async () => {
    vi.useFakeTimers();
    const { client, calls } = createMockClient();
    const runner = createSearchOrdersRunner(client);
    const { result } = renderHook(() =>
      useOrderListSearch((query) => {
        void runner.run(query);
      }),
    );

    act(() => {
      result.current.setDraft("ر");
    });
    await act(async () => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(calls).toHaveLength(0);

    act(() => {
      result.current.setDraft("أب");
    });
    await act(async () => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(calls).toHaveLength(0);

    await expect(runner.run("أب")).resolves.toEqual({ status: "skipped" });
    expect(calls).toHaveLength(0);
  });

  it("calls search_orders after debounce once the query has 3+ characters", async () => {
    vi.useFakeTimers();
    const { client, calls, finish } = createMockClient();
    const runner = createSearchOrdersRunner(client);
    const results: unknown[] = [];
    const { result } = renderHook(() =>
      useOrderListSearch((query) => {
        void runner.run(query).then((value) => {
          results.push(value);
        });
      }),
    );

    act(() => {
      result.current.setDraft("أحمد");
    });
    expect(calls).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS - 1);
    });
    expect(calls).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ fn: "search_orders", query: "أحمد" });

    finish("أحمد", [{ id: "1" }]);
    await act(async () => {
      await Promise.resolve();
    });
    expect(results).toEqual([{ status: "ok", data: [{ id: "1" }] }]);
  });

  it("clears cleanly back to an empty query without calling search_orders", async () => {
    vi.useFakeTimers();
    const { client, calls, finish } = createMockClient();
    const runner = createSearchOrdersRunner(client);
    const applied: string[] = [];
    const { result } = renderHook(() =>
      useOrderListSearch((query) => {
        applied.push(query);
        void runner.run(query);
      }),
    );

    act(() => {
      result.current.setDraft("عميل");
    });
    await act(async () => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(calls).toHaveLength(1);
    finish("عميل");

    act(() => {
      result.current.clear();
    });
    expect(result.current.draft).toBe("");
    expect(result.current.applied).toBe("");
    expect(applied.at(-1)).toBe("");
    await expect(runner.run("")).resolves.toEqual({ status: "skipped" });
    expect(calls).toHaveLength(1);
  });

  it("aborts the previous in-flight search_orders request without surfacing an error", async () => {
    const { client, calls, finish } = createMockClient();
    const runner = createSearchOrdersRunner(client);

    const first = runner.run("أحمد");
    await Promise.resolve();
    expect(calls).toHaveLength(1);
    const firstSignal = calls[0].signal;
    expect(firstSignal?.aborted).toBe(false);

    const second = runner.run("أحمد علي");
    await Promise.resolve();
    expect(firstSignal?.aborted).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1].query).toBe("أحمد علي");

    await expect(first).resolves.toEqual({ status: "aborted" });
    finish("أحمد علي", [{ id: "2" }]);
    await expect(second).resolves.toEqual({ status: "ok", data: [{ id: "2" }] });
  });

  it("passes AbortSignal through supabase abortSignal when the builder supports it", async () => {
    const abortSignal = vi.fn(async () => ({ data: [] as unknown[], error: null }));
    const builder = {
      abortSignal,
      then: Promise.resolve({ data: [] as unknown[], error: null }).then.bind(
        Promise.resolve({ data: [] as unknown[], error: null }),
      ),
    };
    const signal = new AbortController().signal;
    await withSearchOrdersAbortSignal(builder, signal);
    expect(abortSignal).toHaveBeenCalledWith(signal);
  });
});
