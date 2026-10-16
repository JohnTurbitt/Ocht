import { describe, expect, it } from "vitest";
import {
  buildPacingScenarios,
  describeBenchmarkProfile,
  pacingTargetRange,
  type PacingScenario,
} from "./pacingPredictor";
import { TYPICAL_ROXZONE_RATIO, parseTime } from "./analysis";

const ofType = (scenario: PacingScenario, type: string) =>
  scenario.segments.filter((segment) => segment.type === type);
const sum = (segments: { seconds: number }[]) =>
  segments.reduce((total, segment) => total + segment.seconds, 0);

describe("buildPacingScenarios", () => {
  it("all three scenarios sum to exactly the target time, for every format", () => {
    const targets = [parseTime("1:05:00"), parseTime("1:15:00"), parseTime("1:45:00")];
    const formats = ["hyrox", "tryka800", "tryka500"] as const;

    for (const targetSeconds of targets) {
      for (const raceFormat of formats) {
        for (const scenario of buildPacingScenarios({ targetSeconds, raceFormat })) {
          expect(Math.round(sum(scenario.segments))).toBe(targetSeconds);
        }
      }
    }
  });

  it("returns balanced, run-focused, and station-focused scenarios in that order", () => {
    const scenarios = buildPacingScenarios({ targetSeconds: parseTime("1:15:00"), raceFormat: "hyrox" });

    expect(scenarios.map((s) => s.id)).toEqual(["balanced", "run-focused", "station-focused"]);
  });

  it("sets aside the typical roxzone share of the target for transitions", () => {
    const [balanced] = buildPacingScenarios({ targetSeconds: parseTime("1:15:00"), raceFormat: "hyrox" });
    const roxzone = ofType(balanced, "roxzone");

    expect(roxzone).toHaveLength(1);
    expect(roxzone[0].seconds).toBeCloseTo(4500 * TYPICAL_ROXZONE_RATIO);
  });

  it("plans a mild fade, so later runs are slower than early ones", () => {
    const [balanced] = buildPacingScenarios({ targetSeconds: parseTime("1:15:00"), raceFormat: "hyrox" });
    const runs = ofType(balanced, "run").map((segment) => segment.seconds);

    expect(runs[7]).toBeGreaterThan(runs[0]);
    expect(runs[7] / runs[0]).toBeLessThan(1.07);
  });

  it("run-focused has faster runs and station-focused has faster stations than balanced", () => {
    const [balanced, runFocused, stationFocused] = buildPacingScenarios({
      targetSeconds: parseTime("1:15:00"),
      raceFormat: "hyrox",
    });

    expect(sum(ofType(runFocused, "run"))).toBeLessThan(sum(ofType(balanced, "run")));
    expect(sum(ofType(stationFocused, "station"))).toBeLessThan(sum(ofType(balanced, "station")));
  });

  it("a faster target never makes any station slower", () => {
    const slow = buildPacingScenarios({ targetSeconds: parseTime("1:25:00"), raceFormat: "hyrox" })[0];
    const fast = buildPacingScenarios({ targetSeconds: parseTime("1:05:00"), raceFormat: "hyrox" })[0];
    const slowStations = ofType(slow, "station");
    const fastStations = ofType(fast, "station");

    fastStations.forEach((station, index) => {
      expect(station.seconds).toBeLessThan(slowStations[index].seconds);
    });
  });

  it("segments are in race order: run, station pairs, then the roxzone total", () => {
    const [balanced] = buildPacingScenarios({ targetSeconds: parseTime("1:15:00"), raceFormat: "hyrox" });
    const types = balanced.segments.map((s) => s.type);

    expect(types).toEqual([
      ...Array.from({ length: 8 }, () => ["run", "station"]).flat(),
      "roxzone",
    ]);
    expect(balanced.segments[0].label).toBe("Run 1");
    expect(balanced.segments[1].label).toBe("SkiErg");
  });

  it("throws for raceFormat \"custom\" instead of silently returning a broken total", () => {
    expect(() =>
      buildPacingScenarios({
        targetSeconds: parseTime("1:15:00"),
        raceFormat: "custom" as never,
      }),
    ).toThrow();
  });
});

describe("pacingTargetRange", () => {
  it("brackets realistic HYROX finishes and rejects typos", () => {
    const { minSeconds, maxSeconds } = pacingTargetRange("hyrox");

    expect(minSeconds).toBeGreaterThan(parseTime("0:45:00"));
    expect(minSeconds).toBeLessThan(parseTime("1:00:00"));
    expect(maxSeconds).toBeGreaterThan(parseTime("3:00:00"));
    expect(maxSeconds).toBeLessThan(parseTime("4:00:00"));
  });

  it("is shorter for the shorter TRYKA formats", () => {
    expect(pacingTargetRange("tryka500").minSeconds).toBeLessThan(pacingTargetRange("hyrox").minSeconds);
  });
});

describe("describeBenchmarkProfile", () => {
  it("names the level a target sits nearest", () => {
    expect(describeBenchmarkProfile(parseTime("0:58:00"), "hyrox")).toMatch(/Elite/);
    expect(describeBenchmarkProfile(parseTime("1:16:00"), "hyrox")).toMatch(/nearer Competitive/);
    expect(describeBenchmarkProfile(parseTime("2:00:00"), "hyrox")).toMatch(/Starter/);
  });
});
