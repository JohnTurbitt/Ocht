import { formatTime, type Analysis, type Leak } from "./analysis";
import { getRaceFormatOption, runPaceSecPerKm } from "./raceFormats";

// Premium "coach's playbook": structured, chartable insights derived from an
// Analysis. Everything here is pure so it can be unit-tested and reused by
// exports without touching the report UI.

// ---------------------------------------------------------------------------
// Pace decay: how run pace drifts across the race, against the level benchmark.

export type PaceDecay = {
  runs: number[];
  /** Benchmark seconds per run for the athlete's level; null for custom formats. */
  benchmark: number | null;
  /** Least-squares trend, in seconds added per run. */
  slopeSecondsPerRun: number;
  trendStart: number;
  trendEnd: number;
  /** Index of the first run that is clearly slower than the opening runs. */
  fadeStartIndex: number | null;
};

// A run counts as "faded" once it is this much slower than the opening pace.
const FADE_THRESHOLD_RATIO = 1.03;

export function buildPaceDecay(analysis: Analysis): PaceDecay | null {
  const runs = analysis.raceSegments
    .filter((segment) => segment.type === "run" && segment.actualSeconds > 0)
    .map((segment) => segment.actualSeconds);

  if (runs.length < 3) {
    return null;
  }

  const count = runs.length;
  const meanX = (count - 1) / 2;
  const meanY = runs.reduce((total, seconds) => total + seconds, 0) / count;
  let numerator = 0;
  let denominator = 0;

  runs.forEach((seconds, index) => {
    numerator += (index - meanX) * (seconds - meanY);
    denominator += (index - meanX) ** 2;
  });

  const slope = denominator > 0 ? numerator / denominator : 0;
  const intercept = meanY - slope * meanX;
  const opening = (runs[0] + runs[1]) / 2;
  const fadeIndex = runs.findIndex(
    (seconds, index) => index >= 2 && seconds > opening * FADE_THRESHOLD_RATIO,
  );
  const runDistanceKm = getRaceFormatOption(analysis.raceFormat).runDistanceKm;

  return {
    runs,
    benchmark:
      runDistanceKm == null ? null : runPaceSecPerKm[analysis.level] * runDistanceKm,
    slopeSecondsPerRun: slope,
    trendStart: intercept,
    trendEnd: intercept + slope * (count - 1),
    fadeStartIndex: fadeIndex === -1 ? null : fadeIndex,
  };
}

// ---------------------------------------------------------------------------
// Station index: each station as % faster/slower than the level benchmark.

export type StationIndexEntry = {
  key: string;
  label: string;
  seconds: number;
  benchmark: number;
  /** Positive = slower than benchmark, as a fraction (0.12 = 12% slower). */
  deltaRatio: number;
};

export function buildStationIndex(analysis: Analysis): StationIndexEntry[] {
  return analysis.stationResults
    .filter((station) => station.seconds > 0 && station.benchmark > 0)
    .map((station) => ({
      key: station.key,
      label: station.label,
      seconds: station.seconds,
      benchmark: station.benchmark,
      deltaRatio: (station.seconds - station.benchmark) / station.benchmark,
    }))
    .sort((a, b) => a.deltaRatio - b.deltaRatio);
}

// ---------------------------------------------------------------------------
// Next-race split plan: this race minus the realistic gain from the top leaks,
// assigned to the splits each leak actually lives in.

export type PlanSplit = {
  id: string;
  label: string;
  type: "run" | "station";
  actualSeconds: number;
  planSeconds: number;
  /** Race clock at the end of this split if the plan is followed. */
  checkpointSeconds: number;
};

export type SplitPlan = {
  splits: PlanSplit[];
  planFinishSeconds: number;
  /** Even run pace that the plan's runs average out to. */
  evenRunSeconds: number;
};

