import type { DistanceUnit } from "./units";

export type Theme = "light" | "dark";

const themeStorageKey = "ocht.theme";
const unitStorageKey = "ocht.distanceUnit";
const legacyThemeStorageKey = "reprun.theme";
const legacyUnitStorageKey = "reprun.distanceUnit";

function readStorageWithLegacy(key: string, legacyKey: string) {
  const value = window.localStorage.getItem(key);

  if (value !== null) {
    return value;
  }

  const legacyValue = window.localStorage.getItem(legacyKey);

  if (legacyValue !== null) {
    window.localStorage.setItem(key, legacyValue);
  }

  return legacyValue;
}

/** What the user picked; "system" follows the device's light/dark setting. */
export type ThemePreference = Theme | "system";

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") {
    return "dark";
  }

  const savedTheme = readStorageWithLegacy(themeStorageKey, legacyThemeStorageKey);

  if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
    return savedTheme;
  }

  // Dark is the default skin. Following the device is opt-in ("system").
  return "dark";
}

export function resolveTheme(preference: ThemePreference): Theme {
  if (preference !== "system") {
    return preference;
  }

  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "dark";
  }

  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** The theme to render right now, with "system" resolved. */
export function readPreferredTheme(): Theme {
  return resolveTheme(readThemePreference());
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function persistTheme(preference: ThemePreference) {
  window.localStorage.setItem(themeStorageKey, preference);
}

const showHintsKey = "ocht.showHints";

/** The athlete's saved beginner-hints choice, or null if they never chose. */
export function readShowHints(): boolean | null {
  if (typeof window === "undefined") {
    return null;
  }

  const saved = window.localStorage.getItem(showHintsKey);
  return saved === "true" ? true : saved === "false" ? false : null;
}

/**
 * Whether beginner hints are on: the saved choice, otherwise on only for
 * athletes who haven't generated a report yet (the same default the app page
 * applies; the key mirrors hasGeneratedReportKey there).
 */
export function resolveShowHints(): boolean {
  const saved = readShowHints();
  if (saved !== null) {
    return saved;
  }

  return window.localStorage.getItem("ocht.hasGeneratedReport") !== "true";
}

export function persistShowHints(show: boolean) {
  window.localStorage.setItem(showHintsKey, String(show));
}

export function readPreferredDistanceUnit(): DistanceUnit {
  if (typeof window === "undefined") {
    return "km";
  }

  const savedUnit = readStorageWithLegacy(unitStorageKey, legacyUnitStorageKey);

  return savedUnit === "mi" ? "mi" : "km";
}

export function persistDistanceUnit(unit: DistanceUnit) {
  window.localStorage.setItem(unitStorageKey, unit);
}

const avatarColorKey = "ocht.avatarColor";

// Brand-aligned accent palette for the user's avatar.
export const avatarColors = [
  "#c8ff2e",
  "#60c878",
  "#5ac8ff",
  "#ffb840",
  "#ff7a7a",
  "#b08cff",
];

export function readAvatarColor(): string {
  if (typeof window === "undefined") {
    return avatarColors[0];
  }

  const saved = window.localStorage.getItem(avatarColorKey);

  return saved && avatarColors.includes(saved) ? saved : avatarColors[0];
}

export function persistAvatarColor(color: string) {
  window.localStorage.setItem(avatarColorKey, color);
}

const avatarIconKey = "ocht.avatarIcon";

export function readAvatarIcon(): string {
  if (typeof window === "undefined") {
    return "initial";
  }

  return window.localStorage.getItem(avatarIconKey) ?? "initial";
}

export function persistAvatarIcon(icon: string) {
  window.localStorage.setItem(avatarIconKey, icon);
}

function premiumStepSkippedKey(userId: string) {
  return `ocht.premiumStepSkipped.${userId}`;
}

export function readPremiumStepSkipped(userId: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem(premiumStepSkippedKey(userId)) === "true";
}

export function persistPremiumStepSkipped(userId: string) {
  window.localStorage.setItem(premiumStepSkippedKey(userId), "true");
}

const unlockedArchetypesKey = "ocht.archetypesUnlocked";

// Archetypes are a permanent collection, not a live view of current reports —
// once unlocked they stay unlocked even if the report that earned them is
// later deleted. Persisted separately from report storage for that reason.
export function readUnlockedArchetypes(): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(unlockedArchetypesKey);
    const parsed: unknown = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function persistUnlockedArchetypes(ids: string[]) {
  window.localStorage.setItem(unlockedArchetypesKey, JSON.stringify(ids));
}

const patchOffsetsKey = "ocht.patchOffsets";

export type PatchOffsets = Record<string, [number, number]>;

// Where the athlete has moved each patch on the velcro panel, as a fraction of
// the panel's width from the patch's home slot. Per browser, like the theme.
export function readPatchOffsets(): PatchOffsets {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(patchOffsetsKey);
    const parsed: unknown = raw ? JSON.parse(raw) : {};

    if (typeof parsed !== "object" || !parsed || Array.isArray(parsed)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, [number, number]] =>
          Array.isArray(entry[1]) &&
          entry[1].length === 2 &&
          entry[1].every((value) => typeof value === "number" && Number.isFinite(value)),
      ),
    );
  } catch {
    return {};
  }
}

export function persistPatchOffsets(offsets: PatchOffsets) {
  try {
    window.localStorage.setItem(patchOffsetsKey, JSON.stringify(offsets));
  } catch {
    // Storage full or blocked: the panel still works, positions just don't stick.
  }
}
