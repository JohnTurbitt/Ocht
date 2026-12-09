"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { formatTime, parseTime } from "@/lib/analysis";
import { getPacingCtaContent } from "@/lib/pacingCta";
import {
  buildPacingScenarios,
  describeBenchmarkProfile,
  pacingTargetRange,
  type PacingScenario,
  type PacingScenarioInput,
} from "@/lib/pacingPredictor";
import { getRaceFormatOption, raceFormatOptions } from "@/lib/raceFormats";
import { getRunDistanceKm } from "@/lib/units";
import { isValidTime, normalizeTimeInput } from "@/lib/validation";

type PlanFormat = PacingScenarioInput["raceFormat"];

const DEFAULT_TARGET_TIME = "1:15:00";
const DEFAULT_FORMAT: PlanFormat = "hyrox";
const PLAN_FORMATS = raceFormatOptions.filter(
  (option): option is (typeof raceFormatOptions)[number] & { id: PlanFormat } => option.id !== "custom",
);

function isPlanFormat(value: string | null): value is PlanFormat {
  return PLAN_FORMATS.some((option) => option.id === value);
}

type TargetCheck =
  | { ok: true; seconds: number }
  | { ok: false; message: string };

/** Turns the typed target into seconds, or a message saying what to fix. */
function checkTarget(value: string, raceFormat: PlanFormat): TargetCheck {
  const normalized = normalizeTimeInput(value, "race").trim();
  if (!normalized) {
    return { ok: false, message: "Enter the finish time you're aiming for, like 1:15:00." };
  }
  if (!isValidTime(normalized)) {
    return { ok: false, message: "Use hours, minutes and seconds, like 1:15:00." };
  }

  const seconds = parseTime(normalized);
  const { minSeconds, maxSeconds } = pacingTargetRange(raceFormat);
  const label = getRaceFormatOption(raceFormat).label;
  if (seconds < minSeconds) {
    return {
      ok: false,
      message: `That's faster than the quickest ${label} finishes. Try ${asRaceTime(minSeconds)} or slower.`,
    };
  }
  if (seconds > maxSeconds) {
    return {
      ok: false,
      message: `That's slower than ${label} plans cover. Try a time up to ${asRaceTime(maxSeconds)}.`,
    };
  }

  return { ok: true, seconds };
}

/** A finish time always written h:mm:ss, so the hint matches the field. */
function asRaceTime(seconds: number) {
  const time = formatTime(seconds);
  return seconds >= 3600 ? time : `0:${time.padStart(5, "0")}`;
}

function pacePerKm(legSeconds: number, raceFormat: PlanFormat) {
  return `${formatTime(legSeconds / getRunDistanceKm(raceFormat))}/km`;
}

