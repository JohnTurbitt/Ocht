// The athlete's avatar is a stitched patch: a woven twill disc with an edge,
// a running stitch, and an emblem or letters. The athlete picks each part;
// gold thread is a Premium perk, and the race-count letters are the number of
// races they have logged.

export type PatchTwill = "acid" | "roxzone" | "ice" | "ember" | "sled" | "heather" | "chalk" | "carbon";
export type PatchThread = "lime" | "chalk" | "gold" | "silver" | "black" | "tonal" | "ember" | "ice";
export type PatchEdgeColor = "tonal" | "thread" | "black" | "chalk" | "lime";
export type PatchEdgeStyle = "merrow" | "double" | "raw";
export type PatchStitch = "running" | "tight" | "double" | "beaded" | "none";
export type PatchEmblem =
  | "letters"
  | "octo"
  | "bolt"
  | "flame"
  | "pulse"
  | "target"
  | "shield"
  | "kettlebell"
  | "sled"
  | "oar"
  | "wallball"
  | "stopwatch"
  | "hills"
  | "shamrock";
export type PatchLetterMode = "initial" | "monogram" | "count" | "custom";
export type PatchRing = "off" | "brand" | "eight" | "races";
export type PatchEmblemInk = "ink" | "thread";

export type PatchConfig = {
  twill: PatchTwill;
  thread: PatchThread;
  edgeColor: PatchEdgeColor;
  edgeStyle: PatchEdgeStyle;
  stitch: PatchStitch;
  emblem: PatchEmblem;
  letterMode: PatchLetterMode;
  customLetters: string;
  ring: PatchRing;
  emblemInk: PatchEmblemInk;
};

/** Everything the patch needs to draw, colours already worked out. */
export type ResolvedPatch = {
  twill: string;
  ink: string;
  thread: string;
  edge: string;
  edgeStyle: PatchEdgeStyle;
  stitch: PatchStitch;
  emblem: PatchEmblem;
  letters: string;
  ringText: string;
  emblemColor: string;
  /** "J, Roxzone patch" — for screen readers where the avatar stands alone. */
  label: string;
};

export const PATCH_TWILLS: Record<PatchTwill, { label: string; mid: string; dark: string; ink: string }> = {
  acid: { label: "Acid", mid: "#c8ff2e", dark: "#4d7a00", ink: "#0a1711" },
  roxzone: { label: "Roxzone", mid: "#60c878", dark: "#0f4a33", ink: "#06190f" },
  ice: { label: "Ice bath", mid: "#5ac8ff", dark: "#0b3d66", ink: "#04182b" },
  ember: { label: "Ember", mid: "#ffb840", dark: "#a3400a", ink: "#2a1100" },
  sled: { label: "Sled", mid: "#ff7a7a", dark: "#7a1530", ink: "#2b0610" },
  heather: { label: "Heather", mid: "#b08cff", dark: "#3d2475", ink: "#170b33" },
  chalk: { label: "Chalk", mid: "#e9eee1", dark: "#8a9784", ink: "#11160f" },
  carbon: { label: "Carbon", mid: "#1c2a24", dark: "#050a08", ink: "#c8ff2e" },
};

/** `null` hex: tonal thread takes the twill's own shadow colour. */
export const PATCH_THREADS: Record<PatchThread, { label: string; hex: string | null; premium?: boolean }> = {
  lime: { label: "Lime", hex: "#c8ff2e" },
  chalk: { label: "Chalk", hex: "#f4f7ef" },
  gold: { label: "Gold", hex: "#e8b04a", premium: true },
  silver: { label: "Silver", hex: "#b9c4bf" },
  black: { label: "Black", hex: "#0a1711" },
  tonal: { label: "Tonal", hex: null },
  ember: { label: "Ember", hex: "#ff8a3d" },
  ice: { label: "Ice", hex: "#5ac8ff" },
};

export const PATCH_EDGE_COLORS: Record<PatchEdgeColor, { label: string; hex: string | null }> = {
  tonal: { label: "Tonal", hex: null },
  thread: { label: "Match thread", hex: null },
  black: { label: "Black", hex: "#0a1711" },
  chalk: { label: "Chalk", hex: "#f4f7ef" },
  lime: { label: "Lime", hex: "#c8ff2e" },
};

export const PATCH_EDGE_STYLES: Record<PatchEdgeStyle, string> = {
  merrow: "Merrow",
  double: "Double ring",
  raw: "Raw cut",
};

export const PATCH_STITCHES: Record<PatchStitch, string> = {
  running: "Running",
  tight: "Tight",
  double: "Double",
  beaded: "Beaded",
  none: "None",
};

export const PATCH_EMBLEMS: Record<PatchEmblem, string> = {
  letters: "Letters",
  octo: "Ocht 8",
  bolt: "Bolt",
  flame: "Flame",
  pulse: "Engine",
  target: "Target",
  shield: "Shield",
  kettlebell: "Kettlebell",
  sled: "Sled",
  oar: "Oar",
  wallball: "Wall ball",
  stopwatch: "Stopwatch",
  hills: "Hills",
  shamrock: "Shamrock",
};

export const PATCH_LETTER_MODES: Record<PatchLetterMode, string> = {
  initial: "Initial",
  monogram: "Monogram",
  count: "Races logged",
  custom: "Custom",
};

export const PATCH_RINGS: Record<PatchRing, string> = {
  off: "Off",
  brand: "OCHT · HYROX · TRYKA",
  eight: "8 STATIONS · 8 RUNS",
  races: "Races logged",
};

