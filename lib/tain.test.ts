import { describe, expect, it } from "vitest";
import type { StationKey } from "./analysis";
import type { RaceEvent } from "./raceEvent";
import type { SavedReport } from "./reportStorage";
import { buildTainProgress } from "./tain";

// Competitive benchmarks, so a race on these is "every station under benchmark".
const atBenchmark: Record<StationKey, string> = {
  ski: "4:25", sledPush: "2:48", sledPull: "4:25", burpees: "4:46",
  row: "4:40", farmers: "1:57", lunges: "4:38", wallBalls: "6:08",
};
const slowStations: Record<StationKey, string> = { ...atBenchmark, sledPush: "4:30", wallBalls: "8:00" };

let counter = 0;
function race(options: {
  date: string;
  run?: string;
  runs?: string[];
  splits?: Record<StationKey, string>;
  event?: string;
  target?: string;
  finish: number;
}): SavedReport {
  counter += 1;
  const raceEvent: RaceEvent | undefined = options.event
    ? { series: "HYROX", name: options.event, date: options.date, division: "open" }
    : undefined;
  return {
    id: `r${counter}`,
    createdAt: `${options.date}T18:00:00.000Z`,
    raceFormat: "hyrox",
    goal: "",
    targetTime: options.target ?? "",
    level: "competitive",
    // A unique first run keeps every fixture a distinct race.
    runs:
      options.runs ??
      Array.from({ length: 8 }, (_, index) =>
        index === 0 ? `5:${String(counter).padStart(2, "0")}` : options.run ?? "5:00",
      ),
    stationSplits: options.splits ?? slowStations,
    finishSeconds: options.finish,
    predictedTargetSeconds: options.finish,
    topLeakLabel: "",
    raceEvent,
  };
}

const states = (reports: SavedReport[]) =>
  buildTainProgress(reports).chapters.map((chapter) => chapter.state);

describe("buildTainProgress", () => {
  it("starts with the first chapter to earn and the rest locked", () => {
    const { chapters, earnedCount } = buildTainProgress([]);

    expect(chapters).toHaveLength(8);
    expect(earnedCount).toBe(0);
    expect(chapters[0].state).toBe("current");
    expect(chapters.slice(1).every((chapter) => chapter.state === "locked")).toBe(true);
  });

  it("earns chapters in order from logged, official and PB races", () => {
    const reports = [
      race({ date: "2025-09-01", finish: 5600 }),
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300 }),
    ];
    const { chapters, earnedCount } = buildTainProgress(reports);

    expect(earnedCount).toBe(3);
    expect(chapters[0]).toMatchObject({ state: "earned", earnedAt: "2025-09-01" });
    expect(chapters[1]).toMatchObject({ state: "earned", earnedAt: "2025-11-16" });
    expect(chapters[2]).toMatchObject({ state: "earned", earnedAt: "2026-02-22", earnedReportId: reports[2].id });
    expect(chapters[3].state).toBe("current");
    expect(chapters[3].progress).toMatchObject({ done: 6, total: 8 });
  });

  it("only counts an official PB for the hound, not a training one", () => {
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-01-10", finish: 5200 }),
    ];

    expect(states(reports).slice(0, 3)).toEqual(["earned", "earned", "current"]);
  });

  it("seals Scáthach's school when every station is under benchmark", () => {
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300 }),
      race({ date: "2026-03-14", splits: atBenchmark, finish: 4900 }),
    ];

    expect(states(reports).slice(0, 5)).toEqual(["earned", "earned", "earned", "earned", "current"]);
  });

  it("needs a later official race with a target for Medb's muster", () => {
    const base = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300, splits: atBenchmark }),
    ];
    expect(states(base)[4]).toBe("current");

    const withTarget = [...base, race({ date: "2026-05-01", event: "Dublin", target: "1:20:00", finish: 5400 })];
    expect(states(withTarget)[4]).toBe("earned");
  });

  it("tracks progress to a full panel for the pillar stone", () => {
    const { chapters } = buildTainProgress([race({ date: "2025-11-16", event: "London", finish: 5500 })]);

    expect(chapters[7].progress).toMatchObject({ done: 1, total: 8 });
  });
});

describe("chapter objectives in plain numbers", () => {
  it("lists each station's target time for the athlete's level, against their best attempt", () => {
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300 }),
    ];
    const scathach = buildTainProgress(reports).chapters[3];
    const checklist = scathach.progress?.checklist ?? [];
    const push = checklist.find((item) => item.label === "Sled push")!;

    expect(scathach.rule).toMatch(/Competitive/);
    expect(checklist).toHaveLength(8);
    expect(push).toMatchObject({ target: "2:48", current: "4:30", met: false });
    expect(checklist.find((item) => item.label === "SkiErg")).toMatchObject({ target: "4:25", met: true });
    expect(scathach.progress?.note).toMatch(/Sled push/);
  });

  it("turns the pace rule into a run-time window from the first run", () => {
    const runs = ["5:00", "5:00", "5:05", "5:10", "5:20", "5:30", "5:40", "5:45"];
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300, splits: atBenchmark }),
      race({ date: "2026-05-01", event: "Dublin", target: "1:20:00", finish: 5400, runs }),
    ];
    const gap = buildTainProgress(reports).chapters[5];

    expect(gap.state).toBe("current");
    expect(gap.progress?.note).toMatch(/4:45 and 5:15/);
  });

  it("names the PB to beat", () => {
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
    ];
    const hound = buildTainProgress(reports).chapters[2];

    expect(hound.progress?.note).toMatch(/1:31:40/);
    expect(hound.progress?.note).toMatch(/HYROX London/);
  });
});

describe("main format", () => {
  it("builds the station checklist from the format the athlete races most", () => {
    const tryka = { ...race({ date: "2026-04-01", event: "Belfast", finish: 4000, splits: { ski: "2:10", sledPush: "1:00", sledPull: "1:40", burpees: "1:20", row: "2:00", farmers: "2:20", lunges: "2:00", wallBalls: "9:00" } }), raceFormat: "tryka800" as const };
    const reports = [
      race({ date: "2025-11-16", event: "London", finish: 5500 }),
      race({ date: "2026-02-22", event: "Glasgow", finish: 5300 }),
      race({ date: "2026-03-14", finish: 5400 }),
      { ...tryka, raceEvent: { ...tryka.raceEvent!, series: "TRYKA" as const } },
    ];
    const scathach = buildTainProgress(reports).chapters[3];

    expect(scathach.progress?.note).not.toMatch(/TRYKA/);
    expect(scathach.progress?.checklist?.map((item) => item.label)).toContain("Sled push");
  });
});

