import { formatTime, levelLabels, parseTime } from "./analysis";
import { buildPatchCollection, type Patch } from "./patches";
import { isTeamDivision } from "./raceEvent";
import { analysisForReport } from "./progress";
import { distinctRaces } from "./raceHistory";
import type { RaceFormat } from "./raceFormats";
import type { SavedReport } from "./reportStorage";

// The Táin: eight chapters of Cú Chulainn's story, each placed where it
// happens and earned by something in the athlete's races. Chapters unlock in
// order, so there is always exactly one to chase. Pure, so the map, the
// results reveal and the share poster all read the same progress.

export type ChapterState = "earned" | "current" | "locked";

/** One concrete thing to hit, e.g. a station's target time vs your best. */
export type ChecklistItem = { label: string; target: string; current?: string; met: boolean };

export type ChapterProgress = {
  done?: number;
  total?: number;
  /** What to do next, in the athlete's own numbers. */
  note: string;
  checklist?: ChecklistItem[];
};

export type Chapter = {
  id: string;
  numeral: string;
  /** Irish place name, then English. */
  place: string;
  placeEn: string;
  title: string;
  story: string;
  rule: string;
  state: ChapterState;
  /** Race day that sealed it, YYYY-MM-DD. */
  earnedAt?: string;
  earnedReportId?: string;
  progress?: ChapterProgress;
};

export type TainProgress = { chapters: Chapter[]; earnedCount: number };

type ChapterCopy = Omit<Chapter, "state" | "earnedAt" | "earnedReportId" | "progress">;

const CHAPTERS: ChapterCopy[] = [
  {
    id: "setanta",
    numeral: "I",
    place: "Dún Dealgan",
    placeEn: "Dundalk",
    title: "The boy Setanta",
    story:
      "Setanta grew up on the plain of Muirthemne, below the fort at Dún Dealgan that would later be his. He set out for the king's court alone, driving his hurling ball ahead of him and running to catch it before it landed.",
    rule: "Log your first race in Ocht.",
  },
  {
    id: "boy-troop",
    numeral: "II",
    place: "Emain Macha",
    placeEn: "Navan Fort, Armagh",
    title: "The boy-troop",
    story:
      "At Emain Macha he ran onto the field of King Conchobar's boy-troop without asking leave. All 150 boys came at him, and he beat every one of them.",
    rule: "Race your first official HYROX or TRYKA event. It also stitches your first patch.",
  },
  {
    id: "hound",
    numeral: "III",
    place: "Sliab Cuilinn",
    placeEn: "Slieve Gullion",
    title: "The hound of Culann",
    story:
      "Arriving late at the smith Culann's feast, Setanta killed the great hound that guarded the gate. He offered to guard the house himself until a new pup was reared, and took the name Cú Chulainn, the Hound of Culann.",
    rule: "Set a personal best in an official race.",
  },
  {
    id: "scathach",
    numeral: "IV",
    place: "Dún Scáith",
    placeEn: "Isle of Skye",
    title: "Scáthach's school",
    story:
      "He crossed the sea to the warrior woman Scáthach, who trained him in every feat she knew. She gave him the gae bolga, a spear no one else could throw.",
    rule: "Beat the benchmark for your level on all 8 stations in one race.",
  },
  {
    id: "muster",
    numeral: "V",
    place: "Crúachan",
    placeEn: "Rathcroghan, Roscommon",
    title: "Medb's muster",
    story:
      "At Crúachan, Queen Medb counted her wealth against her husband Ailill's and came up one bull short. She raised an army to take the Brown Bull of Cúailnge from Ulster.",
    rule: "Set a target time, then race your next official event.",
  },
  {
    id: "gap",
    numeral: "VI",
    place: "Cúailnge",
    placeEn: "Cooley",
    title: "Holding the gap",
    story:
      "The men of Ulster lay weak under a curse, so Cú Chulainn held the border alone, meeting Medb's champions one at a time at the fords.",
    rule: "Hold your pace: every run within 5% of your first.",
  },
  {
    id: "ferdia",
    numeral: "VII",
    place: "Áth Fhirdiad",
    placeEn: "Ardee",
    title: "Ferdia at the ford",
    story:
      "Medb sent Ferdia, his foster-brother, who had trained beside him under Scáthach. They fought in the ford for three days. The town of Ardee still carries Ferdia's name.",
    rule: "Beat your own PB again. Your old best trained beside you, and now you meet it at the ford.",
  },
  {
    id: "pillar",
    numeral: "VIII",
    place: "Cloch an Fhir Mhóir",
    placeEn: "Knockbridge, Louth",
    title: "On his feet",
    story:
      "Wounded, Cú Chulainn tied himself to a standing stone so he would die on his feet. His enemies only came close when a raven landed on his shoulder.",
    rule: "Finish 8 official races, a full panel of patches.",
  },
];

