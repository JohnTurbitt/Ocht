"use client";

import Link from "next/link";
import { formatTime, levelLabels, type Analysis } from "@/lib/analysis";
import {
  buildPaceDecay,
  buildStationIndex,
  type PlaybookWeek,
  type SplitPlan,
} from "@/lib/playbook";

type InsightProps = { analysis: Analysis };

function signedTime(seconds: number) {
  const rounded = Math.round(seconds);
  if (rounded === 0) return "0:00";
  return `${rounded > 0 ? "+" : "−"}${formatTime(Math.abs(rounded))}`;
}

function signedPercent(ratio: number) {
  const value = Math.round(ratio * 100);
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}%`;
}

// ---------------------------------------------------------------------------
// Pace decay curve

const CHART_W = 640;
const CHART_H = 240;
const PAD = { top: 22, right: 22, bottom: 34, left: 52 };

export function PaceDecayCurve({ analysis }: InsightProps) {
  const decay = buildPaceDecay(analysis);

  if (!decay) {
    return <p className="insight-empty">Add at least three run splits to see your pace decay.</p>;
  }

  const { runs, benchmark, slopeSecondsPerRun, trendStart, trendEnd, fadeStartIndex } = decay;
  const values = benchmark ? [...runs, benchmark] : runs;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(20, high - low);
  const yMin = low - span * 0.18;
  const yMax = high + span * 0.22;
  const plotW = CHART_W - PAD.left - PAD.right;
  const plotH = CHART_H - PAD.top - PAD.bottom;
  const step = plotW / (runs.length - 1);
  const x = (index: number) => PAD.left + index * step;
  const y = (seconds: number) => PAD.top + (1 - (seconds - yMin) / (yMax - yMin)) * plotH;
  const ticks = [yMin + (yMax - yMin) * 0.15, (yMin + yMax) / 2, yMax - (yMax - yMin) * 0.15];
  const opening = (runs[0] + runs[1]) / 2;
  const totalDrift = Math.round(slopeSecondsPerRun * (runs.length - 1));
  const levelLabel = levelLabels[analysis.level];
  const fadeX = fadeStartIndex == null ? 0 : Math.max(PAD.left, x(fadeStartIndex) - step / 2);

  const headline =
    totalDrift >= 8
      ? `Your runs slow by about ${Math.round(slopeSecondsPerRun)}s each, ${formatTime(totalDrift)} from first to last.`
      : totalDrift <= -8
        ? `You got faster as the race went on: about ${Math.abs(Math.round(slopeSecondsPerRun))}s quicker each run.`
        : "Your run pace held steady from start to finish.";

  return (
    <div className="insight">
      <p className="insight__headline">{headline}</p>
      <div className="insight__stats">
        <span>
          <strong>{signedTime(slopeSecondsPerRun)}</strong> per run
        </span>
        <span>
          <strong>{fadeStartIndex == null ? "No fade" : `Run ${fadeStartIndex + 1}`}</strong>
          {fadeStartIndex == null ? " detected" : " is where it starts"}
        </span>
        {benchmark ? (
          <span>
            <strong>{formatTime(benchmark)}</strong> {levelLabel} benchmark
          </span>
        ) : null}
      </div>
      <svg
        className="decay-chart"
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label={`Run times in order: ${runs
          .map((run, index) => `run ${index + 1} ${formatTime(run)}`)
          .join(", ")}.`}
      >
        {fadeStartIndex != null ? (
          <rect
            className="decay-chart__fade"
            x={fadeX}
            y={PAD.top}
            width={CHART_W - PAD.right - fadeX}
            height={plotH}
          />
        ) : null}
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className="decay-chart__grid"
              x1={PAD.left}
              x2={CHART_W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text className="decay-chart__tick" x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
              {formatTime(tick)}
            </text>
          </g>
        ))}
        {benchmark ? (
          <g>
            <line
              className="decay-chart__benchmark"
              x1={PAD.left}
              x2={CHART_W - PAD.right}
              y1={y(benchmark)}
              y2={y(benchmark)}
            />
            <text
              className="decay-chart__benchmark-label"
              x={PAD.left + 6}
              y={y(benchmark) + 15}
            >
              {levelLabel} benchmark
            </text>
          </g>
        ) : null}
        <line
          className="decay-chart__trend"
          x1={x(0)}
          y1={y(trendStart)}
          x2={x(runs.length - 1)}
          y2={y(trendEnd)}
        />
        <polyline
          className="decay-chart__line"
          points={runs.map((run, index) => `${x(index)},${y(run)}`).join(" ")}
        />
        {runs.map((run, index) => (
          <g key={index}>
            <circle
              className={
                run > opening * 1.03
                  ? "decay-chart__point decay-chart__point--slow"
                  : "decay-chart__point"
              }
              cx={x(index)}
              cy={y(run)}
              r={5}
            />
            <text className="decay-chart__value" x={x(index)} y={y(run) - 11} textAnchor="middle">
              {formatTime(run)}
            </text>
            <text className="decay-chart__tick" x={x(index)} y={CHART_H - 10} textAnchor="middle">
              R{index + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Station index

export function StationIndex({ analysis }: InsightProps) {
  const entries = buildStationIndex(analysis);

  if (entries.length === 0) {
    return <p className="insight-empty">Add station times to see your station index.</p>;
  }

  const range = Math.max(0.2, ...entries.map((entry) => Math.abs(entry.deltaRatio)));
  const best = entries[0];
  const worst = entries[entries.length - 1];
  const levelLabel = levelLabels[analysis.level];

  return (
    <div className="insight">
      <p className="insight__headline">
        {best.deltaRatio <= 0
          ? `${best.label} beats the ${levelLabel} benchmark. ${worst.label} is furthest off at ${signedPercent(worst.deltaRatio)}.`
          : `Every station is slower than the ${levelLabel} benchmark. ${worst.label} is furthest off at ${signedPercent(worst.deltaRatio)}.`}
      </p>
      <div className="station-index" role="list">
        <div className="station-index__axis" aria-hidden="true">
          <span />
          <span className="station-index__axis-scale">
            <span>Faster</span>
            <span>Benchmark</span>
            <span>Slower</span>
          </span>
        </div>
        {entries.map((entry) => {
          const width = (Math.abs(entry.deltaRatio) / range) * 50;
          const tone =
            entry.deltaRatio <= 0 ? "ahead" : entry.deltaRatio <= 0.15 ? "close" : "behind";

          return (
            <div
              className={`station-index__row station-index__row--${tone}`}
              role="listitem"
              key={entry.key}
            >
              <span className="station-index__label">{entry.label}</span>
              <span className="station-index__track" aria-hidden="true">
                <span
                  className="station-index__bar"
                  style={
                    entry.deltaRatio <= 0
                      ? { right: "50%", width: `${width}%` }
                      : { left: "50%", width: `${width}%` }
                  }
                />
              </span>
              <span className="station-index__value">{signedPercent(entry.deltaRatio)}</span>
              <span className="station-index__detail">
                {formatTime(entry.seconds)} vs {formatTime(entry.benchmark)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Next-race split plan

export function NextRacePlan({ analysis, plan }: InsightProps & { plan: SplitPlan | null }) {
  if (!plan) {
    return <p className="insight-empty">Add your splits to build a next-race plan.</p>;
  }

  const saving = analysis.finishSeconds - plan.planFinishSeconds;
  const liveHref =
    analysis.raceFormat === "custom"
      ? null
      : `/app/live?format=${analysis.raceFormat}&level=${analysis.level}&target=${encodeURIComponent(
          formatTime(plan.planFinishSeconds),
        )}`;

  return (
    <div className="insight">
      <div className="plan-head">
        <div className="plan-head__finish">
          <span>Plan finish</span>
          <strong>{formatTime(plan.planFinishSeconds)}</strong>
          <small>{signedTime(-saving)} on this race</small>
        </div>
        <p className="plan-head__note">
          This race minus the realistic gain on your top leaks. Hold every run near{" "}
          <strong>{formatTime(plan.evenRunSeconds)}</strong> rather than starting fast.
        </p>
        {liveHref ? (
          <Link className="btn btn--primary btn--cut plan-head__live" href={liveHref}>
            Race it in the Live tracker
          </Link>
        ) : null}
      </div>
      <div className="plan-table" role="table" aria-label="Next-race split plan">
        <div className="plan-table__row plan-table__row--head" role="row">
          <span role="columnheader">Split</span>
          <span role="columnheader">This race</span>
          <span role="columnheader">Plan</span>
          <span role="columnheader">Clock</span>
        </div>
        {plan.splits.map((split) => {
          const delta = split.planSeconds - split.actualSeconds;
          return (
            <div
              className={delta < 0 ? "plan-table__row plan-table__row--gain" : "plan-table__row"}
              role="row"
              key={split.id}
            >
              <span role="cell" className="plan-table__label">
                {split.label}
              </span>
              <span role="cell">{formatTime(split.actualSeconds)}</span>
              <span role="cell" className="plan-table__plan">
                {formatTime(split.planSeconds)}
                {delta < 0 ? <small>{signedTime(delta)}</small> : null}
              </span>
              <span role="cell" className="plan-table__clock">
                {formatTime(split.checkpointSeconds)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Four-week playbook

export function Playbook({ weeks }: { weeks: PlaybookWeek[] }) {
  return (
    <ol className="playbook">
      {weeks.map((week) => (
        <li className="playbook__week" key={week.week}>
          <div className="playbook__head">
            <span className="playbook__num">Week {week.week}</span>
            <h4>{week.focus}</h4>
            <p>{week.goal}</p>
          </div>
          <ul className="playbook__sessions">
            {week.sessions.map((session, index) => (
              <li className="session-card" key={`${session.title}-${index}`}>
                <div className="session-card__chips">
                  <span className={`session-chip session-chip--${session.kind.toLowerCase()}`}>
                    {session.kind}
                  </span>
                  <span
                    className={`session-chip session-chip--effort-${session.effort.toLowerCase()}`}
                  >
                    {session.effort}
                  </span>
                  <span className="session-chip">{session.duration}</span>
                </div>
                <strong className="session-card__title">{session.title}</strong>
                <p className="session-card__detail">{session.detail}</p>
                {session.leakLabel ? (
                  <span className="session-card__target">Fixes: {session.leakLabel}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
