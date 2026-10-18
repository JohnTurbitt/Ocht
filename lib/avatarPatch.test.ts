import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PATCH,
  cleanLetters,
  monogramFor,
  patchFromLegacy,
  persistAvatarPatch,
  raceCountLetters,
  readAvatarPatch,
  resolvePatch,
  sanitizePatch,
} from "./avatarPatch";

const athlete = { name: "Jay Turbitt", raceCount: 5, premium: false };

describe("resolvePatch", () => {
  it("draws the default patch with the athlete's initial", () => {
    const patch = resolvePatch(DEFAULT_PATCH, athlete);

    expect(patch).toMatchObject({ twill: "#60c878", thread: "#c8ff2e", edge: "#0f4a33", letters: "J" });
  });

  it("keeps gold thread for Premium and falls back to lime otherwise", () => {
    const gold = { ...DEFAULT_PATCH, thread: "gold" as const };

    expect(resolvePatch(gold, { ...athlete, premium: true }).thread).toBe("#e8b04a");
    expect(resolvePatch(gold, athlete).thread).toBe("#c8ff2e");
  });

  it("shows the number of races logged, two digits at least", () => {
    const count = { ...DEFAULT_PATCH, letterMode: "count" as const };

    expect(resolvePatch(count, athlete).letters).toBe("05");
    expect(resolvePatch(count, { ...athlete, raceCount: 23 }).letters).toBe("23");
    expect(resolvePatch(count, { ...athlete, raceCount: 0 }).letters).toBe("00");
  });

  it("puts the race count in the ring text", () => {
    const ring = { ...DEFAULT_PATCH, ring: "races" as const };

    expect(resolvePatch(ring, athlete).ringText).toBe("5 RACES LOGGED");
    expect(resolvePatch(ring, { ...athlete, raceCount: 1 }).ringText).toBe("1 RACE LOGGED");
  });

  it("uses tonal thread and matching edges from the twill", () => {
    const tonal = { ...DEFAULT_PATCH, thread: "tonal" as const, edgeColor: "thread" as const, twill: "ember" as const };
    const patch = resolvePatch(tonal, athlete);

    expect(patch.thread).toBe("#a3400a");
    expect(patch.edge).toBe("#a3400a");
  });
});

describe("letters", () => {
  it("builds a monogram from the name", () => {
    expect(monogramFor("Jay Turbitt")).toBe("JT");
    expect(monogramFor("jay")).toBe("JA");
    expect(monogramFor("")).toBe("O");
  });

  it("keeps custom letters to three letters or digits", () => {
    expect(cleanLetters("cú chulainn")).toBe("CÚC");
    expect(cleanLetters("a!b?1")).toBe("AB1");
  });

  it("caps the race count at three digits", () => {
    expect(raceCountLetters(1200)).toBe("999");
  });
});

describe("storage", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, String(value)),
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("carries an old colour and icon over to the patch", () => {
    window.localStorage.setItem("ocht.avatarColor", "#ffb840");
    window.localStorage.setItem("ocht.avatarIcon", "dumbbell");

    expect(readAvatarPatch()).toMatchObject({ twill: "ember", emblem: "kettlebell" });
    expect(patchFromLegacy(null, null)).toEqual(DEFAULT_PATCH);
  });

  it("round-trips a saved patch and drops unknown values", () => {
    persistAvatarPatch({ ...DEFAULT_PATCH, twill: "carbon", thread: "gold" });
    expect(readAvatarPatch()).toMatchObject({ twill: "carbon", thread: "gold" });

    expect(sanitizePatch({ twill: "plaid", stitch: 4 })).toEqual(DEFAULT_PATCH);
  });
});
