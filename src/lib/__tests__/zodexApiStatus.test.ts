import { describe, it, expect } from "vitest";
import {
  assertReadAction, chunk, mapStatusCode, normalizeStatusText, parseCairoDate, RateLimiter, unwrapResponse, zodexCall, ZodexAuthError,
} from "../../../supabase/functions/_shared/zodexApiStatus";

describe("zodex api status helpers (read-only shadow sync)", () => {
  it("maps official status names and live API variants", () => {
    expect(mapStatusCode("تسليم ناجح", "Success Delivery")).toBe(5);
    expect(mapStatusCode("تم الارتجاع للراسل", "Returned to Shipper")).toBe(14);
    expect(mapStatusCode("قيد التوصيل")).toBe(4);
    expect(mapStatusCode("مؤجلة")).toBe(6);
    expect(mapStatusCode("طلب بيك اب")).toBe(1);
    expect(mapStatusCode("حاجة جديدة")).toBeNull();
    expect(normalizeStatusText("تم  استلام البيك أب")).toBe("استلام البيك اب");
  });
  it("accepts bare array and {response:[]}", () => {
    expect(unwrapResponse([1])).toHaveLength(1);
    expect(unwrapResponse({ response: [1, 2] })).toHaveLength(2);
    expect(unwrapResponse(null)).toHaveLength(0);
  });
  it("parses Cairo dates with DST and rejects zero dates", () => {
    expect(parseCairoDate("2026-10-26 09:15:59")).toBe("2026-10-26T06:15:59.000Z");
    expect(parseCairoDate("2026-12-01 09:00:00")).toBe("2026-12-01T07:00:00.000Z");
    expect(parseCairoDate("0000-00-00 00:00:00")).toBeNull();
  });
  it("only allows read actions", () => {
    expect(() => assertReadAction("addBulkShipments")).toThrow();
    expect(() => assertReadAction("getCurrentStatus")).not.toThrow();
  });
  it("never retries a 401 but retries 5xx", async () => {
    const lim = new RateLimiter(10, 0, () => Date.now(), async () => {});
    let calls = 0;
    await expect(zodexCall("getAllSectors", {}, { user: "u", password: "p" }, lim,
      (async () => { calls++; return new Response("User Not Found", { status: 401 }); }) as unknown as typeof fetch, async () => {},
    )).rejects.toBeInstanceOf(ZodexAuthError);
    expect(calls).toBe(1);
    calls = 0;
    await expect(zodexCall("getAllSectors", {}, { user: "u", password: "p" }, lim,
      (async () => { calls++; return new Response("x", { status: 503 }); }) as unknown as typeof fetch, async () => {},
    )).rejects.toThrow();
    expect(calls).toBe(3);
  });
  it("rate limiter enforces 10 calls/minute", async () => {
    let t = 0;
    const rl = new RateLimiter(10, 6000, () => t, async (ms) => { t += ms; });
    for (let i = 0; i < 12; i++) await rl.wait();
    expect(t).toBeGreaterThanOrEqual(66000);
    expect(chunk([1, 2, 3, 4, 5], 2)).toHaveLength(3);
  });
});
