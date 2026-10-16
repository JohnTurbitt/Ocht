"use client";

import { formatTime, type Analysis } from "@/lib/analysis";
import {
  BENCHMARK_SCORE,
  assessTarget,
  calculateRaceReadiness,
  readinessLabel,
  type ReadinessAxis,
} from "@/lib/readiness";
import { CountUp } from "./CountUp";
import { Hint } from "./Hint";

type ReadinessProfileProps = {
  analysis: Analysis;
  showHints?: boolean;
};

function weakestBehindKey(axes: ReadinessAxis[]) {
  const weakest = [...axes].sort((a, b) => a.score - b.score)[0];
  return weakest && weakest.score < BENCHMARK_SCORE ? weakest.key : undefined;
}

function profileVerdict(axes: ReadinessAxis[], levelLabel: string) {
  if (axes.length === 0) {
    return "Add run and station splits to build your profile.";
  }

  const sorted = [...axes].sort((a, b) => b.score - a.score);
  const strongest = sorted[0];
  const weakest = sorted[sorted.length - 1];

  if (weakest.score >= BENCHMARK_SCORE) {
    return `Every area is at or above the ${levelLabel} benchmark. ${strongest.label} is your strongest.`;
  }

  if (strongest.score < BENCHMARK_SCORE) {
    return `Every area sits behind the ${levelLabel} benchmark. ${weakest.label} is furthest off, so start there.`;
  }

  return `${strongest.label} is your strongest area. ${weakest.label} is furthest behind the ${levelLabel} benchmark.`;
}

export function ReadinessProfile({ analysis, showHints = false }: ReadinessProfileProps) {
  const { axes, levelLabel, overall } = calculateRaceReadiness(analysis);
  const weakKey = weakestBehindKey(axes);

  return (
    <div className="readiness-profile">
      <div className="readiness-profile__main">
        <div className="readiness-profile__body">
          <div className="readiness-profile__score">
            <strong>
              <CountUp value={overall} />
            </strong>
            <span>/100</span>
            <em>{readinessLabel(overall)}</em>
          </div>
          <p className="readiness-profile__verdict">{profileVerdict(axes, levelLabel)}</p>
          <ul className="readiness-axes">
            {axes.map((axis) => {
              const behind = axis.score < BENCHMARK_SCORE;
              const modifier =
                axis.key === weakKey
                  ? " readiness-axis--weak"
                  : behind
                    ? " readiness-axis--behind"
                    : "";

              return (
                <li className={`readiness-axis${modifier}`} key={axis.key}>
                  <span className="readiness-axis__label">{axis.label}</span>
                  <span className="readiness-axis__track" aria-hidden="true">
                    <span
                      className="readiness-axis__fill"
                      style={{ width: `${axis.score}%` }}
                    />
                    <span
                      className="readiness-axis__benchmark"
                      style={{ left: `${BENCHMARK_SCORE}%` }}
                    />
                  </span>
                  <strong className="readiness-axis__score">
                    <CountUp value={axis.score} />
                  </strong>
                  <small className="readiness-axis__detail">{axis.detail}</small>
                </li>
              );
            })}
          </ul>
          <p className="readiness-profile__note">
            Scored against the {levelLabel}{" "}
            <Hint enabled={showHints} hint="benchmark" term="benchmark" />. The
            dashed mark is on par ({BENCHMARK_SCORE}). Your target doesn&apos;t
            change these scores.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Can fixing the top leaks close the gap to the target? Lives in the report's
 * Target module, the one place the target is discussed.
 */
export function TargetCheck({ analysis }: { analysis: Analysis }) {
  const target = assessTarget(analysis);
  const targetTone = !target.hasTarget
    ? "none"
    : target.onTarget || target.coverage >= 1
      ? "reach"
      : target.coverage >= 0.5
        ? "stretch"
        : "far";

  return (
    <section
      className={`target-check target-check--${targetTone}`}
      aria-label="Target check"
    >
      <div className="target-check__head">
        <span className="target-check__eyebrow">Target check</span>
        <strong className="target-check__verdict">{target.verdict}</strong>
      </div>
      {target.hasTarget && !target.onTarget ? (
        <>
          <div
            className="target-check__bar"
            role="img"
            aria-label={`${formatTime(target.reachableSeconds)} of ${formatTime(
              target.gapSeconds,
            )} covered by fixing your top leaks`}
          >
            <span
              className="target-check__reach"
              style={{ width: `${target.coverage * 100}%` }}
            />
          </div>
          <div className="target-check__legend">
            <span className="target-check__legend-reach">
              {formatTime(target.reachableSeconds)} from your top leaks
            </span>
            {target.remainingSeconds > 0 ? (
              <span className="target-check__legend-rest">
                {formatTime(target.remainingSeconds)} still to find
              </span>
            ) : null}
          </div>
        </>
      ) : null}
      <p className="target-check__summary">{target.summary}</p>
    </section>
  );
}
