import type { UpcomingEvent } from "./upcomingEvents";

// Validation and formatting for races an admin adds by hand. Client-safe: the
// admin form and the API both use it, so they can never disagree.

export type RaceListingInput = {
  series: UpcomingEvent["series"];
  name: string;
  location: string;
  country: string;
  startDate: string;
  endDate: string | null;
  status: UpcomingEvent["status"];
  url: string;
};

const SERIES: UpcomingEvent["series"][] = ["HYROX", "TRYKA"];
const STATUSES: UpcomingEvent["status"][] = ["On sale", "Announced"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MAX_TEXT = 80;
const MAX_URL = 300;

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** A real calendar date in YYYY-MM-DD form (rejects 2027-02-31). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parts(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month: MONTHS[month - 1], day };
}

/** "20-31 Jan 2027", "24 Apr - 2 May 2027", "30 Dec 2026 - 2 Jan 2027" or "10 Oct 2026". */
export function formatDateLabel(startDate: string, endDate: string | null): string {
  const start = parts(startDate);
  if (!endDate || endDate === startDate) return `${start.day} ${start.month} ${start.year}`;
  const end = parts(endDate);
  if (start.year !== end.year) {
    return `${start.day} ${start.month} ${start.year} - ${end.day} ${end.month} ${end.year}`;
  }
  if (start.month !== end.month) {
    return `${start.day} ${start.month} - ${end.day} ${end.month} ${end.year}`;
  }
  return `${start.day}-${end.day} ${end.month} ${end.year}`;
}

export function validateRaceListingInput(value: unknown): {
  value?: RaceListingInput;
  errors: string[];
} {
  const record = typeof value === "object" && value ? (value as Record<string, unknown>) : {};
  const errors: string[] = [];

  const series = text(record.series) as RaceListingInput["series"];
  const status = text(record.status) as RaceListingInput["status"];
  const name = text(record.name);
  const location = text(record.location);
  const country = text(record.country);
  const startDate = text(record.startDate);
  const endDate = text(record.endDate) || null;
  const url = text(record.url);

  if (!SERIES.includes(series)) errors.push("Pick HYROX or TRYKA.");
  if (!name) errors.push("Add the race name.");
  if (!location) errors.push("Add the venue or city.");
  if (!country) errors.push("Add the country.");
  if ([name, location, country].some((field) => field.length > MAX_TEXT)) {
    errors.push(`Keep names under ${MAX_TEXT} characters.`);
  }
  if (!isIsoDate(startDate)) errors.push("Add a valid start date.");
  if (endDate && (!isIsoDate(endDate) || endDate < startDate)) {
    errors.push("The end date must be on or after the start date.");
  }
  if (!STATUSES.includes(status)) errors.push("Pick a ticket status.");

  // Only https links: the race list renders these as clickable links, so a
  // javascript: or http: URL must never get in.
  let validUrl = false;
  try {
    validUrl = url.length <= MAX_URL && new URL(url).protocol === "https:";
  } catch {
    validUrl = false;
  }
  if (!validUrl) errors.push("Add the official event link (starting https://).");

  if (errors.length) return { errors };
  return {
    value: { series, name, location, country, startDate, endDate, status, url },
    errors: [],
  };
}

export type RaceListingRow = RaceListingInput & { id: string };

/** Shape a stored listing like the built-in events so the UI treats them the same. */
export function listingToUpcomingEvent(row: RaceListingRow): UpcomingEvent {
  return {
    id: `listing-${row.id}`,
    series: row.series,
    name: row.name,
    location: row.location,
    country: row.country,
    dateLabel: formatDateLabel(row.startDate, row.endDate),
    startDate: row.startDate,
    status: row.status,
    url: row.url,
  };
}

/** Built-in and admin-added races together, soonest first, no duplicate ids. */
export function mergeEvents(base: UpcomingEvent[], extra: UpcomingEvent[]): UpcomingEvent[] {
  const byId = new Map<string, UpcomingEvent>();
  for (const event of [...base, ...extra]) byId.set(event.id, event);
  return [...byId.values()].sort((a, b) => a.startDate.localeCompare(b.startDate));
}
