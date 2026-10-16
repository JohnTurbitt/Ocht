import { Level, TYPICAL_ROXZONE_RATIO, formatTime, levelLabels } from "./analysis";
import { RaceFormat, getRaceFormatOption, runPaceSecPerKm } from "./raceFormats";
import { getRunDistanceKm } from "./units";

export type PacingSegment = {
  id: string;
  label: string;
  type: "run" | "station" | "roxzone";
  seconds: number;
};

export type PacingScenario = {
  id: "balanced" | "run-focused" | "station-focused";
  label: string;
  note: string;
  segments: PacingSegment[];
  totalSeconds: number;
  totalLabel: string;
};

export type PacingScenarioInput = {
  targetSeconds: number;
  raceFormat: Exclude<RaceFormat, "custom">;
};

const RUN_LEG_COUNT = 8;

// Runs ease from 3% quicker than the average leg to 3% slower, the mild
// fade an even-effort race still shows once the sleds and burpees bite.
const RUN_FADE = 0.03;

// Fastest to slowest, so a target can be placed between two neighbours.
const LEVELS_BY_SPEED: Level[] = ["elite", "competitive", "starter"];

// A target outside this window is a typo or a different sport. The floor sits
// below the Elite benchmark (top 10%) so world-class targets still plan; the
// ceiling leaves room for walkers well past the median finisher.
const FASTEST_VS_ELITE = 0.8;
const SLOWEST_VS_STARTER = 2.3;

type FormatId = PacingScenarioInput["raceFormat"];

function runLegSeconds(raceFormat: FormatId, level: Level) {
  return runPaceSecPerKm[level] * getRunDistanceKm(raceFormat);
}

/** Moving time (runs + stations, no roxzone) of one level's benchmark race. */
function benchmarkMovingSeconds(raceFormat: FormatId, level: Level) {
  const format = getRaceFormatOption(raceFormat);
  const stations = format.stations.reduce((sum, station) => sum + station.benchmarkSec[level], 0);
  return runLegSeconds(raceFormat, level) * RUN_LEG_COUNT + stations;
}

/** Benchmark finish time for a level, roxzone included. */
function benchmarkFinishSeconds(raceFormat: FormatId, level: Level) {
  return benchmarkMovingSeconds(raceFormat, level) / (1 - TYPICAL_ROXZONE_RATIO);
}

/** A typical (median Open) finish for the format, roxzone included. */
export function typicalFinishSeconds(raceFormat: FormatId) {
  return Math.round(benchmarkFinishSeconds(raceFormat, "starter") / 60) * 60;
}

/** The plausible target window for a format, in seconds. */
export function pacingTargetRange(raceFormat: FormatId) {
  return {
    minSeconds: Math.round(benchmarkFinishSeconds(raceFormat, "elite") * FASTEST_VS_ELITE / 60) * 60,
    maxSeconds: Math.round(benchmarkFinishSeconds(raceFormat, "starter") * SLOWEST_VS_STARTER / 60) * 60,
  };
}

type Profile = {
  /** Benchmark seconds for each run leg and each station, before scaling. */
  runLeg: number;
  stations: number[];
  label: string;
};

/**
 * The benchmark shape for a target: faster athletes spend relatively less
 * time on the stations, so the plan borrows the split shape of the level the
 * target sits nearest, blending between two levels when it falls between.
 */
function profileFor(targetSeconds: number, raceFormat: FormatId): Profile {
  const format = getRaceFormatOption(raceFormat);
  const shapeOf = (level: Level) => ({
    runLeg: runLegSeconds(raceFormat, level),
    stations: format.stations.map((station) => station.benchmarkSec[level]),
  });
  const finishes = LEVELS_BY_SPEED.map((level) => benchmarkFinishSeconds(raceFormat, level));

  if (targetSeconds <= finishes[0]) {
    return { ...shapeOf("elite"), label: `${levelLabels.elite} (top 10%)` };
  }

  const last = LEVELS_BY_SPEED.length - 1;
  if (targetSeconds >= finishes[last]) {
    return { ...shapeOf("starter"), label: `${levelLabels.starter} (typical finisher)` };
  }

  const upper = finishes.findIndex((finish) => targetSeconds < finish);
  const faster = LEVELS_BY_SPEED[upper - 1];
  const slower = LEVELS_BY_SPEED[upper];
  const t = (targetSeconds - finishes[upper - 1]) / (finishes[upper] - finishes[upper - 1]);
  const a = shapeOf(faster);
  const b = shapeOf(slower);
  const nearer = t < 0.5 ? faster : slower;

  return {
    runLeg: a.runLeg + (b.runLeg - a.runLeg) * t,
    stations: a.stations.map((seconds, index) => seconds + (b.stations[index] - seconds) * t),
    label: `Between ${levelLabels[faster]} and ${levelLabels[slower]}, nearer ${levelLabels[nearer]}`,
  };
}

