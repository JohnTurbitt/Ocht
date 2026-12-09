import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { VerifyEmailForm } from "@/components/PasswordResetForms";

export const metadata: Metadata = {
  title: "Verify Email",
  description: "Verify the email address on your Ocht account.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function VerifyEmailPage() {
  return (
    <LegalPage title="Verify your email">
      <p>
        Confirm your email address so account recovery and important account
        messages work reliably.
      </p>
      <VerifyEmailForm />
    </LegalPage>
  );
}
