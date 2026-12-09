import { describe, expect, it } from "vitest";
import {
  formatDateLabel,
  isIsoDate,
  listingToUpcomingEvent,
  mergeEvents,
  validateRaceListingInput,
} from "./raceListingInput";

const valid = {
  series: "HYROX",
  name: "HYROX Belfast",
  location: "Titanic Exhibition Centre",
  country: "United Kingdom",
  startDate: "2027-09-10",
  endDate: "2027-09-12",
  status: "On sale",
  url: "https://hyrox.com/event/hyrox-belfast/",
};

describe("formatDateLabel", () => {
  it("formats single days, same-month, cross-month and cross-year ranges", () => {
    expect(formatDateLabel("2026-10-10", null)).toBe("10 Oct 2026");
    expect(formatDateLabel("2027-01-20", "2027-01-31")).toBe("20-31 Jan 2027");
    expect(formatDateLabel("2027-04-24", "2027-05-02")).toBe("24 Apr - 2 May 2027");
    expect(formatDateLabel("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 - 2 Jan 2027");
  });
});

describe("isIsoDate", () => {
  it("rejects impossible and malformed dates", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2027-02-31")).toBe(false);
    expect(isIsoDate("10/09/2027")).toBe(false);
  });
});

describe("validateRaceListingInput", () => {
  it("accepts a complete race and trims whitespace", () => {
    const result = validateRaceListingInput({ ...valid, name: "  HYROX   Belfast " });
    expect(result.errors).toEqual([]);
    expect(result.value?.name).toBe("HYROX Belfast");
  });

  it("treats an empty end date as a one-day race", () => {
    expect(validateRaceListingInput({ ...valid, endDate: "" }).value?.endDate).toBeNull();
  });

  it("rejects non-https links, including javascript: URLs", () => {
    for (const url of ["javascript:alert(1)", "http://hyrox.com", "hyrox.com", ""]) {
      expect(validateRaceListingInput({ ...valid, url }).value).toBeUndefined();
    }
  });

  it("rejects unknown series/status, end before start, and missing fields", () => {
    expect(validateRaceListingInput({ ...valid, series: "OTHER" }).value).toBeUndefined();
    expect(validateRaceListingInput({ ...valid, status: "Sold out" }).value).toBeUndefined();
    expect(validateRaceListingInput({ ...valid, endDate: "2027-09-01" }).value).toBeUndefined();
    expect(validateRaceListingInput({}).errors.length).toBeGreaterThan(3);
    expect(validateRaceListingInput(null).value).toBeUndefined();
  });
});

describe("mergeEvents", () => {
  it("combines lists soonest first", () => {
    const extra = listingToUpcomingEvent({ ...validateRaceListingInput(valid).value!, id: "abc" });
    const base = [{ ...extra, id: "base", startDate: "2027-01-01" }];
    const merged = mergeEvents(base, [extra]);
    expect(merged.map((event) => event.id)).toEqual(["base", "listing-abc"]);
    expect(merged[1].dateLabel).toBe("10-12 Sep 2027");
  });
});
