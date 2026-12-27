import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isAbortedOrderSearchError,
  isIncompleteOrderSearch,
  isLatestOrderSearch,
  isRunnableOrderSearch,
  ORDER_SEARCH_MIN_CHARS,
  ORDER_SEARCH_MIN_CHARS_HINT,
  replaceOrderSearchAbort,
} from "../orderListSearch";

afterEach(() => {
  vi.useRealTimers();
});

describe("isLatestOrderSearch", () => {
  it("accepts only the newest in-flight query", () => {
    const latest = 2;
    expect(isLatestOrderSearch(1, latest)).toBe(false);
    expect(isLatestOrderSearch(2, latest)).toBe(true);
  });

  it("drops an older search response when a newer query is already in flight", async () => {
    vi.useFakeTimers();
    let latest = 0;
    const seen: string[] = [];
    const run = (query: string, delay: number) => {
      const seq = ++latest;
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          if (isLatestOrderSearch(seq, latest)) seen.push(query);
          resolve();
        }, delay);
      });
    };

    const slow = run("أحمد", 400);
    const newer = run("أحمد علي", 50);
    await vi.advanceTimersByTimeAsync(400);
    await Promise.all([slow, newer]);

    expect(seen).toEqual(["أحمد علي"]);
  });
});

describe("order search minimum length", () => {
  it("requires 3 trimmed characters before search_orders may run", () => {
    expect(ORDER_SEARCH_MIN_CHARS).toBe(3);
    expect(ORDER_SEARCH_MIN_CHARS_HINT).toBe("اكتب 3 حروف على الأقل للبحث");
    expect(isRunnableOrderSearch("")).toBe(false);
    expect(isRunnableOrderSearch("ر")).toBe(false);
    expect(isRunnableOrderSearch(" أب ")).toBe(false);
    expect(isRunnableOrderSearch("أحمد")).toBe(true);
    expect(isIncompleteOrderSearch("ر")).toBe(true);
    expect(isIncompleteOrderSearch("أب")).toBe(true);
    expect(isIncompleteOrderSearch("")).toBe(false);
    expect(isIncompleteOrderSearch("أحمد")).toBe(false);
  });
});

describe("aborted search_orders errors", () => {
  it("recognizes AbortController and Supabase abortSignal failures", () => {
    expect(isAbortedOrderSearchError({ name: "AbortError", message: "The user aborted a request." })).toBe(true);
    expect(isAbortedOrderSearchError({
      message: "AbortError: The user aborted a request.",
      hint: "The request was aborted locally via the provided AbortSignal.",
      code: "",
    })).toBe(true);
    expect(isAbortedOrderSearchError({ message: "JWT expired" })).toBe(false);
    expect(isAbortedOrderSearchError(null)).toBe(false);
  });

  it("aborts the previous controller when a newer search starts", () => {
    const first = replaceOrderSearchAbort(null);
    expect(first.signal.aborted).toBe(false);
    const second = replaceOrderSearchAbort(first);
    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(false);
  });
});
