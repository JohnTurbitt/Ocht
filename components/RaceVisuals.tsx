"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { Analysis, RaceSegment, formatTime } from "@/lib/analysis";
import {
  DistanceUnit,
  formatSpeedForUnit,
} from "@/lib/units";

type RaceVisualProps = {
  analysis: Analysis;
  distanceUnit?: DistanceUnit;
};

type RaceFlowMapProps = RaceVisualProps & {
  openSegmentId?: string;
  openSignal?: number;
  /** Play the race replay once, the first time the map scrolls into view. */
  autoReplay?: boolean;
};

// Wall-clock length of a full replay, before leak segments slow it down.
const REPLAY_DURATION_SECONDS = 12;
// Leak segments play at this fraction of normal speed so they land with weight.
const REPLAY_LEAK_SLOWDOWN = 0.55;

type FlowChartSegment = RaceSegment & {
  actualElapsed: number;
  targetElapsed: number;
  chartValue: number;
  cumulativeGapSeconds: number;
  displayTime: string;
  phase: string;
  shortLabel: string;
  speedLabel: string;
  topLeakRank: number;
};

type FlowBarShapeProps = Partial<BarShapeProps> & {
  /** Race clock in seconds while a replay is active; null shows the full map. */
  replayTime: number | null;
  selectedSegmentId: string;
  onSegmentHover: (segmentId: string) => void;
  onSegmentSelect: (segmentId: string) => void;
};

type SegmentInsightPanelProps = {
  segment: FlowChartSegment;
  onClose: () => void;
};

function statusLabel(status: RaceSegment["status"]) {
  if (status === "leak") {
    return "Leak";
  }

  if (status === "steady") {
    return "Watch";
  }

  return "Strong";
}

function statusColor(status: RaceSegment["status"]) {
  if (status === "leak") {
    return "var(--flow-leak)";
  }

  if (status === "steady") {
    return "var(--flow-steady)";
  }

  return "var(--flow-strong)";
}

function shortenLabel(label: string) {
  return label
    .replace("Burpee broad jumps", "Burpees")
    .replace("Sandbag lunges", "Lunges")
    .replace("Farmers carry", "Farmers")
    .replace("Wall balls", "Wall balls")
    .replace("Sled push", "Sled push")
    .replace("Sled pull", "Sled pull");
}

function segmentGrade(segment: RaceSegment) {
  if (segment.status === "strong") {
    return segment.leakSeconds === 0 ? "A" : "B";
  }

  if (segment.status === "steady") {
    return "C";
  }

  return segment.intensity > 0.84 ? "D" : "C-";
}

function phaseLabel(index: number, totalSegments: number) {
  const progress = (index + 1) / totalSegments;

  if (progress <= 0.34) {
    return "Opening phase";
  }

  if (progress <= 0.68) {
    return "Middle phase";
  }

  return "Closing phase";
}

function buildCoachRead(segment: RaceSegment, cumulativeGapSeconds: number) {
  const phase = segment.type === "run" ? "run split" : "station split";
  const cumulativeGap = formatTime(Math.max(0, cumulativeGapSeconds));

  if (segment.status === "strong") {
    return `${segment.label} is protecting the target profile. Keep this ${phase} controlled so later race sections do not inherit extra fatigue.`;
  }

  if (segment.status === "steady") {
    return `${segment.label} is a watch zone. It is not the biggest leak, but by this point the race is carrying ${cumulativeGap} of cumulative target pressure.`;
  }

  return `${segment.label} is separating from the target profile. This is a high-value training focus because the race has accumulated ${cumulativeGap} of gap by this point.`;
}

