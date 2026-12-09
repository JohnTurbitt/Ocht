// What Ocht Premium is, in one place: the trial, the free and premium lists
// every upsell shows, and the access check. Keep the lists in step with what
// the code actually gates (ReportPanel, RaceBlueprint, FitnessInsights, the
// Táin, custom formats, gold thread) so nothing free reads as paywalled.

import type { SubscriptionStatus } from "./billing";

export const TRIAL_DAYS = 7;

export const SUPPORT_EMAIL = "support@ocht.app";

/** Shown in place of checkout while self-serve Premium is switched off. */
export const PREMIUM_PAUSED_NOTE = `New Premium sign-ups are paused right now. Email ${SUPPORT_EMAIL} and we'll let you know when they reopen.`;

export const FREE_FEATURES = [
  "Unlimited race reports, saved to your account",
  "Race overview, flow map, target and readiness",
  "Your two biggest time leaks",
  "Athlete type and roxzone cost",
  "Share posters and your patch collection",
  "Live tracker, progress and records",
] as const;

export const PREMIUM_FEATURES = [
  "Every leak ranked, with the fix for each",
  "Your next-race split plan and target times",
  "Pace decay, station index and hangover",
  "Four-week playbook and target simulator",
  "The Táin: your season as an eight-chapter map",
  "Custom formats, Strava insights, gold thread",
] as const;

export function hasPremium(user: { subscription: SubscriptionStatus } | null | undefined) {
  return user?.subscription === "ACTIVE";
}

/** The plan price as Stripe reports it: minor units, ISO currency, billing interval. */
export type PlanPrice = {
  amount: number;
  currency: string;
  interval: "day" | "week" | "month" | "year" | null;
};

export function formatPlanPrice(price: PlanPrice) {
  const major = price.amount / 100;
  const amount = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: price.currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
  }).format(major);

  return { amount, per: price.interval ? `/ ${price.interval}` : "" };
}

/** Premium is offered in the checklist only once there is a report it can improve. */
export function showPremiumChecklistStep({
  savedReportCount,
  subscription,
}: {
  savedReportCount: number;
  subscription: SubscriptionStatus;
}) {
  return savedReportCount > 0 && subscription !== "ACTIVE";
}
