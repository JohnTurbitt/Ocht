import { prisma } from "./prisma";
import {
  listingToUpcomingEvent,
  mergeEvents,
  validateRaceListingInput,
  type RaceListingInput,
  type RaceListingRow,
} from "./raceListingInput";
import { upcomingEvents, type UpcomingEvent } from "./upcomingEvents";

// Server-side access to admin-added races (the RaceListing table).

const listingSelect = {
  id: true,
  series: true,
  name: true,
  location: true,
  country: true,
  startDate: true,
  endDate: true,
  status: true,
  url: true,
} as const;

/** Stored rows, re-validated on the way out so a bad row can never reach the page. */
export async function listRaceListings(): Promise<RaceListingRow[]> {
  const rows = await prisma.raceListing.findMany({
    select: listingSelect,
    orderBy: { startDate: "asc" },
    take: 500,
  });

  return rows.flatMap((row) => {
    const { value } = validateRaceListingInput(row);
    return value ? [{ ...value, id: row.id }] : [];
  });
}

export async function createRaceListing(input: RaceListingInput): Promise<RaceListingRow> {
  const row = await prisma.raceListing.create({ data: input, select: listingSelect });
  return { ...input, id: row.id };
}

export async function deleteRaceListing(id: string): Promise<boolean> {
  const result = await prisma.raceListing.deleteMany({ where: { id } });
  return result.count > 0;
}

/** The full race calendar: built-in races plus admin-added ones. */
export async function loadAllEvents(): Promise<UpcomingEvent[]> {
  const listings = await listRaceListings();
  return mergeEvents(upcomingEvents, listings.map(listingToUpcomingEvent));
}
