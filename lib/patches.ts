import { parseTime } from "./analysis";
import { isTeamDivision, sanitizeRaceEvent, type RaceEvent } from "./raceEvent";
import type { RaceFormat } from "./raceFormats";
import { distinctRaces } from "./raceHistory";
import type { SavedReport } from "./reportStorage";

// Patches: one embroidered patch per official race, plus a curved milestone
// tab for the fastest HYROX finish band reached. Pure, so the panel, the
// results reveal and the share posters all read the same collection.

export type PatchShape = "octagon" | "roundel" | "shield" | "oblong";

export type Patch = {
  /** The saved report this patch was stitched from. */
  id: string;
  /** 1-based, in race-date order. */
  number: number;
  event: RaceEvent;
  format: RaceFormat;
  finishSeconds: number;
  shape: PatchShape;
  /** Beat the athlete's previous best in the same format and team/solo group. */
  wasPb: boolean;
  /** Seconds faster than the previous best, when wasPb. */
  pbImprovementSeconds?: number;
  /** Still the best in its group, and the group has more than one race. */
  isCurrentPb: boolean;
};

export type Milestone = {
  id: string;
  label: string;
  thresholdSeconds: number;
  reportId: string;
  date: string;
};

export type PatchCollection = {
  patches: Patch[];
  milestone: Milestone | null;
};

/** Chapter VIII of the Táin asks for a full panel. */
export const fullPanelSize = 8;

const milestoneBands = [
  { seconds: 60 * 60, label: "Sub 1:00 Club" },
  { seconds: 70 * 60, label: "Sub 1:10 Club" },
  { seconds: 80 * 60, label: "Sub 1:20 Club" },
  { seconds: 90 * 60, label: "Sub 1:30 Club" },
];

type Official = SavedReport & { raceEvent: RaceEvent };

// Local saves aren't validated on load, so re-check the event before trusting it.
function asOfficial(report: SavedReport): Official | null {
  const raceEvent = sanitizeRaceEvent(report.raceEvent);
  if (!raceEvent || (report.raceFormat ?? "hyrox") === "custom") return null;
  return { ...report, raceEvent };
}

function finishOf(report: SavedReport): number {
  return parseTime(report.officialFinishTime) || report.finishSeconds;
}

function shapeFor(format: RaceFormat, event: RaceEvent): PatchShape {
  if (isTeamDivision(event.division)) return "shield";
  if (format === "tryka800") return "roundel";
  if (format === "tryka500") return "oblong";
  return "octagon";
}

function groupKey(format: RaceFormat, event: RaceEvent): string {
  return `${format}:${isTeamDivision(event.division) ? "team" : "solo"}`;
}

function eventKey(event: RaceEvent): string {
  return [event.series, event.name.toLowerCase(), event.date, event.division].join("|");
}

export function buildPatchCollection(reports: SavedReport[]): PatchCollection {
  const seenEvents = new Set<string>();
  const official = distinctRaces(reports)
    .map(asOfficial)
    .filter((report): report is Official => report !== null)
    .sort((a, b) => a.raceEvent.date.localeCompare(b.raceEvent.date) || a.createdAt.localeCompare(b.createdAt))
    .filter((report) => {
      const key = eventKey(report.raceEvent);
      if (seenEvents.has(key)) return false;
      seenEvents.add(key);
      return true;
    });

  const bestSoFar = new Map<string, number>();
  const groupSizes = new Map<string, number>();
  const patches: Patch[] = official.map((report, index) => {
    const format = report.raceFormat ?? "hyrox";
    const key = groupKey(format, report.raceEvent);
    const finishSeconds = finishOf(report);
    const previousBest = bestSoFar.get(key);
    const wasPb = previousBest !== undefined && finishSeconds < previousBest;

    if (previousBest === undefined || finishSeconds < previousBest) bestSoFar.set(key, finishSeconds);
    groupSizes.set(key, (groupSizes.get(key) ?? 0) + 1);

    return {
      id: report.id,
      number: index + 1,
      event: report.raceEvent,
      format,
      finishSeconds,
      shape: shapeFor(format, report.raceEvent),
      wasPb,
      pbImprovementSeconds: wasPb ? (previousBest as number) - finishSeconds : undefined,
      isCurrentPb: false,
    };
  });

  // Only the first patch at a group's best time is its PB.
  const claimed = new Set<string>();
  for (const patch of patches) {
    const key = groupKey(patch.format, patch.event);
    if ((groupSizes.get(key) ?? 0) < 2 || bestSoFar.get(key) !== patch.finishSeconds || claimed.has(key)) continue;
    patch.isCurrentPb = true;
    claimed.add(key);
  }

  return { patches, milestone: milestoneFor(patches) };
}

function milestoneFor(patches: Patch[]): Milestone | null {
  const solo = patches.filter((patch) => patch.format === "hyrox" && !isTeamDivision(patch.event.division));

  for (const band of milestoneBands) {
    const first = solo.find((patch) => patch.finishSeconds > 0 && patch.finishSeconds < band.seconds);
    if (first) {
      return {
        id: `sub-${band.seconds}`,
        label: band.label,
        thresholdSeconds: band.seconds,
        reportId: first.id,
        date: first.event.date,
      };
    }
  }

  return null;
}

export function patchForReport(collection: PatchCollection, reportId: string | null | undefined): Patch | null {
  if (!reportId) return null;
  return collection.patches.find((patch) => patch.id === reportId) ?? null;
}
