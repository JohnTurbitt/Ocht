import { describe, expect, it } from "vitest";
import { stations, type StationKey } from "./analysis";
import {
  compareReports,
  distinctRaces,
  finishStaircase,
  isPlausibleReport,
  logbookEntries,
  racePodium,
  stationRecords,
} from "./raceHistory";
import type { SavedReport } from "./reportStorage";

const baseSplits = ["4:20", "5:00", "5:20", "5:30", "4:50", "3:40", "5:10", "6:20"];

function report(
  id: string,
  createdAt: string,
  finishSeconds: number,
  overrides: Partial<SavedReport> = {},
  stationTimes: string[] = baseSplits,
): SavedReport {
  return {
    id,
    createdAt,
    raceFormat: "hyrox",
    goal: "",
    targetTime: "1:20:00",
    level: "competitive",
    runs: Array.from({ length: 8 }, () => "5:00"),
    stationSplits: Object.fromEntries(
      stations.map((station, index) => [station.key, stationTimes[index]]),
    ) as Record<StationKey, string>,
    finishSeconds,
    predictedTargetSeconds: finishSeconds - 120,
    topLeakLabel: "",
    ...overrides,
  };
}

describe("isPlausibleReport", () => {
  it("accepts a realistic race", () => {
    expect(isPlausibleReport(report("a", "2026-01-01", 5000))).toBe(true);
  });

  it("rejects splits faster than the plausibility floor", () => {
    const fake = report("b", "2026-01-02", 4800, {}, [
      "4:20", "1:08", "5:20", "5:30", "4:50", "3:40", "5:10", "0:07",
    ]);

    expect(isPlausibleReport(fake)).toBe(false);
  });
});

describe("distinctRaces", () => {
  it("drops duplicate saves and implausible reports, oldest first", () => {
    const races = distinctRaces([
      report("late", "2026-03-01", 5000),
      report("early", "2026-01-01", 5000),
      report("fake", "2026-02-01", 4000, {}, ["0:30", ...baseSplits.slice(1)]),
    ]);

    expect(races.map((race) => race.id)).toEqual(["early"]);
  });
});

describe("logbookEntries", () => {
  it("folds duplicate saves, flags impossible splits and links the previous race", () => {
    const entries = logbookEntries([
      report("first", "2026-01-01", 5400, {}, ["4:30", "5:10", "5:40", "5:40", "5:00", "3:50", "5:20", "6:40"]),
      report("fake", "2026-01-15", 4000, {}, ["0:30", ...baseSplits.slice(1)]),
      report("second", "2026-02-01", 5300),
      report("second-copy", "2026-02-02", 5300),
    ]);

    expect(entries.map((entry) => entry.report.id)).toEqual(["second", "fake", "first"]);

    const second = entries[0];
    expect(second.copies).toBe(2);
    expect(second.duplicateIds).toEqual(["second-copy"]);
    expect(second.previous?.id).toBe("first");
    expect(second.isPb).toBe(true);

    expect(entries[1].plausible).toBe(false);
    expect(entries[2].isFirst).toBe(true);
  });
});

describe("compareReports", () => {
  it("lines up splits and reports the finish difference", () => {
    const a = report("a", "2026-01-01", 5100);
    const b = report("b", "2026-02-01", 5040, {}, [
      "4:10", "5:00", "5:20", "5:30", "4:50", "3:40", "5:10", "6:20",
    ]);
    const result = compareReports(a, b)!;

    expect(result.totalDeltaSeconds).toBe(-60);
    expect(result.deltas.find((delta) => delta.key === "ski")?.deltaSeconds).toBe(-10);
    expect(result.identical).toBe(false);
  });

  it("refuses to line up different formats", () => {
    const a = report("a", "2026-01-01", 5100);
    const b = report("b", "2026-02-01", 5040, { raceFormat: "tryka800" });

    expect(compareReports(a, b)).toBeNull();
  });
});

describe("records", () => {
  const history = [
    report("r1", "2026-01-01", 5400, {}, ["4:30", "5:10", "5:40", "5:40", "5:00", "3:50", "5:20", "6:40"]),
    report("r2", "2026-02-01", 5300, {}, ["4:25", "5:05", "5:30", "5:35", "4:55", "3:35", "5:15", "6:30"]),
    report("r3", "2026-03-01", 5350, {}, ["4:20", "5:20", "5:45", "5:45", "5:05", "3:45", "5:25", "6:45"]),
  ];

  it("steps the staircase only on new personal bests", () => {
    const points = finishStaircase(history);

    expect(points.map((point) => point.isPb)).toEqual([true, true, false]);
    expect(points.at(-1)?.bestSoFar).toBe(5300);
  });

  it("puts distinct races on the podium, fastest first", () => {
    expect(racePodium(history).map((race) => race.id)).toEqual(["r2", "r3", "r1"]);
  });

  it("tracks each station's best and flags records set by the latest race", () => {
    const records = stationRecords(history, "competitive");
    const ski = records.find((record) => record.key === "ski")!;
    const farmers = records.find((record) => record.key === "farmers")!;

    expect(ski.bestSeconds).toBe(260);
    expect(ski.isNew).toBe(true);
    expect(farmers.bestReport.id).toBe("r2");
    expect(farmers.isNew).toBe(false);
    expect(ski.attempts).toHaveLength(3);
  });
});
