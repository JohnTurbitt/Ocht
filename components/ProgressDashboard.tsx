"use client";

import { useMemo, useState } from "react";
import { formatTime } from "@/lib/analysis";
import { buildProgressSeries, buildStationTrends, type ProgressPoint } from "@/lib/progress";
import { distinctRaces } from "@/lib/raceHistory";
import { SavedReport } from "@/lib/reportStorage";

type ProgressDashboardProps = {
  reports: SavedReport[];
};

type MetricId = "finish" | "readiness" | "fade" | "gap";

const METRICS: {
  id: MetricId;
  label: string;
  value: (point: ProgressPoint) => number;
  format: (value: number) => string;
  lowerIsBetter: boolean;
  note: string;
}[] = [
  {
    id: "finish",
    label: "Finish",
    value: (point) => point.finishSeconds,
    format: formatTime,
    lowerIsBetter: true,
    note: "Filled points are personal bests. Faster is higher.",
  },
  {
    id: "readiness",
    label: "Readiness",
    value: (point) => point.readiness,
    format: (value) => `${Math.round(value)}`,
    lowerIsBetter: false,
    note: "Readiness against the benchmark for your level, where 70 is on par.",
  },
  {
    id: "fade",
    label: "Run fade",
    value: (point) => point.runFadeSeconds,
    format: (value) => `${Math.round(value)}s`,
    lowerIsBetter: true,
    note: "How much slower the second half of your runs was. Less fade is higher.",
  },
  {
    id: "gap",
    label: "Target gap",
    value: (point) => point.targetGapSeconds,
    format: (value) => (value <= 0 ? "On target" : formatTime(value)),
    lowerIsBetter: true,
    note: "Time still to find against the target you set for that race.",
  },
];

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function signedTime(seconds: number) {
  const rounded = Math.round(seconds);
  if (rounded === 0) return "0:00";
  return `${rounded > 0 ? "+" : "−"}${formatTime(Math.abs(rounded))}`;
}

