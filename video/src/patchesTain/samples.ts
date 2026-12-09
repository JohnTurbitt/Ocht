import { loadFont as loadSaira } from "@remotion/google-fonts/SairaCondensed";
import { loadFont as loadMono } from "@remotion/google-fonts/DMMono";
import { loadFont as loadUncial } from "@remotion/google-fonts/UncialAntiqua";
import { loadFont as loadFell } from "@remotion/google-fonts/IMFellEnglish";
import type { Milestone, Patch, PatchShape } from "@/lib/patches";
import type { RaceDivision, RaceSeries } from "@/lib/raceEvent";
import type { RaceFormat } from "@/lib/raceFormats";

// The app's artwork names its fonts by family ("Saira Condensed", "Uncial
// Antiqua", "IM Fell English"), so loading them here is enough for the real
// PatchArt to render exactly as it does in the app.
const saira = loadSaira("normal", { weights: ["700", "800", "900"] });
const mono = loadMono("normal", { weights: ["400", "500"] });
const uncial = loadUncial("normal", { weights: ["400"] });
const fell = loadFell("italic", { weights: ["400"] });
loadFell("normal", { weights: ["400"] });

export const fonts = {
  display: saira.fontFamily,
  mono: mono.fontFamily,
  uncial: uncial.fontFamily,
  fell: fell.fontFamily,
} as const;

export const parchment = {
  parch: "#ead9b5",
  land: "#f2e6c8",
  iron: "#2b1d10",
  sepia: "#6b4a2a",
  verdigris: "#2f6b55",
  pencil: "#7b7468",
  ochre: "#9c3b22",
} as const;

type Spec = [RaceSeries, string, string, RaceDivision, RaceFormat, string, PatchShape, boolean?];

// A believable season of eight official races: sample data, not a real athlete.
const SPECS: Spec[] = [
  ["HYROX", "Dublin", "2025-03-08", "open", "hyrox", "1:32:10", "octagon"],
  ["HYROX", "Glasgow", "2025-05-17", "open", "hyrox", "1:27:52", "octagon"],
  ["TRYKA", "London", "2025-06-21", "open", "tryka800", "58:40", "roundel"],
  ["HYROX", "Manchester", "2025-08-09", "doubles", "hyrox", "1:14:05", "shield"],
  ["TRYKA", "Summer", "2025-09-13", "open", "tryka500", "41:22", "oblong"],
  ["HYROX", "London", "2025-10-25", "open", "hyrox", "1:21:37", "octagon"],
  ["HYROX", "Dublin", "2026-02-14", "doubles", "hyrox", "1:11:48", "shield", true],
  ["HYROX", "Birmingham", "2026-04-18", "open", "hyrox", "1:18:42", "octagon", true],
];

const seconds = (time: string) => time.split(":").reduce((total, part) => total * 60 + Number(part), 0);

export const samplePatches: Patch[] = SPECS.map(([series, name, date, division, format, time, shape, pb], i) => ({
  id: `sample-${i + 1}`,
  number: i + 1,
  event: { series, name, date, division },
  format,
  finishSeconds: seconds(time),
  shape,
  wasPb: Boolean(pb),
  isCurrentPb: Boolean(pb),
}));

export const heroPatch = samplePatches[7];

export const sampleMilestone: Milestone = {
  id: "sub-80",
  label: "Sub 1:20 Club",
  thresholdSeconds: 80 * 60,
  reportId: "sample-8",
  date: "2026-04-18",
};

export const chapters = [
  { numeral: "I", place: "Dún Dealgan", title: "The boy Setanta", rule: "Log your first race." },
  { numeral: "II", place: "Emain Macha", title: "The boy-troop", rule: "Race your first official event." },
  { numeral: "III", place: "Sliab Cuilinn", title: "The hound of Culann", rule: "Set a PB in an official race." },
  { numeral: "IV", place: "Dún Scáith", title: "Scáthach's school", rule: "Beat the benchmark on all 8 stations." },
  { numeral: "V", place: "Crúachan", title: "Medb's muster", rule: "Set a target, then race it." },
  { numeral: "VI", place: "Cúailnge", title: "Holding the gap", rule: "Every run within 5% of your first." },
  { numeral: "VII", place: "Áth Fhirdiad", title: "Ferdia at the ford", rule: "Beat your own PB again." },
  { numeral: "VIII", place: "Cloch an Fhir Mhóir", title: "On his feet", rule: "Finish 8 official races." },
] as const;
