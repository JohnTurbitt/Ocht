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

// Radar geometry, in viewBox units. The viewBox is wider than the chart so
// side labels have room without clipping.
const CENTER = 170;
const RADIUS = 104;
const LABEL_FRACTION = 1.24;
// A spoke still shows a visible point at 0, so it never collapses into the hub.
const MIN_PLOT = 0.04;

function axisPoint(index: number, count: number, fraction: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return [
    CENTER + Math.cos(angle) * RADIUS * fraction,
    CENTER + Math.sin(angle) * RADIUS * fraction,
  ] as const;
}

function polygonPoints(count: number, fractionAt: (index: number) => number) {
  return Array.from({ length: count }, (_, index) =>
    axisPoint(index, count, fractionAt(index)).join(","),
  ).join(" ");
}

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

function ProfileRadar({ axes, overall }: { axes: ReadinessAxis[]; overall: number }) {
  const count = axes.length;
  const weakKey = weakestBehindKey(axes);

  // Fewer than 3 axes cannot form a shape; the list alone carries it.
  if (count < 3) {
    return null;
  }

  return (
    <svg
      className="readiness-radar"
      viewBox="-70 0 480 340"
      role="img"
      aria-label={`Readiness ${overall} out of 100. ${axes
        .map((axis) => `${axis.label} ${axis.score}`)
        .join(", ")}. On par with the benchmark is ${BENCHMARK_SCORE}.`}
    >
      {[0.25, 0.5, 0.75, 1].map((fraction) => (
        <polygon
          key={fraction}
          className="readiness-radar__ring"
          points={polygonPoints(count, () => fraction)}
        />
      ))}
      {axes.map((axis, index) => {
        const [x, y] = axisPoint(index, count, 1);
        return (
          <line
            key={axis.key}
            className="readiness-radar__spoke"
            x1={CENTER}
            y1={CENTER}
            x2={x}
            y2={y}
          />
        );
      })}
      <polygon
        className="readiness-radar__benchmark"
        points={polygonPoints(count, () => BENCHMARK_SCORE / 100)}
      />
      <polygon
        className="readiness-radar__shape"
        points={polygonPoints(count, (index) =>
          Math.max(MIN_PLOT, axes[index].score / 100),
        )}
      />
      {axes.map((axis, index) => {
        const [x, y] = axisPoint(index, count, Math.max(MIN_PLOT, axis.score / 100));
        const [labelX, labelY] = axisPoint(index, count, LABEL_FRACTION);
        const anchor =
          Math.abs(labelX - CENTER) < 8 ? "middle" : labelX > CENTER ? "start" : "end";
        const weak = axis.key === weakKey;

        return (
          <g key={axis.key}>
            <circle
              className={
                weak
                  ? "readiness-radar__point readiness-radar__point--weak"
                  : "readiness-radar__point"
              }
              cx={x}
              cy={y}
              r={4}
            />
            <text
              className="readiness-radar__label"
              x={labelX}
              y={labelY - 2}
              textAnchor={anchor}
            >
              {axis.label}
            </text>
            <text
              className={
                weak
                  ? "readiness-radar__value readiness-radar__value--weak"
                  : "readiness-radar__value"
              }
              x={labelX}
              y={labelY + 13}
              textAnchor={anchor}
            >
              {axis.score}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ReadinessProfile({ analysis, showHints = false }: ReadinessProfileProps) {
  const { axes, levelLabel, overall } = calculateRaceReadiness(analysis);
  const target = assessTarget(analysis);
  const weakKey = weakestBehindKey(axes);
  const targetTone = !target.hasTarget
    ? "none"
    : target.onTarget || target.coverage >= 1
      ? "reach"
      : target.coverage >= 0.5
        ? "stretch"
        : "far";

  return (
    <div className="readiness-profile">
      <div className="readiness-profile__main">
        <ProfileRadar axes={axes} overall={overall} />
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
            dashed mark is on par ({BENCHMARK_SCORE}); your target time does not
            change these scores.
          </p>
        </div>
      </div>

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
    </div>
  );
}
