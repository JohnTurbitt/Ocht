"use client";

import { useEffect, useState } from "react";
import { getPlanPrice } from "@/lib/apiClient";
import { TRIAL_DAYS, formatPlanPrice, type PlanPrice } from "@/lib/premium";

// One request per page load, shared by every paywall, the join choice and Settings.
let pending: Promise<{ price: PlanPrice | null; trialDays: number }> | null = null;

/** The live Stripe price, formatted; null until it loads or if Stripe can't be reached. */
export function usePlanPrice() {
  const [price, setPrice] = useState<PlanPrice | null>(null);

  useEffect(() => {
    let cancelled = false;
    pending ??= getPlanPrice().catch(() => {
      pending = null;
      return { price: null, trialDays: TRIAL_DAYS };
    });
    void pending.then((result) => {
      if (!cancelled) setPrice(result.price);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return price ? formatPlanPrice(price) : null;
}