function spreadByWeight(
  reductions: Map<string, number>,
  ids: string[],
  weights: number[],
  seconds: number,
) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);

  ids.forEach((id, index) => {
    const share = total > 0 ? weights[index] / total : 1 / ids.length;
    reductions.set(id, (reductions.get(id) ?? 0) + seconds * share);
  });
}

export function buildSplitPlan(analysis: Analysis): SplitPlan | null {
  const segments = analysis.raceSegments.filter((segment) => segment.actualSeconds > 0);

  if (segments.length === 0) {
    return null;
  }

  const runs = segments.filter((segment) => segment.type === "run");
  const reductions = new Map<string, number>();
  const rawRecoverable = analysis.topLeaks.reduce(
    (total, leak) => total + leak.recoverableSeconds,
    0,
  );
  // analysis.recoverableSeconds is capped at 12% of the finish; scale each
  // leak's share so the plan finish matches the report's realistic next target.
  const scale = rawRecoverable > 0 ? analysis.recoverableSeconds / rawRecoverable : 0;

  for (const leak of analysis.topLeaks) {
    const seconds = leak.recoverableSeconds * scale;

    if (leak.type === "station") {
      const id = `station-${leak.id}`;
      if (segments.some((segment) => segment.id === id)) {
        reductions.set(id, (reductions.get(id) ?? 0) + seconds);
      }
    } else if (leak.id === "run-fade") {
      const secondHalf = runs.slice(Math.floor(runs.length / 2));
      spreadByWeight(
        reductions,
        secondHalf.map((run) => run.id),
        secondHalf.map((run) => Math.max(0, run.actualSeconds - analysis.firstHalfRunAvg)),
        seconds,
      );
    } else if (runs.length > 0) {
      const mean = runs.reduce((total, run) => total + run.actualSeconds, 0) / runs.length;
      spreadByWeight(
        reductions,
        runs.map((run) => run.id),
        runs.map((run) => Math.max(0, run.actualSeconds - mean)),
        seconds,
      );
    }
  }

  const planSeconds = segments.map((segment) =>
    Math.max(1, Math.round(segment.actualSeconds - (reductions.get(segment.id) ?? 0))),
  );

  // Splits round independently; settle the leftover seconds on the split with
  // the biggest reduction so the plan lands exactly on the report's next finish.
  const remainder =
    analysis.predictedTargetSeconds - planSeconds.reduce((total, seconds) => total + seconds, 0);
  if (remainder !== 0 && reductions.size > 0) {
    const [biggestId] = [...reductions.entries()].sort((a, b) => b[1] - a[1])[0];
    const index = segments.findIndex((segment) => segment.id === biggestId);
    if (index >= 0) planSeconds[index] = Math.max(1, planSeconds[index] + remainder);
  }

  let clock = 0;
  const splits = segments.map((segment, index) => {
    clock += planSeconds[index];

    return {
      id: segment.id,
      label: segment.label,
      type: segment.type,
      actualSeconds: segment.actualSeconds,
      planSeconds: planSeconds[index],
      checkpointSeconds: clock,
    };
  });
  const planRuns = splits.filter((split) => split.type === "run");

  return {
    splits,
    planFinishSeconds: clock,
    evenRunSeconds:
      planRuns.length > 0
        ? Math.round(
            planRuns.reduce((total, split) => total + split.planSeconds, 0) / planRuns.length,
          )
        : 0,
  };
}

// ---------------------------------------------------------------------------
// Four-week playbook: session cards tied to the leaks they fix.

export type SessionKind = "Engine" | "Strength" | "Compromised" | "Run" | "Simulation";
export type SessionEffort = "Easy" | "Moderate" | "Hard";

export type PlaybookSession = {
  title: string;
  kind: SessionKind;
  effort: SessionEffort;
  duration: string;
  detail: string;
  /** The leak this session targets, when it targets one. */
  leakLabel?: string;
};

export type PlaybookWeek = {
  week: number;
  focus: string;
  goal: string;
  sessions: PlaybookSession[];
};

type SessionTemplate = Omit<PlaybookSession, "leakLabel">;

