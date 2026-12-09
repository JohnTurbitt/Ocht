import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { TRIAL_DAYS } from "@/lib/premium";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using Ocht race analytics and Ocht Premium.",
  alternates: { canonical: "/terms" },
};

// Draft wording, updated 2026-12-08: have it reviewed before relying on it,
// in particular the liability section, and add a governing-law clause.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="2026-12-08">
      <p>
        By using Ocht you agree to these terms. Reports are training guidance,
        not medical advice.
      </p>

      <h2>Race analysis</h2>
      <p>
        Ocht uses fixed calculations based on the splits and targets you enter;
        see <Link href="/calculations">how Ocht calculates reports</Link>.
        Results are estimates. Read them alongside your own coaching, recovery,
        health and race context.
      </p>

      <h2>Accounts</h2>
      <p>
        Keep your login details secure. Do not use another person&apos;s
        account or try to access reports that are not yours. We may suspend
        accounts that abuse the service.
      </p>

      <h2>Ocht Premium</h2>
      <p>
        Premium unlocks the full report, race planning, the Táin and the other
        features listed in the product. It is a recurring subscription billed
        through Stripe at the price shown before checkout, and it renews
        automatically until you cancel.
      </p>

      <h2>Free trial</h2>
      <p>
        First-time subscribers get a {TRIAL_DAYS}-day free trial. If you cancel
        before it ends you won&apos;t be charged; otherwise the subscription
        starts when the trial ends. Accounts that have subscribed before go
        straight to a paid subscription.
      </p>

      <h2>Cancellation</h2>
      <p>
        Cancel at any time in Settings, under Billing. Premium stays active
        until the end of the period you have paid for. See{" "}
        <Link href="/refunds">refunds and cancellation</Link>.
      </p>

      <h2>Availability and changes</h2>
      <p>
        Ocht changes as features improve. We aim to keep it available, but
        maintenance and third-party outages can happen. If we change these
        terms in a way that matters, we will update the date above and tell
        subscribers by email.
      </p>

      <h2>Liability</h2>
      <p>
        Ocht is provided as is. To the extent the law allows, we are not liable
        for training decisions, injuries or race results that follow from using
        it. Nothing in these terms limits rights you have under consumer law.
      </p>

      <h2>Contact</h2>
      <p>
        For questions about these terms, email{" "}
        <a href="mailto:support@ocht.app">support@ocht.app</a>.
      </p>
    </LegalPage>
  );
}