export const DEFAULT_PATCH: PatchConfig = {
  twill: "roxzone",
  thread: "lime",
  edgeColor: "tonal",
  edgeStyle: "merrow",
  stitch: "running",
  emblem: "letters",
  letterMode: "initial",
  customLetters: "",
  ring: "off",
  emblemInk: "ink",
};

const patchKey = "ocht.avatarPatch";

// The old avatar was a flat colour and a glyph; carry both over once.
const LEGACY_COLOR_TWILLS: Record<string, PatchTwill> = {
  "#c8ff2e": "acid",
  "#60c878": "roxzone",
  "#5ac8ff": "ice",
  "#ffb840": "ember",
  "#ff7a7a": "sled",
  "#b08cff": "heather",
};
const LEGACY_ICON_EMBLEMS: Record<string, PatchEmblem> = {
  bolt: "bolt",
  pulse: "pulse",
  flame: "flame",
  dumbbell: "kettlebell",
  target: "target",
  shield: "shield",
};

export function patchFromLegacy(color?: string | null, icon?: string | null): PatchConfig {
  return {
    ...DEFAULT_PATCH,
    twill: (color && LEGACY_COLOR_TWILLS[color.toLowerCase()]) || DEFAULT_PATCH.twill,
    emblem: (icon && LEGACY_ICON_EMBLEMS[icon]) || "letters",
  };
}

function pick<T extends string>(value: unknown, options: Record<T, unknown>, fallback: T): T {
  return typeof value === "string" && value in options ? (value as T) : fallback;
}

/** Keeps only known values, so a hand-edited or stale entry can't break the avatar. */
export function sanitizePatch(raw: unknown): PatchConfig {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    twill: pick(value.twill, PATCH_TWILLS, DEFAULT_PATCH.twill),
    thread: pick(value.thread, PATCH_THREADS, DEFAULT_PATCH.thread),
    edgeColor: pick(value.edgeColor, PATCH_EDGE_COLORS, DEFAULT_PATCH.edgeColor),
    edgeStyle: pick(value.edgeStyle, PATCH_EDGE_STYLES, DEFAULT_PATCH.edgeStyle),
    stitch: pick(value.stitch, PATCH_STITCHES, DEFAULT_PATCH.stitch),
    emblem: pick(value.emblem, PATCH_EMBLEMS, DEFAULT_PATCH.emblem),
    letterMode: pick(value.letterMode, PATCH_LETTER_MODES, DEFAULT_PATCH.letterMode),
    customLetters: cleanLetters(typeof value.customLetters === "string" ? value.customLetters : ""),
    ring: pick(value.ring, PATCH_RINGS, DEFAULT_PATCH.ring),
    emblemInk: value.emblemInk === "thread" ? "thread" : "ink",
  };
}

/** Up to three letters or digits, upper case. */
export function cleanLetters(text: string) {
  return Array.from(text.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "")).slice(0, 3).join("");
}

export function readAvatarPatch(): PatchConfig {
  if (typeof window === "undefined") {
    return DEFAULT_PATCH;
  }

  try {
    const saved = window.localStorage.getItem(patchKey);
    if (saved) {
      return sanitizePatch(JSON.parse(saved));
    }
    return patchFromLegacy(
      window.localStorage.getItem("ocht.avatarColor"),
      window.localStorage.getItem("ocht.avatarIcon"),
    );
  } catch {
    return DEFAULT_PATCH;
  }
}

export function persistAvatarPatch(config: PatchConfig) {
  try {
    window.localStorage.setItem(patchKey, JSON.stringify(sanitizePatch(config)));
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

/** "Jay Turbitt" → "JT"; one name → its first two letters. */
export function monogramFor(name: string) {
  const words = name.trim().split(/[\s@._-]+/).filter(Boolean);
  if (words.length >= 2) {
    return cleanLetters(words[0].charAt(0) + words[1].charAt(0));
  }
  return cleanLetters((words[0] ?? "").slice(0, 2)) || "O";
}

export function raceCountLetters(raceCount: number) {
  return String(Math.min(999, Math.max(0, Math.floor(raceCount)))).padStart(2, "0");
}

type PatchContext = {
  name: string;
  raceCount: number;
  premium: boolean;
};

export function resolvePatch(config: PatchConfig, { name, raceCount, premium }: PatchContext): ResolvedPatch {
  const twill = PATCH_TWILLS[config.twill];
  // Gold is earned with Premium; anyone else sees their lime fallback.
  const threadId: PatchThread = config.thread === "gold" && !premium ? "lime" : config.thread;
  const thread = PATCH_THREADS[threadId].hex ?? twill.dark;
  const edge =
    config.edgeColor === "tonal"
      ? twill.dark
      : config.edgeColor === "thread"
        ? thread
        : (PATCH_EDGE_COLORS[config.edgeColor].hex ?? twill.dark);
  const initial = cleanLetters(name.trim().charAt(0)) || "O";
  const letters =
    config.letterMode === "monogram"
      ? monogramFor(name)
      : config.letterMode === "count"
        ? raceCountLetters(raceCount)
        : config.letterMode === "custom"
          ? config.customLetters || initial
          : initial;
  const ringText =
    config.ring === "off"
      ? ""
      : config.ring === "races"
        ? `${raceCount} ${raceCount === 1 ? "RACE" : "RACES"} LOGGED`
        : PATCH_RINGS[config.ring];

  return {
    twill: twill.mid,
    ink: twill.ink,
    thread,
    edge,
    edgeStyle: config.edgeStyle,
    stitch: config.stitch,
    emblem: config.emblem,
    letters,
    ringText,
    emblemColor: config.emblemInk === "thread" ? thread : twill.ink,
    label: `${config.emblem === "letters" ? letters : PATCH_EMBLEMS[config.emblem]}, ${twill.label} patch`,
  };
}
