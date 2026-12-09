"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  AdminRaceListing,
  createAdminRace,
  deleteAdminRace,
  listAdminRaces,
} from "@/lib/adminApiClient";
import { formatDateLabel, isIsoDate } from "@/lib/raceListingInput";
import { upcomingEvents } from "@/lib/upcomingEvents";

const emptyDraft = {
  series: "HYROX",
  name: "",
  location: "",
  country: "",
  startDate: "",
  endDate: "",
  status: "On sale",
  url: "",
};

type Draft = typeof emptyDraft;

export function AdminRaces() {
  const [listings, setListings] = useState<AdminRaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    listAdminRaces()
      .then(setListings)
      .catch((error: Error) => setErrors([error.message]))
      .finally(() => setLoading(false));
  }, []);

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors([]);
    setNotice("");

    createAdminRace(draft)
      .then((listing) => {
        setListings((current) =>
          [...current, listing].sort((a, b) => a.startDate.localeCompare(b.startDate)),
        );
        setDraft({ ...emptyDraft, series: draft.series, status: draft.status });
        setNotice(`Added ${listing.name}. It shows in the race calendar within a few minutes.`);
      })
      .catch((error: Error) => setErrors([error.message]))
      .finally(() => setSaving(false));
  }

  function handleRemove(listing: AdminRaceListing) {
    setRemovingId(listing.id);
    setErrors([]);
    setNotice("");

    deleteAdminRace(listing.id)
      .then(() => {
        setListings((current) => current.filter((item) => item.id !== listing.id));
        setNotice(`Removed ${listing.name}.`);
      })
      .catch((error: Error) => setErrors([error.message]))
      .finally(() => setRemovingId(null));
  }

  const preview = isIsoDate(draft.startDate)
    ? formatDateLabel(draft.startDate, isIsoDate(draft.endDate) ? draft.endDate : null)
    : null;
  const today = new Date().toISOString().slice(0, 10);
  const builtIn = upcomingEvents.filter((event) => event.startDate >= today);

  return (
    <div className="admin-races">
      <form className="admin-card" onSubmit={handleSubmit} noValidate>
        <div className="admin-card__title">Add a race</div>

        <div className="admin-form-grid">
          <label className="admin-field">
            <span>Series</span>
            <select value={draft.series} onChange={(e) => update("series", e.target.value)}>
              <option value="HYROX">HYROX</option>
              <option value="TRYKA">TRYKA</option>
            </select>
          </label>
          <label className="admin-field">
            <span>Tickets</span>
            <select value={draft.status} onChange={(e) => update("status", e.target.value)}>
              <option value="On sale">On sale</option>
              <option value="Announced">Announced</option>
            </select>
          </label>
          <label className="admin-field admin-field--wide">
            <span>Race name</span>
            <input
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="HYROX Belfast"
              maxLength={80}
              required
            />
          </label>
          <label className="admin-field">
            <span>Venue or city</span>
            <input
              value={draft.location}
              onChange={(e) => update("location", e.target.value)}
              placeholder="Titanic Exhibition Centre"
              maxLength={80}
              required
            />
          </label>
          <label className="admin-field">
            <span>Country</span>
            <input
              value={draft.country}
              onChange={(e) => update("country", e.target.value)}
              placeholder="United Kingdom"
              maxLength={80}
              required
            />
          </label>
          <label className="admin-field">
            <span>Start date</span>
            <input
              type="date"
              value={draft.startDate}
              onChange={(e) => update("startDate", e.target.value)}
              required
            />
          </label>
          <label className="admin-field">
            <span>End date (optional)</span>
            <input
              type="date"
              value={draft.endDate}
              min={draft.startDate || undefined}
              onChange={(e) => update("endDate", e.target.value)}
            />
          </label>
          <label className="admin-field admin-field--wide">
            <span>Official event link</span>
            <input
              type="url"
              inputMode="url"
              value={draft.url}
              onChange={(e) => update("url", e.target.value)}
              placeholder="https://hyrox.com/event/…"
              maxLength={300}
              required
            />
          </label>
        </div>

        {preview && (
          <p className="admin-race-preview">
            Shows as <strong>{preview}</strong>
          </p>
        )}
        {errors.length > 0 && (
          <div className="admin-error" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}
        {notice && (
          <p className="admin-notice" role="status">
            {notice}
          </p>
        )}

        <div className="admin-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Adding…" : "Add race"}
          </button>
        </div>
      </form>

      <div className="admin-card">
        <div className="admin-card__title">Races you&apos;ve added</div>
        {loading ? (
          <p className="admin-empty">Loading…</p>
        ) : listings.length === 0 ? (
          <p className="admin-empty">None yet. Races you add show up here.</p>
        ) : (
          <ul className="admin-race-list">
            {listings.map((listing) => (
              <li key={listing.id} className="admin-race">
                <div className="admin-race__main">
                  <span className="admin-pill">{listing.series}</span>
                  <strong>{listing.name}</strong>
                  <small>
                    {formatDateLabel(listing.startDate, listing.endDate)} · {listing.location},{" "}
                    {listing.country} · {listing.status}
                    {listing.startDate < today ? " · already run" : ""}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  disabled={removingId !== null}
                  onClick={() => handleRemove(listing)}
                  aria-label={`Remove ${listing.name}`}
                >
                  {removingId === listing.id ? "Removing…" : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="admin-card">
        <div className="admin-card__title">Built-in races (edit in lib/upcomingEvents.ts)</div>
        <ul className="admin-race-list">
          {builtIn.map((event) => (
            <li key={event.id} className="admin-race">
              <div className="admin-race__main">
                <span className="admin-pill">{event.series}</span>
                <strong>{event.name}</strong>
                <small>
                  {event.dateLabel} · {event.location}, {event.country} · {event.status}
                </small>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
