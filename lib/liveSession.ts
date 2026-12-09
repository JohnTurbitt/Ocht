import { Level, StationKey, formatTime } from "./analysis";
import { RaceFormat, getRaceFormatOption } from "./raceFormats";

// The live logger only supports fixed formats with a real, known station
// sequence — "custom" races have no fixed sequence a tap-to-lap flow could
// follow, so it's excluded at the type level (same pattern already used by
// PacingCalculator's format picker and lib/pacingPredictor.ts's runtime guard).
export type LiveSessionFormat = Exclude<RaceFormat, "custom">;

export type LiveSessionSegment = {
  type: "run" | "station";
  key: string;
  seconds: number;
};

export type LiveSessionDraft = {
  raceFormat: LiveSessionFormat;
  level: Level;
  targetTime: string;
  startedAt: string;
  // When the current, not-yet-tapped segment began. Optional because drafts
  // persisted before this field existed won't have it — callers should fall
  // back to treating the segment as starting "now" in that case. Kept
  // up to date by startDraft/recordLap/undoLastLap (all of which take an
  // optional `now` so callers — and tests — can supply a fixed instant
  // instead of relying on the wall clock at call time) so a component that
  // remounts mid-segment (e.g. a tab switch) can restore the true elapsed
  // time instead of resetting it to zero.
  currentSegmentStartedAt?: string;
  segments: LiveSessionSegment[];
};

export type SegmentDescriptor = {
  type: "run" | "station";
  key: string;
  label: string;
};

const RUN_LEG_COUNT = 8;
const DRAFT_STORAGE_KEY = "ocht.liveSession.draft";

export function buildSegmentSequence(
  raceFormat: LiveSessionFormat,
): SegmentDescriptor[] {
  const format = getRaceFormatOption(raceFormat);
  const sequence: SegmentDescriptor[] = [];

  for (let i = 0; i < RUN_LEG_COUNT; i++) {
    sequence.push({ type: "run", key: `run-${i + 1}`, label: `Run ${i + 1}` });

    const station = format.stations[i];
    if (station) {
      sequence.push({ type: "station", key: station.key, label: station.label });
    }
  }

  return sequence;
}

export function startDraft(
  raceFormat: LiveSessionFormat,
  level: Level,
  targetTime: string,
  now: string = new Date().toISOString(),
): LiveSessionDraft {
  return {
    raceFormat,
    level,
    targetTime,
    startedAt: now,
    currentSegmentStartedAt: now,
    segments: [],
  };
}

// Once the draft is complete (all 16 segments recorded), this is a no-op
// that returns the same draft reference — callers (e.g. LiveSessionTracker)
// can rely on that reference equality to know a tap past completion did
// nothing, without needing to check isSessionComplete themselves first.
export function recordLap(
  draft: LiveSessionDraft,
  seconds: number,
  now: string = new Date().toISOString(),
): LiveSessionDraft {
  const sequence = buildSegmentSequence(draft.raceFormat);
  const next = sequence[draft.segments.length];

  if (!next) {
    return draft;
  }

  return {
    ...draft,
    segments: [...draft.segments, { type: next.type, key: next.key, seconds }],
    currentSegmentStartedAt: now,
  };
}

// Undoing reopens the removed segment, so its clock resumes from when that
// segment actually began (the removed lap's end minus its duration) rather
// than restarting at the moment of the undo. Drafts saved before
// currentSegmentStartedAt existed have no anchor, so they fall back to `now`.
export function undoLastLap(
  draft: LiveSessionDraft,
  now: string = new Date().toISOString(),
): LiveSessionDraft {
  const removed = draft.segments[draft.segments.length - 1];

  if (!removed) {
    return draft;
  }

  const removedEndMs = draft.currentSegmentStartedAt
    ? Date.parse(draft.currentSegmentStartedAt)
    : Number.NaN;
  const reopenedStart = Number.isFinite(removedEndMs)
    ? new Date(removedEndMs - removed.seconds * 1000).toISOString()
    : now;

  return {
    ...draft,
    segments: draft.segments.slice(0, -1),
    currentSegmentStartedAt: reopenedStart,
  };
}

export function isSessionComplete(draft: LiveSessionDraft): boolean {
  return draft.segments.length >= buildSegmentSequence(draft.raceFormat).length;
}

export function draftToReportInputs(draft: LiveSessionDraft): {
  runs: string[];
  stationSplits: Record<StationKey, string>;
} {
  const runs: string[] = [];
  const stationSplits: Record<StationKey, string> = {};

  for (const segment of draft.segments) {
    if (segment.type === "run") {
      runs.push(formatTime(segment.seconds));
    } else {
      stationSplits[segment.key] = formatTime(segment.seconds);
    }
  }

  return { runs, stationSplits };
}

export function saveDraft(draft: LiveSessionDraft): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

function isValidDraftShape(value: unknown): value is LiveSessionDraft {
  if (!value || typeof value !== "object") {
    return false;
  }

  const draft = value as Partial<LiveSessionDraft>;

  return (
    typeof draft.raceFormat === "string" &&
    draft.raceFormat.length > 0 &&
    typeof draft.level === "string" &&
    draft.level.length > 0 &&
    Array.isArray(draft.segments)
  );
}

export function loadDraft(): LiveSessionDraft | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidDraftShape(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(DRAFT_STORAGE_KEY);
}