function TrendChart({
  points,
  metric,
}: {
  points: ProgressPoint[];
  metric: (typeof METRICS)[number];
}) {
  const width = 900;
  const height = 230;
  // Left margin fits the y-axis times at the larger phone font size too.
  const pad = { left: 104, right: 34, top: 30, bottom: 32 };
  const values = points.map(metric.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(1, high - low);
  const margin = span * 0.2;
  const x = (index: number) =>
    pad.left + (index / Math.max(1, points.length - 1)) * (width - pad.left - pad.right);
  // Better is always drawn higher, whichever direction the metric runs.
  const y = (value: number) => {
    const share = (value - (low - margin)) / (span + margin * 2);
    return pad.top + (metric.lowerIsBetter ? share : 1 - share) * (height - pad.top - pad.bottom);
  };
  let best = metric.lowerIsBetter ? Infinity : -Infinity;
  const plotted = points.map((point, index) => {
    const value = metric.value(point);
    const isBest = metric.lowerIsBetter ? value < best : value > best;
    if (isBest) best = value;
    return { point, value, x: x(index), y: y(value), isBest };
  });
  const line = plotted.map((p, index) => `${index ? "L" : "M"}${p.x},${p.y}`).join("");
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));
  const ticks = high === low ? [low] : [low, (low + high) / 2, high];

  return (
    <svg
      className="trend-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${metric.label} by race: ${plotted
        .map((p) => `${shortDate(p.point.createdAt)} ${metric.format(p.value)}`)
        .join(", ")}.`}
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            className="trend-chart__grid"
            x1={pad.left}
            x2={width - pad.right}
            y1={y(tick)}
            y2={y(tick)}
          />
          <text className="trend-chart__tick" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">
            {metric.format(tick)}
          </text>
        </g>
      ))}
      <path
        className="trend-chart__area"
        d={`${line}L${plotted[plotted.length - 1].x},${height - pad.bottom}L${plotted[0].x},${height - pad.bottom}Z`}
      />
      <path className="trend-chart__line" d={line} />
      {plotted.map((p, index) => {
        const anchor = index === 0 ? "start" : index === plotted.length - 1 ? "end" : "middle";
        const labelled = index % labelEvery === 0 || index === plotted.length - 1;
        return (
          <g key={p.point.id}>
            <circle
              className={
                p.isBest ? "trend-chart__point trend-chart__point--best" : "trend-chart__point"
              }
              cx={p.x}
              cy={p.y}
              r={6}
            />
            {labelled ? (
              <>
                <text className="trend-chart__value" x={p.x} y={p.y - 13} textAnchor={anchor}>
                  {metric.format(p.value)}
                </text>
                <text className="trend-chart__tick" x={p.x} y={height - 8} textAnchor={anchor}>
                  {shortDate(p.point.createdAt)}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function ProgressDashboard({ reports }: ProgressDashboardProps) {
  // Only distinct, plausible races count: duplicate saves and impossible
  // test entries never become a PB or bend the trend.
  const series = useMemo(() => buildProgressSeries(distinctRaces(reports)), [reports]);
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [metricId, setMetricId] = useState<MetricId>("finish");

  if (series.groups.length === 0) {
    return null;
  }

  const summary = series.groups.find((group) => group.key === groupKey) ?? series.groups[0];
  const metric = METRICS.find((item) => item.id === metricId) ?? METRICS[0];
  const previous = summary.points[summary.points.length - 2];
  const latestChange = previous ? summary.latest.finishSeconds - previous.finishSeconds : null;
  const readinessChange = previous ? summary.latest.readiness - previous.readiness : null;
  const sinceFirst = summary.latest.finishSeconds - summary.first.finishSeconds;

  return (
    <section className="trend-panel" aria-labelledby="trend-title">
      <div className="trend-panel__head">
        <h2 id="trend-title">Your trend</h2>
        {series.groups.length > 1 ? (
          <div className="trend-tabs" role="tablist" aria-label="Race format">
            {series.groups.map((group) => (
              <button
                key={group.key}
                type="button"
                role="tab"
                aria-selected={group.key === summary.key}
                onClick={() => setGroupKey(group.key)}
              >
                {group.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="trend-panel__meta">
            {summary.label} · {summary.count} {summary.count === 1 ? "race" : "races"}
          </span>
        )}
      </div>

      <div className="trend-stats">
        <div className="trend-stat trend-stat--pb">
          <span>Personal best</span>
          <strong>{formatTime(summary.pb.finishSeconds)}</strong>
          <small>{shortDate(summary.pb.createdAt)}</small>
        </div>
        <div className="trend-stat">
          <span>Latest</span>
          <strong>{formatTime(summary.latest.finishSeconds)}</strong>
          <small>
            {latestChange === null ? (
              "Your first race"
            ) : (
              <>
                <b
                  className={
                    latestChange < 0 ? "is-better" : latestChange > 0 ? "is-worse" : undefined
                  }
                >
                  {signedTime(latestChange)}
                </b>{" "}
                on {shortDate(previous!.createdAt)}
              </>
            )}
          </small>
        </div>
        <div className="trend-stat">
          <span>Since first race</span>
          <strong>{summary.count > 1 ? signedTime(sinceFirst) : "—"}</strong>
          <small>
            across {summary.count} {summary.count === 1 ? "race" : "races"}
          </small>
        </div>
        <div className="trend-stat">
          <span>Readiness</span>
          <strong>{summary.latest.readiness}</strong>
          <small>
            {readinessChange === null ? (
              "out of 100"
            ) : (
              <>
                <b
                  className={
                    readinessChange > 0 ? "is-better" : readinessChange < 0 ? "is-worse" : undefined
                  }
                >
                  {readinessChange > 0 ? "+" : readinessChange < 0 ? "−" : ""}
                  {Math.abs(readinessChange)}
                </b>{" "}
                on {shortDate(previous!.createdAt)}
              </>
            )}
          </small>
        </div>
      </div>

      {summary.count >= 2 ? (
        <>
          <div className="trend-tabs trend-tabs--metric" role="tablist" aria-label="Trend metric">
            {METRICS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === metric.id}
                onClick={() => setMetricId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <TrendChart points={summary.points} metric={metric} />
          <p className="trend-panel__note">{metric.note}</p>
        </>
      ) : (
        <p className="trend-panel__note">
          Log another {summary.label} race to see your trend line.
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Station trends: each station's time across your races in the latest format.

function Sparkline({ values }: { values: number[] }) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const points = values.map((value, index) => [
    (index / (values.length - 1)) * 96 + 2,
    4 + ((value - low) / span) * 20,
  ]);
  const last = points[points.length - 1];

  return (
    <svg className="station-trend__spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points.map((point) => point.join(",")).join(" ")} />
      <circle cx={last[0]} cy={last[1]} r={2.6} />
    </svg>
  );
}

export function StationTrends({ reports }: ProgressDashboardProps) {
  const trends = useMemo(() => buildStationTrends(reports), [reports]);

  if (trends.length === 0) {
    return null;
  }

  return (
    <section className="trend-panel station-trends" aria-labelledby="station-trends-title">
      <div className="trend-panel__head">
        <h2 id="station-trends-title">Station trends</h2>
        <span className="trend-panel__meta">
          {trends[0].values.length} races · lower is faster
        </span>
      </div>
      <ul className="station-trends__list">
        {trends.map((trend) => {
          const change = Math.round(trend.changeSeconds);
          const tone = change < 0 ? "faster" : change > 0 ? "slower" : "flat";
          return (
            <li className="station-trend" key={trend.key}>
              <span className="station-trend__label">{trend.label}</span>
              <Sparkline values={trend.values} />
              <span className="station-trend__latest">{formatTime(trend.values[trend.values.length - 1])}</span>
              <span className={`station-trend__change station-trend__change--${tone}`}>
                {change === 0 ? "0:00" : `${change < 0 ? "−" : "+"}${formatTime(Math.abs(change))}`}
              </span>
              <span className="sr-only">
                {trend.label}: {trend.values.map((value) => formatTime(value)).join(", ")}. Best {formatTime(trend.bestSeconds)}.
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
