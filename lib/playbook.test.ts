import { describe, expect, it } from "vitest";
import { buildAnalysis, stations } from "./analysis";
import {
  buildPaceDecay,
  buildPlaybook,
  buildSplitPlan,
  buildStationIndex,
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

    // Each split rounds independently, so allow a second per split.
    expect(Math.abs(plan.planFinishSeconds - analysis.predictedTargetSeconds)).toBeLessThanOrEqual(
      plan.splits.length,
    );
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