const LEAK_SESSIONS: Record<string, SessionTemplate> = {
  ski: {
    title: "SkiErg power intervals",
    kind: "Engine",
    effort: "Hard",
    duration: "35 min",
    detail: "8 × 250m at race pace, 60s easy between. Drive from the hips, not the arms.",
  },
  sledPush: {
    title: "Heavy sled push",
    kind: "Strength",
    effort: "Hard",
    duration: "40 min",
    detail: "6 × 25m at race weight or heavier, full rest. Low hips, short fast steps.",
  },
  sledPull: {
    title: "Sled pull load and rhythm",
    kind: "Strength",
    effort: "Hard",
    duration: "40 min",
    detail: "6 × 25m at race weight. Walk back each length and keep a steady hand-over-hand rhythm.",
  },
  burpees: {
    title: "Burpee broad jump density",
    kind: "Compromised",
    effort: "Moderate",
    duration: "30 min",
    detail: "5 × 20m at a pace you can hold, 60s rest. Never stop between reps.",
  },
  row: {
    title: "Row pacing intervals",
    kind: "Engine",
    effort: "Moderate",
    duration: "35 min",
    detail: "5 × 500m at your target split, 90s easy. Hold the split; don't sprint the start.",
  },
  farmers: {
    title: "Loaded carries",
    kind: "Strength",
    effort: "Moderate",
    duration: "30 min",
    detail: "6 × 50m at race weight with as few set-downs as possible. Finish with grip work.",
  },
  lunges: {
    title: "Sandbag lunge endurance",
    kind: "Strength",
    effort: "Moderate",
    duration: "35 min",
    detail: "4 × 25m with the race bag, each straight into a 200m easy run. Even steps, no stalls.",
  },
  wallBalls: {
    title: "Wall balls under fatigue",
    kind: "Compromised",
    effort: "Hard",
    duration: "35 min",
    detail: "5 rounds of 400m run then 20 wall balls. Pick a set size you never have to drop.",
  },
  "run-fade": {
    title: "Compromised runs",
    kind: "Compromised",
    effort: "Hard",
    duration: "45 min",
    detail: "4 rounds of 3 min station work straight into 800m at race pace. Every rep the same pace.",
  },
  "pacing-volatility": {
    title: "Even-pace kilometres",
    kind: "Run",
    effort: "Moderate",
    duration: "40 min",
    detail: "6 × 1km at goal race pace, 90s rest. Every rep within 5 seconds of target.",
  },
};

const AEROBIC_RUN: SessionTemplate = {
  title: "Easy aerobic run",
  kind: "Run",
  effort: "Easy",
  duration: "45–60 min",
  detail: "Conversational pace. This is the base that holds your pace late in the race.",
};

const GENERIC_LEAK_SESSION: SessionTemplate = {
  title: "Station technique",
  kind: "Strength",
  effort: "Moderate",
  duration: "35 min",
  detail: "Work the station at race effort and stop each set before form breaks.",
};

function leakSession(leak: Leak): PlaybookSession {
  return { ...(LEAK_SESSIONS[leak.id] ?? GENERIC_LEAK_SESSION), leakLabel: leak.label };
}

