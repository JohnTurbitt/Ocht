"use client";

import { RefObject } from "react";
import { Analysis, formatTime } from "@/lib/analysis";
import { getRaceFormatOption } from "@/lib/raceFormats";
import { assessTarget } from "@/lib/readiness";
import { PatchAvatar } from "./PatchAvatar";
import { DEFAULT_PATCH, resolvePatch, type ResolvedPatch } from "@/lib/avatarPatch";
import { OchtShield } from "./OchtShield";

// One configurable race poster. It always renders at real export pixels (1080 wide) and is
// scaled down for previews, so what you see is exactly what gets exported.
// Colours are a fixed export palette (see .race-poster in _share.scss) so a
// poster looks identical whatever the app theme.

export type PosterHeadline = "finish" | "gap" | "leak" | "archetype" | "pbs";
export type PosterSize = "story" | "post" | "square";

export const POSTER_SIZES: Record<PosterSize, { label: string; height: number }> = {
  story: { label: "Story", height: 1920 },
  post: { label: "Post", height: 1350 },
  square: { label: "Square", height: 1080 },
};

export type PosterPb = { label: string; time: string };

/** The shield's export colours: fixed poster palette, not the app theme. */
export const POSTER_SHIELD_FILLS = { body: "#c8ff2e", glyph: "#10170a" };

// Export palette for the SVG waveform (presentation attributes take literal
// colours so html-to-image and Safari render them reliably).
const WAVE_COLORS = { strong: "#60c878", steady: "#e3a94a", leak: "#f06b5d" } as const;

type RacePosterProps = {
  analysis: Analysis;
  headline: PosterHeadline;
  size: PosterSize;
  generatedDate: string;
  athleteName?: string;
  avatar?: ResolvedPatch;
  photoUrl?: string | null;
  showAthlete?: boolean;
  showWave?: boolean;
  showStats?: boolean;
  pbs?: PosterPb[];
  captureRef?: RefObject<HTMLDivElement | null>;
};

