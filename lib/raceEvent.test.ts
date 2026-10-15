import { describe, expect, it } from "vitest";
import {
  draftFromRaceEvent,
  emptyRaceEventDraft,
  raceEventFromDraft,
  sanitizeRaceEvent,
  seriesForFormat,
} from "./raceEvent";

describe("sanitizeRaceEvent", () => {
  it("keeps a valid event and strips the series word from the name", () => {
    expect(
      sanitizeRaceEvent({ series: "HYROX", name: "  HYROX   Dublin ", date: "2026-03-14", division: "pro" }),
    ).toEqual({ series: "HYROX", name: "Dublin", date: "2026-03-14", division: "pro" });
  });

  it("defaults an unknown division to open", () => {
    expect(sanitizeRaceEvent({ series: "TRYKA", name: "Belfast", date: "2026-06-07", division: "elite" })?.division).toBe(
      "open",
    );
  });

  it("rejects unknown series, empty names and impossible dates", () => {
    expect(sanitizeRaceEvent({ series: "SPARTAN", name: "Dublin", date: "2026-03-14" })).toBeUndefined();
    expect(sanitizeRaceEvent({ series: "HYROX", name: "  ", date: "2026-03-14" })).toBeUndefined();
    expect(sanitizeRaceEvent({ series: "HYROX", name: "Dublin", date: "2026-02-30" })).toBeUndefined();
    expect(sanitizeRaceEvent("HYROX Dublin")).toBeUndefined();
    expect(sanitizeRaceEvent(null)).toBeUndefined();
  });

  it("caps long names", () => {
    const event = sanitizeRaceEvent({ series: "HYROX", name: "x".repeat(90), date: "2026-03-14" });
    expect(event?.name).toHaveLength(40);
  });
});

describe("raceEventFromDraft", () => {
  const today = "2026-10-15";
  const draft = { enabled: true, name: "Dublin", date: "2026-03-14", division: "open" as const };

  it("returns no event when the box is unticked or the format is custom", () => {
    expect(raceEventFromDraft({ ...draft, enabled: false }, "hyrox", today)).toEqual({ event: null });
    expect(raceEventFromDraft(draft, "custom", today)).toEqual({ event: null });
  });

  it("takes the series from the race format", () => {
    expect(raceEventFromDraft(draft, "tryka500", today).event?.series).toBe("TRYKA");
    expect(seriesForFormat("hyrox")).toBe("HYROX");
  });

  it("explains what is missing", () => {
    expect(raceEventFromDraft({ ...draft, name: "" }, "hyrox", today).error).toMatch(/event name/);
    expect(raceEventFromDraft({ ...draft, date: "" }, "hyrox", today).error).toMatch(/race date/);
    expect(raceEventFromDraft({ ...draft, date: "2026-11-01" }, "hyrox", today).error).toMatch(/future/);
  });

  it("round-trips through the form draft", () => {
    const { event } = raceEventFromDraft(draft, "hyrox", today);
    expect(draftFromRaceEvent(event ?? undefined)).toEqual(draft);
    expect(draftFromRaceEvent(undefined)).toEqual(emptyRaceEventDraft);
  });
});
