import {
  ChangeEvent,
  ClipboardEvent,
  FocusEvent,
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Hint } from "@/components/Hint";
import { PremiumBadge } from "@/components/PremiumBadge";
import {
  Analysis,
  Level,
  RaceSegment,
  Station,
  StationKey,
  formatTime,
  levelLabels,
} from "@/lib/analysis";
import { CustomTemplate } from "@/lib/customTemplates";
import { RaceFormat, raceFormatOptions } from "@/lib/raceFormats";
import { TrainingContext, TrainingTrend } from "@/lib/trainingContext";
import { maskTimeInput, normalizeTimeInput } from "@/lib/validation";
import {
  RaceDivision,
  RaceEventDraft,
  raceDivisionLabels,
  seriesForFormat,
  suggestedEventNames,
} from "@/lib/raceEvent";
import { useUpcomingEvents } from "@/lib/hooks/useUpcomingEvents";

type SplitFormProps = {
  raceFormat: RaceFormat;
  fullReportUnlocked: boolean;
  showStartGuide: boolean;
  onShowGuide: () => void;
  goal: string;
  targetTime: string;
  officialFinishTime: string;
  officialRace: RaceEventDraft;
  level: Level;
  runs: string[];
  stationDefinitions: Station[];
  stationSplits: Record<StationKey, string>;
  trainingContext: TrainingContext;
  stravaConnected?: boolean;
  /** Analysis of the current (unsaved) inputs, for the live strip. */
  livePreview?: Analysis;
  errors: string[];
  fieldErrors: Record<string, string>;
  customTemplates: CustomTemplate[];
  onRaceFormatChange: (value: RaceFormat) => void;
  onCustomFormatClick: () => void;
  /** Shown in place of an error when a free athlete picks Custom. */
  showCustomUpsell?: boolean;
  onUnlockCustom?: () => void;
  onDismissCustomUpsell?: () => void;
  onAddRun: () => void;
  onRemoveRun: (index: number) => void;
  onAddCustomStation: () => void;
  onRemoveCustomStation: (key: StationKey) => void;
  onCustomStationLabelChange: (key: StationKey, value: string) => void;
  onSaveCustomTemplate: () => void;
  onLoadCustomTemplate: (template: CustomTemplate) => void;
  onDeleteCustomTemplate: (templateId: string) => void;
  onGoalChange: (value: string) => void;
  onTargetTimeChange: (value: string) => void;
  onOfficialFinishChange: (value: string) => void;
  onOfficialRaceChange: (value: RaceEventDraft) => void;
  onLevelChange: (value: Level) => void;
  onRunChange: (index: number, value: string) => void;
  onStationChange: (key: StationKey, value: string) => void;
  onTrainingContextChange: (
    field: keyof TrainingContext,
    value: string,
  ) => void;
  onLoadSample: () => void;
  onResetDefaults: () => void;
  onClearForm: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

function hasBadSeconds(value: string) {
  const match = /:(\d{2})$/.exec(value.trim());
  return Boolean(match) && Number(match?.[1]) > 59;
}

// Glides between projected times instead of jumping on every keystroke.
function TweenedTime({ seconds }: { seconds: number }) {
  const [shown, setShown] = useState(seconds);
  const shownRef = useRef(seconds);

  useEffect(() => {
    const from = shownRef.current;

    if (from === seconds) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const start = performance.now();
    let frame = 0;

    function step(now: number) {
      const progress = reduceMotion ? 1 : Math.min(1, (now - start) / 360);
      const eased = 1 - (1 - progress) ** 3;
      const value = from + (seconds - from) * eased;
      shownRef.current = value;
      setShown(value);

      if (progress < 1) {
        frame = window.requestAnimationFrame(step);
      }
    }

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [seconds]);

  return <>{formatTime(shown)}</>;
}

export function SplitForm({
  raceFormat,
  fullReportUnlocked,
  showStartGuide,
  onShowGuide,
  goal,
  targetTime,
  officialFinishTime,
  officialRace,
  level,
  runs,
  stationDefinitions,
  stationSplits,
  trainingContext,
  stravaConnected = false,
  livePreview,
  errors,
  fieldErrors,
  customTemplates,
  onRaceFormatChange,
  onCustomFormatClick,
  showCustomUpsell = false,
  onUnlockCustom,
  onDismissCustomUpsell,
  onAddRun,
  onRemoveRun,
  onAddCustomStation,
  onRemoveCustomStation,
  onCustomStationLabelChange,
  onSaveCustomTemplate,
  onLoadCustomTemplate,
  onDeleteCustomTemplate,
  onGoalChange,
  onTargetTimeChange,
  onOfficialFinishChange,
  onOfficialRaceChange,
  onLevelChange,
  onRunChange,
  onStationChange,
  onTrainingContextChange,
  onLoadSample,
  onResetDefaults,
  onClearForm,
  onSubmit,
}: SplitFormProps) {
  const isCustom = raceFormat === "custom";
  const officialSeries = seriesForFormat(raceFormat);
  const calendarEvents = useUpcomingEvents();

  const pickerRef = useRef<HTMLDivElement>(null);
  const pickerWrapRef = useRef<HTMLDivElement>(null);
  const presetRef = useRef<HTMLDivElement>(null);
  const presetWrapRef = useRef<HTMLDivElement>(null);

  function syncEdge(el: HTMLDivElement | null, wrap: HTMLDivElement | null) {
    if (!el || !wrap) return;
    const overflow = el.scrollWidth > el.clientWidth + 4;
    if (!overflow) {
      wrap.dataset.edge = "none";
      return;
    }
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    wrap.dataset.edge = el.scrollLeft < 4 ? "start" : atEnd ? "end" : "mid";
  }

  useEffect(() => {
    const picker = pickerRef.current;
    const pickerWrap = pickerWrapRef.current;
    const preset = presetRef.current;
    const presetWrap = presetWrapRef.current;
    const updatePicker = () => syncEdge(picker, pickerWrap);
    const updatePreset = () => syncEdge(preset, presetWrap);
    updatePicker();
    updatePreset();
    picker?.addEventListener("scroll", updatePicker);
    preset?.addEventListener("scroll", updatePreset);
    window.addEventListener("resize", updatePicker);
    window.addEventListener("resize", updatePreset);
    return () => {
      picker?.removeEventListener("scroll", updatePicker);
      preset?.removeEventListener("scroll", updatePreset);
      window.removeEventListener("resize", updatePicker);
      window.removeEventListener("resize", updatePreset);
    };
  }, []);

  const roundComplete = stationDefinitions.map((station, index) => {
    const runValue = (runs[index] ?? "").trim();
    const stationValue = (stationSplits[station.key] ?? "").trim();
    return Boolean(runValue) && Boolean(stationValue);
  });
  const roundFilledCount = roundComplete.filter(Boolean).length;

  // --- Fast split entry ----------------------------------------------------
  // Splits are addressed in race order: k = round * 2 for the run, + 1 for
  // the station. Typing digits only auto-advances once a time is complete,
  // and pasting a results line fills every split from the focused one on.
  const splitInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [focusedSplit, setFocusedSplit] = useState(-1);
  const [pasteNote, setPasteNote] = useState("");
  const splitCount = stationDefinitions.length * 2;

  function splitLabel(k: number) {
    const round = Math.floor(k / 2);
    return k % 2 === 0
      ? `Run ${round + 1}`
      : (stationDefinitions[round]?.label ?? "");
  }

  function setSplit(k: number, value: string) {
    const round = Math.floor(k / 2);

    if (k % 2 === 0) {
      onRunChange(round, value);
      return;
    }

    const station = stationDefinitions[round];
    if (station) {
      onStationChange(station.key, value);
    }
  }

  function focusSplit(k: number) {
    splitInputRefs.current[k]?.focus();
  }

  function handleSplitInput(k: number, raw: string) {
    // Leading zeros are dropped first so backspacing "0:04" reaches empty
    // instead of re-masking to "0:00" forever.
    const digits = raw.replace(/\D/g, "").replace(/^0+/, "");
    const masked = digits ? maskTimeInput(digits) : "";
    setSplit(k, masked);

    // 3 digits is a complete m:ss, except a leading 1 which may be 10:00+.
    const complete =
      (digits.length === 3 && !digits.startsWith("1")) || digits.length >= 4;

    if (complete && !hasBadSeconds(masked) && k + 1 < splitCount) {
      focusSplit(k + 1);
    }
  }

  function handleSplitKeyDown(
    k: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Enter" && k + 1 < splitCount) {
      event.preventDefault();
      focusSplit(k + 1);
    } else if (
      event.key === "Backspace" &&
      !event.currentTarget.value &&
      k > 0
    ) {
      event.preventDefault();
      focusSplit(k - 1);
    }
  }

  function handleSplitPaste(
    k: number,
    event: ClipboardEvent<HTMLInputElement>,
  ) {
    const times = event.clipboardData
      .getData("text")
      .match(/(?<![\d:])\d{1,2}[:.]\d{2}(?![\d:])/g);

    // A single time pastes normally and goes through the input mask.
    if (!times || times.length < 2) {
      return;
    }

    event.preventDefault();
    const filled = times.slice(0, splitCount - k);
    filled.forEach((time, offset) => {
      const [minutes, seconds] = time.split(/[:.]/);
      setSplit(k + offset, `${Number(minutes)}:${seconds}`);
    });
    setPasteNote(
      `Filled ${filled.length} splits from ${splitLabel(k)} onwards. Check them against your results.`,
    );
    focusSplit(Math.min(k + filled.length, splitCount - 1));
  }

  // Live strip: the preview analysis summarised next to the inputs, so the
  // report builds while you type instead of waiting below the form.
  const liveSegments = livePreview?.raceSegments ?? [];
  const enteredSegments = liveSegments.filter(
    (segment) => segment.actualSeconds > 0,
  );
  const liveTargetSeconds = livePreview?.targetSeconds ?? 0;
  const liveHasTarget = liveTargetSeconds > 0;
  // Splits not entered yet count at target pace, so the projection stays
  // meaningful halfway through entry.
  const projectedSeconds = liveSegments.reduce(
    (total, segment) =>
      total +
      (segment.actualSeconds > 0
        ? segment.actualSeconds
        : liveHasTarget
          ? segment.targetSeconds
          : 0),
    0,
  );
  const liveGapSeconds = projectedSeconds - liveTargetSeconds;
  const liveAllEntered =
    liveSegments.length > 0 && enteredSegments.length === liveSegments.length;
  const liveLeak = enteredSegments.reduce<RaceSegment | undefined>(
    (worst, segment) =>
      segment.leakSeconds >= 1 &&
      (!worst || segment.leakSeconds > worst.leakSeconds)
        ? segment
        : worst,
    undefined,
  );
  const sparkMax = Math.max(
    1,
    ...liveSegments.map((segment) =>
      Math.max(segment.actualSeconds, segment.targetSeconds),
    ),
  );

  // Keep the primary CTA from inviting a press on a totally blank form (which
  // would just produce a wall of validation errors).
  const hasAnyInput =
    Boolean(targetTime.trim()) ||
    runs.some((value) => value.trim()) ||
    Object.values(stationSplits).some((value) => value?.trim());

  const hasTrainingContext = Object.values(trainingContext).some(
    (value) =>
      typeof value === "string" && value.trim() !== "" && value !== "stable",
  );

  return (
    <form className="split-form" onSubmit={onSubmit}>
      <div className="form-heading">
        <div className="section-heading">
          <p className="eyebrow">Race input</p>
          <h2>Build your race file</h2>
        </div>
        <div className="scroll-fade-wrap" ref={presetWrapRef}>
          <div
            className="preset-actions"
            aria-label="Report presets"
            ref={presetRef}
          >
            <button
              type="button"
              onClick={(e) => {
                onLoadSample();
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              Load sample race
            </button>
            <button
              type="button"
              onClick={(e) => {
                onResetDefaults();
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              Reset defaults
            </button>
            <button
              type="button"
              onClick={(e) => {
                onClearForm();
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              Clear form
            </button>
            <button
              className="preset-actions__help"
              type="button"
              onClick={(e) => {
                onShowGuide();
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              How it works
            </button>
          </div>
        </div>
      </div>

      {errors.length > 0 ? (
        <div className="form-errors" role="alert">
          <h3>Fix these before generating</h3>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <section className="form-step" aria-labelledby="form-step-race">
        <div className="form-step__intro">
          <span className="form-step__num" aria-hidden="true">
            01
          </span>
          <h3 id="form-step-race">The race</h3>
          <p>Pick the format, then what you were aiming for.</p>
        </div>
        <div className="form-step__body">
          <div
            className="scroll-fade-wrap format-picker-wrap"
            ref={pickerWrapRef}
          >
            <div
              className="format-picker"
              aria-label="Race format"
              ref={pickerRef}
            >
              {raceFormatOptions.map((option) => (
                <button
                  key={option.id}
                  className={
                    option.id === raceFormat
                      ? "format-card is-active"
                      : "format-card"
                  }
                  type="button"
                  onClick={(e) => {
                    onRaceFormatChange(option.id);
                    e.currentTarget.scrollIntoView({
                      behavior: "smooth",
                      block: "nearest",
                      inline: "nearest",
                    });
                  }}
                >
                  <span className="format-card__name">{option.label}</span>
                  <span className="format-card__sub">
                    {option.runLabel} · {option.stations.length} rounds
                  </span>
                </button>
              ))}
              <button
                className={isCustom ? "format-card is-active" : "format-card"}
                type="button"
                onClick={(e) => {
                  onCustomFormatClick();
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
              >
                <span className="format-card__name">
                  Custom <PremiumBadge />
                </span>
                <span className="format-card__sub">Build your own</span>
              </button>
            </div>
            {showCustomUpsell ? (
              <div className="premium-inline" role="status">
                <strong>Custom formats are part of Premium</strong>
                <p>Build and save your own race formats, and keep them as templates for every race after.</p>
                <div className="premium-inline__actions">
                  {onUnlockCustom ? (
                    <button className="btn btn--sm btn--cut premium-unlock-link" type="button" onClick={onUnlockCustom}>
                      Try Premium free
                    </button>
                  ) : null}
                  {onDismissCustomUpsell ? (
                    <button className="premium-inline__dismiss" type="button" onClick={onDismissCustomUpsell}>
                      Not now
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {isCustom ? (
            <div className="custom-builder">
              <div>
                <h3>Custom race builder</h3>
                <p>
                  Add the runs and stations for this race setup, then save it as
                  a reusable template.
                </p>
              </div>
              <div className="custom-builder__actions">
                <button type="button" onClick={onAddRun}>
                  Add run
                </button>
                <button type="button" onClick={onAddCustomStation}>
                  Add station
                </button>
                <button
                  type="button"
                  onClick={onSaveCustomTemplate}
                  disabled={!fullReportUnlocked}
                >
                  Save template <PremiumBadge />
                </button>
              </div>
              {customTemplates.length > 0 ? (
                <div className="custom-template-list">
                  {customTemplates.map((template) => (
                    <div
                      className="custom-template-list__item"
                      key={template.id}
                    >
                      <button
                        type="button"
                        onClick={() => onLoadCustomTemplate(template)}
                      >
                        {template.name}
                      </button>
                      <button
                        className="custom-template-list__delete"
                        type="button"
                        onClick={() => onDeleteCustomTemplate(template.id)}
                        aria-label={`Delete ${template.name}`}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="input-row">
            <label className="field">
              <span>Goal</span>
              <input
                value={goal}
                onChange={(event) => onGoalChange(event.target.value)}
                placeholder="Sub 1:25 at my next race"
              />
            </label>

            <label className="field">
              <span>Target time</span>
              <input
                className={fieldErrors.targetTime ? "is-invalid" : undefined}
                value={targetTime}
                onChange={(event) =>
                  onTargetTimeChange(maskTimeInput(event.target.value, "race"))
                }
                onBlur={(event) =>
                  onTargetTimeChange(
                    normalizeTimeInput(event.target.value, "race"),
                  )
                }
                inputMode="numeric"
                placeholder="1:25:00"
                aria-invalid={Boolean(fieldErrors.targetTime)}
                aria-describedby={
                  fieldErrors.targetTime ? "split-err-target" : undefined
                }
              />
              {fieldErrors.targetTime ? (
                <small className="field-error" id="split-err-target">
                  {fieldErrors.targetTime}
                </small>
              ) : null}
            </label>
          </div>

          <div className="input-row">
            <label className="field">
              <span>Athlete level</span>
              <select
                value={level}
                onChange={(event) => onLevelChange(event.target.value as Level)}
              >
                {Object.entries(levelLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Official finish (optional)</span>
              <input
                value={officialFinishTime}
                onChange={(event) =>
                  onOfficialFinishChange(
                    maskTimeInput(event.target.value, "race"),
                  )
                }
                onBlur={(event) =>
                  onOfficialFinishChange(
                    normalizeTimeInput(event.target.value, "race"),
                  )
                }
                inputMode="numeric"
                placeholder="1:28:30"
              />
              <small className="field-hint">
                Add your chip time to reveal roxzone (transition) time.
              </small>
            </label>
          </div>

          {officialSeries ? (
            <div className="official-race">
              <label className="official-race__toggle">
                <input
                  type="checkbox"
                  checked={officialRace.enabled}
                  onChange={(event) =>
                    onOfficialRaceChange({ ...officialRace, enabled: event.target.checked })
                  }
                />
                <span>
                  <strong>Official race</strong>
                  <small>
                    This was an official {officialSeries} event. It stitches a patch for your
                    panel in Records.
                  </small>
                </span>
              </label>
              {officialRace.enabled ? (
                <div className="official-race__fields">
                  <label className="field">
                    <span>Event</span>
                    <input
                      value={officialRace.name}
                      onChange={(event) =>
                        onOfficialRaceChange({ ...officialRace, name: event.target.value })
                      }
                      list="official-race-events"
                      maxLength={40}
                      placeholder="Dublin"
                      aria-invalid={Boolean(fieldErrors.officialRace)}
                      aria-describedby={fieldErrors.officialRace ? "split-err-official" : undefined}
                    />
                    <datalist id="official-race-events">
                      {suggestedEventNames(officialSeries, calendarEvents).map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </label>
                  <label className="field">
                    <span>Race date</span>
                    <input
                      type="date"
                      value={officialRace.date}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(event) =>
                        onOfficialRaceChange({ ...officialRace, date: event.target.value })
                      }
                      aria-invalid={Boolean(fieldErrors.officialRace)}
                    />
                  </label>
                  <label className="field">
                    <span>Division</span>
                    <select
                      value={officialRace.division}
                      onChange={(event) =>
                        onOfficialRaceChange({
                          ...officialRace,
                          division: event.target.value as RaceDivision,
                        })
                      }
                    >
                      {Object.entries(raceDivisionLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : null}
              {officialRace.enabled && fieldErrors.officialRace ? (
                <small className="field-error" id="split-err-official">
                  {fieldErrors.officialRace}
                </small>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <section className="form-step" aria-labelledby="form-step-splits">
        <div className="form-step__intro">
          <span className="form-step__num" aria-hidden="true">
            02
          </span>
          <h3 id="form-step-splits">Your splits</h3>
          <p>Run and station times from your results. Partial is fine.</p>
          {showStartGuide ? (
            <p>
              Not sure what to enter?{" "}
              <button
                className="form-step__link"
                type="button"
                onClick={onLoadSample}
              >
                Load the sample race
              </button>
            </p>
          ) : null}
        </div>
        <div className="form-step__body">
          {isCustom ? (
            <>
              <div className="split-group">
                <h3>Run splits</h3>
                <div className="split-grid">
                  {runs.map((split, index) => (
                    <label className="field" key={`run-${index + 1}`}>
                      <span>Run {index + 1}</span>
                      <input
                        className={
                          fieldErrors[`run-${index}`] ? "is-invalid" : undefined
                        }
                        value={split}
                        onChange={(event) =>
                          onRunChange(index, maskTimeInput(event.target.value))
                        }
                        onBlur={(event) =>
                          onRunChange(
                            index,
                            normalizeTimeInput(event.target.value),
                          )
                        }
                        inputMode="numeric"
                        placeholder="mm:ss"
                        aria-invalid={Boolean(fieldErrors[`run-${index}`])}
                        aria-describedby={
                          fieldErrors[`run-${index}`]
                            ? `split-err-run-${index}`
                            : undefined
                        }
                      />
                      {fieldErrors[`run-${index}`] ? (
                        <small
                          className="field-error"
                          id={`split-err-run-${index}`}
                        >
                          {fieldErrors[`run-${index}`]}
                        </small>
                      ) : null}
                      {runs.length > 1 ? (
                        <button
                          className="field-action"
                          type="button"
                          onClick={() => onRemoveRun(index)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </label>
                  ))}
                </div>
              </div>

              <div className="split-group">
                <h3>Stations</h3>
                <div className="split-grid">
                  {stationDefinitions.map((station) => (
                    <label className="field" key={station.key}>
                      <input
                        className={
                          fieldErrors[`station-${station.key}-label`]
                            ? "station-name-input is-invalid"
                            : "station-name-input"
                        }
                        value={station.label}
                        onChange={(event) =>
                          onCustomStationLabelChange(
                            station.key,
                            event.target.value,
                          )
                        }
                        aria-label="Station name"
                        aria-invalid={Boolean(
                          fieldErrors[`station-${station.key}-label`],
                        )}
                        aria-describedby={
                          fieldErrors[`station-${station.key}-label`]
                            ? `split-err-station-${station.key}-label`
                            : undefined
                        }
                      />
                      {fieldErrors[`station-${station.key}-label`] ? (
                        <small
                          className="field-error"
                          id={`split-err-station-${station.key}-label`}
                        >
                          {fieldErrors[`station-${station.key}-label`]}
                        </small>
                      ) : null}
                      <input
                        className={
                          fieldErrors[`station-${station.key}`]
                            ? "is-invalid"
                            : undefined
                        }
                        value={stationSplits[station.key]}
                        onChange={(event) =>
                          onStationChange(
                            station.key,
                            maskTimeInput(event.target.value),
                          )
                        }
                        onBlur={(event) =>
                          onStationChange(
                            station.key,
                            normalizeTimeInput(event.target.value),
                          )
                        }
                        inputMode="numeric"
                        placeholder="mm:ss"
                        aria-invalid={Boolean(
                          fieldErrors[`station-${station.key}`],
                        )}
                        aria-describedby={
                          fieldErrors[`station-${station.key}`]
                            ? `split-err-station-${station.key}`
                            : undefined
                        }
                      />
                      {fieldErrors[`station-${station.key}`] ? (
                        <small
                          className="field-error"
                          id={`split-err-station-${station.key}`}
                        >
                          {fieldErrors[`station-${station.key}`]}
                        </small>
                      ) : null}
                      {stationDefinitions.length > 1 ? (
                        <button
                          className="field-action"
                          type="button"
                          onClick={() => onRemoveCustomStation(station.key)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </label>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="split-group rounds">
              <div className="rounds__head">
                <h4>{stationDefinitions.length} rounds: run + station</h4>
                <div className="rounds__progress">
                  <div className="rounds__dots" aria-hidden="true">
                    {stationDefinitions.map((station, index) => {
                      const runValue = (runs[index] ?? "").trim();
                      const stationValue = (
                        stationSplits[station.key] ?? ""
                      ).trim();
                      const state =
                        runValue && stationValue
                          ? "is-done"
                          : runValue || stationValue
                            ? "is-partial"
                            : "";
                      return (
                        <span
                          className={`rounds__dot ${state}`}
                          key={`dot-${station.key}`}
                        />
                      );
                    })}
                  </div>
                  <span className="rounds__count">
                    {roundFilledCount} of {stationDefinitions.length} entered
                  </span>
                </div>
              </div>

              <p className="rounds__hint">
                Type digits only, like <kbd>455</kbd> for 4:55. The next split
                is selected for you. Paste a whole results line into any split
                to fill the rest.
              </p>

              <div className="rounds__list">
                <div className="rounds__columns" aria-hidden="true">
                  <span>#</span>
                  <span>Station</span>
                  <span>Run</span>
                  <span>Station</span>
                </div>
                {stationDefinitions.map((station, index) => {
                  const runValue = runs[index] ?? "";
                  const stationValue = stationSplits[station.key] ?? "";
                  const filled =
                    Boolean(runValue.trim()) && Boolean(stationValue.trim());
                  const runK = index * 2;
                  const stationK = index * 2 + 1;
                  const runError =
                    fieldErrors[`run-${index}`] ||
                    (hasBadSeconds(runValue)
                      ? "Seconds only go up to 59."
                      : "");
                  const stationError =
                    fieldErrors[`station-${station.key}`] ||
                    (hasBadSeconds(stationValue)
                      ? "Seconds only go up to 59."
                      : "");

                  const splitInputProps = (k: number) => ({
                    ref: (element: HTMLInputElement | null) => {
                      splitInputRefs.current[k] = element;
                    },
                    onFocus: (event: FocusEvent<HTMLInputElement>) => {
                      setFocusedSplit(k);
                      const input = event.currentTarget;
                      // Select on the next frame so a mouse click's caret
                      // placement doesn't immediately undo it.
                      window.requestAnimationFrame(() => input.select());
                    },
                    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) =>
                      handleSplitKeyDown(k, event),
                    onPaste: (event: ClipboardEvent<HTMLInputElement>) =>
                      handleSplitPaste(k, event),
                    onChange: (event: ChangeEvent<HTMLInputElement>) =>
                      handleSplitInput(k, event.target.value),
                    inputMode: "numeric" as const,
                    enterKeyHint: (k + 1 < splitCount ? "next" : "done") as
                      "next" | "done",
                    autoComplete: "off",
                    placeholder: "m:ss",
                  });

                  return (
                    <div
                      className={filled ? "round round--filled" : "round"}
                      key={station.key}
                    >
                      <span className="round__num">{index + 1}</span>
                      <span className="round__name">{station.label}</span>
                      <input
                        {...splitInputProps(runK)}
                        className={
                          runError ? "round__input is-invalid" : "round__input"
                        }
                        value={runValue}
                        onBlur={(event) => {
                          setFocusedSplit(-1);
                          onRunChange(
                            index,
                            normalizeTimeInput(event.target.value),
                          );
                        }}
                        aria-label={`Run ${index + 1} time`}
                        aria-invalid={Boolean(runError)}
                        aria-describedby={
                          runError ? `round-err-run-${index}` : undefined
                        }
                      />
                      <input
                        {...splitInputProps(stationK)}
                        className={
                          stationError
                            ? "round__input is-invalid"
                            : "round__input"
                        }
                        value={stationValue}
                        onBlur={(event) => {
                          setFocusedSplit(-1);
                          onStationChange(
                            station.key,
                            normalizeTimeInput(event.target.value),
                          );
                        }}
                        aria-label={`${station.label} time`}
                        aria-invalid={Boolean(stationError)}
                        aria-describedby={
                          stationError
                            ? `round-err-station-${station.key}`
                            : undefined
                        }
                      />
                      {runError || stationError ? (
                        <div className="round__errors">
                          {runError ? (
                            <small
                              className="field-error"
                              id={`round-err-run-${index}`}
                            >
                              Run {index + 1}: {runError}
                            </small>
                          ) : null}
                          {stationError ? (
                            <small
                              className="field-error"
                              id={`round-err-station-${station.key}`}
                            >
                              {station.label}: {stationError}
                            </small>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <p className="rounds__paste-note" role="status">
                {pasteNote}
              </p>

              {enteredSegments.length > 0 ? (
                <div className="live-strip" aria-label="Live report preview">
                  <div className="live-strip__finish">
                    <span>
                      {liveAllEntered
                        ? "Moving time"
                        : liveHasTarget
                          ? "Projected finish"
                          : "Moving time so far"}
                    </span>
                    <strong>
                      <TweenedTime seconds={projectedSeconds} />
                    </strong>
                    <small>
                      {liveAllEntered
                        ? `All ${liveSegments.length} splits`
                        : `${enteredSegments.length} of ${liveSegments.length} splits${liveHasTarget ? ", rest at target pace" : ""}`}
                    </small>
                  </div>
                  {liveHasTarget ? (
                    <span
                      className={
                        liveGapSeconds > 0
                          ? "live-strip__gap is-behind"
                          : "live-strip__gap is-ahead"
                      }
                    >
                      {liveGapSeconds > 0 ? "+" : "−"}
                      {formatTime(Math.abs(liveGapSeconds))} vs target
                    </span>
                  ) : null}
                  <div className="live-strip__spark" aria-hidden="true">
                    {liveSegments.map((segment, k) => (
                      <i
                        key={segment.id}
                        className={k === focusedSplit ? "is-focus" : undefined}
                        data-status={
                          segment.actualSeconds > 0 ? segment.status : undefined
                        }
                        style={
                          segment.actualSeconds > 0
                            ? {
                                height: `${Math.max(8, (segment.actualSeconds / sparkMax) * 100)}%`,
                              }
                            : undefined
                        }
                      />
                    ))}
                  </div>
                  <div className="live-strip__leak">
                    <span>Biggest leak</span>
                    <strong>{liveLeak ? liveLeak.label : "None yet"}</strong>
                    {liveLeak ? (
                      <small>+{formatTime(liveLeak.leakSeconds)}</small>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* Optional and secondary to the splits, so it sits after them and
          stays folded until the athlete has something in it. */}
      <section className="form-step" aria-labelledby="form-step-context">
        <div className="form-step__intro">
          <span className="form-step__num" aria-hidden="true">
            03
          </span>
          <h3 id="form-step-context">Training context</h3>
          <p>
            Optional. Your training week lets Ocht explain the running limiter
            instead of only ranking splits.
          </p>
        </div>
        <div className="form-step__body">
          <details
            className="training-context-input"
            open={hasTrainingContext || stravaConnected}
          >
            <summary className="training-context-input__header">
              <span className="training-context-input__title">
                {hasTrainingContext
                  ? "Your training week"
                  : "Add your training week"}
              </span>
              {stravaConnected && (
                <span className="training-context-input__strava-badge">
                  Synced from Strava
                </span>
              )}
            </summary>
            <div className="training-context-grid">
              <label className="field">
                <span>Runs / week</span>
                <input
                  value={trainingContext.runsPerWeek}
                  onChange={(event) =>
                    onTrainingContextChange("runsPerWeek", event.target.value)
                  }
                  inputMode="decimal"
                  placeholder="4"
                />
              </label>
              <label className="field">
                <span>Weekly km</span>
                <input
                  value={trainingContext.weeklyDistanceKm}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "weeklyDistanceKm",
                      event.target.value,
                    )
                  }
                  inputMode="decimal"
                  placeholder="32"
                />
              </label>
              <label className="field">
                <span>Longest run km</span>
                <input
                  value={trainingContext.longestRunKm}
                  onChange={(event) =>
                    onTrainingContextChange("longestRunKm", event.target.value)
                  }
                  inputMode="decimal"
                  placeholder="12"
                />
              </label>
              <label className="field">
                <span>Hard runs / week</span>
                <input
                  value={trainingContext.hardRunsPerWeek}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "hardRunsPerWeek",
                      event.target.value,
                    )
                  }
                  inputMode="decimal"
                  placeholder="1"
                />
              </label>
              <label className="field">
                <span>
                  <Hint enabled hint="compromisedRun" term="Compromised runs" />
                </span>
                <input
                  value={trainingContext.compromisedRunsPerWeek}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "compromisedRunsPerWeek",
                      event.target.value,
                    )
                  }
                  inputMode="decimal"
                  placeholder="0"
                />
              </label>
              <label className="field">
                <span>Strength sessions</span>
                <input
                  value={trainingContext.strengthSessionsPerWeek}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "strengthSessionsPerWeek",
                      event.target.value,
                    )
                  }
                  inputMode="decimal"
                  placeholder="2"
                />
              </label>
              <label className="field">
                <span>Rest days / week</span>
                <input
                  value={trainingContext.restDaysPerWeek}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "restDaysPerWeek",
                      event.target.value,
                    )
                  }
                  inputMode="decimal"
                  placeholder="2"
                />
              </label>
              <label className="field">
                <span>Recent trend</span>
                <select
                  value={trainingContext.recentTrend}
                  onChange={(event) =>
                    onTrainingContextChange(
                      "recentTrend",
                      event.target.value as TrainingTrend,
                    )
                  }
                >
                  <option value="building">Building</option>
                  <option value="stable">Stable</option>
                  <option value="dropping">Dropping</option>
                </select>
              </label>
            </div>
          </details>
        </div>
      </section>

      <div className="form-step form-step--submit">
        <div className="form-step__body">
          <button
            className="btn btn--primary btn--cut btn--block btn--lg"
            type="submit"
            disabled={!hasAnyInput}
          >
            Generate race report
          </button>
          {!hasAnyInput ? (
            <p className="split-form__cta-hint">
              Add your target time and at least one split to generate a report,
              or use Load sample race.
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
