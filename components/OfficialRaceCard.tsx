"use client";

import { FormEvent, useState } from "react";
import {
  RaceDivision,
  RaceEvent,
  RaceEventDraft,
  raceDivisionLabels,
  raceEventFromDraft,
  seriesForFormat,
  suggestedEventNames,
} from "@/lib/raceEvent";
import type { RaceFormat } from "@/lib/raceFormats";
import { useUpcomingEvents } from "@/lib/hooks/useUpcomingEvents";

// Shown above a HYROX/TRYKA report that isn't marked official yet, so an
// athlete can mark it after the fact (including races saved before patches
// existed) instead of re-entering the splits.

type OfficialRaceCardProps = {
  raceFormat: RaceFormat;
  /** Pre-fills the race date, e.g. from when the report was saved. */
  suggestedDate: string;
  onSave: (event: RaceEvent) => Promise<void>;
  onDismiss: () => void;
};

export function OfficialRaceCard({ raceFormat, suggestedDate, onSave, onDismiss }: OfficialRaceCardProps) {
  const series = seriesForFormat(raceFormat);
  const events = useUpcomingEvents();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<RaceEventDraft>({
    enabled: true,
    name: "",
    date: suggestedDate,
    division: "open",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!series) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = raceEventFromDraft(draft, raceFormat, new Date().toISOString().slice(0, 10));

    if (result.error || !result.event) {
      setError(result.error ?? "Add the event name and race date.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave(result.event);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The race could not be updated. Try again.");
      setSaving(false);
    }
  }

  return (
    <section className="official-race-card" aria-labelledby="official-race-card-title">
      <div className="official-race-card__intro">
        <div>
          <strong id="official-race-card-title">Was this an official {series} race?</strong>
          <p>Mark it to stitch a patch for your panel in Records.</p>
        </div>
        {open ? null : (
          <div className="official-race-card__actions">
            <button className="btn btn--primary btn--sm" type="button" onClick={() => setOpen(true)}>
              Mark as official
            </button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={onDismiss}>
              Not this time
            </button>
          </div>
        )}
      </div>

      {open ? (
        <form className="official-race-card__form" onSubmit={submit} noValidate>
          <div className="official-race__fields">
            <label className="field">
              <span>Event</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                list="official-race-card-events"
                maxLength={40}
                placeholder="Dublin"
                autoFocus
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "official-race-card-error" : undefined}
              />
              <datalist id="official-race-card-events">
                {suggestedEventNames(series, events).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
            <label className="field">
              <span>Race date</span>
              <input
                type="date"
                value={draft.date}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                aria-invalid={Boolean(error)}
              />
            </label>
            <label className="field">
              <span>Division</span>
              <select
                value={draft.division}
                onChange={(event) => setDraft({ ...draft, division: event.target.value as RaceDivision })}
              >
                {Object.entries(raceDivisionLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error ? (
            <small className="field-error" id="official-race-card-error" role="alert">
              {error}
            </small>
          ) : null}
          <div className="official-race-card__actions">
            <button className="btn btn--primary btn--sm" type="submit" disabled={saving}>
              {saving ? "Stitching…" : "Stitch my patch"}
            </button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
