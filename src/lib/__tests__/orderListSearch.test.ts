import { afterEach, describe, expect, it, vi } from "vitest";
import { isLatestOrderSearch } from "../orderListSearch";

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
