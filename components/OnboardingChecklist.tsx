import { useState } from "react";
import type { AuthUser } from "@/lib/apiClient";
import { PREMIUM_SELF_SERVE_ENABLED } from "@/lib/featureFlags";
import {
  clearPremiumStepSkipped,
  persistPremiumStepSkipped,
  readPremiumStepSkipped,
} from "@/lib/preferences";
import { PREMIUM_PAUSED_NOTE, TRIAL_DAYS, showPremiumChecklistStep } from "@/lib/premium";

type OnboardingChecklistProps = {
  user: AuthUser;
  savedReportCount: number;
  billingLoading: boolean;
  onCreateReport: () => void;
  onResendVerification: () => Promise<void>;
  onStartCheckout: () => void;
  onDismiss: () => void;
};

type OnboardingStep = {
  id: string;
  title: string;
  detail: string;
  complete: boolean;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  /** Set aside by the athlete rather than done; shown as "Skipped" with an undo. */
  skipped?: boolean;
  onUndo?: () => void;
};

export function OnboardingChecklist({
  user,
  savedReportCount,
  billingLoading,
  onCreateReport,
  onResendVerification,
  onStartCheckout,
  onDismiss,
}: OnboardingChecklistProps) {
  const [premiumSkipped, setPremiumSkipped] = useState(() =>
    readPremiumStepSkipped(user.id),
  );

  function skipPremiumStep() {
    persistPremiumStepSkipped(user.id);
    setPremiumSkipped(true);
  }

  function undoSkipPremiumStep() {
    clearPremiumStepSkipped(user.id);
    setPremiumSkipped(false);
  }

  // Premium is only offered once there is a report it can improve.
  const offerPremium = showPremiumChecklistStep({
    savedReportCount,
    subscription: user.subscription,
  });

  const steps: OnboardingStep[] = [
    {
      id: "verify-email",
      title: "Verify email",
      detail: "Keeps password reset and account notices reliable.",
      complete: user.emailVerified,
      actionLabel: "Resend email",
      onAction: () => void onResendVerification(),
    },
    {
      id: "first-report",
      title: "Create first report",
      detail: "Save a baseline race breakdown to your account.",
      complete: savedReportCount > 0,
      actionLabel: "Create report",
      onAction: onCreateReport,
    },
    ...(offerPremium
      ? [
          {
            id: "premium",
            title: "Turn your report into a race plan",
            detail: PREMIUM_SELF_SERVE_ENABLED
              ? `Every leak ranked, your split plan and four weeks of sessions. ${TRIAL_DAYS} days free.`
              : PREMIUM_PAUSED_NOTE,
            complete: premiumSkipped,
            skipped: premiumSkipped,
            onUndo: undoSkipPremiumStep,
            ...(PREMIUM_SELF_SERVE_ENABLED
              ? {
                  actionLabel: billingLoading ? "Opening..." : `Start ${TRIAL_DAYS}-day free trial`,
                  onAction: () => onStartCheckout(),
                  disabled: billingLoading,
                }
              : {}),
            secondaryActionLabel: "Not now",
            onSecondaryAction: skipPremiumStep,
          } satisfies OnboardingStep,
        ]
      : []),
  ];
  const completedCount = steps.filter((step) => step.complete).length;

  if (completedCount === steps.length) {
    return null;
  }

  return (
    <section className="onboarding" aria-label="Account setup checklist">
      <div className="onboarding__header">
        <div>
          <p className="eyebrow">Account setup</p>
          <h2>Get race-ready</h2>
        </div>
        <div
          className="onboarding__progress"
          aria-label={`${completedCount} of ${steps.length} complete`}
        >
          <span>{completedCount}</span>/{steps.length}
        </div>
        <button
          className="onboarding__dismiss"
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss setup checklist"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="onboarding__steps">
        {steps.map((step) => (
          <div
            className={
              step.complete
                ? "onboarding__step onboarding__step--complete"
                : "onboarding__step"
            }
            key={step.id}
          >
            <span className="onboarding__check" aria-hidden="true" />
            <div>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </div>
            {!step.complete && (step.actionLabel || step.secondaryActionLabel) ? (
              <div className="onboarding__step-actions">
                {step.actionLabel && step.onAction ? (
                  <button
                    className="btn btn--secondary btn--sm"
                    type="button"
                    onClick={step.onAction}
                    disabled={step.disabled}
                  >
                    {step.actionLabel}
                  </button>
                ) : null}
                {step.secondaryActionLabel && step.onSecondaryAction ? (
                  <button
                    className="onboarding__step-later"
                    type="button"
                    onClick={step.onSecondaryAction}
                  >
                    {step.secondaryActionLabel}
                  </button>
                ) : null}
              </div>
            ) : null}
            {step.skipped ? (
              <span className="onboarding__done onboarding__done--skipped">
                Skipped
                {step.onUndo ? (
                  <button className="onboarding__step-later" type="button" onClick={step.onUndo}>
                    Undo
                  </button>
                ) : null}
              </span>
            ) : step.complete ? (
              <span className="onboarding__done">Done</span>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
