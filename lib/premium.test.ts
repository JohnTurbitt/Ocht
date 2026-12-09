import { describe, expect, it } from "vitest";
import {
  FREE_FEATURES,
  PREMIUM_FEATURES,
  TRIAL_DAYS,
  formatPlanPrice,
  hasPremium,
  showPremiumChecklistStep,
} from "./premium";

describe("premium definitions", () => {
  it("offers a 7 day trial", () => {
    expect(TRIAL_DAYS).toBe(7);
  });

  it("lists the Táin as premium and sharing as free", () => {
    expect(PREMIUM_FEATURES.some((feature) => feature.includes("Táin"))).toBe(true);
    expect(FREE_FEATURES.some((feature) => /share/i.test(feature))).toBe(true);
    expect(PREMIUM_FEATURES.some((feature) => /share/i.test(feature))).toBe(false);
  });

  it("only counts an active subscription as premium", () => {
    expect(hasPremium({ subscription: "ACTIVE" })).toBe(true);
    expect(hasPremium({ subscription: "PAST_DUE" })).toBe(false);
    expect(hasPremium({ subscription: "FREE" })).toBe(false);
    expect(hasPremium(null)).toBe(false);
  });
});

describe("formatPlanPrice", () => {
  it("formats minor units in the plan currency with its interval", () => {
    expect(formatPlanPrice({ amount: 499, currency: "gbp", interval: "month" })).toEqual({
      amount: "£4.99",
      per: "/ month",
    });
  });

  it("drops pence on whole amounts", () => {
    expect(formatPlanPrice({ amount: 500, currency: "eur", interval: "year" })).toEqual({
      amount: "€5",
      per: "/ year",
    });
  });

  it("leaves the interval off a one-off price", () => {
    expect(formatPlanPrice({ amount: 1200, currency: "gbp", interval: null }).per).toBe("");
  });
});

describe("showPremiumChecklistStep", () => {
  it("waits until there is a report the plan can improve", () => {
    expect(showPremiumChecklistStep({ savedReportCount: 0, subscription: "FREE" })).toBe(false);
    expect(showPremiumChecklistStep({ savedReportCount: 1, subscription: "FREE" })).toBe(true);
  });

  it("never shows to someone who already has premium", () => {
    expect(showPremiumChecklistStep({ savedReportCount: 3, subscription: "ACTIVE" })).toBe(false);
  });
});
