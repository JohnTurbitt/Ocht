import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Ocht for support, billing and account requests.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <LegalPage title="Contact Ocht">
      <p>
        For account, billing, privacy or product help, email{" "}
        <a href="mailto:support@ocht.app">support@ocht.app</a>.
      </p>

      <h2>Feedback</h2>
      <p>
        Spotted a number that looks wrong, or want something added?{" "}
        <a href="mailto:support@ocht.app?subject=Ocht%20feedback">
          Send feedback
        </a>{" "}
        with the race format and the report it was about.
      </p>

      <h2>What to include</h2>
      <ul>
        <li>The email on your Ocht account.</li>
        <li>What you were trying to do, and what happened instead.</li>
        <li>For billing, the payment date. Never send card details.</li>
      </ul>

      <h2>Response time</h2>
      <p>Every email is read and answered by a person, not a bot.</p>
    </LegalPage>
  );
}
