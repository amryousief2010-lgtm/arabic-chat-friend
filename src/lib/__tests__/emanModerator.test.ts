import { describe, expect, it } from "vitest";
import {
  ALL_MODERATOR_KEYS,
  DEFAULT_BASE_SALARY,
  EXTRA_MARKETERS,
  FILTER_MARKETERS,
  MODERATORS,
  baseSalaryForKey,
  displayModeratorName,
  findModeratorByName,
  findModeratorBySlug,
  moderatorKeysForMonth,
} from "../../constants/moderators";

describe("إيمان as a payroll moderator (HR start 2026-12-01, base 2500)", () => {
  const eman = () => MODERATORS.find((m) => m.slug === "eman")!;

  it("is in MODERATORS, not EXTRA_MARKETERS, and is found by both spellings", () => {
    const m = eman();
    expect(m).toBeDefined();
    expect(m.displayName).toBe("إيمان");
    expect(m.canonicalModerator).toBe("إيمان");
    expect(m.payrollKey).toBe("إيمان");
    expect(ALL_MODERATOR_KEYS).toContain("إيمان");
    expect(EXTRA_MARKETERS.some((x) => x.slug === "eman")).toBe(false);
    expect(FILTER_MARKETERS.some((f) => f.slug === "eman")).toBe(true);
    expect(findModeratorBySlug("eman")?.payrollKey).toBe("إيمان");
    expect(findModeratorByName("إيمان")?.slug).toBe("eman");
    expect(findModeratorByName("ايمان")?.slug).toBe("eman");
    expect(displayModeratorName("إيمان")).toBe("إيمان");
  });

  it("uses the shared default base salary from HR and is not back-filled before Dec 2026", () => {
    expect(eman().baseSalary).toBe(DEFAULT_BASE_SALARY);
    expect(baseSalaryForKey("إيمان", 2800)).toBe(2800);
    expect(moderatorKeysForMonth(2026, 11)).not.toContain("إيمان");
    expect(moderatorKeysForMonth(2026, 12)).toContain("إيمان");
  });
});
