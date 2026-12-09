import { describe, expect, it } from "vitest";
import { stations, type StationKey } from "./analysis";
import { buildPatchCollection, patchForReport } from "./patches";
import type { RaceEvent } from "./raceEvent";
import type { SavedReport } from "./reportStorage";

const splits = ["4:20", "5:00", "5:20", "5:30", "4:50", "3:40", "5:10", "6:20"];

function report(
  id: string,
  finishSeconds: number,
  raceEvent: RaceEvent | undefined,
  overrides: Partial<SavedReport> = {},
): SavedReport {
  return {
    id,
    createdAt: `2026-10-01T10:00:0${id.length % 10}.000Z`,
    raceFormat: "hyrox",
    goal: "",
    targetTime: "1:20:00",
    level: "competitive",
    // Vary one run so each fixture is a distinct race, not a duplicate save.
    runs: Array.from({ length: 8 }, (_, index) => (index === 0 ? `5:${String(id.length).padStart(2, "0")}` : "5:00")),
    stationSplits: Object.fromEntries(stations.map((station, index) => [station.key, splits[index]])) as Record<
      StationKey,
      string
    >,
    finishSeconds,
    predictedTargetSeconds: finishSeconds,
    topLeakLabel: "",
    raceEvent,
    ...overrides,
  };
}

const ev = (
  name: string,
  date: string,
  division: RaceEvent["division"] = "open",
  series: RaceEvent["series"] = "HYROX",
): RaceEvent => ({ series, name, date, division });

describe("buildPatchCollection", () => {
  it("only stitches official races, in race-date order", () => {
    const { patches } = buildPatchCollection([
      report("a", 5300, ev("Dublin", "2026-03-14")),
      report("bb", 5200, undefined),
      report("ccc", 5500, ev("Glasgow", "2026-02-22")),
    ]);

    expect(patches.map((patch) => [patch.event.name, patch.number])).toEqual([
      ["Glasgow", 1],
      ["Dublin", 2],
    ]);
  });

  it("marks a PB only when it beats an earlier race in the same group", () => {
    const { patches } = buildPatchCollection([
      report("a", 5500, ev("Glasgow", "2026-02-22")),
      report("bb", 5279, ev("Dublin", "2026-03-14")),
      report("ccc", 4800, ev("London", "2026-04-01", "doubles")),
    ]);
    const [glasgow, dublin, london] = patches;

    expect(glasgow.wasPb).toBe(false);
    expect(dublin.wasPb).toBe(true);
    expect(dublin.pbImprovementSeconds).toBe(221);
    expect(dublin.isCurrentPb).toBe(true);
    expect(glasgow.isCurrentPb).toBe(false);
    // Doubles is its own group, so it neither sets nor breaks a solo PB.
    expect(london.wasPb).toBe(false);
    expect(london.isCurrentPb).toBe(false);
    expect(london.shape).toBe("shield");
  });

  it("uses the official finish time when one was entered", () => {
    const { patches } = buildPatchCollection([
      report("a", 5000, ev("Dublin", "2026-03-14"), { officialFinishTime: "1:24:11" }),
    ]);

    expect(patches[0].finishSeconds).toBe(5051);
  });

  it("picks the shape from the format", () => {
    const { patches } = buildPatchCollection([
      report("a", 5000, ev("Dublin", "2026-03-14")),
      report("bb", 5000, ev("Belfast", "2026-06-07", "open", "TRYKA"), { raceFormat: "tryka800" }),
      report("ccc", 5000, ev("RDS", "2026-07-03", "open", "TRYKA"), { raceFormat: "tryka500" }),
    ]);

    expect(patches.map((patch) => patch.shape)).toEqual(["octagon", "roundel", "oblong"]);
  });

  it("keeps one patch when the same event is saved twice", () => {
    const { patches } = buildPatchCollection([
      report("a", 5300, ev("Dublin", "2026-03-14")),
      report("bb", 5290, ev("dublin", "2026-03-14")),
    ]);

    expect(patches).toHaveLength(1);
  });

  it("awards the fastest milestone band reached by a solo HYROX race", () => {
    const { milestone } = buildPatchCollection([
      report("a", 5500, ev("Glasgow", "2026-02-22")),
      report("bb", 5279, ev("Dublin", "2026-03-14")),
      report("ccc", 4000, ev("London", "2026-04-01", "doubles")),
    ]);

    expect(milestone).toMatchObject({ label: "Sub 1:30 Club", reportId: "bb", date: "2026-03-14" });
  });

  it("has no milestone without a qualifying race", () => {
    expect(buildPatchCollection([report("a", 5500, ev("Glasgow", "2026-02-22"))]).milestone).toBeNull();
  });

  it("finds the patch for a report", () => {
    const collection = buildPatchCollection([report("a", 5300, ev("Dublin", "2026-03-14"))]);

    expect(patchForReport(collection, "a")?.event.name).toBe("Dublin");
    expect(patchForReport(collection, "zz")).toBeNull();
    expect(patchForReport(collection, null)).toBeNull();
  });
});
