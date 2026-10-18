"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEFAULT_PATCH, readAvatarPatch, resolvePatch, type PatchConfig } from "@/lib/avatarPatch";
import { PREMIUM_SELF_SERVE_ENABLED } from "@/lib/featureFlags";
import { usePlanPrice } from "@/lib/hooks/usePlanPrice";
import { PREMIUM_FEATURES, SUPPORT_EMAIL, TRIAL_DAYS } from "@/lib/premium";
import { OchtOrbit } from "./OchtOrbit";
import { PatchAvatar } from "./PatchAvatar";

type PremiumPaywallProps = {
  id?: string;
  signedIn: boolean;
  athleteName: string;
  raceCount: number;
  billingLoading: boolean;
  /** Signed in: start the trial checkout. */
  onStartTrial: () => void;
  /** Signed out: join first, then continue to checkout. */
  onJoinThenUnlock: () => void;
};

/**
 * Premium as a patch: the athlete's own patch, restitched in gold thread, with
 * the plan, the live price and the terms before anyone is sent to Stripe.
 */
export function PremiumPaywall({
  id,
  signedIn,
  athleteName,
  raceCount,
  billingLoading,
  onStartTrial,
  onJoinThenUnlock,
}: PremiumPaywallProps) {
  const price = usePlanPrice();
  // The saved patch lives in this browser; read it after mount to match the server render.
  const [config, setConfig] = useState<PatchConfig>(DEFAULT_PATCH);
  useEffect(() => setConfig(readAvatarPatch()), []);
  // Without a name the patch carries the brand 8, not a stray "O".
  const name = athleteName.trim() || "8";
  const goldPatch = resolvePatch({ ...config, thread: "gold" }, { name, raceCount, premium: true });

  return (
    <section id={id} className="premium-paywall report-scroll-anchor" aria-labelledby="premium-paywall-title">
      <div className="premium-paywall__patch">
        <span className="premium-paywall__eyebrow">Your collection, upgraded</span>
        <PatchAvatar patch={goldPatch} size={180} className="premium-paywall__gold" labelled />
        <span className="premium-paywall__name">{athleteName.trim() || "Your patch"}</span>
        <span className="premium-paywall__patch-copy">
          Premium stitches your patch in gold thread, and every race after.
        </span>
      </div>

      <div className="premium-paywall__body">
        <span className="premium-paywall__eyebrow premium-paywall__eyebrow--gold">Ocht Premium</span>
        <h3 id="premium-paywall-title">Turn this report into a race plan.</h3>
        <ul className="premium-paywall__features">
          {PREMIUM_FEATURES.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>

        {PREMIUM_SELF_SERVE_ENABLED ? (
          <div className="premium-paywall__offer">
            <div className="premium-paywall__price">
              <span className="premium-paywall__trial">{TRIAL_DAYS} days free, then</span>
              <span className="premium-paywall__amount">
                {price ? (
                  <>
                    <strong>{price.amount}</strong> {price.per}
                  </>
                ) : (
                  <strong>Ocht Premium</strong>
                )}
              </span>
              <span className="premium-paywall__terms">
                Cancel before day {TRIAL_DAYS} and you won&apos;t be charged
              </span>
            </div>
            <div className="premium-paywall__actions">
              {signedIn ? (
                <button
                  className="btn btn--primary btn--cut btn--lg premium-paywall__cta"
                  type="button"
                  onClick={onStartTrial}
                  disabled={billingLoading}
                  aria-busy={billingLoading}
                  data-analytics-source="paywall"
                >
                  {billingLoading ? <OchtOrbit size={26} tone="inline" /> : null}
                  {billingLoading ? "Opening secure checkout" : `Start ${TRIAL_DAYS}-day free trial`}
                </button>
              ) : (
                <button
                  className="btn btn--primary btn--cut btn--lg premium-paywall__cta"
                  type="button"
                  onClick={onJoinThenUnlock}
                  data-analytics-source="paywall"
                >
                  Join free, then unlock
                </button>
              )}
              <span className="premium-paywall__secure">
                Payments by Stripe · <Link href="/refunds">Refund policy</Link>
              </span>
            </div>
          </div>
        ) : (
          <p className="premium-paywall__beta">
            Premium is open to beta testers right now. Email{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> for early access.
          </p>
        )}
      </div>
    </section>
  );
}