export function PacingCalculator() {
  const [targetTime, setTargetTime] = useState(DEFAULT_TARGET_TIME);
  const [raceFormat, setRaceFormat] = useState<PlanFormat>(DEFAULT_FORMAT);
  const [activeScenarioId, setActiveScenarioId] = useState<PacingScenario["id"]>("balanced");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // The guides link here with ?format= so a TRYKA reader lands on TRYKA.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("format");
    if (isPlanFormat(requested)) {
      setRaceFormat(requested);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((response) => response.json() as Promise<{ user: unknown }>)
      .then((data) => setSignedIn(Boolean(data.user)))
      .catch(() => setSignedIn(false));
  }, []);

  const check = checkTarget(targetTime, raceFormat);
  const targetSeconds = check.ok ? check.seconds : null;

  const scenarios = useMemo(
    () => (targetSeconds ? buildPacingScenarios({ targetSeconds, raceFormat }) : []),
    [targetSeconds, raceFormat],
  );
  const activeIndex = Math.max(0, scenarios.findIndex((s) => s.id === activeScenarioId));
  const activeScenario = scenarios[activeIndex];
  const cta = getPacingCtaContent(signedIn);

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const jump = event.key === "Home" ? 0 : event.key === "End" ? scenarios.length - 1 : null;
    if (!step && jump === null) return;

    event.preventDefault();
    const next = jump ?? (activeIndex + step + scenarios.length) % scenarios.length;
    setActiveScenarioId(scenarios[next].id);
    tabRefs.current[next]?.focus();
  }

  const runs = activeScenario?.segments.filter((s) => s.type === "run") ?? [];
  const stations = activeScenario?.segments.filter((s) => s.type === "station") ?? [];
  const roxzone = activeScenario?.segments.find((s) => s.type === "roxzone");
  const stationTotal = stations.reduce((sum, s) => sum + s.seconds, 0);
  const averageLeg = runs.length ? runs.reduce((sum, s) => sum + s.seconds, 0) / runs.length : 0;

  return (
    <div className="pacing-calculator">
      <div className="pacing-calculator__controls">
        <label className="field pacing-calculator__target">
          <span>Target finish time</span>
          <input
            value={targetTime}
            onChange={(event) => setTargetTime(event.target.value.replace(/[^\d:]/g, ""))}
            onBlur={(event) => setTargetTime(normalizeTimeInput(event.target.value, "race"))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="1:15:00"
            aria-invalid={!check.ok}
            aria-describedby="pacing-target-help"
          />
          <small
            id="pacing-target-help"
            className={check.ok ? "pacing-calculator__help" : "pacing-calculator__help is-error"}
            aria-live="polite"
          >
            {check.ok ? "h:mm:ss, roxzone included" : check.message}
          </small>
        </label>

        <div className="pacing-calculator__format">
          <span className="pacing-calculator__label" id="pacing-format-label">
            Race format
          </span>
          <div className="format-picker" role="group" aria-labelledby="pacing-format-label">
            {PLAN_FORMATS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option.id === raceFormat}
                className={option.id === raceFormat ? "format-card is-active" : "format-card"}
                onClick={() => setRaceFormat(option.id)}
              >
                <span className="format-card__name">{option.label}</span>
                <span className="format-card__sub">8 × {option.runLabel}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeScenario && targetSeconds ? (
        <>
          <dl className="pacing-calculator__summary" aria-live="polite">
            <div className="pacing-calculator__summary-hero">
              <dt>Projected finish</dt>
              <dd>{activeScenario.totalLabel}</dd>
            </div>
            <div>
              <dt>Average run</dt>
              <dd>{pacePerKm(averageLeg, raceFormat)}</dd>
            </div>
            <div>
              <dt>Stations</dt>
              <dd>{formatTime(stationTotal)}</dd>
            </div>
            <div>
              <dt>Roxzone</dt>
              <dd>{formatTime(roxzone?.seconds ?? 0)}</dd>
            </div>
          </dl>
          <p className="pacing-calculator__profile">
            Split shape: {describeBenchmarkProfile(targetSeconds, raceFormat)}. Station shares come
            from HYROX Open race results.
          </p>

          <div className="pacing-calculator__tabs" role="tablist" aria-label="Pacing strategy">
            {scenarios.map((scenario, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={scenario.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  id={`pacing-tab-${scenario.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="pacing-plan"
                  tabIndex={selected ? 0 : -1}
                  className={selected ? "pacing-calculator__tab is-active" : "pacing-calculator__tab"}
                  onClick={() => setActiveScenarioId(scenario.id)}
                  onKeyDown={handleTabKey}
                >
                  {scenario.label}
                </button>
              );
            })}
          </div>

          <div
            className="pacing-calculator__scenario"
            id="pacing-plan"
            role="tabpanel"
            aria-labelledby={`pacing-tab-${activeScenario.id}`}
          >
            <p className="pacing-calculator__note">{activeScenario.note}</p>
            <table className="pacing-calculator__table">
              <caption className="sr-only">{activeScenario.label} split plan</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Run</th>
                  <th scope="col">Station</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run, index) => (
                  <tr key={run.id}>
                    <th scope="row">{String(index + 1).padStart(2, "0")}</th>
                    <td>
                      <span className="pacing-calculator__time">{formatTime(run.seconds)}</span>
                      {/* A 1km leg's time already is its pace. */}
                      {getRunDistanceKm(raceFormat) !== 1 ? (
                        <span className="pacing-calculator__pace">{pacePerKm(run.seconds, raceFormat)}</span>
                      ) : null}
                    </td>
                    <td>
                      <span className="pacing-calculator__station">{stations[index]?.label}</span>
                      <span className="pacing-calculator__time">
                        {stations[index] ? formatTime(stations[index].seconds) : ""}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="pacing-calculator__roxzone">
                  <th scope="row" colSpan={2}>
                    Roxzone, all transitions
                  </th>
                  <td>
                    <span className="pacing-calculator__time">{formatTime(roxzone?.seconds ?? 0)}</span>
                  </td>
                </tr>
                <tr className="pacing-calculator__total">
                  <th scope="row" colSpan={2}>
                    Projected finish
                  </th>
                  <td>
                    <span className="pacing-calculator__time">{activeScenario.totalLabel}</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="pacing-calculator__cta">
            <h2>{cta.heading}</h2>
            <p>{cta.body}</p>
            <a className="btn btn--primary btn--lg" href={cta.buttonHref}>
              {cta.buttonLabel}
            </a>
          </div>
        </>
      ) : (
        <p className="pacing-calculator__empty">Your split plan appears here once the target time is set.</p>
      )}
    </div>
  );
}
