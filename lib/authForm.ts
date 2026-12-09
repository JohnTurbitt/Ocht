// Client-side checks for the log in / join dialog, so mistakes show next to
// the field before anything is sent. The server re-validates every request.

export type AuthMode = "login" | "signup";
export type AuthField = "name" | "email" | "password";
export type AuthFieldErrors = Partial<Record<AuthField, string>>;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

/** Fields in the order they appear, so focus lands on the first mistake. */
const FIELD_ORDER: AuthField[] = ["name", "email", "password"];

export function validateAuthForm(
  mode: AuthMode,
  values: { email: string; password: string; name?: string },
): AuthFieldErrors {
  const errors: AuthFieldErrors = {};

  if (mode === "signup" && !values.name?.trim()) {
    errors.name = "Add a name. It goes on your report and patches.";
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter an email like name@example.com";
  }

  // Logging in only needs a password; the length rule is for new accounts.
  if (mode === "login" && values.password.length === 0) {
    errors.password = "Enter your password";
  } else if (mode === "signup" && values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  }

  return errors;
}

export function firstInvalidField(errors: AuthFieldErrors): AuthField | null {
  return FIELD_ORDER.find((field) => errors[field]) ?? null;
}
