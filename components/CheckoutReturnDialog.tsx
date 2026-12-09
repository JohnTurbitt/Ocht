"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { DEFAULT_PATCH, readAvatarPatch, resolvePatch, type PatchConfig } from "@/lib/avatarPatch";
import { OchtOrbit } from "./OchtOrbit";
import { PatchAvatar } from "./PatchAvatar";

export type CheckoutReturnPhase = "confirming" | "success" | "slow" | "cancelled";

type CheckoutReturnDialogProps = {
  phase: CheckoutReturnPhase;
  athleteName: string;
  raceCount: number;
  /** Where checkout was started from, e.g. Settings; null for the report. */
  returnLabel: string | null;
  onContinue: () => void;
  onCheckAgain: () => void;
  onClose: () => void;
};

/**
 * Coming back from Stripe: a persistent confirming state while the
 * subscription syncs, then the Premium ending (or a calm cancel / delay),
 * instead of toasts that vanish before the answer arrives.
 */
export function CheckoutReturnDialog({
  phase,
  athleteName,
  raceCount,
  returnLabel,
  onContinue,
  onCheckAgain,
  onClose,
}: CheckoutReturnDialogProps) {
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<PatchConfig>(DEFAULT_PATCH);
  useEffect(() => setConfig(readAvatarPatch()), []);
  const firstName = athleteName.trim().split(/\s+/)[0] || "athlete";
  const name = athleteName.trim() || "8";
  const premium = phase === "success";
  const patch = resolvePatch(
    { ...config, thread: premium ? "gold" : config.thread === "gold" ? "lime" : config.thread },
    { name, raceCount, premium },
  );

  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // Move focus to the first action whenever the outcome changes.
  useEffect(() => {
    cardRef.current?.querySelector<HTMLElement>("a[href], button:not([disabled])")?.focus();
  }, [phase]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && phase !== "confirming") onClose();
  }

  return createPortal(
    <div className="auth-dialog checkout-return" onKeyDown={handleKeyDown}>
      <div className="auth-dialog__scrim" aria-hidden="true" />
      <div
        ref={cardRef}
        className={`auth-dialog__card checkout-return__card checkout-return__card--${phase}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="checkout-return__body" role="status" aria-live="polite">
          {phase === "cancelled" ? (
            <PatchAvatar patch={patch} size={120} />
          ) : (
            <OchtOrbit size={phase === "slow" ? 140 : 200} className={premium ? "ocht-orbit--gold" : undefined} />
          )}

          {phase === "confirming" ? (
            <>
              <h2 id={titleId} className="auth-dialog__done-title">Stitching your gold thread</h2>
              <ol className="checkout-return__steps">
                <li className="is-done">Payment details received</li>
                <li>Turning on Premium…</li>
              </ol>
              <p className="auth-dialog__done-copy">This usually takes a few seconds. You can stay on this page.</p>
            </>
          ) : null}

          {phase === "success" ? (
            <>
              <span className="auth-dialog__eyebrow auth-dialog__eyebrow--gold">Ocht Premium</span>
              <h2 id={titleId} className="auth-dialog__done-title">You&apos;re Premium, {firstName}</h2>
              <div className="auth-dialog__first-patch">
                <PatchAvatar patch={patch} size={60} />
                <span>
                  <strong>Your patches are now gold thread</strong>
                  Every race you log from here is stitched in gold too.
                </span>
              </div>
              <button className="btn btn--cut btn--lg checkout-return__gold" type="button" onClick={onContinue}>
                {returnLabel ? `Back to ${returnLabel}` : "See your race plan"}
              </button>
            </>
          ) : null}

          {phase === "slow" ? (
            <>
              <h2 id={titleId} className="auth-dialog__done-title">Your checkout went through</h2>
              <p className="auth-dialog__done-copy">
                Stripe is taking a little longer than usual to confirm it. You don&apos;t need to pay
                again. Carry on and Premium will switch on by itself.
              </p>
              <div className="checkout-return__actions">
                <button className="btn btn--primary btn--cut btn--lg" type="button" onClick={onCheckAgain}>
                  Check again
                </button>
                <button className="btn btn--secondary btn--cut btn--lg" type="button" onClick={onClose}>
                  {returnLabel ? `Back to ${returnLabel}` : "Back to my report"}
                </button>
              </div>
              <p className="checkout-return__help">
                Still not on in an hour? <Link href="/contact">Contact us</Link> and quote your email.
              </p>
            </>
          ) : null}

          {phase === "cancelled" ? (
            <>
              <h2 id={titleId} className="auth-dialog__done-title">No charge made</h2>
              <p className="auth-dialog__done-copy">
                Your report is exactly as you left it. Premium is here whenever you want the full plan.
              </p>
              <button className="btn btn--primary btn--cut btn--lg" type="button" onClick={onClose}>
                {returnLabel ? `Back to ${returnLabel}` : "Back to my report"}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
