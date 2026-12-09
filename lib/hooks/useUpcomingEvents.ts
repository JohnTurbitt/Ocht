"use client";

import { useEffect, useState } from "react";
import { mergeEvents } from "@/lib/raceListingInput";
import { upcomingEvents, type UpcomingEvent } from "@/lib/upcomingEvents";

// One fetch per page load, shared by every component showing the calendar.
let pending: Promise<UpcomingEvent[]> | null = null;

function fetchEvents(): Promise<UpcomingEvent[]> {
  pending ??= fetch("/api/events")
    .then((response) => (response.ok ? response.json() : { events: [] }))
    .then((body: { events?: UpcomingEvent[] }) =>
      mergeEvents(upcomingEvents, Array.isArray(body.events) ? body.events : []),
    )
    .catch(() => upcomingEvents);
  return pending;
}

/** The race calendar: the built-in list straight away, plus admin-added races once loaded. */
export function useUpcomingEvents(): UpcomingEvent[] {
  const [events, setEvents] = useState<UpcomingEvent[]>(upcomingEvents);

  useEffect(() => {
    let cancelled = false;
    fetchEvents().then((loaded) => {
      if (!cancelled) setEvents(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return events;
}
