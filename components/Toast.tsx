export type ToastTone = "error" | "success";

export type ToastMessage = {
  id: number;
  title: string;
  message: string;
  tone: ToastTone;
  // Optional inline action, e.g. Undo after a delete.
  action?: { label: string; onAction: () => void };
};

type ToastProps = {
  toast: ToastMessage | null;
  onDismiss: () => void;
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {tone === "success" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5l2.5 2.5 4.5-5" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16.5v.5" />
        </>
      )}
    </svg>
  );
}

// The polite live region stays mounted so screen readers announce a toast
// when it appears; a region inserted together with its text is often missed.
export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <div aria-live="polite" aria-atomic="true">
      {toast ? (
        <div
          key={toast.id}
          className={`toast toast--${toast.tone}`}
          role={toast.tone === "error" ? "alert" : undefined}
        >
          <span className="toast__icon" aria-hidden="true">
            <ToastIcon tone={toast.tone} />
          </span>
          <div className="toast__body">
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
            {toast.action ? (
              <button
                className="toast__action"
                type="button"
                onClick={toast.action.onAction}
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
          <button
            className="toast__close modal-close"
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
