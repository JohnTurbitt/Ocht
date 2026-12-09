import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { ResetPasswordForm } from "@/components/PasswordResetForms";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your Ocht account.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ResetPasswordPage() {
  return (
    <LegalPage title="Set a new password">
      <p>
        Choose a new password for your Ocht account. Reset links can only be
        used once.
      </p>
      <ResetPasswordForm />
    </LegalPage>
  );
}
