import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { TRIAL_DAYS } from "@/lib/premium";

export const metadata: Metadata = {
  title: "Refunds and Cancellation",
  description: "How Ocht subscriptions, cancellation and refund requests work.",
  alternates: { canonical: "/refunds" },
};

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds and cancellation" updated="2026-12-08">
      <p>
        Ocht Premium is billed through Stripe. Manage or cancel it any time in{" "}
        <Link href="/settings">Settings, under Billing</Link>, which opens the
        Stripe billing portal.
      </p>

      <h2>Free trial</h2>
      <p>
        First-time subscribers get a {TRIAL_DAYS}-day free trial. Cancel before
        it ends and you won&apos;t be charged. Accounts that have subscribed
        before don&apos;t get another trial.
      </p>

      <h2>Cancellation</h2>
      <p>
        Cancelling stops the next renewal. Premium stays active until the end of
        the period you have paid for, then your account returns to the free
        plan with all your reports kept.
      </p>

      <h2>Refund requests</h2>
      <p>
        If you think a payment was made in error, email us with your account
        email and the payment date. Refunds are reviewed case by case.
      </p>

      <h2>Billing problems</h2>
      <p>
        If a payment fails, Stripe retries it and Ocht shows a notice in the
        app. Premium features pause until the subscription is active again.
      </p>

      <h2>Contact</h2>
      <p>
        For billing help, email{" "}
        <a href="mailto:support@ocht.app?subject=Billing">support@ocht.app</a>.
      </p>
    </LegalPage>
  );
}