const FULL_PANEL = 8;
const STATIONS_PER_RACE = 8;
const PACE_HOLD_RATIO = 0.05;
const MIN_RUNS_FOR_PACE_HOLD = 4;

type Race = {
  report: SavedReport;
  date: string;
  official: boolean;
  wasPb: boolean;
  /** Official races up to and including this one. */
  officialCount: number;
};

function raceDate(report: SavedReport) {
  return report.raceEvent?.date ?? report.createdAt.slice(0, 10);
}

/** Stations at or under the level benchmark (HYROX/TRYKA only). */
function stationsUnderBenchmark(report: SavedReport) {
  if ((report.raceFormat ?? "hyrox") === "custom") return 0;
  return analysisForReport(report).stationResults.filter(
    (station) => station.seconds > 0 && station.gap <= 0,
  ).length;
}

/** Widest run's distance from the first run, as a share of the first run. */
function paceSpread(report: SavedReport) {
  const runs = report.runs.map(parseTime);
  if (runs.length < MIN_RUNS_FOR_PACE_HOLD || runs.some((seconds) => seconds <= 0)) return null;
  const first = runs[0];
  return Math.max(...runs.map((seconds) => Math.abs(seconds - first))) / first;
}

type Rule = {
  /** Chapters that ask for a "next" race can't be sealed by the race that opened them. */
  needsLaterRace: boolean;
  earns: (race: Race) => boolean;
};

const RULES: Record<string, Rule> = {
  setanta: { needsLaterRace: false, earns: () => true },
  "boy-troop": { needsLaterRace: false, earns: (race) => race.official },
  hound: { needsLaterRace: false, earns: (race) => race.official && race.wasPb },
  scathach: {
    needsLaterRace: false,
    earns: (race) => stationsUnderBenchmark(race.report) >= STATIONS_PER_RACE,
  },
  muster: {
    needsLaterRace: true,
    earns: (race) => race.official && parseTime(race.report.targetTime) > 0,
  },
  gap: {
    needsLaterRace: false,
    earns: (race) => {
      const spread = paceSpread(race.report);
      return spread !== null && spread <= PACE_HOLD_RATIO;
    },
  },
  ferdia: { needsLaterRace: true, earns: (race) => race.official && race.wasPb },
  pillar: { needsLaterRace: false, earns: (race) => race.officialCount >= FULL_PANEL },
};

function raceName(report: SavedReport) {
  return report.raceEvent
    ? `${report.raceEvent.series} ${report.raceEvent.name}`
    : `your race on ${new Date(report.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })}`;
}

const formatOf = (race: Race): RaceFormat => race.report.raceFormat ?? "hyrox";

/**
 * The format the athlete races most (ties go to their latest race). Best
 * attempts come from it, so a HYROX athlete's checklist isn't built from a
 * one-off TRYKA race with different stations.
 */
function mainFormat(races: Race[]): RaceFormat {
  const counts = new Map<RaceFormat, number>();
  for (const race of races) counts.set(formatOf(race), (counts.get(formatOf(race)) ?? 0) + 1);
  const latest = races.at(-1);
  let best: RaceFormat = latest ? formatOf(latest) : "hyrox";
  for (const [format, count] of counts) {
    if (count > (counts.get(best) ?? 0)) best = format;
  }
  return best;
}

function bestOfficial(patches: Patch[]): Patch | null {
  const solo = patches.filter((patch) => !isTeamDivision(patch.event.division));
  return solo.reduce<Patch | null>(
    (best, patch) => (!best || patch.finishSeconds < best.finishSeconds ? patch : best),
    null,
  );
}

