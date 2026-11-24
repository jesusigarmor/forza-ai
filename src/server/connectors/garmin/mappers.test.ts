import { describe, expect, it } from "vitest";
import { parseGmt, sportFromTypeKey, toActivityRow, toDailySummaryRow, toSleepRow, toVo2maxRow } from "./mappers";

describe("sportFromTypeKey", () => {
  it.each([
    ["running", "run"],
    ["trail_running", "run"],
    ["treadmill_running", "run"],
    ["road_biking", "bike"],
    ["indoor_cycling", "bike"],
    ["virtual_ride", "bike"],
    ["lap_swimming", "swim"],
    ["open_water_swimming", "swim"],
    ["strength_training", "strength"],
    ["yoga", "other"],
    [undefined, "other"],
  ])("%s → %s", (key, sport) => {
    expect(sportFromTypeKey(key)).toBe(sport);
  });
});

describe("toActivityRow", () => {
  it("maps the promoted columns and keeps the raw payload", () => {
    const raw = {
      activityId: 123,
      activityName: "Long run",
      startTimeGMT: "2026-11-22 07:14:03",
      startTimeLocal: "2026-11-22 08:14:03",
      activityType: { typeKey: "running" },
      distance: 18200,
      duration: 5650,
      averageHR: 142,
      activityTrainingLoad: 186,
      hrTimeInZone_2: 3000,
    };
    const row = toActivityRow(raw, "user-1");
    expect(row).toMatchObject({
      id: 123,
      userId: "user-1",
      sport: "run",
      localDate: "2026-11-22",
      distanceM: 18200,
      avgHr: 142,
      trainingLoad: 186,
      hrZoneSeconds: [0, 3000, 0, 0, 0],
      raw,
    });
    expect(row?.startTime.toISOString()).toBe("2026-11-22T07:14:03.000Z");
  });

  it("skips activities without an id or start time", () => {
    expect(toActivityRow({ activityName: "x" }, "u")).toBeNull();
  });
});

describe("daily, sleep and VO2 max rows", () => {
  it("reads nested values", () => {
    const daily = toDailySummaryRow(
      {
        calendarDate: "2026-11-23",
        movement: { steps: { value: 9876 } },
        heartRate: { restingValue: 47 },
        bodyBattery: { maxValue: 88, minValue: 12 },
      },
      "u",
    );
    expect(daily).toMatchObject({ day: "2026-11-23", steps: 9876, restingHr: 47, bodyBatteryHigh: 88 });

    const sleep = toSleepRow(
      { calendarDate: "2026-11-23", sleepTimeSeconds: 27720, sleepScores: { overall: { value: 82 } } },
      "u",
    );
    expect(sleep).toMatchObject({ night: "2026-11-23", sleepS: 27720, score: 82 });

    expect(toVo2maxRow({ generic: { calendarDate: "2026-11-20", vo2MaxPreciseValue: 52.4 } }, "u")).toMatchObject({
      day: "2026-11-20",
      generic: 52.4,
      cycling: null,
    });
  });

  it("ignores rows without a date", () => {
    expect(toDailySummaryRow({}, "u")).toBeNull();
    expect(toSleepRow({}, "u")).toBeNull();
    expect(toVo2maxRow({}, "u")).toBeNull();
  });
});

describe("parseGmt", () => {
  it("parses Garmin's GMT format and rejects junk", () => {
    expect(parseGmt("2026-01-02 03:04:05")?.toISOString()).toBe("2026-01-02T03:04:05.000Z");
    expect(parseGmt("nope")).toBeNull();
    expect(parseGmt(undefined)).toBeNull();
  });
});
