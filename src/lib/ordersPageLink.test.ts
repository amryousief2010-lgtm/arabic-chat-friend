import { describe, expect, it } from "vitest";
import { normalizeOrderNumberParam, ordersPageHref, readOrdersQueryParam } from "./ordersPageLink";

describe("Orders page ?q= param", () => {
  it("reads a valid order number", () => {
    expect(readOrdersQueryParam("?tab=x&q=ORD-20261213-985932")).toBe("ORD-20261213-985932");
    expect(readOrdersQueryParam(new URLSearchParams("q=ord-20261213-985932"))).toBe("ORD-20261213-985932");
    expect(readOrdersQueryParam("?q=%20ORD-20261213-985932%20")).toBe("ORD-20261213-985932");
  });
  it("accepts Arabic-Indic digits and bidi marks", () => {
    expect(readOrdersQueryParam("?q=ORD-٢٠٢٦١٢١٣-٩٨٥٩٣٢")).toBe("ORD-20261213-985932");
    expect(readOrdersQueryParam("?q=\u200fORD-20261213-985932\u200e")).toBe("ORD-20261213-985932");
  });
  it("missing or invalid → null (normal Orders behavior)", () => {
    expect(readOrdersQueryParam("")).toBeNull();
    expect(readOrdersQueryParam("?status=pending")).toBeNull();
    expect(readOrdersQueryParam(null)).toBeNull();
    expect(readOrdersQueryParam("?q=")).toBeNull();
    expect(readOrdersQueryParam("?q=محمد")).toBeNull();
    expect(readOrdersQueryParam("?q=01005701686")).toBeNull();
    expect(readOrdersQueryParam("?q=<script>")).toBeNull();
    expect(normalizeOrderNumberParam(undefined)).toBeNull();
  });
  it("builds the href", () => {
    expect(ordersPageHref("ORD-20261213-985932")).toBe("/orders?q=ORD-20261213-985932");
    expect(ordersPageHref(null)).toBe("/orders");
    expect(ordersPageHref("weird value")).toBe("/orders");
  });
});
