import type { RaceFormat } from "./raceFormats";
import { upcomingEvents, type UpcomingEvent } from "./upcomingEvents";

// An official race: a saved report the athlete has tied to a real HYROX or
// TRYKA event. Only these earn patches. Custom formats can't be official.

export type RaceSeries = "HYROX" | "TRYKA";
export type RaceDivision = "open" | "pro" | "doubles" | "relay";

export type RaceEvent = {
  series: RaceSeries;
  /** What the athlete calls the event, usually the city: "Dublin". */
  name: string;
  /** Race day, YYYY-MM-DD. */
  date: string;
  division: RaceDivision;
};

/** What the split form edits before it becomes a RaceEvent. */
export type RaceEventDraft = {
  enabled: boolean;
  name: string;
  date: string;
  division: RaceDivision;
};

export const emptyRaceEventDraft: RaceEventDraft = {
  enabled: false,
  name: "",
  date: "",
  division: "open",
};

export const raceDivisionLabels: Record<RaceDivision, string> = {
  open: "Open",
  pro: "Pro",
  doubles: "Doubles",
  relay: "Relay",
};

const divisions = Object.keys(raceDivisionLabels) as RaceDivision[];
const maxNameLength = 40;

export function seriesForFormat(format: RaceFormat): RaceSeries | null {
  if (format === "hyrox") return "HYROX";
  if (format === "tryka800" || format === "tryka500") return "TRYKA";
  return null;
}

export function isTeamDivision(division: RaceDivision): boolean {
  return division === "doubles" || division === "relay";
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** Drops a leading series word so "HYROX Dublin" is stored as "Dublin". */
function cleanName(value: string, series: RaceSeries): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  const withoutSeries = trimmed.replace(new RegExp(`^${series}\\s+`, "i"), "");
  return withoutSeries.slice(0, maxNameLength);
}

/** Rebuilds a RaceEvent from untrusted JSON (API body, database, storage). */
export function sanitizeRaceEvent(value: unknown): RaceEvent | undefined {
  if (typeof value !== "object" || !value) return undefined;
  const record = value as Record<string, unknown>;
  const series = record.series;
  if (series !== "HYROX" && series !== "TRYKA") return undefined;

  const name = typeof record.name === "string" ? cleanName(record.name, series) : "";
  const date = typeof record.date === "string" ? record.date : "";
  const division = divisions.includes(record.division as RaceDivision)
    ? (record.division as RaceDivision)
    : "open";

  if (!name || !isIsoDate(date)) return undefined;

  return { series, name, date, division };
}

/**
 * Turns the form draft into a RaceEvent. Returns null when the box is
 * unticked, and an error when it's ticked but incomplete.
 */
export function raceEventFromDraft(
  draft: RaceEventDraft,
  format: RaceFormat,
  today: string,
): { event: RaceEvent | null; error?: string } {
  const series = seriesForFormat(format);
  if (!draft.enabled || !series) return { event: null };

  if (!draft.name.trim()) {
    return { event: null, error: "Add the event name, or untick Official race." };
  }
  if (!isIsoDate(draft.date)) {
    return { event: null, error: "Add the race date, or untick Official race." };
  }
  if (draft.date > today) {
    return { event: null, error: "The race date can't be in the future." };
  }

  const event = sanitizeRaceEvent({ series, name: draft.name, date: draft.date, division: draft.division });
  return event ? { event } : { event: null, error: "Check the event name and date." };
}

export function draftFromRaceEvent(event: RaceEvent | undefined): RaceEventDraft {
  return event
    ? { enabled: true, name: event.name, date: event.date, division: event.division }
    : emptyRaceEventDraft;
}

/** Event names from Ocht's events list, for the form's suggestions. */
export function suggestedEventNames(
  series: RaceSeries | null,
  events: UpcomingEvent[] = upcomingEvents,
): string[] {
  if (!series) return [];
  const names = events
    .filter((event) => event.series === series)
    .map((event) => cleanName(event.name, series));
  return [...new Set(names)];
}
