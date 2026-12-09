import { upcomingEvents, type UpcomingEvent } from "@/lib/upcomingEvents";

export function daysUntil(startDate: string): number {
  const now = new Date(new Date().toISOString().split("T")[0]);
  const target = new Date(startDate);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

/** "HYROX Birmingham" → "Birmingham": the badge already names the series. */
export function shortEventName(event: UpcomingEvent) {
  return event.name.replace(new RegExp(`^${event.series}\\s+`, "i"), "");
}

/** Upcoming races soonest first, and the two most recent ones that have run. */
export function splitEvents(events: UpcomingEvent[] = upcomingEvents) {
  const today = new Date().toISOString().slice(0, 10);
  const byDate = [...events].sort((a, b) => a.startDate.localeCompare(b.startDate));
  return {
    upcoming: byDate.filter((event) => event.startDate >= today).slice(0, 6),
    recent: byDate.filter((event) => event.startDate < today).slice(-2).reverse(),
  };
}

export function countdownLabel(days: number) {
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days}d`;
}

function RaceRow({ event, past }: { event: UpcomingEvent; past: boolean }) {
  const days = daysUntil(event.startDate);
  const name = shortEventName(event);
  const when = past ? "Raced" : countdownLabel(days);
  const spoken = past ? "already raced" : days <= 1 ? when.toLowerCase() : `in ${days} days`;

  return (
    <li>
      <a
        className={past ? "race-row race-row--past" : "race-row"}
        href={event.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`${event.series} ${name}, ${event.location}, ${event.dateLabel}, ${spoken} (opens in new tab)`}
      >
        <span className={`race-row__badge race-row__badge--${event.series.toLowerCase()}`}>
          {event.series}
        </span>
        <span className="race-row__main">
          <strong>{name}</strong>
          <small>
            {event.dateLabel}
            {!past && event.status === "On sale" ? " · On sale" : ""} · {event.location}, {event.country}
          </small>
        </span>
        <span className="race-row__when">{when}</span>
        <svg className="race-row__out" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6 3h7v7M13 3 4 12" />
        </svg>
      </a>
    </li>
  );
}

export function EventsList({ events = upcomingEvents }: { events?: UpcomingEvent[] }) {
  const { upcoming, recent } = splitEvents(events);

  return (
    <>
      <div className="race-calendar__head">
        <strong>Race calendar</strong>
        <span>HYROX and TRYKA</span>
      </div>
      {upcoming.length ? (
        <ul className="race-calendar__list">
          {upcoming.map((event) => (
            <RaceRow key={event.id} event={event} past={false} />
          ))}
        </ul>
      ) : (
        <p className="race-calendar__empty">No upcoming races listed yet.</p>
      )}
      {recent.length ? (
        <>
          <p className="race-calendar__group">Recent</p>
          <ul className="race-calendar__list">
            {recent.map((event) => (
              <RaceRow key={event.id} event={event} past />
            ))}
          </ul>
        </>
      ) : null}
      <p className="race-calendar__source">Dates are curated by hand from each event&apos;s public page.</p>
    </>
  );
}
