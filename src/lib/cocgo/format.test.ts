import { describe, expect, it } from "vitest";
import { courierLoginEmail, formatEGP, normalizeEgyptMobile, toLatinDigits } from "./format";

describe("cocgo format helpers", () => {
  it("normalizes Egyptian mobiles in every common form", () => {
    for (const v of ["01012345678", "+201012345678", "00201012345678", "201012345678", "٠١٠١٢٣٤٥٦٧٨"]) {
      expect(normalizeEgyptMobile(v)).toBe("1012345678");
    }
    expect(normalizeEgyptMobile("12345")).toBeNull();
    expect(normalizeEgyptMobile("01312345678")).toBeNull();
  });
  it("maps a mobile to the courier alias e-mail and keeps real e-mails", () => {
    expect(courierLoginEmail("0101 234 5678")).toBe("go1012345678@cocgo.coceg.net");
    expect(courierLoginEmail("Someone@Coceg.net")).toBe("someone@coceg.net");
    expect(courierLoginEmail("abc")).toBeNull();
  });
  it("uses Latin numerals", () => {
    expect(toLatinDigits("١٢٣")).toBe("123");
    expect(formatEGP(1980)).toBe("1,980 ج.م");
  });
});
