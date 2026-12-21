import { describe, expect, it } from "vitest";
import { attributeMissedCall, missedAttributionText, shiftsAt, type ShiftAssignment } from "@/lib/chatManagement/missedAttribution";

const users = [
  { username: "aya1", moderator_id: "m-aya" }, { username: "هاجر", moderator_id: "m-hagar" },
  { username: "مريم", moderator_id: "m-mariam" }, { username: "نورا", moderator_id: "m-nora" },
];
const mods = { "m-aya": "آية", "m-hagar": "هاجر", "m-mariam": "مريم", "m-nora": "نورا" };
const shifts: ShiftAssignment[] = [
  { work_date: "2026-12-15", starts_at: "09:00:00", ends_at: "13:00:00", moderator_id: "m-aya" },
  { work_date: "2026-12-15", starts_at: "13:00:00", ends_at: "17:00:00", moderator_id: "m-hagar" },
  { work_date: "2026-12-15", starts_at: "21:00:00", ends_at: "01:00:00", moderator_id: "m-nora" },
];

describe("missed call attribution", () => {
  it("lists every moderator who was rung and did not accept, in ring order", () => {
    const a = attributeMissedCall({ started_at: "2026-12-15T12:00:00Z", switch_attempts: [
      { username: "مريم", switching_status: "MISSED", switch_time: "2026-12-15 13:00:10+02" },
      { username: "هاجر", switching_status: "BUSY", switch_time: "2026-12-15 13:00:05+02" },
      { username: "مريم", switching_status: "REJECTED", switch_time: "2026-12-15 13:00:30+02" },
    ] }, users, mods, shifts);
    expect(a).toEqual({ kind: "rung", names: ["هاجر", "مريم"], statuses: ["BUSY", "MISSED"] });
    expect(missedAttributionText(a)).toBe("فائتة من: هاجر، مريم");
  });
  it("falls back to the shift schedule, clearly labeled as estimated, when no ring attempts are stored", () => {
    // 14:30 Cairo (UTC+2) on 15 Dec → هاجر 13:00-17:00
    const a = attributeMissedCall({ started_at: "2026-12-15T12:30:00Z", switch_attempts: [] }, users, mods, shifts);
    expect(missedAttributionText(a)).toBe("حسب الشيفت (تقديري): هاجر");
  });
  it("handles the overnight shift after midnight and reports off-hours / missing schedule", () => {
    // 00:30 Cairo on 16 Dec belongs to the 21:00-01:00 shift of 15 Dec
    expect(shiftsAt("2026-12-15T22:30:00Z", shifts).moderatorIds).toEqual(["m-nora"]);
    // 18:00 Cairo: schedule exists that day but nobody assigned
    expect(missedAttributionText(attributeMissedCall({ started_at: "2026-12-15T16:00:00Z", switch_attempts: [] }, users, mods, shifts))).toBe("خارج الدوام");
    // a day with no schedule at all
    expect(missedAttributionText(attributeMissedCall({ started_at: "2026-12-02T10:00:00Z", switch_attempts: [] }, users, mods, shifts))).toBe("لا يوجد جدول شيفت");
  });
  it("shows the portal username when it is not linked to a moderator", () => {
    const a = attributeMissedCall({ started_at: "2026-12-15T12:00:00Z", switch_attempts: [{ username: "NewUser", switching_status: "MISSED" }] }, users, mods, shifts);
    expect(missedAttributionText(a)).toBe("فائتة من: newuser");
  });
});
