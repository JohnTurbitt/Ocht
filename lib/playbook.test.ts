import { describe, expect, it } from "vitest";
import { buildAnalysis, stations } from "./analysis";
import {
  buildPaceDecay,
  buildPlaybook,
  buildSplitPlan,
  buildStationHangover,
  buildStationIndex,
  buildTimeBudget,
} from "./playbook";
import { sampleReportPreset } from "./reportPresets";

function analysisFor(runs: string[] = sampleReportPreset.runs) {
  return buildAnalysis(
    sampleReportPreset.goal,
    sampleReportPreset.targetTime,
    sampleReportPreset.level,
    runs,
    sampleReportPreset.stationSplits,
    stations,
    sampleReportPreset.raceFormat,
  );
}

describe("buildPaceDecay", () => {
  it("measures a positive slope and finds where a fade starts", () => {
    const decay = buildPaceDecay(analysisFor())!;

    // Sample runs drift from 4:55 to 5:36.
    expect(decay.slopeSecondsPerRun).toBeGreaterThan(4);
    expect(decay.fadeStartIndex).not.toBeNull();
    expect(decay.benchmark).toBe(280);
  });

  it("reports no fade for even pacing", () => {
    const decay = buildPaceDecay(analysisFor(Array.from({ length: 8 }, () => "5:00")))!;

    expect(decay.slopeSecondsPerRun).toBe(0);
    expect(decay.fadeStartIndex).toBeNull();
  });
});

describe("buildStationIndex", () => {
  it("ranks stations from best to worst against benchmark", () => {
    const index = buildStationIndex(analysisFor());

    expect(index.length).toBe(8);
    for (let i = 1; i < index.length; i++) {
      expect(index[i].deltaRatio).toBeGreaterThanOrEqual(index[i - 1].deltaRatio);
    }
  });
});

describe("buildSplitPlan", () => {
  it("lands on the report's realistic next finish", () => {
    const analysis = analysisFor();
    const plan = buildSplitPlan(analysis)!;

    // Exact, so the plan's "on this race" saving matches the cockpit's gain.
    expect(plan.planFinishSeconds).toBe(analysis.predictedTargetSeconds);
    expect(plan.splits.at(-1)!.checkpointSeconds).toBe(plan.planFinishSeconds);
  });

  it("never plans a split slower than the race", () => {
    const plan = buildSplitPlan(analysisFor())!;

    for (const split of plan.splits) {
      expect(split.planSeconds).toBeLessThanOrEqual(split.actualSeconds);
    }
  });
});

describe("buildPlaybook", () => {
  it("ties early weeks to the top leaks and ends with a rehearsal week", () => {
    const analysis = analysisFor();
    const weeks = buildPlaybook(analysis, buildSplitPlan(analysis));

    expect(weeks[0].focus).toBe(analysis.topLeaks[0].label);
    expect(weeks[0].sessions[0].leakLabel).toBe(analysis.topLeaks[0].label);
    expect(weeks.at(-1)!.focus).toBe("Rehearse and sharpen");
    expect(weeks.at(-1)!.sessions.some((session) => session.kind === "Simulation")).toBe(true);
  });
});

describe("buildTimeBudget", () => {
  it("splits the chip time into running, stations and Roxzone", () => {
    const analysis = buildAnalysis("Budget", "", "competitive", sampleReportPreset.runs, sampleReportPreset.stationSplits, stations, "hyrox", "1:35:00");
    const budget = buildTimeBudget(analysis)!;

    expect(budget.runSeconds).toBe(analysis.totalRunSeconds);
    expect(budget.stationSeconds).toBe(analysis.totalStationSeconds);
    expect(budget.roxzoneSeconds).toBe(5700 - analysis.finishSeconds);
    expect(budget.roxzoneEstimated).toBe(false);
    expect(budget.runSeconds + budget.stationSeconds + budget.roxzoneSeconds).toBe(budget.totalSeconds);
  });

  it("marks Roxzone as estimated without an official finish", () => {
    expect(buildTimeBudget(analysisFor())!.roxzoneEstimated).toBe(true);
  });
});

describe("buildStationHangover", () => {
  it("measures the run after each station against the race's own trend", () => {
    // Steady 5:00 runs, except the one after sled push (run 3) is 20s slow.
    const runs = ["5:00", "5:00", "5:20", "5:00", "5:00", "5:00", "5:00", "5:00"];
    const analysis = buildAnalysis("Hangover", "", "competitive", runs, sampleReportPreset.stationSplits, stations, "hyrox");
    const hangover = buildStationHangover(analysis);
    const worst = [...hangover].sort((a, b) => b.deltaSeconds - a.deltaSeconds)[0];

    expect(hangover).toHaveLength(7);
    expect(worst.label).toBe("Sled push");
    expect(worst.deltaSeconds).toBeGreaterThan(15);
  });

  it("needs at least four runs to fit a trend", () => {
    const analysis = buildAnalysis("Short", "", "competitive", ["5:00", "5:10", "", "", "", "", "", ""], sampleReportPreset.stationSplits, stations, "hyrox");
    expect(buildStationHangover(analysis)).toEqual([]);
  });
});
