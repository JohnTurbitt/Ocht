"use client";

import { useEffect, useId, useRef, useState, type FocusEvent } from "react";
import { useUpcomingEvents } from "@/lib/hooks/useUpcomingEvents";
import { EventsList, countdownLabel, daysUntil, shortEventName, splitEvents } from "./EventsList";

/**
 * The next race as a chip in the header ("BIRMINGHAM · 11D"); it opens the
 * full race calendar beneath it.
 */
export function UpcomingEventsMenu() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const events = useUpcomingEvents();
  const next = splitEvents(events).upcoming[0];
  const days = next ? daysUntil(next.startDate) : null;

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Tabbing out of the calendar closes it rather than leaving it hanging open.
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
    }
  }

  return (
    <div className="events-menu" ref={menuRef} onBlur={handleBlur}>
      <button
        ref={triggerRef}
        className="race-chip"
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-label={
          next && days !== null
            ? `Race calendar. Next: ${next.series} ${shortEventName(next)}, ${days <= 1 ? countdownLabel(days).toLowerCase() : `in ${days} days`}`
            : "Race calendar"
        }
      >
        <span className={`race-chip__dot race-chip__dot--${next?.series.toLowerCase() ?? "none"}`} aria-hidden="true" />
        {next && days !== null ? (
          <>
            <span className="race-chip__name">{shortEventName(next)}</span>
            <span className="race-chip__days">{countdownLabel(days)}</span>
          </>
        ) : (
          <span className="race-chip__name">Races</span>
        )}
        <span className="race-chip__caret" aria-hidden="true" />
      </button>
      {open ? (
        <div className="events-menu__panel race-calendar" id={panelId} role="dialog" aria-label="Race calendar">
          <EventsList events={events} />
        </div>
      ) : null}
    </div>
  );
}
