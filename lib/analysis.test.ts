import { describe, expect, it } from "vitest";
import { getRaceFormatStations } from "./raceFormats";
import {
  StationKey,
  TEAM_STATION_FACTOR,
  TYPICAL_ROXZONE_RATIO,
  buildAnalysis,
  formatTime,
  initialStations,
  parseTime,
  stations,
} from "./analysis";

const steadyRuns = Array.from({ length: 8 }, () => "5:00");

const stationSplits: Record<StationKey, string> = {
  ...initialStations,
  wallBalls: "8:00",
  sledPull: "7:00",
};

describe("time helpers", () => {
  it("parses hours, minutes and seconds", () => {
    expect(parseTime("1:25:00")).toBe(5100);
  });

  it("parses minutes and seconds", () => {
    expect(parseTime("5:30")).toBe(330);
  });

  // Saved reports and partial live sessions can be missing a split; a missing
  // value is an unknown split (0), not a crash when the report is opened.
  it("treats a missing split as 0 instead of throwing", () => {
    expect(parseTime(undefined)).toBe(0);
    expect(parseTime("")).toBe(0);
  });

  it("formats seconds into race time", () => {
    expect(formatTime(5100)).toBe("1:25:00");
  });
});

describe("buildAnalysis", () => {
  // Pinned to an official finish equal to the splits' sum so the plan maths
  // below is measured on a known chip time (see "target vs chip time").
  it("calculates target gap from the official finish", () => {
    const analysis = buildAnalysis(
      "Sub 1:25",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
      undefined,
      "hyrox",
      "1:25:05",
    );

    expect(analysis.finishSeconds).toBe(5105);
    expect(analysis.targetGapSeconds).toBe(5);
    expect(analysis.requiredGainSeconds).toBe(5);
    expect(analysis.requiredGainPerRunSeconds).toBe(0.625);
  });

  it("builds target math for an aggressive target", () => {
    const analysis = buildAnalysis(
      "Find three minutes",
      "1:22:05",
      "competitive",
      steadyRuns,
      stationSplits,
      undefined,
      "hyrox",
      "1:25:05",
    );

    expect(analysis.requiredGainSeconds).toBe(180);
    expect(analysis.targetDifficulty).toBe("aggressive");
    expect(analysis.targetPlanSummary).toContain("find 3:00 total");
    expect(analysis.targetRunAverageSeconds).toBeLessThan(
      analysis.averageRunSeconds,
    );
    expect(analysis.targetStationAverageSeconds).toBeLessThan(
      analysis.totalStationSeconds / analysis.stationResults.length,
    );
  });

  it("calculates second-half run fade per kilometre", () => {
    const analysis = buildAnalysis(
      "Even pacing",
      "1:25:00",
      "competitive",
      ["5:00", "5:00", "5:00", "5:00", "5:20", "5:20", "5:20", "5:20"],
      initialStations,
    );

    expect(analysis.runFadeSeconds).toBe(20);
  });

  it("ranks the highest scoring time leak first", () => {
    const analysis = buildAnalysis(
      "Fix the worst station",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    // With real sled benchmarks the fixture's 7:00 sled pull, not its 8:00
    // wall balls, is the biggest recoverable leak.
    expect(analysis.topLeaks[0].id).toBe("sledPull");
    expect(analysis.topLeaks[0].recoverableSeconds).toBe(93);
    expect(analysis.topLeaks[0].score).toBeGreaterThanOrEqual(analysis.topLeaks[1].score);
  });

  it("builds ordered race segments for visual reports", () => {
    const analysis = buildAnalysis(
      "Visual report",
      "1:22:05",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    expect(analysis.raceSegments).toHaveLength(16);
    expect(analysis.raceSegments[0]).toMatchObject({
      id: "run-1",
      label: "Run 1",
      type: "run",
    });
    expect(analysis.raceSegments[1]).toMatchObject({
      id: "station-ski",
      label: "SkiErg",
      type: "station",
    });
    expect(
      analysis.raceSegments.reduce(
        (total, segment) => total + segment.actualSeconds,
        0,
      ),
    ).toBe(analysis.finishSeconds);
  });

  it("changes station benchmarks when athlete level changes", () => {
    const starter = buildAnalysis(
      "Starter benchmark",
      "1:25:00",
      "starter",
      steadyRuns,
      initialStations,
    );
    const elite = buildAnalysis(
      "Elite benchmark",
      "1:25:00",
      "elite",
      steadyRuns,
      initialStations,
    );

    const starterWallBalls = starter.stationResults.find(
      (station) => station.key === "wallBalls",
    );
    const eliteWallBalls = elite.stationResults.find(
      (station) => station.key === "wallBalls",
    );

    expect(starterWallBalls?.benchmark).toBe(435);
    expect(eliteWallBalls?.benchmark).toBe(300);
    expect(starterWallBalls?.gap).toBe(0);
    expect(eliteWallBalls?.gap).toBe(110);
    expect(elite.levelLabel).toBe("Elite");
    expect(elite.stationBenchmarkSummary).toContain("Elite benchmarks");
  });

  it("caps recoverable time at twelve percent of projected finish", () => {
    const slowStations: Record<StationKey, string> = {
      ski: "20:00",
      sledPush: "20:00",
      sledPull: "20:00",
      burpees: "20:00",
      row: "20:00",
      farmers: "20:00",
      lunges: "20:00",
      wallBalls: "20:00",
    };

    const analysis = buildAnalysis(
      "Huge improvement target",
      "1:25:00",
      "elite",
      steadyRuns,
      slowStations,
    );

    expect(analysis.recoverableSeconds).toBe(
      Math.round(analysis.finishSeconds * 0.12),
    );
  });

  it("builds a four-week plan from the ranked leaks", () => {
    const analysis = buildAnalysis(
      "Fix the worst station",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    expect(analysis.trainingPlan).toHaveLength(4);
    expect(analysis.trainingPlan[0].focus).toContain("Sled pull");
    expect(analysis.trainingPlan[0].sessions[0]).toBe(
      analysis.topLeaks[0].recommendation,
    );
    expect(analysis.trainingPlan[3].target).toContain(
      formatTime(analysis.predictedTargetSeconds),
    );
  });
});

describe("roxzone (transition time)", () => {
  it("isolates roxzone from an official finish time", () => {
    const analysis = buildAnalysis(
      "Find the dead time",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
      undefined,
      "hyrox",
      "1:30:00",
    );

    expect(analysis.finishSeconds).toBe(5105);
    expect(analysis.officialFinishSeconds).toBe(5400);
    expect(analysis.hasRoxzone).toBe(true);
    expect(analysis.roxzoneSeconds).toBe(295);
    expect(analysis.roxzonePercent).toBeCloseTo(295 / 5400, 4);
    expect(analysis.roxzonePerTransitionSeconds).toBeCloseTo(295 / 8, 3);
  });

  it("reports no roxzone without an official finish time", () => {
    const analysis = buildAnalysis(
      "No chip time",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    expect(analysis.hasRoxzone).toBe(false);
    expect(analysis.roxzoneSeconds).toBe(0);
    expect(analysis.roxzonePercent).toBe(0);
  });

  it("ignores an official finish at or under the moving time", () => {
    const analysis = buildAnalysis(
      "Bad chip time",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
      undefined,
      "hyrox",
      "1:20:00",
    );

    expect(analysis.officialFinishSeconds).toBe(4800);
    expect(analysis.hasRoxzone).toBe(false);
    expect(analysis.roxzoneSeconds).toBe(0);
  });
});

describe("athlete archetype", () => {
  it("classifies Fionn mac Cumhaill when stations leak more than the runs", () => {
    const analysis = buildAnalysis(
      "Strong engine",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    expect(analysis.archetype.id).toBe("fionn");
    expect(analysis.archetype.scores.durability).toBeGreaterThanOrEqual(55);
  });

  it("classifies Setanta on wild, inconsistent pacing", () => {
    const fadingRuns = [
      "5:00",
      "5:00",
      "5:00",
      "5:00",
      "6:30",
      "6:30",
      "6:30",
      "6:30",
    ];
    const analysis = buildAnalysis(
      "Late-race fade",
      "1:25:00",
      "competitive",
      fadingRuns,
      stationSplits,
    );

    expect(analysis.archetype.id).toBe("setanta");
    expect(analysis.archetype.scores.durability).toBeLessThan(55);
  });

  it("classifies The Morrígan when transitions dominate", () => {
    const analysis = buildAnalysis(
      "Slow transitions",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
      undefined,
      "hyrox",
      "1:32:30",
    );

    expect(analysis.hasRoxzone).toBe(true);
    expect(analysis.archetype.id).toBe("morrigan");
  });

  it("keeps every archetype score within 0-100", () => {
    const analysis = buildAnalysis(
      "Score bounds",
      "1:25:00",
      "competitive",
      steadyRuns,
      stationSplits,
    );

    (["engine", "strength", "durability", "consistency"] as const).forEach(
      (key) => {
        expect(analysis.archetype.scores[key]).toBeGreaterThanOrEqual(0);
        expect(analysis.archetype.scores[key]).toBeLessThanOrEqual(100);
      },
    );
  });

  it("does not floor the run engine score to 0 for an ordinary fast-start fade", () => {
    // A hot opening km settling into a steady pace is normal pacing, not a
    // "zero engine" — regression test for the engine score's volatility/fade
    // coefficients being harsh enough to clamp an everyday fade to 0.
    const fastStartRuns = [
      "2:19",
      "3:00",
      "3:00",
      "3:12",
      "3:12",
      "3:17",
      "3:27",
    ];
    const analysis = buildAnalysis(
      "Sub 1:25",
      "1:25:00",
      "competitive",
      fastStartRuns,
      stationSplits,
    );

    expect(analysis.archetype.scores.engine).toBeGreaterThan(0);
  });

  it("does not classify a comparative archetype from near-floor placeholder splits, and marks confidence low", () => {
    const nearFloorRuns = Array.from({ length: 8 }, () => "0:15");
    const nearFloorStations: Record<StationKey, string> = {
      ski: "0:15",
      sledPush: "0:15",
      sledPull: "0:15",
      burpees: "0:15",
      row: "0:15",
      farmers: "0:15",
      lunges: "0:15",
      wallBalls: "0:15",
    };
    const analysis = buildAnalysis(
      "Test data",
      "1:00:00",
      "competitive",
      nearFloorRuns,
      nearFloorStations,
    );

    expect(analysis.archetype.id).not.toBe("fionn");
    expect(analysis.archetype.id).not.toBe("dagda");
    expect(analysis.archetype.confidence).toBe("low");
  });

  it("does not classify a comparative archetype when the leak margin is under the minimum threshold", () => {
    const runs = [
      "4:40",
      "4:40",
      "4:40",
      "4:40",
      "4:40",
      "4:40",
      "4:40",
      "4:55",
    ];
    // Every station on its Competitive benchmark, SkiErg 25s over.
    const marginStationSplits: Record<StationKey, string> = {
      ski: "4:50",
      sledPush: "2:48",
      sledPull: "4:25",
      burpees: "4:46",
      row: "4:40",
      farmers: "1:57",
      lunges: "4:38",
      wallBalls: "6:08",
    };
    const analysis = buildAnalysis(
      "Thin margin",
      "1:20:00",
      "competitive",
      runs,
      marginStationSplits,
    );

    expect(analysis.archetype.id).not.toBe("fionn");
    expect(analysis.archetype.id).not.toBe("dagda");
  });
});

describe("calculation audit fixes", () => {
  const fastStations: Record<StationKey, string> = {
    ski: "4:00",
    sledPush: "4:00",
    sledPull: "4:00",
    burpees: "4:00",
    row: "4:00",
    farmers: "1:30",
    lunges: "4:00",
    wallBalls: "5:00",
  };

  it("ignores a blank run instead of reading it as a fade or a pacing swing", () => {
    const runs = ["", ...Array.from({ length: 7 }, () => "5:00")];
    const analysis = buildAnalysis("Partial", "1:25:00", "competitive", runs, initialStations);

    expect(analysis.firstHalfRunAvg).toBe(300);
    expect(analysis.secondHalfRunAvg).toBe(300);
    expect(analysis.runFadeSeconds).toBe(0);
    expect(analysis.runVolatilitySeconds).toBe(0);
    expect(analysis.archetype.id).not.toBe("cu-chulainn");
    expect(analysis.archetype.id).not.toBe("setanta");
  });

  it("splits a six-run custom race into halves of three", () => {
    const runs = ["5:00", "5:00", "5:00", "5:30", "5:30", "5:30"];
    const analysis = buildAnalysis("Custom", "", "competitive", runs, {}, [], "custom");

    expect(analysis.firstHalfRunAvg).toBe(300);
    expect(analysis.secondHalfRunAvg).toBe(330);
    expect(analysis.runFadeSeconds).toBe(30);
  });

  it("only claims gain that the leaks actually add up to", () => {
    const analysis = buildAnalysis("Clean race", "1:25:00", "competitive", steadyRuns, fastStations);
    const leakTotal = analysis.topLeaks.reduce((total, leak) => total + leak.recoverableSeconds, 0);

    expect(analysis.recoverableSeconds).toBe(leakTotal);
    expect(analysis.predictedTargetSeconds).toBe(analysis.finishSeconds - leakTotal);
  });

  it("shapes station targets in the race flow by each station's length", () => {
    // Every station sits on its Competitive benchmark except SkiErg, 60s over.
    // Wall balls is the longest station but proportionate, so it isn't a leak.
    const atBenchmark: Record<StationKey, string> = {
      ski: "5:25",
      sledPush: "2:48",
      sledPull: "4:25",
      burpees: "4:46",
      row: "4:40",
      farmers: "1:57",
      lunges: "4:38",
      wallBalls: "6:08",
    };
    const analysis = buildAnalysis("Flow", "", "competitive", steadyRuns, atBenchmark);
    const segment = (id: string) => analysis.raceSegments.find((item) => item.id === id);

    expect(segment("station-wallBalls")).toMatchObject({ leakSeconds: 0, status: "strong" });
    expect(segment("station-farmers")?.status).toBe("strong");
    expect(segment("station-ski")?.status).toBe("leak");
    expect(segment("station-wallBalls")!.targetSeconds).toBeGreaterThan(segment("station-farmers")!.targetSeconds);

    // Targets still add up to the plan the race replay compares against.
    const stationTargets = analysis.raceSegments
      .filter((item) => item.type === "station")
      .reduce((total, item) => total + item.targetSeconds, 0);
    expect(stationTargets).toBeCloseTo(analysis.targetStationAverageSeconds * 8, 6);
  });
});

describe("target vs chip time", () => {
  it("compares the target with the official finish when there is one", () => {
    const analysis = buildAnalysis("Chip", "1:20:00", "competitive", steadyRuns, stationSplits, undefined, "hyrox", "1:31:00");

    expect(analysis.targetBasis).toBe("official");
    expect(analysis.chipFinishSeconds).toBe(5460);
    expect(analysis.targetGapSeconds).toBe(5460 - 4800);
    expect(analysis.requiredGainPercent).toBeCloseTo(660 / 5460, 6);
  });

  it("estimates chip time from typical Roxzone when no official finish is entered", () => {
    const analysis = buildAnalysis("Estimate", "1:20:00", "competitive", steadyRuns, stationSplits);
    const estimate = Math.round(analysis.finishSeconds / (1 - TYPICAL_ROXZONE_RATIO));

    expect(analysis.targetBasis).toBe("estimated");
    expect(analysis.chipFinishSeconds).toBe(estimate);
    expect(analysis.targetGapSeconds).toBe(estimate - 4800);
  });

  it("keeps moving time for custom races, which have no Roxzone", () => {
    const analysis = buildAnalysis("Custom", "25:00", "competitive", ["5:00", "5:00", "5:00"], {}, [], "custom");

    expect(analysis.targetBasis).toBe("moving");
    expect(analysis.chipFinishSeconds).toBe(900);
    expect(analysis.targetGapSeconds).toBe(0);
  });
});

describe("benchmark calibration (2025/26 Open Men results)", () => {
  const bench = (key: string) => stations.find((station) => station.key === key)!.benchmarkSec;

  it("puts Elite at the top 10% and Starter at the typical finisher", () => {
    expect(bench("sledPush")).toEqual({ starter: 190, competitive: 168, elite: 145 });
    expect(bench("farmers")).toEqual({ starter: 133, competitive: 117, elite: 101 });
    expect(bench("wallBalls")).toEqual({ starter: 435, competitive: 368, elite: 300 });
  });

  it("orders every station Starter > Competitive > Elite", () => {
    for (const station of stations) {
      expect(station.benchmarkSec.starter).toBeGreaterThan(station.benchmarkSec.competitive);
      expect(station.benchmarkSec.competitive).toBeGreaterThan(station.benchmarkSec.elite);
    }
  });
});

describe("TRYKA stations", () => {
  it("take benchmark and coaching from the matching exercise, keeping saved keys", () => {
    const tryka = getRaceFormatStations("tryka800");
    const farmersSlot = tryka.find((station) => station.label.startsWith("Farmers"))!;
    const rowerSlot = tryka.find((station) => station.label.startsWith("Rower"))!;
    const farmers = stations.find((station) => station.key === "farmers")!;
    const row = stations.find((station) => station.key === "row")!;

    expect(farmersSlot.key).toBe("sledPush");
    expect(farmersSlot.benchmarkSec).toEqual(farmers.benchmarkSec);
    expect(farmersSlot.guidance).toBe(farmers.guidance);
    expect(rowerSlot.key).toBe("farmers");
    expect(rowerSlot.benchmarkSec).toEqual(row.benchmarkSec);
    expect(tryka.find((station) => station.label.startsWith("Ram"))!.guidance).toMatch(/thruster/i);
  });
});

describe("team divisions", () => {
  it("shares station benchmarks between partners in doubles", () => {
    const solo = buildAnalysis("Solo", "", "competitive", steadyRuns, stationSplits);
    const doubles = buildAnalysis("Doubles", "", "competitive", steadyRuns, stationSplits, undefined, "hyrox", "", "doubles");
    const soloWall = solo.stationResults.find((station) => station.key === "wallBalls")!;
    const doublesWall = doubles.stationResults.find((station) => station.key === "wallBalls")!;

    expect(doublesWall.benchmark).toBe(Math.round(soloWall.benchmark * TEAM_STATION_FACTOR));
    expect(doubles.stationBenchmarkSummary).toMatch(/shared/i);
  });
});

describe("pacing spread", () => {
  it("measures run-to-run swings around the fade, so a steady fade isn't counted twice", () => {
    const linearFade = ["4:50", "4:55", "5:00", "5:05", "5:10", "5:15", "5:20", "5:25"];
    const analysis = buildAnalysis("Fade", "", "competitive", linearFade, initialStations);

    expect(analysis.runFadeSeconds).toBeGreaterThan(0);
    expect(analysis.runVolatilitySeconds).toBeLessThan(1);
  });
});
