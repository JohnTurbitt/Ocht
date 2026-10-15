import { parseTime, type Level, type Station } from "./analysis";
import { getRaceFormatStations, type RaceFormat } from "./raceFormats";
import type { SavedReport } from "./reportStorage";
import { minPlausibleRunSeconds, minPlausibleStationSeconds } from "./validation";

// Pure helpers for the Compare and Records tabs: turning saved reports into
// race-ordered splits, filtering out implausible test data, spotting
// duplicate saves, and building head-to-head and personal-record views.

export type HistorySegment = {
  key: string;
  label: string;
  type: "run" | "station";
  seconds: number;
};

function formatOf(report: SavedReport): RaceFormat {
  return report.raceFormat ?? "hyrox";
}

function stationsOf(report: SavedReport): Station[] {
  return report.stationDefinitions ?? getRaceFormatStations(formatOf(report));
}

/** Splits in race order: run 1, station 1, run 2, ... */
export function reportSegments(report: SavedReport): HistorySegment[] {
  const stationList = stationsOf(report);
  const segments: HistorySegment[] = [];

  report.runs.forEach((run, index) => {
    segments.push({
      key: `run-${index + 1}`,
      label: `Run ${index + 1}`,
      type: "run",
      seconds: parseTime(run),
    });

    const station = stationList[index];
    if (station) {
      segments.push({
        key: station.key,
        label: station.label,
        type: "station",
        seconds: parseTime(report.stationSplits[station.key]),
      });
    }
  });

  return segments;
}

/** False when any entered split is faster than is physically plausible. */
export function isPlausibleReport(report: SavedReport): boolean {
  const format = formatOf(report);
  const runFloor = minPlausibleRunSeconds(format);
  const stationList = stationsOf(report);

  const runsOk = report.runs.every((run) => {
    const seconds = parseTime(run);
    return seconds === 0 || seconds >= runFloor;
  });
  const stationsOk = stationList.every((station) => {
    const seconds = parseTime(report.stationSplits[station.key]);
    return seconds === 0 || seconds >= minPlausibleStationSeconds(station, format);
  });

  return report.finishSeconds > 0 && runsOk && stationsOk;
}

/** Same format and identical splits: the same race saved more than once. */
export function reportSignature(report: SavedReport): string {
  return [
    formatOf(report),
    ...reportSegments(report).map((segment) => `${segment.key}:${segment.seconds}`),
  ].join("|");
}

/** Plausible reports, oldest first, keeping only the first save of a duplicate. */
export function distinctRaces(reports: SavedReport[]): SavedReport[] {
  const seen = new Set<string>();

  return [...reports]
    .filter(isPlausibleReport)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .filter((report) => {
      const signature = reportSignature(report);
      if (seen.has(signature)) return false;
      seen.add(signature);
      return true;
    });
}

// ---------------------------------------------------------------------------
// Logbook

export type LogbookEntry = {
  /** The first save of this race; later identical saves are duplicates. */
  report: SavedReport;
  copies: number;
  duplicateIds: string[];
  /** False when a split is faster than physically possible; left out of stats. */
  plausible: boolean;
  /** The previous counted race of the same format, for the change column. */
  previous?: SavedReport;
  isPb: boolean;
  isFirst: boolean;
};

