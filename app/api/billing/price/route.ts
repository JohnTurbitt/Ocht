import { NextResponse } from "next/server";
import { getCheckoutPriceId, getStripe } from "@/lib/billing";
import { logServerError } from "@/lib/logging";
import { TRIAL_DAYS, type PlanPrice } from "@/lib/premium";

// The paywall shows exactly what Stripe will charge, read from the configured
// price rather than hard-coded. Cached briefly so every report doesn't hit Stripe.
const CACHE_MS = 10 * 60 * 1000;
let cached: { price: PlanPrice; at: number } | null = null;

export async function GET() {
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return NextResponse.json({ price: cached.price, trialDays: TRIAL_DAYS });
  }

  try {
    const stripePrice = await getStripe().prices.retrieve(getCheckoutPriceId());

    if (stripePrice.unit_amount === null) {
      return NextResponse.json({ price: null, trialDays: TRIAL_DAYS });
    }

    const price: PlanPrice = {
      amount: stripePrice.unit_amount,
      currency: stripePrice.currency,
      interval: stripePrice.recurring?.interval ?? null,
    };
    cached = { price, at: Date.now() };

    return NextResponse.json({ price, trialDays: TRIAL_DAYS });
  } catch (error) {
    // No price is a soft failure: the paywall still works, it just omits the amount.
    logServerError("Plan price lookup failed", error);
    return NextResponse.json({ price: null, trialDays: TRIAL_DAYS });
  }
}
