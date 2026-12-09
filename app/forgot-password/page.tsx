import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { ForgotPasswordForm } from "@/components/PasswordResetForms";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request a password reset link for your Ocht account.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForgotPasswordPage() {
  return (
    <LegalPage title="Reset your password">
      <p>
        Enter the email on your Ocht account. If an account exists, Ocht will
        send a reset link that expires in 30 minutes.
      </p>
      <ForgotPasswordForm />
    </LegalPage>
  );
}
