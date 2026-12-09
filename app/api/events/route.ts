import { NextResponse } from "next/server";
import { logServerError } from "@/lib/logging";
import { loadAllEvents } from "@/lib/raceListings";
import { upcomingEvents } from "@/lib/upcomingEvents";

export const dynamic = "force-dynamic";

// Public race calendar. Falls back to the built-in list if the database is
// unavailable, so the calendar never goes blank.
export async function GET() {
  try {
    const events = await loadAllEvents();

    return NextResponse.json(
      { events },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    logServerError("Race calendar load failed", error);

    return NextResponse.json({ events: upcomingEvents }, { headers: { "Cache-Control": "no-store" } });
  }
}
