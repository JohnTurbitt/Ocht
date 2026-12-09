"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { AuthFormInput } from "@/lib/apiClient";
import { DEFAULT_PATCH, resolvePatch } from "@/lib/avatarPatch";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { usePlanPrice } from "@/lib/hooks/usePlanPrice";
import { FREE_FEATURES, PREMIUM_FEATURES, TRIAL_DAYS } from "@/lib/premium";
import {
  MIN_PASSWORD_LENGTH,
  firstInvalidField,
  validateAuthForm,
  type AuthField,
  type AuthFieldErrors,
  type AuthMode,
} from "@/lib/authForm";
import { OchtOrbit } from "./OchtOrbit";
import { PatchAvatar } from "./PatchAvatar";

type AuthDialogProps = {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
  /** Both reject with a readable Error when the server says no. */
  onLogin: (input: AuthFormInput) => Promise<void>;
  onSignup: (input: AuthFormInput) => Promise<void>;
  /** "checkout": opened from a paywall, so continue straight to the trial after joining. */
  intent?: "checkout" | null;
  /** Starts the Premium trial checkout; resolves only if it fails to leave the page. */
  onStartTrial: () => Promise<void>;
};

type Phase = "form" | "submitting" | "done";

// How long the welcome orbit plays before the dialog gets out of the way.
const DONE_HOLD_MS = 1800;

/**
 * Log in and join, as a centred dialog on desktop and a full-height sheet on
 * phones. Errors show under each field; success plays the Ocht orbit.
 */
