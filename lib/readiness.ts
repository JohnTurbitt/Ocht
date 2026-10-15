import { formatTime, levelLabels, type Analysis } from "./analysis";
import { getRaceFormatOption, runPaceSecPerKm } from "./raceFormats";

// Readiness is a profile against the benchmark for the athlete's own level.
// Every axis is scored so that matching the benchmark lands on
// BENCHMARK_SCORE; faster/steadier than benchmark climbs towards 100, slower
// falls towards 0. The target time deliberately plays no part: how ambitious
// a goal is says nothing about how ready the athlete is (see assessTarget).
export const BENCHMARK_SCORE = 70;

// Points per 1% better/worse than par, per axis.
const PACE_POINTS_PER_PERCENT = 2.5;
const FADE_POINTS_PER_PERCENT = 5;
const PACING_POINTS_PER_PERCENT = 5;
const ROXZONE_POINTS_PER_PERCENT = 4;

// What "on par" looks like for the self-relative axes.
const TYPICAL_FADE_RATIO = 0.05;
const TYPICAL_RUN_VARIATION_RATIO = 0.03;
const TYPICAL_ROXZONE_RATIO = 0.08;

export type ReadinessAxisKey = "engine" | "stations" | "durability" | "pacing" | "roxzone";

export type ReadinessAxis = {
  key: ReadinessAxisKey;
  label: string;
  score: number;
  /** What was measured, in the athlete's own numbers. */
  detail: string;
};

export type RaceReadiness = {
  overall: number;
  axes: ReadinessAxis[];
  levelLabel: string;
};

function clampScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function percent(ratio: number) {
  return `${Math.round(ratio * 100)}%`;
}

/** betterThanParRatio: 0 = on par, +0.05 = 5% better than par. */
function scoreFromRatio(betterThanParRatio: number, pointsPerPercent: number) {
  return clampScore(BENCHMARK_SCORE + betterThanParRatio * 100 * pointsPerPercent);
}

export function calculateRaceReadiness(analysis: Analysis): RaceReadiness {
  const levelLabel = levelLabels[analysis.level];
  const axes: ReadinessAxis[] = [];

  const runDistanceKm = getRaceFormatOption(analysis.raceFormat).runDistanceKm;
  const runBenchmark =
    runDistanceKm == null ? 0 : runPaceSecPerKm[analysis.level] * runDistanceKm;

  if (runBenchmark > 0 && analysis.averageRunSeconds > 0) {
    axes.push({
      key: "engine",
      label: "Run engine",
      score: scoreFromRatio(
        (runBenchmark - analysis.averageRunSeconds) / runBenchmark,
        PACE_POINTS_PER_PERCENT,
      ),
      detail: `${formatTime(analysis.averageRunSeconds)} avg run vs ${formatTime(runBenchmark)}`,
    });
  }

  const enteredStations = analysis.stationResults.filter((station) => station.seconds > 0);
  const stationSeconds = enteredStations.reduce((total, station) => total + station.seconds, 0);
  const stationBenchmark = enteredStations.reduce(
    (total, station) => total + station.benchmark,
    0,
  );

  if (stationBenchmark > 0) {
    axes.push({
      key: "stations",
      label: "Stations",
      score: scoreFromRatio(
        (stationBenchmark - stationSeconds) / stationBenchmark,
        PACE_POINTS_PER_PERCENT,
      ),
      detail: `${formatTime(stationSeconds)} vs ${formatTime(stationBenchmark)}`,
    });
  }

  if (analysis.firstHalfRunAvg > 0 && analysis.secondHalfRunAvg > 0) {
    const fadeRatio = analysis.runFadeSeconds / analysis.firstHalfRunAvg;
    axes.push({
      key: "durability",
      label: "Durability",
      score: scoreFromRatio(TYPICAL_FADE_RATIO - fadeRatio, FADE_POINTS_PER_PERCENT),
      detail:
        analysis.runFadeSeconds > 0
          ? `${percent(fadeRatio)} slower in the second half`
          : "No second-half fade",
    });
  }

  if (analysis.averageRunSeconds > 0) {
    const variationRatio = analysis.runVolatilitySeconds / analysis.averageRunSeconds;
    axes.push({
      key: "pacing",
      label: "Pacing",
      score: scoreFromRatio(
        TYPICAL_RUN_VARIATION_RATIO - variationRatio,
        PACING_POINTS_PER_PERCENT,
      ),
      detail: `±${formatTime(analysis.runVolatilitySeconds)} run to run`,
    });
  }

  if (analysis.hasRoxzone) {
    axes.push({
      key: "roxzone",
      label: "Roxzone",
      score: scoreFromRatio(
        TYPICAL_ROXZONE_RATIO - analysis.roxzonePercent,
        ROXZONE_POINTS_PER_PERCENT,
      ),
      detail: `${percent(analysis.roxzonePercent)} of finish in transitions`,
    });
  }

  const overall =
    axes.length > 0
      ? clampScore(axes.reduce((total, axis) => total + axis.score, 0) / axes.length)
      : 0;

  return { overall, axes, levelLabel };
}

export type TargetAssessment = {
  /** False when no target was entered, so there is nothing to check. */
  hasTarget: boolean;
  onTarget: boolean;
  gapSeconds: number;
  /** Realistic gain from the top leaks, capped at the gap. */
  reachableSeconds: number;
  /** Gap left over after the realistic gain. */
  remainingSeconds: number;
  /** 0-1 share of the gap the realistic gain covers. */
  coverage: number;
  verdict: string;
  summary: string;
};

export function assessTarget(analysis: Analysis): TargetAssessment {
  const hasTarget = analysis.targetSeconds > 0;
  const gapSeconds = hasTarget ? Math.max(0, analysis.targetGapSeconds) : 0;
  const reachableSeconds = Math.min(gapSeconds, Math.max(0, analysis.recoverableSeconds));
  const remainingSeconds = gapSeconds - reachableSeconds;
  const coverage = gapSeconds > 0 ? reachableSeconds / gapSeconds : hasTarget ? 1 : 0;
  const target = formatTime(analysis.targetSeconds);
  const base = { hasTarget, gapSeconds, reachableSeconds, remainingSeconds, coverage };

  if (!hasTarget) {
    return {
      ...base,
      onTarget: false,
      verdict: "No target set",
      summary: "Add a target time to see whether this race puts it in reach.",
    };
  }

  if (gapSeconds === 0) {
    return {
      ...base,
      onTarget: true,
      verdict: "On target",
      summary: `This race already beats ${target}. Set a faster target to keep it useful.`,
    };
  }

  const verdict =
    coverage >= 1 ? "Within reach" : coverage >= 0.5 ? "A stretch" : "A long shot";
  const summary =
    remainingSeconds > 0
      ? `Fixing your top leaks is worth about ${formatTime(reachableSeconds)} of the ${formatTime(gapSeconds)} you need. The other ${formatTime(remainingSeconds)} has to come from fitness across the whole race.`
      : `Fixing your top leaks is worth about ${formatTime(reachableSeconds)}, enough to cover the ${formatTime(gapSeconds)} you need for ${target}.`;

  return { ...base, onTarget: false, verdict, summary };
}

export function readinessLabel(score: number) {
  if (score >= 85) {
    return "Race ready";
  }

  if (score >= 70) {
    return "Close";
  }

  if (score >= 55) {
    return "Building";
  }

  return "Needs focus";
}