function RaceWave({ analysis }: { analysis: Analysis }) {
  const segments = analysis.raceSegments.filter((segment) => segment.actualSeconds > 0);
  const total = segments.reduce((sum, segment) => sum + segment.actualSeconds, 0);

  if (segments.length < 2 || total <= 0) {
    return <div />;
  }

  const width = 928;
  const height = 190;
  const base = height - 34;
  const maxLeak = Math.max(1, ...segments.map((segment) => segment.leakSeconds));
  const starts = segments.reduce<number[]>((acc, _segment, index) => {
    acc.push(index === 0 ? 0 : acc[index - 1] + (segments[index - 1].actualSeconds / total) * width);
    return acc;
  }, []);

  return (
    <div className="race-poster__wave">
      <div className="race-poster__wave-legend">
        <span>Start</span>
        <span>Split by split</span>
        <span>Finish</span>
      </div>
      <svg
        className="race-poster__wave-svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1={0} x2={width} y1={base} y2={base} stroke="rgba(244,247,239,0.18)" strokeWidth={2} />
        {segments.map((segment, index) => {
          const segmentWidth = (segment.actualSeconds / total) * width;
          const barHeight = 22 + (segment.leakSeconds / maxLeak) * (base - 28);
          const left = starts[index] + 2;
          const barWidth = Math.max(2, segmentWidth - 4);

          return (
            <g key={segment.id}>
              <rect
                x={left}
                y={base - barHeight}
                width={barWidth}
                height={barHeight}
                rx={5}
                fill={WAVE_COLORS[segment.status]}
                opacity={segment.type === "run" ? 1 : 0.8}
              />
              {segment.type === "station" ? (
                <rect
                  x={left}
                  y={base + 12}
                  width={barWidth}
                  height={7}
                  rx={3}
                  fill="rgba(244,247,239,0.3)"
                />
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function HeadlineContent({
  headline,
  analysis,
  pbs,
}: {
  headline: PosterHeadline;
  analysis: Analysis;
  pbs: PosterPb[];
}) {
  const formatLabel = getRaceFormatOption(analysis.raceFormat).label;
  const target = assessTarget(analysis);
  const finishSeconds = analysis.hasRoxzone ? analysis.officialFinishSeconds : analysis.finishSeconds;
  const topLeak = analysis.topLeaks[0];

  switch (headline) {
    case "gap":
      return (
        <>
          <span className="race-poster__eyebrow">
            Against my {formatTime(analysis.targetSeconds)} target
          </span>
          {target.onTarget ? (
            <p className="race-poster__hero race-poster__hero--word">On target</p>
          ) : (
            <p className="race-poster__hero">+{formatTime(target.gapSeconds)}</p>
          )}
          <div className="race-poster__sub">
            {analysis.targetBasis === "estimated"
              ? `~${formatTime(analysis.chipFinishSeconds)} est. chip time`
              : `Finished in ${formatTime(analysis.chipFinishSeconds || finishSeconds)}`}
            {!target.onTarget && target.reachableSeconds > 0 ? (
              <span className="race-poster__pill race-poster__pill--good">
                {formatTime(target.reachableSeconds)} within reach
              </span>
            ) : null}
          </div>
        </>
      );
    case "leak":
      return (
        <>
          <span className="race-poster__eyebrow">Biggest leak</span>
          <p className="race-poster__hero race-poster__hero--word">
            {topLeak?.label ?? "Balanced race"}
          </p>
          {topLeak ? (
            <div className="race-poster__sub">
              {topLeak.detail}
              <span className="race-poster__pill race-poster__pill--good">
                {formatTime(topLeak.recoverableSeconds)} to gain
              </span>
            </div>
          ) : null}
        </>
      );
    case "archetype":
      return (
        <>
          <span className="race-poster__eyebrow">Athlete archetype</span>
          <p className="race-poster__hero race-poster__hero--word">{analysis.archetype.label}</p>
          <div className="race-poster__sub">{analysis.archetype.tagline}</div>
        </>
      );
    case "pbs":
      return (
        <>
          <span className="race-poster__eyebrow">
            {pbs.length} personal best{pbs.length === 1 ? "" : "s"}
          </span>
          <ul className="race-poster__pbs">
            {pbs.slice(0, 4).map((pb) => (
              <li key={pb.label}>
                <span>{pb.label}</span> <b>{pb.time}</b>
              </li>
            ))}
          </ul>
        </>
      );
    default:
      return (
        <>
          <span className="race-poster__eyebrow">
            {formatLabel} {analysis.hasRoxzone ? "finish" : "moving time"}
          </span>
          <p className="race-poster__hero">{formatTime(finishSeconds)}</p>
          <div className="race-poster__sub">
            {target.hasTarget ? (
              <span
                className={
                  target.onTarget
                    ? "race-poster__pill race-poster__pill--good"
                    : "race-poster__pill race-poster__pill--bad"
                }
              >
                {target.onTarget
                  ? "On target"
                  : `+${formatTime(target.gapSeconds)} vs target${analysis.targetBasis === "estimated" ? " (est. chip)" : ""}`}
              </span>
            ) : null}
            {analysis.archetype.label}
          </div>
        </>
      );
  }
}

export function RacePoster({
  analysis,
  headline,
  size,
  generatedDate,
  athleteName,
  avatar,
  photoUrl,
  showAthlete = true,
  showWave = true,
  showStats = true,
  pbs = [],
  captureRef,
}: RacePosterProps) {
  const formatLabel = getRaceFormatOption(analysis.raceFormat).label;
  const bestStation = [...analysis.stationResults]
    .filter((station) => station.seconds > 0)
    .sort((a, b) => a.gap - b.gap)[0];
  const stats =
    headline === "leak"
      ? [
          { label: "Finish", value: formatTime(analysis.finishSeconds), word: false },
          { label: "Avg run", value: analysis.averageRunPace, word: false },
          { label: "Strongest", value: bestStation?.label ?? "None", word: true },
        ]
      : [
          { label: "Avg run", value: analysis.averageRunPace, word: false },
          { label: "Realistic gain", value: formatTime(analysis.recoverableSeconds), word: false },
          { label: "Biggest leak", value: analysis.topLeaks[0]?.label ?? "None", word: true },
        ];

  return (
    <div
      className={`race-poster race-poster--${size}${photoUrl ? " race-poster--photo" : ""}`}
      style={{ height: POSTER_SIZES[size].height }}
      ref={captureRef}
    >
      {photoUrl ? (
        <>
          <div
            className="race-poster__photo"
            style={{ backgroundImage: `url("${photoUrl}")` }}
          />
          <div className="race-poster__shade" />
        </>
      ) : null}
      <div className="race-poster__glow" />

      <div className="race-poster__top">
        <span className="race-poster__brand">
          <OchtShield size={50} fills={POSTER_SHIELD_FILLS} />
          <span>
            ocht<em>.</em>
          </span>
        </span>
        {showAthlete && athleteName ? (
          <span className="race-poster__athlete">
            <span className="race-poster__avatar">
              <PatchAvatar
                patch={avatar ?? resolvePatch(DEFAULT_PATCH, { name: athleteName, raceCount: 0, premium: false })}
                size={64}
                plain
              />
            </span>
            {athleteName}
          </span>
        ) : null}
      </div>

      <div className="race-poster__headline">
        <HeadlineContent headline={headline} analysis={analysis} pbs={pbs} />
      </div>

      {showWave ? <RaceWave analysis={analysis} /> : <div />}

      <div className="race-poster__bottom">
        {showStats ? (
          <div className="race-poster__stats">
            {stats.map((stat) => (
              <div className="race-poster__stat" key={stat.label}>
                <span>{stat.label}</span>
                <b className={stat.word ? "is-word" : undefined}>{stat.value}</b>
              </div>
            ))}
          </div>
        ) : null}
        <div className="race-poster__foot">
          <span>
            {formatLabel} · {analysis.levelLabel}
            {generatedDate ? ` · ${generatedDate}` : ""}
          </span>
          <b>ocht.app</b>
        </div>
      </div>
    </div>
  );
}
