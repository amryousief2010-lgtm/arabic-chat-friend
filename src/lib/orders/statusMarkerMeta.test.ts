import { describe, expect, it } from "vitest";
import {
  collectionMethodMeta,
  getCollectionMethodMeta,
  getUpdateMarkerMeta,
  NEUTRAL_ORDER_BADGE_CLASS,
  updateMarkerMeta,
} from "./statusMarkerMeta";

const expectBadge = (meta: { label: string; className: string; short?: string }) => {
  expect(typeof meta.label).toBe("string");
  expect(meta.label.length).toBeGreaterThan(0);
  expect(typeof meta.className).toBe("string");
  expect(meta.className.length).toBeGreaterThan(0);
  if ("short" in meta) {
    expect(typeof meta.short).toBe("string");
    expect((meta.short ?? "").length).toBeGreaterThan(0);
  }
};

describe("getUpdateMarkerMeta", () => {
  it("returns the cocgo badge without throwing", () => {
    const meta = getUpdateMarkerMeta("cocgo");
    expect(meta).toEqual(updateMarkerMeta.cocgo);
    expect(meta.label).toBe("كوك جو 🚚");
    expectBadge(meta);
  });

  it("returns known markers", () => {
    expect(getUpdateMarkerMeta("cash")).toEqual(updateMarkerMeta.cash);
    expect(getUpdateMarkerMeta("delivered")).toEqual(updateMarkerMeta.delivered);
    expect(getUpdateMarkerMeta("gift")).toEqual(updateMarkerMeta.gift);
  });

  it("returns a neutral fallback for unknown or empty markers", () => {
    for (const value of ["future_marker", "COCGO", "  mystery  ", "", null, undefined]) {
      expect(() => getUpdateMarkerMeta(value)).not.toThrow();
      const meta = getUpdateMarkerMeta(value);
      expectBadge(meta);
      expect(meta.className).toBe(NEUTRAL_ORDER_BADGE_CLASS);
    }
    expect(getUpdateMarkerMeta("future_marker").label).toBe("future_marker");
    expect(getUpdateMarkerMeta("  mystery  ").label).toBe("mystery");
  });
});

describe("getCollectionMethodMeta", () => {
  it("returns known collection methods", () => {
    expect(getCollectionMethodMeta("cash_courier")).toEqual(collectionMethodMeta.cash_courier);
    expect(getCollectionMethodMeta("mixed_payment")).toEqual(collectionMethodMeta.mixed_payment);
    expect(getCollectionMethodMeta("none")).toEqual(collectionMethodMeta.none);
  });

  it("returns a neutral fallback for unknown collection methods", () => {
    for (const value of ["cash", "transfer", "cocgo", "future_method", "", null, undefined]) {
      expect(() => getCollectionMethodMeta(value)).not.toThrow();
      const meta = getCollectionMethodMeta(value);
      expectBadge(meta);
      expect(meta.className).toBe(NEUTRAL_ORDER_BADGE_CLASS);
    }
    expect(getCollectionMethodMeta("cash").label).toBe("cash");
    expect(getCollectionMethodMeta("cash").short).toBe("cash");
  });
});