export function buildPlaybook(analysis: Analysis, plan: SplitPlan | null): PlaybookWeek[] {
  const [first, second, third] = analysis.topLeaks;
  const planFinish = plan ? formatTime(plan.planFinishSeconds) : null;
  const weeks: PlaybookWeek[] = [];

  if (first) {
    weeks.push({
      week: 1,
      focus: first.label,
      goal: `Worth about ${formatTime(first.recoverableSeconds)} on race day.`,
      sessions: [leakSession(first), AEROBIC_RUN],
    });
  }

  if (second) {
    weeks.push({
      week: 2,
      focus: second.label,
      goal: `Worth about ${formatTime(second.recoverableSeconds)}. Keep week 1's session in.`,
      sessions: [leakSession(second), ...(first ? [leakSession(first)] : []), AEROBIC_RUN],
    });
  }

  if (third) {
    // Week 3 always carries compromised running, unless a leak session
    // already is that session.
    const extra =
      third.id === "run-fade" ? LEAK_SESSIONS["pacing-volatility"] : LEAK_SESSIONS["run-fade"];
    weeks.push({
      week: 3,
      focus: third.label,
      goal: `Worth about ${formatTime(third.recoverableSeconds)}. Your hardest training week.`,
      sessions: [leakSession(third), extra, AEROBIC_RUN],
    });
  }

  weeks.push({
    week: weeks.length + 1,
    focus: "Rehearse and sharpen",
    goal: planFinish
      ? `Arrive fresh and ready to race your ${planFinish} plan.`
      : "Arrive fresh and ready to race.",
    sessions: [
      {
        title: "Race rehearsal",
        kind: "Simulation",
        effort: "Hard",
        duration: "50 min",
        detail: "Half-race simulation at your next-race split plan. Practise every transition.",
      },
      {
        title: "Sharpen and taper",
        kind: "Run",
        effort: "Easy",
        duration: "30 min",
        detail: "Short easy run with 4 × 20s strides, two days before the race.",
      },
    ],
  });

  return weeks;
}

// ---------------------------------------------------------------------------
// Time budget: where the chip time went.

export type TimeBudget = {
  runSeconds: number;
  stationSeconds: number;
  roxzoneSeconds: number;
  /** True when Roxzone comes from the typical share, not an official finish. */
  roxzoneEstimated: boolean;
  totalSeconds: number;
};

export function buildTimeBudget(analysis: Analysis): TimeBudget | null {
  if (analysis.finishSeconds <= 0) {
    return null;
  }

  const roxzoneSeconds = Math.max(0, analysis.chipFinishSeconds - analysis.finishSeconds);

  return {
    runSeconds: analysis.totalRunSeconds,
    stationSeconds: analysis.totalStationSeconds,
    roxzoneSeconds,
    roxzoneEstimated: analysis.targetBasis === "estimated",
    totalSeconds: analysis.totalRunSeconds + analysis.totalStationSeconds + roxzoneSeconds,
  };
}

// ---------------------------------------------------------------------------
// Station hangover: how the run straight after each station compares with the
// race's own pace trend. The trend absorbs the normal fade, so what's left is
// the cost a station carries into the next run.

export type StationHangover = {
  stationId: string;
  label: string;
  /** Positive: the next run was slower than the trend predicted. */
  deltaSeconds: number;
};

const MIN_RUNS_FOR_TREND = 4;

export function buildStationHangover(analysis: Analysis): StationHangover[] {
  const runs = analysis.raceSegments
    .filter((segment) => segment.type === "run")
    .map((segment, index) => ({ index, seconds: segment.actualSeconds }));
  const entered = runs.filter((run) => run.seconds > 0);

  if (entered.length < MIN_RUNS_FOR_TREND) {
    return [];
  }

  const meanX = entered.reduce((total, run) => total + run.index, 0) / entered.length;
  const meanY = entered.reduce((total, run) => total + run.seconds, 0) / entered.length;
  const denominator = entered.reduce((total, run) => total + (run.index - meanX) ** 2, 0);
  const slope =
    denominator > 0
      ? entered.reduce((total, run) => total + (run.index - meanX) * (run.seconds - meanY), 0) /
        denominator
      : 0;
  const stationSegments = analysis.raceSegments.filter((segment) => segment.type === "station");

  return stationSegments.flatMap((station, index) => {
    const nextRun = runs[index + 1];

    if (!nextRun || nextRun.seconds <= 0 || station.actualSeconds <= 0) {
      return [];
    }

    const expected = meanY + slope * (nextRun.index - meanX);
    return [{ stationId: station.id, label: station.label, deltaSeconds: nextRun.seconds - expected }];
  });
}
