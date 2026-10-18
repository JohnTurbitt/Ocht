import Link from "next/link";
import type { CSSProperties } from "react";
import { buildAnalysis, formatTime, parseTime, stations } from "@/lib/analysis";
import { sampleReportPreset as sample } from "@/lib/reportPresets";

// The hero's sample report is the real engine run on the same sample race
// that "See a sample report" opens, so the numbers always match the app.
const analysis = buildAnalysis(
  sample.goal,
  sample.targetTime,
  sample.level,
  sample.runs,
  sample.stationSplits,
);
const leaks = analysis.topLeaks.slice(0, 3);
const leakedStations = new Set(leaks.filter((leak) => leak.type === "station").map((leak) => leak.id));
const runsFade = leaks.some((leak) => leak.id === "run-fade");
const lostSeconds = leaks.reduce((total, leak) => total + leak.leakSeconds, 0);

type Segment = { key: string; label: string; seconds: number; kind: "run" | "station" | "leak" | "fade" };

const segments: Segment[] = stations.flatMap((station, index) => {
  const runSeconds = parseTime(sample.runs[index]);
  return [
    {
      key: `run-${index + 1}`,
      label: `Run ${index + 1}`,
      seconds: runSeconds,
      // Run fade is spread over the back half, so outline those runs in red.
      kind: runsFade && index >= 4 ? "fade" : "run",
    },
    {
      key: station.key,
      label: station.label,
      seconds: parseTime(sample.stationSplits[station.key]),
      kind: leakedStations.has(station.key) ? "leak" : "station",
    },
  ] satisfies Segment[];
});
const longest = Math.max(...segments.map((segment) => segment.seconds));

export function LandingSampleReport() {
  return (
    <figure
      className="landing-sample"
      aria-label={`Sample race report: ${formatTime(analysis.finishSeconds)} finish, ${formatTime(lostSeconds)} lost in the top ${leaks.length} leaks`}
    >
      <div className="landing-sample__head">
        <div>
          <span className="landing-sample__label">Sample race · HYROX Open</span>
          <span className="landing-sample__time">{formatTime(analysis.finishSeconds)}</span>
        </div>
        <div className="landing-sample__lost">
          <span className="landing-sample__label">Top {leaks.length} leaks</span>
          <span className="landing-sample__time landing-sample__time--leak">{formatTime(lostSeconds)}</span>
        </div>
      </div>

      <div className="landing-sample__chart" aria-hidden="true">
        {segments.map((segment, index) => (
          <span
            key={segment.key}
            className={`landing-sample__bar landing-sample__bar--${segment.kind}`}
            title={`${segment.label} ${formatTime(segment.seconds)}`}
            style={
              {
                "--bar-height": `${Math.round((segment.seconds / longest) * 100)}%`,
                "--bar-delay": `${200 + index * 55}ms`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="landing-sample__axis" aria-hidden="true">
        <span>Run 1</span>
        <span>8 runs · 8 stations</span>
        <span>Wall balls</span>
      </div>

      <ol className="landing-sample__leaks">
        {leaks.map((leak, index) => (
          <li key={leak.id} style={{ "--leak-delay": `${1200 + index * 120}ms` } as CSSProperties}>
            <span className="landing-sample__rank">{index + 1}</span>
            <span className="landing-sample__name">{leak.label}</span>
            <span className="landing-sample__detail">{leak.detail}</span>
            <span className="landing-sample__cost">+{formatTime(leak.leakSeconds)}</span>
          </li>
        ))}
      </ol>

      <div className="landing-sample__foot">
        <span className="landing-sample__legend" aria-hidden="true">
          <span className="landing-sample__key landing-sample__key--run">Run</span>
          <span className="landing-sample__key landing-sample__key--station">Station</span>
          <span className="landing-sample__key landing-sample__key--leak">Leak vs benchmark</span>
        </span>
        <Link href="/app?sample=1">Open full sample →</Link>
      </div>
    </figure>
  );
}
