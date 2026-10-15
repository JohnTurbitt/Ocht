import { describe, expect, it } from "vitest";
import { buildAnalysis, formatTime, stations, type StationKey } from "./analysis";
import { BENCHMARK_SCORE, assessTarget, calculateRaceReadiness } from "./readiness";

// Competitive benchmarks: 4:40/km runs and each station's competitive time.
const benchmarkRuns = Array.from({ length: 8 }, () => "4:40");
const benchmarkStations = Object.fromEntries(
  stations.map((station) => [station.key, formatTime(station.benchmarkSec.competitive)]),
) as Record<StationKey, string>;

function analysisFor({
  runs = benchmarkRuns,
  stationSplits = benchmarkStations,
  target = "1:20:00",
  officialFinish = "",
}: {
  runs?: string[];
  stationSplits?: Record<StationKey, string>;
  target?: string;
  officialFinish?: string;
} = {}) {
  return buildAnalysis(
    "",
    target,
    "competitive",
    runs,
    stationSplits,
    stations,
    "hyrox",
    officialFinish,
  );
}

function axis(analysis: ReturnType<typeof analysisFor>, key: string) {
  return calculateRaceReadiness(analysis).axes.find((item) => item.key === key);
}

describe("calculateRaceReadiness", () => {
  it("scores a race run exactly at the level benchmark as on par", () => {
    const analysis = analysisFor();

    expect(axis(analysis, "engine")?.score).toBe(BENCHMARK_SCORE);
    expect(axis(analysis, "stations")?.score).toBe(BENCHMARK_SCORE);
  });

  it("scores faster than benchmark above par and slower below it", () => {
    const fast = analysisFor({ runs: Array.from({ length: 8 }, () => "4:20") });
    const slow = analysisFor({ runs: Array.from({ length: 8 }, () => "5:10") });

    expect(axis(fast, "engine")!.score).toBeGreaterThan(BENCHMARK_SCORE);
    expect(axis(slow, "engine")!.score).toBeLessThan(BENCHMARK_SCORE);
  });

  it("is not changed by the target time", () => {
    const soft = calculateRaceReadiness(analysisFor({ target: "1:40:00" }));
    const hard = calculateRaceReadiness(analysisFor({ target: "1:05:00" }));

    expect(soft.overall).toBe(hard.overall);
    expect(soft.axes).toEqual(hard.axes);
  });

  it("penalises a second-half fade", () => {
    const even = analysisFor();
    const fading = analysisFor({
      runs: ["4:40", "4:40", "4:40", "4:40", "5:10", "5:10", "5:10", "5:10"],
    });

    expect(axis(fading, "durability")!.score).toBeLessThan(axis(even, "durability")!.score);
  });

  it("only adds a Roxzone axis when an official finish is entered", () => {
    expect(axis(analysisFor(), "roxzone")).toBeUndefined();
    expect(axis(analysisFor({ officialFinish: "1:25:00" }), "roxzone")).toBeDefined();
  });

  it("keeps every score within 0-100 and averages the axes", () => {
    const readiness = calculateRaceReadiness(
      analysisFor({ runs: Array.from({ length: 8 }, () => "9:00") }),
    );

    for (const item of readiness.axes) {
      expect(item.score).toBeGreaterThanOrEqual(0);
      expect(item.score).toBeLessThanOrEqual(100);
    }

    const mean =
      readiness.axes.reduce((total, item) => total + item.score, 0) / readiness.axes.length;
    expect(readiness.overall).toBe(Math.round(mean));
  });
});

describe("assessTarget", () => {
  it("reports no target when none is entered", () => {
    const result = assessTarget(analysisFor({ target: "" }));

    expect(result.hasTarget).toBe(false);
    expect(result.verdict).toBe("No target set");
  });

  it("reports on target when the race already beats it", () => {
    const result = assessTarget(analysisFor({ target: "2:00:00" }));

    expect(result.onTarget).toBe(true);
    expect(result.gapSeconds).toBe(0);
  });

  it("splits the gap into what the top leaks cover and what is left", () => {
    const result = assessTarget(
      analysisFor({ runs: Array.from({ length: 8 }, () => "5:30"), target: "1:10:00" }),
    );

    expect(result.gapSeconds).toBeGreaterThan(0);
    expect(result.reachableSeconds + result.remainingSeconds).toBe(result.gapSeconds);
    expect(result.coverage).toBeGreaterThanOrEqual(0);
    expect(result.coverage).toBeLessThanOrEqual(1);
  });
});
