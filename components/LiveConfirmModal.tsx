// Shared confirm dialog for the dedicated live tap-to-lap pages (setup +
// tracker) — replaces window.confirm/alert so these prompts match the
// dark acid-green live theme instead of the browser's native chrome.
// Used by LiveSessionTracker (stop session) and app/app/live/page.tsx
// (resume an unfinished session).

import { useRef } from "react";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";

type LiveConfirmModalProps = {
  title: string;
  body: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
  // Optional non-destructive middle choice (e.g. "Save laps & leave"), shown
  // between the safe primary and the destructive secondary.
  neutralLabel?: string;
  onNeutral?: () => void;
};

export function LiveConfirmModal({
  title,
  body,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  neutralLabel,
  onNeutral,
}: LiveConfirmModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Escape takes the primary action, which is always the safe/keep option.
  useDialogFocus(dialogRef, onPrimary);

  return (
    <>
      <div className="live-confirm-backdrop" aria-hidden="true" />
      <div
        ref={dialogRef}
        className="live-confirm"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <p className="live-confirm__title">{title}</p>
        <p className="live-confirm__body">{body}</p>
        <div className="live-confirm__actions">
          <button
            type="button"
            className="live-confirm__primary"
            onClick={onPrimary}
          >
            {primaryLabel}
          </button>
          {neutralLabel && onNeutral ? (
            <button
              type="button"
              className="live-confirm__neutral"
              onClick={onNeutral}
            >
              {neutralLabel}
            </button>
          ) : null}
          <button
            type="button"
            className="live-confirm__secondary"
            onClick={onSecondary}
          >
            {secondaryLabel}
          </button>
        </div>
      </div>
    </>
  );
}
