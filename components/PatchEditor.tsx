"use client";

import { PatchAvatar } from "@/components/PatchAvatar";
import {
  PATCH_EDGE_COLORS,
  PATCH_EDGE_STYLES,
  PATCH_EMBLEMS,
  PATCH_LETTER_MODES,
  PATCH_RINGS,
  PATCH_STITCHES,
  PATCH_THREADS,
  PATCH_TWILLS,
  cleanLetters,
  raceCountLetters,
  resolvePatch,
  type PatchConfig,
} from "@/lib/avatarPatch";

type PatchEditorProps = {
  config: PatchConfig;
  onChange: (next: PatchConfig) => void;
  name: string;
  raceCount: number;
  premium: boolean;
  /** Opens the billing section, for the Premium gold-thread nudge. */
  onSeePremium?: () => void;
};

const entries = <K extends string, V>(record: Record<K, V>) => Object.entries(record) as [K, V][];

/** Settings › Avatar: build the stitched patch, part by part, with a live preview. */
export function PatchEditor({ config, onChange, name, raceCount, premium, onSeePremium }: PatchEditorProps) {
  const context = { name, raceCount, premium };
  const patch = resolvePatch(config, context);
  const twill = PATCH_TWILLS[config.twill];
  const set = (change: Partial<PatchConfig>) => onChange({ ...config, ...change });
  const pressed = (active: boolean) => (active ? "patch-chip is-active" : "patch-chip");

  return (
    <div className="patch-editor">
      <div className="patch-editor__preview">
        <PatchAvatar patch={patch} size={132} labelled />
        <div className="patch-editor__sizes" aria-hidden="true">
          <PatchAvatar patch={patch} size={56} />
          <PatchAvatar patch={patch} size={38} />
        </div>
        <p>
          Shown in the header, the account menu and on your share posters. Ring text appears where the
          patch is large enough to read it.
        </p>
      </div>

      <fieldset className="patch-editor__group">
        <legend>Twill</legend>
        <div className="patch-editor__chips">
          {entries(PATCH_TWILLS).map(([id, option]) => (
            <button
              key={id}
              type="button"
              className={pressed(config.twill === id)}
              aria-pressed={config.twill === id}
              onClick={() => set({ twill: id })}
            >
              <span className="patch-chip__twill" style={{ background: option.mid }} aria-hidden="true" />
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="patch-editor__group">
        <legend>Thread</legend>
        <div className="patch-editor__chips">
          {entries(PATCH_THREADS).map(([id, option]) => {
            const locked = Boolean(option.premium) && !premium;
            return (
              <button
                key={id}
                type="button"
                className={pressed(config.thread === id)}
                aria-pressed={config.thread === id}
                disabled={locked}
                onClick={() => set({ thread: id })}
                title={locked ? "Gold thread comes with Premium" : undefined}
              >
                <span
                  className="patch-chip__thread"
                  style={{ borderColor: option.hex ?? twill.dark }}
                  aria-hidden="true"
                />
                {option.label}
                {option.premium ? <span className="patch-chip__tag">Premium</span> : null}
              </button>
            );
          })}
        </div>
        {!premium ? (
          <p className="patch-editor__hint">
            Gold thread is a Premium stitch.{" "}
            {onSeePremium ? (
              <button type="button" className="patch-editor__link" onClick={onSeePremium}>
                See Premium
              </button>
            ) : null}
          </p>
        ) : null}
      </fieldset>

      <div className="patch-editor__pair">
        <fieldset className="patch-editor__group">
          <legend>Stitch</legend>
          <div className="patch-editor__chips">
            {entries(PATCH_STITCHES).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={pressed(config.stitch === id)}
                aria-pressed={config.stitch === id}
                onClick={() => set({ stitch: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="patch-editor__group">
          <legend>Edge</legend>
          <div className="patch-editor__chips">
            {entries(PATCH_EDGE_STYLES).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={pressed(config.edgeStyle === id)}
                aria-pressed={config.edgeStyle === id}
                onClick={() => set({ edgeStyle: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="patch-editor__chips">
            {entries(PATCH_EDGE_COLORS).map(([id, option]) => (
              <button
                key={id}
                type="button"
                className={pressed(config.edgeColor === id)}
                aria-pressed={config.edgeColor === id}
                disabled={config.edgeStyle === "raw"}
                onClick={() => set({ edgeColor: id })}
              >
                <span
                  className="patch-chip__edge"
                  style={{
                    borderColor:
                      id === "tonal" ? twill.dark : id === "thread" ? patch.thread : (option.hex ?? twill.dark),
                  }}
                  aria-hidden="true"
                />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <fieldset className="patch-editor__group">
        <legend>Emblem</legend>
        <div className="patch-editor__emblems">
          {entries(PATCH_EMBLEMS).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={config.emblem === id ? "patch-emblem is-active" : "patch-emblem"}
              aria-pressed={config.emblem === id}
              onClick={() => set({ emblem: id })}
            >
              <PatchAvatar patch={resolvePatch({ ...config, emblem: id, ring: "off" }, context)} size={44} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="patch-editor__pair">
        <fieldset className="patch-editor__group" disabled={config.emblem !== "letters"}>
          <legend>Letters</legend>
          <div className="patch-editor__chips">
            {entries(PATCH_LETTER_MODES)
              .filter(([id]) => id !== "custom")
              .map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={pressed(config.letterMode === id)}
                  aria-pressed={config.letterMode === id}
                  onClick={() => set({ letterMode: id })}
                >
                  {label}
                  {id === "count" ? <span className="patch-chip__value">{raceCountLetters(raceCount)}</span> : null}
                </button>
              ))}
            <label className={config.letterMode === "custom" ? "patch-editor__custom is-active" : "patch-editor__custom"}>
              Custom
              <input
                value={config.customLetters}
                maxLength={3}
                placeholder="ABC"
                aria-label="Custom letters, up to three"
                onFocus={() => set({ letterMode: "custom" })}
                onChange={(event) => set({ letterMode: "custom", customLetters: cleanLetters(event.target.value) })}
              />
            </label>
          </div>
          <div className="patch-editor__chips">
            <button
              type="button"
              className={pressed(config.emblemInk === "ink")}
              aria-pressed={config.emblemInk === "ink"}
              onClick={() => set({ emblemInk: "ink" })}
            >
              Dark ink
            </button>
            <button
              type="button"
              className={pressed(config.emblemInk === "thread")}
              aria-pressed={config.emblemInk === "thread"}
              onClick={() => set({ emblemInk: "thread" })}
            >
              Thread colour
            </button>
          </div>
        </fieldset>

        <fieldset className="patch-editor__group">
          <legend>Ring text</legend>
          <div className="patch-editor__chips patch-editor__chips--stack">
            {entries(PATCH_RINGS).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={pressed(config.ring === id)}
                aria-pressed={config.ring === id}
                onClick={() => set({ ring: id })}
              >
                {id === "races" ? `${raceCount} ${raceCount === 1 ? "race" : "races"} logged` : label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
