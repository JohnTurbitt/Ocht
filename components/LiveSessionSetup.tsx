"use client";

import { useEffect, useState } from "react";
import { Level, levelLabels } from "@/lib/analysis";
import { LiveSessionFormat } from "@/lib/liveSession";
import { raceFormatOptions } from "@/lib/raceFormats";
import { isValidTime, maskTimeInput, normalizeTimeInput } from "@/lib/validation";

type LiveSessionSetupProps = {
  onStart: (input: { raceFormat: LiveSessionFormat; level: Level; targetTime: string }) => void;
  onCancel: () => void;
};

export function LiveSessionSetup({ onStart, onCancel }: LiveSessionSetupProps) {
  const [raceFormat, setRaceFormat] = useState<LiveSessionFormat>("hyrox");
  const [level, setLevel] = useState<Level>("competitive");
  const [targetTime, setTargetTime] = useState("");
  const [targetTimeError, setTargetTimeError] = useState("");

  // A report's next-race plan links here with ?format=&level=&target= so the
  // plan's finish time carries straight into race day. Read after mount so
  // the prerendered markup matches the first client render.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const format = params.get("format");
    const nextLevel = params.get("level");
    const target = params.get("target");

    if (format && raceFormatOptions.some((option) => option.id === format)) {
      setRaceFormat(format as LiveSessionFormat);
    }

    if (nextLevel && nextLevel in levelLabels) {
      setLevel(nextLevel as Level);
    }

    if (target && isValidTime(target)) {
      setTargetTime(target);
    }
  }, []);

  function handleStart() {
    if (!isValidTime(targetTime)) {
      setTargetTimeError("Enter a target time, for example 1:15:00.");
      return;
    }

    setTargetTimeError("");
    onStart({ raceFormat, level, targetTime });
  }

  return (
    <div className="live-page">
      <div className="live-page__topbar">
        <button
          type="button"
          className="live-page__exit"
          onClick={onCancel}
          aria-label="Cancel and go back"
        >
          ‹
        </button>
        <span className="live-page__topbar-label">New session</span>
        <span className="live-page__topbar-spacer" aria-hidden="true" />
      </div>

      <div className="live-session-setup">
        <p className="live-session-setup__eyebrow">HYROX / TRYKA</p>
        <h1 className="live-session-setup__title">
          Start a live
          <br />
          session
        </h1>
        <p className="live-session-setup__guide">
          Lap your watch — or just tap the button on the next screen — after
          every run and every station, 16 taps total. Ready when you are.
        </p>

        <p className="live-session-setup__field-label">Format</p>
        <div className="live-session-setup__format-list">
          {raceFormatOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              className={
                option.id === raceFormat
                  ? "live-session-setup__format-card is-active"
                  : "live-session-setup__format-card"
              }
              onClick={() => setRaceFormat(option.id as LiveSessionFormat)}
            >
              <span className="live-session-setup__format-name">
                {option.label}
              </span>
              <span className="live-session-setup__format-sub">
                {option.runLabel} · {option.stations.length} rounds
              </span>
            </button>
          ))}
        </div>

        <p className="live-session-setup__field-label">Level &amp; target</p>
        <div className="live-session-setup__row">
          <label className="field">
            <span>Athlete level</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as Level)}
            >
              {Object.entries(levelLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Target time</span>
            <input
              className={targetTimeError ? "is-invalid" : undefined}
              value={targetTime}
              onChange={(event) =>
                setTargetTime(maskTimeInput(event.target.value, "race"))
              }
              onBlur={(event) =>
                setTargetTime(normalizeTimeInput(event.target.value, "race"))
              }
              inputMode="numeric"
              placeholder="1:15:00"
              aria-invalid={Boolean(targetTimeError)}
            />
            {targetTimeError ? (
              <small className="field-error">{targetTimeError}</small>
            ) : null}
          </label>
        </div>

        <button
          type="button"
          className="live-session-setup__start"
          onClick={handleStart}
        >
          Start session
        </button>
      </div>
    </div>
  );
}