/** Every saved race once, newest first, with duplicates folded in. */
export function logbookEntries(reports: SavedReport[]): LogbookEntry[] {
  const bySignature = new Map<string, SavedReport[]>();

  for (const report of [...reports].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const signature = reportSignature(report);
    const group = bySignature.get(signature) ?? [];
    group.push(report);
    bySignature.set(signature, group);
  }

  const previousById = new Map<string, SavedReport>();
  const pbIds = new Set<string>();
  const firstIds = new Set<string>();
  const lastByFormat = new Map<RaceFormat, SavedReport>();
  const bestByFormat = new Map<RaceFormat, number>();

  for (const race of distinctRaces(reports)) {
    const format = formatOf(race);
    const previous = lastByFormat.get(format);
    const best = bestByFormat.get(format);

    if (previous) {
      previousById.set(race.id, previous);
    } else {
      firstIds.add(race.id);
    }

    if (best !== undefined && race.finishSeconds < best) {
      pbIds.add(race.id);
    }

    bestByFormat.set(format, Math.min(best ?? Infinity, race.finishSeconds));
    lastByFormat.set(format, race);
  }

  return [...bySignature.values()]
    .map((group) => {
      const report = group[0];
      return {
        report,
        copies: group.length,
        duplicateIds: group.slice(1).map((copy) => copy.id),
        plausible: isPlausibleReport(report),
        previous: previousById.get(report.id),
        isPb: pbIds.has(report.id),
        isFirst: firstIds.has(report.id),
      };
    })
    .sort((a, b) => b.report.createdAt.localeCompare(a.report.createdAt));
}

// ---------------------------------------------------------------------------
// Compare

export type SegmentDelta = HistorySegment & {
  otherSeconds: number;
  /** b minus a: negative means b was faster. */
  deltaSeconds: number;
};

export type RaceComparison = {
  deltas: SegmentDelta[];
  totalDeltaSeconds: number;
  identical: boolean;
};

/** Null when the two races can't be lined up split for split. */
export function compareReports(a: SavedReport, b: SavedReport): RaceComparison | null {
  const left = reportSegments(a);
  const right = reportSegments(b);

  if (
    formatOf(a) !== formatOf(b) ||
    left.length !== right.length ||
    left.some((segment, index) => segment.key !== right[index].key)
  ) {
    return null;
  }

  const deltas = right.map((segment, index) => ({
    ...segment,
    otherSeconds: left[index].seconds,
    deltaSeconds: segment.seconds - left[index].seconds,
  }));

  return {
    deltas,
    totalDeltaSeconds: b.finishSeconds - a.finishSeconds,
    identical: reportSignature(a) === reportSignature(b),
  };
}

// ---------------------------------------------------------------------------
// Records

export type StaircasePoint = {
  report: SavedReport;
  finishSeconds: number;
  /** Best finish up to and including this race. */
  bestSoFar: number;
  isPb: boolean;
};

/** Every distinct plausible race in date order, with the running best. */
export function finishStaircase(reports: SavedReport[]): StaircasePoint[] {
  let best = Infinity;

  return distinctRaces(reports).map((report) => {
    const isPb = report.finishSeconds < best;
    if (isPb) best = report.finishSeconds;
    return { report, finishSeconds: report.finishSeconds, bestSoFar: best, isPb };
  });
}

/** Fastest three distinct plausible races. */
export function racePodium(reports: SavedReport[]): SavedReport[] {
  return [...distinctRaces(reports)]
    .sort((a, b) => a.finishSeconds - b.finishSeconds)
    .slice(0, 3);
}

export type StationRecord = {
  key: string;
  label: string;
  bestSeconds: number;
  bestReport: SavedReport;
  benchmarkSeconds: number;
  /** Chronological attempts, oldest first. */
  attempts: { report: SavedReport; seconds: number }[];
  /** The most recent race set this record. */
  isNew: boolean;
};

export function stationRecords(reports: SavedReport[], level: Level): StationRecord[] {
  const races = distinctRaces(reports);
  const latest = races[races.length - 1];

  if (!latest) {
    return [];
  }

  return stationsOf(latest)
    .map((station) => {
      const attempts = races
        .map((report) => ({ report, seconds: parseTime(report.stationSplits[station.key]) }))
        .filter((attempt) => attempt.seconds > 0);

      if (attempts.length === 0) {
        return null;
      }

      const best = attempts.reduce((winner, attempt) =>
        attempt.seconds < winner.seconds ? attempt : winner,
      );

      return {
        key: station.key,
        label: station.label,
        bestSeconds: best.seconds,
        bestReport: best.report,
        benchmarkSeconds: station.benchmarkSec[level],
        attempts,
        isNew: attempts.length > 1 && best.report.id === latest.id,
      };
    })
    .filter((record): record is StationRecord => record !== null);
}
