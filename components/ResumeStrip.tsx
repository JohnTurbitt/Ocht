import { formatTime } from "@/lib/analysis";
import { SavedReport } from "@/lib/reportStorage";

type ResumeStripProps = {
  report: SavedReport;
  onOpenReport: () => void;
};

// Returning athletes already know what Ocht does, so instead of the marketing
// hero the New report tab opens with one quiet line: their most recent race
// and a way back into it. Beginner hints live in Settings › Appearance.
export function ResumeStrip({ report, onOpenReport }: ResumeStripProps) {
  const raceDate = new Date(report.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

  return (
    <section className="resume-strip" aria-labelledby="resume-strip-title">
      <h1 className="sr-only">Your race workspace</h1>
      <h2 className="resume-strip__label" id="resume-strip-title">
        Last race · {raceDate}
      </h2>
      <strong className="resume-strip__time">
        {formatTime(report.finishSeconds)}
      </strong>
      {report.topLeakLabel ? (
        <span className="resume-strip__leak">
          Biggest leak: {report.topLeakLabel}
        </span>
      ) : null}
      <button className="resume-strip__open" type="button" onClick={onOpenReport}>
        Open report <span aria-hidden="true">→</span>
      </button>
    </section>
  );
}
