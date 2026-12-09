import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Ocht handles account, billing, Strava and race report data.",
  alternates: { canonical: "/privacy" },
};

// Draft wording, updated 2026-12-08: have it reviewed before relying on it,
// and add the controller's legal name and address under "Who we are".
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="2026-12-08">
      <p>
        Ocht stores the account and race data it needs to analyse your races,
        save your reports and run your subscription. This page says what that
        data is, who else handles it, and how to get it back or delete it.
      </p>

      <h2>Who we are</h2>
      <p>
        Ocht is responsible for the personal data described here. For any
        privacy question or request, email{" "}
        <a href="mailto:support@ocht.app">support@ocht.app</a>.
      </p>

      <h2>Data we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email address, optional display name
          and a hashed password.
        </li>
        <li>
          <strong>Race reports:</strong> the splits, targets and race details
          you enter, and the reports Ocht builds from them.
        </li>
        <li>
          <strong>Subscription:</strong> your plan status and Stripe customer
          reference. Card details go to Stripe and never reach Ocht.
        </li>
        <li>
          <strong>Strava, if you connect it:</strong> your Strava athlete ID,
          access tokens (stored encrypted), and training estimates Ocht derives
          from your activities, such as heart-rate threshold, aerobic
          decoupling and training load.
        </li>
        <li>
          <strong>On your device:</strong> a session cookie that keeps you
          signed in, and local storage for settings like theme and distance
          units.
        </li>
      </ul>

      <h2>How data is used</h2>
      <p>
        To sign you in, build and save your reports, unlock Premium while your
        subscription is active, fill in race details from Strava when you ask
        it to, and send account emails such as verification and password
        resets. Ocht does not sell your data or use it for advertising.
      </p>

      <h2>Connected services</h2>
      <ul>
        <li>
          <strong>Stripe</strong> handles checkout, billing and the
          subscription portal.
        </li>
        <li>
          <strong>Strava</strong> shares your activity and profile data, only
          if you connect your account. You can disconnect in Settings at any
          time.
        </li>
        <li>
          <strong>Resend</strong> delivers account emails.
        </li>
        <li>
          <strong>Vercel</strong> hosts Ocht and, only if you accept analytics,
          records cookieless product events such as report generation and
          checkout starts. Passwords, payment details, race splits and email
          addresses are never sent in those events.
        </li>
        <li>
          <strong>Neon</strong> hosts the database where your account and
          reports are stored.
        </li>
      </ul>
      <p>
        You can change your analytics choice at any time with &quot;Cookie
        preferences&quot; in the footer.
      </p>

      <h2>Your rights</h2>
      <p>
        You can access, correct, export or delete your data, and object to or
        restrict how it is used. Download a copy or delete your account in{" "}
        <Link href="/settings">Settings, under Your data</Link>. For anything
        else, email us. You can also complain to your local data protection
        authority.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        Account and report data is kept while your account exists. Deleting
        your account removes it, disconnects Strava and cancels any active
        subscription. Stripe keeps its own billing records as the law requires.
      </p>
    </LegalPage>
  );
}
