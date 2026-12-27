import { describe, expect, it } from "vitest";
import {
  mapHotlineCdrJson,
  portalRangeBounds,
  resolvePullRange,
  toCdrTimestamp,
} from "../../supabase/functions/hotline-pull/mapper";

const CDR_JSON = {
  statusCode: 0,
  ivrList: [
    {
      cdrId: "CDR.260901.120000.0000001",
      a: "01000000001",
      b: "0220000000",
      customerName: "عميل وهمي",
      isSwitched: "true",
      callResult: "ANSWERED",
      startTime: "01-09-2026 12:00:00",
      endTime: "01-09-2026 12:00:40",
      callDuration: "00:00:00",
      callDirection: "INBOUND",
    },
    {
      cdrId: "CDR.260901.121000.0000002",
      a: "01000000002",
      b: "0220000000",
      isSwitched: "true",
      callResult: "ANSWERED_BY_AGENT",
      startTime: "01-09-2026 12:10:00",
      endTime: "01-09-2026 12:13:05",
      callDuration: "00:03:05",
      callDirection: "INBOUND",
    },
    {
      cdrId: "CDR.260901.122000.0000003",
      a: "0220000000",
      b: "+201000000003",
      isSwitched: "false",
      callResult: "NEW_THING",
      startTime: "2026-09-01 12:20:00",
      callDuration: "00:00:10",
      callDirection: "OUTBOUND",
    },
  ],
};

const SWITCH_JSON = {
  ivrList: [
    {
      cdrId: "CDR.260901.121000.0000002",
      username: "agent.two",
      switchTime: "2026-09-01T12:10:20+03:00",
      switchingStatus: "ACCEPTED",
      callStatus: "SWITCHED_ACCEPTED",
      answerTime: "2026-09-01T12:10:22+03:00",
      endTime: "2026-09-01T12:13:05+03:00",
    },
    {
      cdrId: "CDR.260901.121000.0000002",
      username: "agent.one",
      switchTime: "2026-09-01T12:10:04+03:00",
      switchingStatus: "MISSED",
      callStatus: "SWITCHED_REJECTED",
    },
    {
      cdrId: "CDR.260901.120000.0000001",
      username: "Agent.One",
      switchTime: "2026-09-01T12:00:05+03:00",
      switchingStatus: "MISSED",
      callStatus: "SWITCHED_REJECTED",
    },
  ],
};

describe("hotline CDR JSON → cm_import_hotline_cdr payload", () => {
  const mapped = mapHotlineCdrJson(CDR_JSON, SWITCH_JSON);

  it("emits the exact RPC field names used by CSV import", () => {
    expect(mapped.rows).toHaveLength(3);
    const answered = mapped.rows[1];
    expect(answered).toEqual({
      cdr_id: "CDR.260901.121000.0000002",
      a_number: "01000000002",
      b_number: "0220000000",
      start_time: "01-09-2026 12:10:00",
      end_time: "01-09-2026 12:13:05",
      call_result: "ANSWERED_BY_AGENT",
      call_duration: "00:03:05",
      call_direction: "INBOUND",
      call_record: "CDR.260901.121000.0000002",
      attempts: [
        {
          username: "agent.one",
          switch_time: "2026-09-01T12:10:04+03:00",
          switching_status: "MISSED",
          call_status: "SWITCHED_REJECTED",
        },
        {
          username: "agent.two",
          switch_time: "2026-09-01T12:10:20+03:00",
          switching_status: "ACCEPTED",
          call_status: "SWITCHED_ACCEPTED",
          answer_time: "2026-09-01T12:10:22+03:00",
          end_time: "2026-09-01T12:13:05+03:00",
        },
      ],
    });
    expect(answered).not.toHaveProperty("customer_name");
    expect(answered).not.toHaveProperty("preview");
    expect(answered).not.toHaveProperty("customerName");
  });

  it("converts YYYY-MM-DD local times to DD-MM-YYYY for cm_cdr_ts", () => {
    expect(mapped.rows[2].start_time).toBe("01-09-2026 12:20:00");
    expect(toCdrTimestamp("2026-09-01T12:10:20+03:00")).toBe("2026-09-01T12:10:20+03:00");
  });

  it("marks only switched ANSWERED_BY_AGENT rows as downloadable recordings", () => {
    expect(mapped.recordings.map((r) => r.cdrId)).toEqual(["CDR.260901.121000.0000002"]);
    expect(mapped.rows[0].call_record).toBeUndefined();
  });
});

describe("resolvePullRange", () => {
  it("defaults to last 3 Cairo days and caps at 5", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    expect(resolvePullRange(undefined, undefined, now)).toEqual({ fromDate: "2026-12-25", toDate: "2026-12-27" });
    expect(resolvePullRange("2026-12-01", "2026-12-27", now)).toEqual({ fromDate: "2026-12-23", toDate: "2026-12-27" });
    expect(portalRangeBounds("2026-12-25", "2026-12-27")).toEqual({
      from: "2026-12-25 00:00:00",
      to: "2026-12-27 23:59:59",
    });
  });
});
