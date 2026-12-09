import { describe, expect, it } from "vitest";
import { buildAnalysis, initialRuns, initialStations } from "./analysis";
import { createCustomStation } from "./raceFormats";
import { toPersistableRaceReport, toSavedReport } from "./reportPersistence";

describe("report persistence mapping", () => {
  it("maps a generated report into the database shape", () => {
    const analysis = buildAnalysis(
      "Sub 1:25",
      "1:25:00",
      "competitive",
      initialRuns,
      initialStations,
    );

    const report = toPersistableRaceReport({
      raceFormat: "hyrox",
      goal: "Sub 1:25",
      targetTime: "1:25:00",
      level: "competitive",
      runs: initialRuns,
      stationDefinitions: analysis.stationDefinitions,
      stationSplits: initialStations,
      analysis,
    });

    expect(report.athleteLevel).toBe("COMPETITIVE");
    expect(report.raceFormat).toBe("hyrox");
    expect(report.runSplits).toEqual(initialRuns);
    expect(report.stationSplits.wallBalls).toBe(initialStations.wallBalls);
    expect(report.finishSeconds).toBe(analysis.finishSeconds);
    expect(report.analysisSnapshot.topLeaks).toEqual(analysis.topLeaks);
  });

  it("maps a persisted report back into the saved-report view shape", () => {
    const savedReport = toSavedReport({
      id: "report_1",
      createdAt: new Date("2026-04-28T12:00:00.000Z"),
      goal: "Podium attempt",
      targetTime: "1:18:00",
      athleteLevel: "ELITE",
      runSplits: initialRuns,
      stationSplits: initialStations,
      finishSeconds: 5000,
      predictedTargetSeconds: 4800,
      topLeakLabel: "Wall balls",
      analysisSnapshot: buildAnalysis(
        "Podium attempt",
        "1:18:00",
        "elite",
        initialRuns,
        initialStations,
      ),
    });

    expect(savedReport.level).toBe("elite");
    expect(savedReport.createdAt).toBe("2026-04-28T12:00:00.000Z");
    expect(savedReport.runs).toEqual(initialRuns);
    expect(savedReport.raceFormat).toBe("hyrox");
  });

  it("keeps a custom race custom when it comes back from the database", () => {
    const stationDefinitions = [createCustomStation("custom-row", "Row 2k"), createCustomStation("custom-carry", "Carry")];
    const runs = ["5:00", "5:10", "5:20"];
    const stationSplits = { "custom-row": "8:00", "custom-carry": "2:00" };
    const analysis = buildAnalysis("Custom", "", "competitive", runs, stationSplits, stationDefinitions, "custom");

    const saved = toSavedReport({
      id: "custom_1",
      createdAt: "2026-05-01T10:00:00.000Z",
      goal: "Custom",
      targetTime: "",
      athleteLevel: "COMPETITIVE",
      runSplits: runs,
      stationSplits,
      finishSeconds: analysis.finishSeconds,
      predictedTargetSeconds: analysis.predictedTargetSeconds,
      topLeakLabel: "",
      analysisSnapshot: analysis,
    });

    expect(saved.raceFormat).toBe("custom");
    expect(saved.stationDefinitions?.map((station) => station.label)).toEqual(["Row 2k", "Carry"]);
    expect(analysis.finishSeconds).toBe(930 + 600);
  });

  it("keeps the official finish through a save and reload", () => {
    const analysis = buildAnalysis("Chip", "1:20:00", "competitive", initialRuns, initialStations, undefined, "hyrox", "1:31:00");
    const persisted = toPersistableRaceReport({
      raceFormat: "hyrox",
      goal: "Chip",
      targetTime: "1:20:00",
      level: "competitive",
      runs: initialRuns,
      stationDefinitions: analysis.stationDefinitions,
      stationSplits: initialStations,
      officialFinishTime: "1:31:00",
      analysis,
    });
    const saved = toSavedReport({ ...persisted, id: "chip_1", createdAt: "2026-05-01T10:00:00.000Z" });

    expect(persisted.officialFinishTime).toBe("1:31:00");
    expect(saved.officialFinishTime).toBe("1:31:00");
  });
});

