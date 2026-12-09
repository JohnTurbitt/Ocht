import { useEffect, useState } from "react";
import { OchtOrbit } from "./OchtOrbit";

type ReportGenerationOverlayProps = {
  // Optional override for the step labels shown under the orbit.
  steps?: string[];
};

const DEFAULT_STEPS = [
  "Parsing splits",
  "Calculating targets",
  "Finding leaks",
  "Scoring strengths",
  "Building report",
];

export function ReportGenerationOverlay({
  steps = DEFAULT_STEPS,
}: ReportGenerationOverlayProps) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let frame = 0;
    let start: number | null = null;

    function tick(now: number) {
      if (start === null) {
        start = now;
      }

      const elapsed = now - start;
      // Climb briskly to ~92% over the staged hold, then crawl so the last
      // step never ticks before the parent reveals the report.
      const fast = Math.min(92, (elapsed / 1500) * 92);
      const crawl = Math.min(7, Math.max(0, (elapsed - 1500) / 600));
      frame = window.requestAnimationFrame(tick);
      setPct(Math.min(99, Math.round(fast + crawl)));
    }

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const activeStep = Math.min(
    steps.length - 1,
    Math.floor((pct / 100) * steps.length),
  );

  return (
    <div
      className="report-overlay"
      role="status"
      aria-live="polite"
      aria-label="Generating race report"
    >
      <div className="report-overlay__card">
        <div className="report-overlay__ring">
          <OchtOrbit size={160} />
        </div>

        <div className="report-overlay__steps">
          {steps.map((label, index) => {
            const state =
              index < activeStep
                ? "done"
                : index === activeStep
                  ? "doing"
                  : "wait";

            return (
              <div
                key={label}
                className={`report-overlay__step report-overlay__step--${state}`}
              >
                <span className="report-overlay__step-icon">
                  {state === "done" ? (
                    <svg
                      className="report-overlay__check"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  ) : state === "doing" ? (
                    <OchtOrbit size={16} tone="inline" />
                  ) : (
                    "·"
                  )}
                </span>
                <span className="report-overlay__step-text">{label}</span>
              </div>
            );
          })}
        </div>

        <div className="report-overlay__caption">Generating race report…</div>
      </div>
    </div>
  );
}
