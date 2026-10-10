import { formatTime } from "@/lib/analysis";
import { SavedReport } from "@/lib/reportStorage";

type ResumeStripProps = {
  report: SavedReport;
  showHints: boolean;
  onOpenReport: () => void;
  onShowHintsChange: (checked: boolean) => void;
};

// Returning athletes already know what Ocht does, so instead of the marketing
// hero the workspace opens on their most recent race and one way back into it.
export function ResumeStrip({
  report,
  showHints,
  onOpenReport,
  onShowHintsChange,
}: ResumeStripProps) {
  const raceDate = new Date(report.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

  return (
    <section className="resume-strip" aria-labelledby="resume-strip-title">
      <h1 className="sr-only">Your race workspace</h1>
      <div className="resume-strip__race">
        <h2 className="resume-strip__label" id="resume-strip-title">
          Last race · {raceDate}
        </h2>
        <p className="resume-strip__line">
          <strong className="resume-strip__time">
            {formatTime(report.finishSeconds)}
          </strong>
          {report.topLeakLabel ? (
            <span className="resume-strip__leak">
              Biggest leak: {report.topLeakLabel}
            </span>
          ) : null}
        </p>
      </div>
      <div className="resume-strip__actions">
        <button
          className="btn btn--secondary btn--sm"
          type="button"
          onClick={onOpenReport}
        >
          Open report
        </button>
        <label className="hint-toggle">
          <input
            checked={showHints}
            onChange={(event) => onShowHintsChange(event.target.checked)}
            type="checkbox"
          />
          <span>Show beginner hints</span>
        </label>
      </div>
    </section>
  );
}