function progressFor(
  id: string,
  races: Race[],
  fromIndex: number,
  patches: Patch[],
  levelLabel: string,
): ChapterProgress | undefined {
  const main = mainFormat(races);
  const pool = races.slice(Math.max(0, fromIndex)).filter((race) => formatOf(race) === main);
  const pb = bestOfficial(patches.filter((patch) => patch.format === main));
  const pbLine = pb
    ? `${formatTime(pb.finishSeconds)} (your PB, ${pb.event.series} ${pb.event.name})`
    : null;

  switch (id) {
    case "setanta":
      return { note: "Save your first race report to start the road." };
    case "boy-troop":
      return { note: "Tick Official race when you save a report, or mark a saved one as official." };
    case "hound":
      return {
        note: pbLine
          ? `Beat ${pbLine} in your next official race.`
          : "Race two official events in the same format and go faster in the second.",
      };
    case "scathach": {
      const best = pool.reduce<Race | null>(
        (top, race) =>
          !top || stationsUnderBenchmark(race.report) > stationsUnderBenchmark(top.report) ? race : top,
        null,
      );
      if (!best || (best.report.raceFormat ?? "hyrox") === "custom") {
        return { done: 0, total: STATIONS_PER_RACE, note: `Finish every station under the ${levelLabel} target times in one race.` };
      }
      const analysis = analysisForReport(best.report);
      const byKey = new Map(analysis.stationResults.map((station) => [station.key, station]));
      const checklist = analysis.stationDefinitions.map((definition) => {
        const station = byKey.get(definition.key)!;
        return {
          label: station.label,
          target: formatTime(station.benchmark),
          current: station.seconds > 0 ? formatTime(station.seconds) : undefined,
          met: station.seconds > 0 && station.gap <= 0,
        };
      });
      const missing = checklist.filter((item) => !item.met).map((item) => item.label);
      const under = checklist.length - missing.length;
      return {
        done: under,
        total: STATIONS_PER_RACE,
        checklist,
        note: missing.length
          ? `${under} of 8 under target in ${raceName(best.report)}. ${missing.join(", ")} still to beat.`
          : `All 8 under target in ${raceName(best.report)}.`,
      };
    }
    case "muster":
      return { note: "Add a target finish when you save your next official race report." };
    case "gap": {
      const attempts = pool
        .map((race) => ({ race, spread: paceSpread(race.report) }))
        .filter((attempt): attempt is { race: Race; spread: number } => attempt.spread !== null);
      if (!attempts.length) {
        return { note: "Enter every run split. Each run needs to be within 5% of your first run." };
      }
      const best = attempts.reduce((top, attempt) => (attempt.spread < top.spread ? attempt : top));
      const runs = best.race.report.runs.map(parseTime);
      const first = runs[0];
      const low = formatTime(Math.round(first * (1 - PACE_HOLD_RATIO)));
      const high = formatTime(Math.round(first * (1 + PACE_HOLD_RATIO)));
      return {
        note: `In ${raceName(best.race.report)} your first run was ${formatTime(first)}, so every run needed to land between ${low} and ${high}. Your slowest was ${formatTime(Math.max(...runs))}.`,
      };
    }
    case "ferdia":
      return {
        note: pbLine
          ? `Beat ${pbLine} again in an official race after reaching the ford.`
          : "Set a new official PB after reaching the ford.",
      };
    case "pillar": {
      const count = races.at(-1)?.officialCount ?? 0;
      const left = Math.max(0, FULL_PANEL - count);
      return {
        done: Math.min(count, FULL_PANEL),
        total: FULL_PANEL,
        note: left
          ? `${left} more official ${left === 1 ? "race" : "races"} to fill your panel (${count} of ${FULL_PANEL}).`
          : "Your panel is full.",
      };
    }
    default:
      return undefined;
  }
}

/** Chapter rules in plain words, naming the athlete's level where it matters. */
function ruleText(copy: ChapterCopy, levelLabel: string) {
  if (copy.id === "scathach") {
    return `Finish all 8 stations under the ${levelLabel} target times, in the same race.`;
  }
  return copy.rule;
}

export function buildTainProgress(reports: SavedReport[]): TainProgress {
  const patchList = buildPatchCollection(reports).patches;
  const patches = new Map(patchList.map((patch) => [patch.id, patch]));
  const latest = [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const levelLabel = levelLabels[latest?.level ?? "competitive"];
  let officialCount = 0;
  const races: Race[] = distinctRaces(reports)
    .map((report) => ({ report, date: raceDate(report) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.report.createdAt.localeCompare(b.report.createdAt))
    .map(({ report, date }) => {
      const patch = patches.get(report.id);
      if (patch) officialCount += 1;
      return { report, date, official: Boolean(patch), wasPb: Boolean(patch?.wasPb), officialCount };
    });

  const chapters: Chapter[] = [];
  let lastIndex = 0;
  let blocked = false;

  for (const copy of CHAPTERS) {
    if (blocked) {
      chapters.push({ ...copy, rule: ruleText(copy, levelLabel), state: "locked", progress: progressFor(copy.id, races, lastIndex, patchList, levelLabel) });
      continue;
    }

    const rule = RULES[copy.id];
    const text = ruleText(copy, levelLabel);
    const start = rule.needsLaterRace && chapters.length > 0 ? lastIndex + 1 : lastIndex;
    const index = races.findIndex((race, raceIndex) => raceIndex >= start && rule.earns(race));

    if (index >= 0) {
      chapters.push({
        ...copy,
        rule: text,
        state: "earned",
        earnedAt: races[index].date,
        earnedReportId: races[index].report.id,
      });
      lastIndex = index;
    } else {
      chapters.push({ ...copy, rule: text, state: "current", progress: progressFor(copy.id, races, start, patchList, levelLabel) });
      blocked = true;
    }
  }

  return { chapters, earnedCount: chapters.filter((chapter) => chapter.state === "earned").length };
}

/** Chapters this report sealed: the moment for the results reveal. */
export function chaptersSealedBy(progress: TainProgress, reportId: string | null | undefined): Chapter[] {
  if (!reportId) return [];
  return progress.chapters.filter((chapter) => chapter.earnedReportId === reportId);
}