/** Which benchmark shape the plan uses for this target, in words. */
export function describeBenchmarkProfile(targetSeconds: number, raceFormat: FormatId) {
  return profileFor(targetSeconds, raceFormat).label;
}

function fadeFactor(legIndex: number) {
  const middle = (RUN_LEG_COUNT - 1) / 2;
  return 1 + (RUN_FADE * (legIndex - middle)) / middle;
}

function buildSegments(
  raceFormat: FormatId,
  runSecondsPerLeg: number,
  stationSeconds: number[],
  roxzoneSeconds: number,
): PacingSegment[] {
  const format = getRaceFormatOption(raceFormat);
  const segments: PacingSegment[] = [];

  for (let i = 0; i < RUN_LEG_COUNT; i++) {
    segments.push({
      id: `run-${i + 1}`,
      label: `Run ${i + 1}`,
      type: "run",
      seconds: runSecondsPerLeg * fadeFactor(i),
    });

    const station = format.stations[i];
    if (station) {
      segments.push({
        id: `station-${station.key}`,
        label: station.label,
        type: "station",
        seconds: stationSeconds[i],
      });
    }
  }

  segments.push({
    id: "roxzone",
    label: "Roxzone (all transitions)",
    type: "roxzone",
    seconds: roxzoneSeconds,
  });

  return segments;
}

function scenarioTotal(segments: PacingSegment[]): number {
  return segments.reduce((sum, seg) => sum + seg.seconds, 0);
}

export function buildPacingScenarios({
  targetSeconds,
  raceFormat,
}: PacingScenarioInput): PacingScenario[] {
  if ((raceFormat as RaceFormat) === "custom") {
    throw new Error(
      "buildPacingScenarios does not support raceFormat \"custom\" — it has no stations to pace against.",
    );
  }

  const format = getRaceFormatOption(raceFormat);
  const profile = profileFor(targetSeconds, raceFormat);
  const roxzoneSeconds = targetSeconds * TYPICAL_ROXZONE_RATIO;
  const movingSeconds = targetSeconds - roxzoneSeconds;
  const profileRunTotal = profile.runLeg * RUN_LEG_COUNT;
  const profileStationTotal = profile.stations.reduce((sum, seconds) => sum + seconds, 0);
  const scaleStations = (scale: number) => profile.stations.map((seconds) => seconds * scale);

  // Balanced: the benchmark shape scaled evenly to the moving time.
  const balancedScale = movingSeconds / (profileRunTotal + profileStationTotal);
  const balancedRunPerLeg = profile.runLeg * balancedScale;
  const balancedSegments = buildSegments(
    raceFormat,
    balancedRunPerLeg,
    scaleStations(balancedScale),
    roxzoneSeconds,
  );

  // Run-focused: runs 10% faster than balanced; stations absorb the rest.
  const runFocusedRunPerLeg = balancedRunPerLeg * 0.9;
  const runFocusedStationScale =
    (movingSeconds - runFocusedRunPerLeg * RUN_LEG_COUNT) / profileStationTotal;
  const runFocusedSegments = buildSegments(
    raceFormat,
    runFocusedRunPerLeg,
    scaleStations(runFocusedStationScale),
    roxzoneSeconds,
  );

  // Station-focused: stations 10% faster than balanced; runs absorb the rest.
  const stationFocusedScale = balancedScale * 0.9;
  const stationFocusedRunPerLeg =
    (movingSeconds - profileStationTotal * stationFocusedScale) / RUN_LEG_COUNT;
  const stationFocusedSegments = buildSegments(
    raceFormat,
    stationFocusedRunPerLeg,
    scaleStations(stationFocusedScale),
    roxzoneSeconds,
  );

  return [
    {
      id: "balanced",
      label: "Balanced",
      note: `Every run and station scaled evenly from the ${format.label} benchmark. Suits athletes with no clear strength.`,
      segments: balancedSegments,
      totalSeconds: scenarioTotal(balancedSegments),
      totalLabel: formatTime(scenarioTotal(balancedSegments)),
    },
    {
      id: "run-focused",
      label: "Run-focused",
      note: "Runs 10% quicker than balanced, stations take the rest of the time. Suits runners whose station strength lags.",
      segments: runFocusedSegments,
      totalSeconds: scenarioTotal(runFocusedSegments),
      totalLabel: formatTime(scenarioTotal(runFocusedSegments)),
    },
    {
      id: "station-focused",
      label: "Station-focused",
      note: "Stations 10% quicker than balanced, runs take the rest of the time. Suits strong athletes whose running lags.",
      segments: stationFocusedSegments,
      totalSeconds: scenarioTotal(stationFocusedSegments),
      totalLabel: formatTime(scenarioTotal(stationFocusedSegments)),
    },
  ];
}
