import Stripe from "stripe";
import { TRIAL_DAYS } from "./premium";

export type SubscriptionStatus = "FREE" | "ACTIVE" | "PAST_DUE" | "CANCELED";

export type SubscriptionOverride = "COMP" | "DISABLED";

export function effectiveSubscription(user: {
  subscription: SubscriptionStatus;
  subscriptionOverride: SubscriptionOverride | null;
}): SubscriptionStatus {
  if (user.subscriptionOverride === "COMP") {
    return "ACTIVE";
  }

  if (user.subscriptionOverride === "DISABLED") {
    return "FREE";
  }

  return user.subscription;
}

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }

  return new Stripe(secretKey);
}

export function getCheckoutPriceId() {
  const priceId = process.env.STRIPE_PRICE_ID;

  if (!priceId) {
    throw new Error("STRIPE_PRICE_ID is not configured.");
  }

  return priceId;
}

export function subscriptionStatusFromStripe(
  status: Stripe.Subscription.Status,
): SubscriptionStatus {
  if (status === "active" || status === "trialing") {
    return "ACTIVE";
  }

  if (status === "past_due" || status === "unpaid") {
    return "PAST_DUE";
  }

  if (status === "canceled" || status === "incomplete_expired") {
    return "CANCELED";
  }

  return "FREE";
}

// Only allow same-origin relative paths back into the app after checkout or the
// billing portal. Rejects anything that could redirect off-site (protocol-relative
// "//host", absolute URLs, or a bare "/" prefix bypass via backslashes).
/**
 * A free trial is for first-time subscribers only: anyone with a past Stripe
 * subscription on this customer, in any state, checks out without one.
 */
export function trialDaysForCustomer(
  subscriptions: Pick<Stripe.Subscription, "status">[],
): number | undefined {
  return subscriptions.length === 0 ? TRIAL_DAYS : undefined;
}

/**
 * Stripe sends people straight back to /app, the page that confirms the new
 * subscription. (Landing on "/" relied on the session-cookie redirect.)
 */
export function checkoutReturnUrls(appUrl: string, returnTo: string) {
  const base = `${appUrl.replace(/\/+$/, "")}/app`;
  const returnParam = returnTo !== "/" ? `&return_to=${encodeURIComponent(returnTo)}` : "";

  return {
    success_url: `${base}?checkout=success${returnParam}`,
    cancel_url: `${base}?checkout=cancelled${returnParam}`,
  };
}

export function sanitizeReturnPath(value: unknown, fallback: string): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("://") ||
    value.includes("\\")
  ) {
    return fallback;
  }

  return value;
}

export function subscriptionStatusFromStripeSubscriptions(
  subscriptions: Stripe.Subscription[],
): SubscriptionStatus {
  if (
    subscriptions.some((subscription) =>
      subscription.status === "active" || subscription.status === "trialing",
    )
  ) {
    return "ACTIVE";
  }

  if (
    subscriptions.some((subscription) =>
      subscription.status === "past_due" || subscription.status === "unpaid",
    )
  ) {
    return "PAST_DUE";
  }

  if (
    subscriptions.some((subscription) =>
      subscription.status === "canceled" ||
      subscription.status === "incomplete_expired",
    )
  ) {
    return "CANCELED";
  }

  return "FREE";
}