export function AuthDialog({
  mode,
  onModeChange,
  onClose,
  onLogin,
  onSignup,
  intent = null,
  onStartTrial,
}: AuthDialogProps) {
  const titleId = useId();
  const fieldId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<Partial<Record<AuthField, HTMLInputElement | null>>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [startingTrial, setStartingTrial] = useState(false);
  const price = usePlanPrice();
  const toCheckout = intent === "checkout";
  const isSignup = mode === "signup";
  // After a plain sign-up the athlete chooses free or trial; nothing is pushed on them.
  const showChoice = phase === "done" && isSignup && !toCheckout;
  const firstName = name.trim().split(/\s+/)[0] || "athlete";
  // Until they type a name the patch carries the brand 8, not a stray letter.
  const patch = resolvePatch(DEFAULT_PATCH, { name: name.trim() || "8", raceCount: 0, premium: false });
  const passwordLongEnough = password.length >= MIN_PASSWORD_LENGTH;

  // Focus trap, Escape and focus return; then lock the page behind the dialog.
  useDialogFocus(dialogRef, requestClose);
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // Start in the first field, and again whenever the tab changes.
  useEffect(() => {
    inputRefs.current[isSignup ? "name" : "email"]?.focus();
  }, [isSignup]);

  useEffect(() => {
    // Only the welcome-back screen gets out of the way by itself.
    if (phase !== "done" || isSignup || toCheckout) return;
    const timer = window.setTimeout(onClose, DONE_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [phase, isSignup, toCheckout, onClose]);

  // Re-check as they type once they've tried to submit, so errors clear live.
  useEffect(() => {
    if (attempted) setErrors(validateAuthForm(mode, { email, password, name }));
  }, [attempted, mode, email, password, name]);

  function switchMode(next: AuthMode) {
    if (phase === "submitting" || next === mode) return;
    setAttempted(false);
    setErrors({});
    setFormError(null);
    onModeChange(next);
  }

  function requestClose() {
    if (phase !== "submitting") onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "form") return;

    const nextErrors = validateAuthForm(mode, { email, password, name });
    setAttempted(true);
    setErrors(nextErrors);
    setFormError(null);

    const invalid = firstInvalidField(nextErrors);
    if (invalid) {
      inputRefs.current[invalid]?.focus();
      return;
    }

    setPhase("submitting");
    try {
      if (isSignup) {
        await onSignup({ email: email.trim(), password, name: name.trim() });
      } else {
        await onLogin({ email: email.trim(), password });
      }
      setPassword("");
      setPhase("done");
      if (toCheckout) void startTrial();
    } catch (error) {
      setPhase("form");
      setFormError(
        error instanceof Error && error.message
          ? error.message
          : isSignup
            ? "Ocht couldn't create your account. Try again."
            : "Ocht couldn't log you in. Try again.",
      );
      inputRefs.current.email?.focus();
    }
  }

  async function startTrial() {
    setStartingTrial(true);
    try {
      await onStartTrial();
    } finally {
      // Still here means checkout didn't open; the page shows why.
      setStartingTrial(false);
    }
  }

  function fieldProps(field: AuthField) {
    const error = errors[field];
    return {
      id: `${fieldId}-${field}`,
      ref: (element: HTMLInputElement | null) => {
        inputRefs.current[field] = element;
      },
      className: "auth-dialog__input",
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${fieldId}-${field}-error` : undefined,
    };
  }

  function fieldError(field: AuthField) {
    return errors[field] ? (
      <span className="auth-dialog__error" id={`${fieldId}-${field}-error`}>
        {errors[field]}
      </span>
    ) : null;
  }

  const closeButton = (
    <button
      className="auth-dialog__close"
      type="button"
      onClick={requestClose}
      aria-label="Close"
      disabled={phase === "submitting"}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );

  // Portalled to <body>: the header it opens from is sticky and blurred, which
  // would otherwise trap a fixed-position dialog inside the header's box.
  return createPortal(
    <div className="auth-dialog">
      <div className="auth-dialog__scrim" onClick={requestClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        className={`auth-dialog__card auth-dialog__card--${showChoice ? "choice" : phase === "done" ? "done" : mode}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span className="auth-dialog__grip" aria-hidden="true" />

        {showChoice ? (
          <div className="auth-dialog__choice" role="status">
            <div className="auth-dialog__choice-head">
              <OchtOrbit size={84} />
              <div>
                <span className="auth-dialog__eyebrow auth-dialog__eyebrow--ok">Account created</span>
                <h2 id={titleId} className="auth-dialog__done-title">
                  You&apos;re in, {firstName}. How do you want to start?
                </h2>
              </div>
              {closeButton}
            </div>
            <div className="auth-dialog__choices">
              <section className="auth-dialog__option auth-dialog__option--free" aria-labelledby={`${titleId}-free`}>
                <span className="auth-dialog__eyebrow">Free, always</span>
                <h3 id={`${titleId}-free`}>Build a free report</h3>
                <ul>
                  {FREE_FEATURES.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <button className="btn btn--primary btn--cut btn--lg btn--block" type="button" onClick={onClose}>
                  Build my free report
                </button>
                <span className="auth-dialog__option-note">No card needed</span>
              </section>
              <section className="auth-dialog__option auth-dialog__option--premium" aria-labelledby={`${titleId}-trial`}>
                <span className="auth-dialog__eyebrow auth-dialog__eyebrow--gold">Ocht Premium · {TRIAL_DAYS} days free</span>
                <h3 id={`${titleId}-trial`}>Try Premium free</h3>
                <p>Everything in free, plus:</p>
                <ul>
                  {PREMIUM_FEATURES.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <button
                  className="btn btn--cut btn--lg btn--block auth-dialog__trial"
                  type="button"
                  onClick={() => void startTrial()}
                  disabled={startingTrial}
                  aria-busy={startingTrial}
                >
                  {startingTrial ? <OchtOrbit size={26} tone="inline" /> : null}
                  {startingTrial ? "Opening secure checkout" : `Start ${TRIAL_DAYS}-day free trial`}
                </button>
                <span className="auth-dialog__option-note">
                  {price ? `Then ${price.amount} ${price.per}. ` : ""}Cancel before day {TRIAL_DAYS} and you won&apos;t be
                  charged. Payments by Stripe.
                </span>
              </section>
            </div>
            <p className="auth-dialog__choice-foot">
              Not sure yet? Start free. You can try Premium any time from your report or Settings.
            </p>
          </div>
        ) : phase === "done" ? (
          <div className="auth-dialog__done" role="status">
            <OchtOrbit size={200} />
            <h2 id={titleId} className="auth-dialog__done-title">
              {isSignup ? `You're in, ${firstName}` : "Welcome back"}
            </h2>
            {toCheckout ? (
              <>
                <p className="auth-dialog__done-copy">
                  {startingTrial ? "Taking you to secure checkout…" : "Your report is saved."}
                </p>
                <button className="auth-dialog__link" type="button" onClick={onClose}>
                  {startingTrial ? "Not now, take me to my report" : "Back to my report"}
                </button>
              </>
            ) : (
              <p className="auth-dialog__done-copy">Taking you to your races</p>
            )}
          </div>
        ) : (
          <>
            {isSignup ? (
              <aside className="auth-dialog__patch-panel" aria-hidden="true">
                <span className="auth-dialog__eyebrow">Your collection starts here</span>
                <PatchAvatar patch={patch} size={150} />
                <span className="auth-dialog__patch-name">{name.trim() || "Your name"}</span>
                <span className="auth-dialog__patch-copy">
                  <strong>Your first patch</strong>
                  Stitched when you log your first race. One more for every race after.
                </span>
              </aside>
            ) : null}

            <div className="auth-dialog__body">
              <div className="auth-dialog__top">
                <span className="auth-dialog__mark">
                  <OchtOrbit size={44} />
                  <span className="auth-dialog__eyebrow">{isSignup ? "Free · no card" : "Welcome back"}</span>
                </span>
                {closeButton}
              </div>

              <h2 id={titleId} className="auth-dialog__title">
                {isSignup ? "Join Ocht" : "Log in to Ocht"}
              </h2>

              <div className="auth-dialog__tabs">
                <button type="button" aria-pressed={!isSignup} onClick={() => switchMode("login")}>
                  Log in
                </button>
                <button type="button" aria-pressed={isSignup} onClick={() => switchMode("signup")}>
                  Join Ocht
                </button>
              </div>

              {isSignup ? (
                <div className="auth-dialog__patch-row" aria-hidden="true">
                  <PatchAvatar patch={patch} size={52} />
                  <span>
                    <strong>{name.trim() || "Your first patch"}</strong>
                    Stitched when you log your first race
                  </span>
                </div>
              ) : null}

              {formError ? (
                <div className="auth-dialog__alert" role="alert">
                  {formError}{" "}
                  {!isSignup ? <Link href="/forgot-password">Reset your password</Link> : null}
                </div>
              ) : null}

              <form className="auth-dialog__form" onSubmit={handleSubmit} noValidate>
                {isSignup ? (
                  <div className="auth-dialog__field">
                    <label htmlFor={`${fieldId}-name`}>Your name</label>
                    <input
                      {...fieldProps("name")}
                      type="text"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={60}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                    {fieldError("name")}
                  </div>
                ) : null}

                <div className="auth-dialog__field">
                  <label htmlFor={`${fieldId}-email`}>Email</label>
                  <input
                    {...fieldProps("email")}
                    type="email"
                    name="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                  {fieldError("email")}
                </div>

                <div className="auth-dialog__field">
                  <div className="auth-dialog__label-row">
                    <label htmlFor={`${fieldId}-password`}>Password</label>
                    {!isSignup ? <Link href="/forgot-password">Forgot password?</Link> : null}
                  </div>
                  <div className="auth-dialog__password">
                    <input
                      {...fieldProps("password")}
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete={isSignup ? "new-password" : "current-password"}
                      required
                      minLength={isSignup ? MIN_PASSWORD_LENGTH : undefined}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      aria-describedby={
                        isSignup && !errors.password ? `${fieldId}-password-rule` : fieldProps("password")["aria-describedby"]
                      }
                    />
                    <button
                      className="auth-dialog__eye"
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((shown) => !shown)}
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                        <circle cx="12" cy="12" r="3" />
                        {showPassword ? <path d="M4 20 20 4" strokeLinecap="round" /> : null}
                      </svg>
                    </button>
                  </div>
                  {isSignup && !errors.password ? (
                    <span
                      className={passwordLongEnough ? "auth-dialog__rule is-met" : "auth-dialog__rule"}
                      id={`${fieldId}-password-rule`}
                    >
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                        <path d="M5 12l5 5L19 7" />
                      </svg>
                      At least {MIN_PASSWORD_LENGTH} characters
                    </span>
                  ) : (
                    fieldError("password")
                  )}
                </div>

                <button className="btn btn--primary btn--cut btn--lg btn--block auth-dialog__submit" type="submit" aria-busy={phase === "submitting"}>
                  {phase === "submitting" ? <OchtOrbit size={26} tone="inline" /> : null}
                  {phase === "submitting"
                    ? isSignup
                      ? "Creating your account"
                      : "Logging in"
                    : isSignup
                      ? "Join free"
                      : "Log in"}
                </button>

                {isSignup ? (
                  <p className="auth-dialog__terms">
                    By joining you agree to the <Link href="/terms">Terms</Link> and{" "}
                    <Link href="/privacy">Privacy policy</Link>.
                  </p>
                ) : (
                  <p className="auth-dialog__switch">
                    New here?{" "}
                    <button type="button" onClick={() => switchMode("signup")}>
                      Join Ocht free
                    </button>
                  </p>
                )}
              </form>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