function SegmentInsightPanel({ segment, onClose }: SegmentInsightPanelProps) {
  return (
    <article
      className={`segment-insight segment-insight--${segment.status}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="race-flow-dialog-title"
    >
      <button
        className="segment-insight__close modal-close"
        type="button"
        onClick={onClose}
        aria-label="Close segment details"
      >
        ×
      </button>

      <header className="segment-insight__header">
        <span>
          {segment.phase} / {statusLabel(segment.status)}
        </span>
        <h4 id="race-flow-dialog-title">{segment.label}</h4>
        <strong>{segmentGrade(segment)}</strong>
      </header>

      <div className="segment-insight__primary">
        <div>
          <span>Actual</span>
          <strong>{formatTime(segment.actualSeconds)}</strong>
          {segment.speedLabel ? <small>{segment.speedLabel}</small> : null}
        </div>
        <div>
          <span>Target</span>
          <strong>{formatTime(segment.targetSeconds)}</strong>
        </div>
        <div>
          <span>Leak</span>
          <strong>{formatTime(segment.leakSeconds)}</strong>
        </div>
      </div>

      <div className="segment-insight__secondary">
        <div>
          <span>Cumulative</span>
          <strong>{formatTime(segment.actualElapsed)}</strong>
        </div>
        <div>
          <span>Cum. gap</span>
          <strong>{formatTime(segment.cumulativeGapSeconds)}</strong>
        </div>
        <div>
          <span>Race share</span>
          <strong>{Math.round(segment.widthPercent)}%</strong>
        </div>
      </div>

      <p>{buildCoachRead(segment, segment.cumulativeGapSeconds)}</p>
    </article>
  );
}


function FlowBarShape({
  x,
  y,
  width,
  height,
  payload,
  replayTime,
  selectedSegmentId,
  onSegmentHover,
  onSegmentSelect,
}: FlowBarShapeProps) {
  const segment = payload as FlowChartSegment;
  const barX = Number(x ?? 0);
  const barY = Number(y ?? 0);
  const barWidth = Number(width ?? 0);
  const barHeight = Number(height ?? 0);

  if (replayTime !== null && segment.actualSeconds > 0) {
    const segmentStart = segment.actualElapsed - segment.actualSeconds;
    const progress = Math.min(
      1,
      Math.max(0, (replayTime - segmentStart) / segment.actualSeconds),
    );

    if (progress <= 0) {
      return <g className="race-flow-svg__bar race-flow-svg__bar--pending" />;
    }

    if (progress < 1) {
      const runningWidth = Math.max(2, barWidth * progress);

      return (
        <g className="race-flow-svg__bar race-flow-svg__bar--running" aria-hidden="true">
          <rect
            className="race-flow-svg__running"
            x={barX}
            y={barY}
            width={runningWidth}
            height={barHeight}
            rx={Math.min(8, runningWidth / 2)}
          />
          <text
            className="race-flow-svg__time"
            x={barX + runningWidth + 8}
            y={barY + barHeight / 2 + 4}
            textAnchor="start"
          >
            {formatTime(replayTime - segmentStart)}
          </text>
        </g>
      );
    }
  }
  const isSelected = selectedSegmentId === segment.id;
  const lostRatio =
    segment.actualSeconds > 0
      ? Math.min(segment.leakSeconds / segment.actualSeconds, 1)
      : 0;
  const lostWidth = barWidth * lostRatio;
  // Every segment shows its own target as a mark, so a split under target
  // reads as clearly as one over it. Capped so a big beat stays on the chart.
  const targetRatio =
    segment.actualSeconds > 0 && segment.targetSeconds > 0
      ? Math.min(segment.targetSeconds / segment.actualSeconds, 1.25)
      : 0;
  const targetX = barX + barWidth * targetRatio;
  const labelX = barX + barWidth + 8;
  const labelY = barY + barHeight / 2 + 4;
  const rankX = barX + Math.max(12, barWidth - 10);
  const rankY = barY + barHeight / 2;

  function selectSegment() {
    onSegmentSelect(segment.id);
  }

  return (
    <g
      className="race-flow-svg__bar"
      role="button"
      tabIndex={0}
      aria-label={`${segment.label}: ${formatTime(segment.actualSeconds)}`}
      onPointerDown={(event) => {
        // Mouse selects on press; touch waits for the tap's click so a
        // scroll that starts on the chart doesn't select a segment.
        if (event.pointerType !== "mouse") {
          return;
        }
        event.preventDefault();
        selectSegment();
      }}
      onClick={selectSegment}
      onFocus={() => onSegmentHover(segment.id)}
      onMouseEnter={() => onSegmentHover(segment.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectSegment();
        }
      }}
    >
      <rect
        x={barX}
        y={barY}
        width={barWidth}
        height={barHeight}
        rx={8}
        fill={statusColor(segment.status)}
        stroke={isSelected ? "var(--ink)" : "var(--stroke-muted)"}
        strokeWidth={isSelected ? 3 : 1}
      />
      <rect
        className={`race-flow-svg__cap race-flow-svg__cap--${segment.type}`}
        x={barX}
        y={barY}
        width={4}
        height={barHeight}
        rx={2}
      />
      {lostWidth > 2 ? (
        <rect
          className="race-flow-svg__lost"
          x={barX + barWidth - lostWidth}
          y={barY}
          width={lostWidth}
          height={barHeight}
          rx={8}
        />
      ) : null}
      {targetRatio > 0 ? (
        <line
          className="race-flow-svg__target"
          x1={targetX}
          y1={barY - 3}
          x2={targetX}
          y2={barY + barHeight + 3}
        />
      ) : null}
      {segment.topLeakRank ? (
        <g transform={`translate(${rankX} ${rankY}) rotate(-45)`}>
          <path className="race-flow-svg__leak" d="M0 -9 C5 -4 8 0 8 5 C8 10 4 14 0 14 C-4 14 -8 10 -8 5 C-8 0 -5 -4 0 -9 Z" />
          <text
            className="race-flow-svg__leak-text"
            transform="rotate(45)"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {segment.topLeakRank}
          </text>
        </g>
      ) : null}
      <text
        className="race-flow-svg__time"
        x={labelX}
        y={labelY}
        textAnchor="start"
      >
        {segment.displayTime}
      </text>
      {segment.leakSeconds >= 1 ? (
        <text
          className="race-flow-svg__delta"
          x={labelX}
          y={labelY + 13}
          textAnchor="start"
        >
          +{formatTime(segment.leakSeconds)}
        </text>
      ) : null}
      {!segment.topLeakRank && barWidth > 20 ? (
        <text
          className="race-flow-svg__affordance"
          x={barX + barWidth - 10}
          y={barY + barHeight / 2}
          textAnchor="middle"
          dominantBaseline="central"
          aria-hidden="true"
        >
          &rsaquo;
        </text>
      ) : null}
    </g>
  );
}

export function RaceFlowMap({
  analysis,
  distanceUnit = "km",
  openSegmentId = "",
  openSignal = 0,
  autoReplay = false,
}: RaceFlowMapProps) {
  const [compactChart, setCompactChart] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSegmentId, setModalSegmentId] = useState("");
  const cumulativeSegments = useMemo(() => {
    let actualElapsed = 0;
    let targetElapsed = 0;
    const topLeakRanks = new Map(
      [...analysis.raceSegments]
        .sort((a, b) => b.leakSeconds - a.leakSeconds)
        .slice(0, 3)
        .map((segment, index) => [segment.id, index + 1]),
    );

    return analysis.raceSegments.map((segment, index) => {
      actualElapsed += segment.actualSeconds;
      targetElapsed += segment.targetSeconds;

      return {
        ...segment,
        actualElapsed,
        targetElapsed,
        chartValue: segment.actualSeconds,
        cumulativeGapSeconds: Math.max(0, actualElapsed - targetElapsed),
        displayTime: formatTime(segment.actualSeconds),
        phase: phaseLabel(index, analysis.raceSegments.length),
        shortLabel: shortenLabel(segment.label),
        speedLabel:
          segment.type === "run"
            ? formatSpeedForUnit(
                segment.actualSeconds,
                analysis.raceFormat,
                distanceUnit,
              )
            : "",
        topLeakRank: topLeakRanks.get(segment.id) ?? 0,
      };
    });
  }, [analysis.raceFormat, analysis.raceSegments, distanceUnit]);
  const defaultSegment = useMemo(
    () =>
      [...cumulativeSegments].sort(
        (a, b) => b.leakSeconds - a.leakSeconds,
      )[0] ?? cumulativeSegments[0],
    [cumulativeSegments],
  );
  const [selectedSegmentId, setSelectedSegmentId] = useState(
    defaultSegment?.id ?? "",
  );
  const selectedSegment =
    cumulativeSegments.find((segment) => segment.id === selectedSegmentId) ??
    defaultSegment;
  const modalSegment =
    cumulativeSegments.find((segment) => segment.id === modalSegmentId) ??
    selectedSegment;
  const chartHeight = Math.max(
    compactChart ? 500 : 560,
    cumulativeSegments.length * (compactChart ? 26 : 34) +
      (compactChart ? 88 : 118),
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 640px)");

    setCompactChart(mediaQuery.matches);

    function handleChange(event: MediaQueryListEvent) {
      setCompactChart(event.matches);
    }

    mediaQuery.addEventListener("change", handleChange);

    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!modalOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModalOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!openSegmentId) {
      return;
    }

    const segment = cumulativeSegments.find(
      (currentSegment) => currentSegment.id === openSegmentId,
    );

    if (!segment) {
      return;
    }

    setSelectedSegmentId(segment.id);
    setModalSegmentId(segment.id);
    setModalOpen(true);
  }, [cumulativeSegments, openSegmentId, openSignal]);

  function selectSegment(segmentId: string) {
    setSelectedSegmentId(segmentId);
    setModalSegmentId(segmentId);
    setModalOpen(true);
  }

  // --- Race replay -------------------------------------------------------
  // The replay is tied to the segments it started on, so new splits (live
  // preview typing, a unit switch) drop back to the full map without an
  // effect having to reset anything.
  const raceTotal = cumulativeSegments.at(-1)?.actualElapsed ?? 0;
  const targetTotal = cumulativeSegments.at(-1)?.targetElapsed ?? 0;
  const [replay, setReplay] = useState<{
    source: FlowChartSegment[];
    time: number;
    playing: boolean;
  } | null>(null);
  const activeReplay = replay?.source === cumulativeSegments ? replay : null;
  const replayPlaying = Boolean(activeReplay?.playing);
  const replayTimeRef = useRef(0);
  const chartRef = useRef<HTMLDivElement>(null);
  const autoReplayedRef = useRef<FlowChartSegment[] | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const handleChange = (event: MediaQueryListEvent) =>
      setReducedMotion(event.matches);
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!replayPlaying || raceTotal <= 0) {
      return;
    }

    const rate = raceTotal / REPLAY_DURATION_SECONDS;
    let frame = 0;
    let last = performance.now();

    function step(now: number) {
      const current = cumulativeSegments.find(
        (segment) => replayTimeRef.current < segment.actualElapsed,
      );
      const speed = current?.status === "leak" ? REPLAY_LEAK_SLOWDOWN : 1;
      const next = Math.min(
        raceTotal,
        replayTimeRef.current + ((now - last) / 1000) * rate * speed,
      );

      last = now;
      replayTimeRef.current = next;
      setReplay({
        source: cumulativeSegments,
        time: next,
        playing: next < raceTotal,
      });

      if (next < raceTotal) {
        frame = window.requestAnimationFrame(step);
      }
    }

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [cumulativeSegments, raceTotal, replayPlaying]);

  function startReplay() {
    replayTimeRef.current = 0;
    setReplay({ source: cumulativeSegments, time: 0, playing: true });
  }

  function toggleReplay() {
    if (!activeReplay || activeReplay.time >= raceTotal) {
      startReplay();
      return;
    }

    setReplay({ ...activeReplay, playing: !activeReplay.playing });
  }

  function scrubReplay(value: number) {
    replayTimeRef.current = value;
    setReplay({ source: cumulativeSegments, time: value, playing: false });
  }

  useEffect(() => {
    const chart = chartRef.current;

    if (
      !autoReplay ||
      reducedMotion ||
      !chart ||
      raceTotal <= 0 ||
      autoReplayedRef.current === cumulativeSegments
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          autoReplayedRef.current = cumulativeSegments;
          observer.disconnect();
          replayTimeRef.current = 0;
          setReplay({ source: cumulativeSegments, time: 0, playing: true });
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(chart);
    return () => observer.disconnect();
  }, [autoReplay, cumulativeSegments, raceTotal, reducedMotion]);

  const replayTime = activeReplay ? activeReplay.time : raceTotal;
  const replaySegment =
    replayTime < raceTotal
      ? cumulativeSegments.find((segment) => replayTime < segment.actualElapsed)
      : undefined;
  let targetAtReplayTime = targetTotal;

  if (replaySegment) {
    const segmentStart = replaySegment.actualElapsed - replaySegment.actualSeconds;
    const fraction =
      replaySegment.actualSeconds > 0
        ? (replayTime - segmentStart) / replaySegment.actualSeconds
        : 0;
    targetAtReplayTime =
      replaySegment.targetElapsed -
      replaySegment.targetSeconds +
      fraction * replaySegment.targetSeconds;
  }

  const replayDelta = replayTime - targetAtReplayTime;
  const replayLeaks = activeReplay
    ? cumulativeSegments
        .filter(
          (segment) =>
            segment.actualElapsed <= replayTime &&
            segment.status !== "strong" &&
            segment.leakSeconds >= 1,
        )
        .reverse()
    : [];
  const replayLabel = replayPlaying
    ? "Pause"
    : activeReplay && activeReplay.time < raceTotal
      ? "Resume"
      : "Replay race";
  const replayPosition =
    replayTime >= raceTotal
      ? "Finished"
      : replayTime <= 0
        ? "Start line"
        : replaySegment?.label ?? "";

  return (
    <div className="race-visual race-flow">
      {raceTotal > 0 ? (
        <div className="race-flow__replay">
          {reducedMotion ? null : (
            <button
              className="btn btn--secondary btn--sm race-flow__play"
              type="button"
              onClick={toggleReplay}
            >
              <svg className="btn__icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                {replayPlaying ? (
                  <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />
                ) : (
                  <path d="M4 2.5v11l9-5.5z" />
                )}
              </svg>
              {replayLabel}
            </button>
          )}
          <div className="race-flow__clock">
            <strong>{formatTime(replayTime)}</strong>
            {targetTotal > 0 ? (
              <span
                className={
                  replayDelta > 0.5
                    ? "race-flow__delta race-flow__delta--behind"
                    : "race-flow__delta race-flow__delta--ahead"
                }
              >
                {replayDelta > 0.5 ? "+" : "−"}
                {formatTime(Math.abs(replayDelta))} vs target
              </span>
            ) : null}
            <span className="race-flow__position">{replayPosition}</span>
          </div>
          <input
            className="race-flow__scrub"
            type="range"
            min={0}
            max={Math.round(raceTotal)}
            step={1}
            value={Math.round(replayTime)}
            onChange={(event) => scrubReplay(Number(event.target.value))}
            aria-label="Scrub through the race"
            aria-valuetext={`${formatTime(replayTime)}, ${replayPosition}`}
          />
        </div>
      ) : null}
      {activeReplay ? (
        <ol className="race-flow__feed" aria-label="Leaks so far" aria-live="polite">
          {replayLeaks.length === 0 ? (
            <li className="race-flow__feed-empty">
              Leaks show up here as the race reaches them.
            </li>
          ) : (
            replayLeaks.map((segment) => (
              <li
                className={`race-flow__leak race-flow__leak--${segment.status}`}
                key={segment.id}
              >
                <strong>{segment.label}</strong>
                <span>+{formatTime(segment.leakSeconds)}</span>
              </li>
            ))
          )}
        </ol>
      ) : null}
      <div className="race-flow__header">
        <span>Segment</span>
        <span>Split duration</span>
      </div>
      <div className="race-flow__chart" aria-label="Race flow map" ref={chartRef}>
        <ResponsiveContainer width="100%" height={chartHeight}>
          <BarChart
            layout="vertical"
            data={cumulativeSegments}
            margin={
              compactChart
                ? { top: 10, right: 44, bottom: 22, left: 0 }
                : { top: 18, right: 70, bottom: 30, left: 8 }
            }
          >
            <defs>
              <pattern
                id="race-flow-lost-zone"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="transparent" />
                <rect width="2" height="8" fill="var(--flow-lost)" />
              </pattern>
            </defs>
            <CartesianGrid stroke="var(--line)" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(value) => formatTime(Number(value))}
              tick={{ fill: "var(--muted)", fontSize: 12, fontWeight: 800 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              dataKey="shortLabel"
              type="category"
              tick={{
                fill: "var(--muted)",
                fontSize: compactChart ? 10 : 12,
                fontWeight: 800,
              }}
              tickLine={false}
              axisLine={{ stroke: "var(--line)" }}
              width={compactChart ? 68 : 88}
            />
            <Bar
              dataKey="chartValue"
              maxBarSize={compactChart ? 28 : 44}
              // The replay re-renders every frame; Recharts' own entry
              // animation would restart on each one and pin the bars near 0.
              isAnimationActive={!activeReplay}
              shape={
                <FlowBarShape
                  replayTime={activeReplay ? activeReplay.time : null}
                  selectedSegmentId={selectedSegment?.id ?? ""}
                  onSegmentHover={setSelectedSegmentId}
                  onSegmentSelect={selectSegment}
                />
              }
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {modalOpen && modalSegment ? createPortal(
        <div
          className="race-flow-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalOpen(false);
            }
          }}
        >
          <SegmentInsightPanel
            segment={modalSegment}
            onClose={() => setModalOpen(false)}
          />
        </div>,
        document.body,
      ) : null}
      <div className="race-visual__legend">
        <span className="race-visual__legend-item race-visual__legend-item--strong">
          Strong
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--steady">
          Watch
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--leak">
          Leak
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--target">
          Lost-time zone
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--pin">
          Leak marker
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--targetline">
          Target
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--run">
          Run
        </span>
        <span className="race-visual__legend-item race-visual__legend-item--station">
          Station
        </span>
      </div>
    </div>
  );
}
