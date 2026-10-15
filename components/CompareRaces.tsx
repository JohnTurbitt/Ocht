"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/analysis";
import {
  compareReports,
  distinctRaces,
  isPlausibleReport,
  reportSegments,
  type HistorySegment,
} from "@/lib/raceHistory";
import type { SavedReport } from "@/lib/reportStorage";

type CompareRacesProps = {
  reports: SavedReport[];
  /** Races to open with, e.g. from the logbook's "Compare with previous race". */
  initialAId?: string;
  initialBId?: string;
};

// Wall-clock length of a full ghost race.
const GHOST_DURATION_SECONDS = 12;

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function longDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function signed(seconds: number) {
  const rounded = Math.round(seconds);
  if (rounded === 0) return "0:00";
  return `${rounded > 0 ? "+" : "−"}${formatTime(Math.abs(rounded))}`;
}

/** Fractional position (0-16 for HYROX) reached by a race at clock time t. */
function racePosition(segments: HistorySegment[], time: number) {
  let elapsed = 0;

  for (let index = 0; index < segments.length; index++) {
    const duration = Math.max(1, segments[index].seconds);
    if (time < elapsed + duration) {
      return { index, progress: index + (time - elapsed) / duration, done: false };
    }
    elapsed += duration;
  }

  return { index: segments.length - 1, progress: segments.length, done: true };
}

function cumulative(segments: HistorySegment[], throughIndex: number) {
  return segments.slice(0, throughIndex + 1).reduce((total, segment) => total + segment.seconds, 0);
}

export function CompareRaces({ reports, initialAId = "", initialBId = "" }: CompareRacesProps) {
  const races = useMemo(() => [...distinctRaces(reports)].reverse(), [reports]);
  const plausibleCount = reports.filter(isPlausibleReport).length;
  const hiddenDuplicates = plausibleCount - races.length;
  const hiddenImplausible = reports.length - plausibleCount;
  const [aId, setAId] = useState(initialAId);
  const [bId, setBId] = useState(initialBId);

  // Default to the latest race against the previous race of the same format.
  const defaultB = races[0];
  const defaultA =
    races.find(
      (race) =>
        race.id !== defaultB?.id &&
        (race.raceFormat ?? "hyrox") === (defaultB?.raceFormat ?? "hyrox"),
    ) ?? races[1];
  const raceA = races.find((race) => race.id === aId) ?? defaultA;
  const raceB = races.find((race) => race.id === bId) ?? defaultB;
  const comparison = raceA && raceB ? compareReports(raceA, raceB) : null;
  const hiddenNote = [
    hiddenDuplicates > 0
      ? `${hiddenDuplicates} duplicate save${hiddenDuplicates === 1 ? "" : "s"}`
      : "",
    hiddenImplausible > 0
      ? `${hiddenImplausible} report${hiddenImplausible === 1 ? "" : "s"} with impossible splits`
      : "",
  ]
    .filter(Boolean)
    .join(" and ");

  if (races.length < 2 || !raceA || !raceB) {
    return (
      <section className="compare compare--empty">
        <h2>Head to head</h2>
        <p>Save at least two different races to race them against each other here.</p>
        {hiddenNote ? <p className="compare__hidden">{hiddenNote} hidden.</p> : null}
      </section>
    );
  }

  const options = races.map((race) => (
    <option key={race.id} value={race.id}>
      {longDate(race.createdAt)} · {formatTime(race.finishSeconds)}
    </option>
  ));

  return (
    <section className="compare" aria-labelledby="compare-title">
      <div className="compare__head">
        <h2 id="compare-title">Head to head</h2>
        {hiddenNote ? <p className="compare__hidden">{hiddenNote} hidden from this list.</p> : null}
      </div>

      <div className="compare__matchup">
        <label className="compare__pick compare__pick--a">
          <span>Race A</span>
          <select value={raceA.id} onChange={(event) => setAId(event.target.value)}>
            {options}
          </select>
          <strong>{formatTime(raceA.finishSeconds)}</strong>
        </label>
        <span className="compare__vs" aria-hidden="true">
          vs
        </span>
        <label className="compare__pick compare__pick--b">
          <span>Race B</span>
          <select value={raceB.id} onChange={(event) => setBId(event.target.value)}>
            {options}
          </select>
          <strong>{formatTime(raceB.finishSeconds)}</strong>
        </label>
      </div>

      {raceA.id === raceB.id ? (
        <p className="compare__notice">Pick two different races to compare them.</p>
      ) : !comparison ? (
        <p className="compare__notice">
          These races use different formats, so their splits can&apos;t be lined up. Pick two
          races of the same format.
        </p>
      ) : (
        <CompareResult raceA={raceA} raceB={raceB} comparison={comparison} />
      )}
    </section>
  );
}

function CompareResult({
  raceA,
  raceB,
  comparison,
}: {
  raceA: SavedReport;
  raceB: SavedReport;
  comparison: NonNullable<ReturnType<typeof compareReports>>;
}) {
  const { deltas, totalDeltaSeconds } = comparison;
  const nameA = shortDate(raceA.createdAt);
  const nameB = shortDate(raceB.createdAt);
  const gains = deltas
    .filter((delta) => delta.deltaSeconds < 0)
    .sort((x, y) => x.deltaSeconds - y.deltaSeconds);
  const losses = deltas
    .filter((delta) => delta.deltaSeconds > 0)
    .sort((x, y) => y.deltaSeconds - x.deltaSeconds);
  const swings = [...gains.slice(0, 3), ...losses.slice(0, 2)];
  const maxSwing = Math.max(1, ...swings.map((delta) => Math.abs(delta.deltaSeconds)));
  const maxDelta = Math.max(1, ...deltas.map((delta) => Math.abs(delta.deltaSeconds)));
  const lower = (items: typeof deltas) =>
    items
      .slice(0, 2)
      .map((item) => item.label.toLowerCase())
      .join(" and ");
  const verdict =
    totalDeltaSeconds < 0
      ? `${nameB} was ${formatTime(-totalDeltaSeconds)} faster than ${nameA}.${gains.length ? ` Most of it came from ${lower(gains)}.` : ""}`
      : totalDeltaSeconds > 0
        ? `${nameB} was ${formatTime(totalDeltaSeconds)} slower than ${nameA}.${
            losses.length === 1
              ? ` The time was lost on ${lower(losses)}.`
              : losses.length > 1
                ? ` The biggest losses were ${lower(losses)}.`
                : ""
          }`
        : "Both races finished in the same time.";

  return (
    <>
      <div className="compare__verdict">
        <strong
          className={
            totalDeltaSeconds < 0
              ? "compare__big compare__big--faster"
              : totalDeltaSeconds > 0
                ? "compare__big compare__big--slower"
                : "compare__big"
          }
        >
          {totalDeltaSeconds === 0 ? "Level" : signed(totalDeltaSeconds)}
        </strong>
        <div className="compare__verdict-copy">
          <p>{verdict}</p>
          {swings.length > 0 ? (
            <ol className="swing-list" aria-label="Biggest swings">
              {swings.map((delta) => (
                <li
                  key={delta.key}
                  className={delta.deltaSeconds < 0 ? "swing swing--gain" : "swing swing--loss"}
                >
                  <span className="swing__label">{delta.label}</span>
                  <span className="swing__bar" aria-hidden="true">
                    <i
                      style={{ width: `${(Math.abs(delta.deltaSeconds) / maxSwing) * 100}%` }}
                    />
                  </span>
                  <span className="swing__value">{signed(delta.deltaSeconds)}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </div>

      <GhostRace raceA={raceA} raceB={raceB} nameA={nameA} nameB={nameB} />

      <div className="compare__card">
        <div className="compare__card-head">
          <h3>Where the time came from</h3>
          <span>
            {nameB} against {nameA}, split by split
          </span>
        </div>
        <div className="split-delta">
          <div className="split-delta__axis" aria-hidden="true">
            <span>Faster</span>
            <span>Split</span>
            <span>Slower</span>
          </div>
          {deltas.map((delta) => {
            const width = (Math.abs(delta.deltaSeconds) / maxDelta) * 80;
            return (
              <div
                className="split-delta__row"
                key={delta.key}
                title={`${delta.label}: ${formatTime(delta.otherSeconds)} then ${formatTime(delta.seconds)}`}
              >
                <span className="split-delta__side split-delta__side--gain">
                  {delta.deltaSeconds < 0 ? (
                    <>
                      <i style={{ width: `${width}%` }} />
                      <b style={{ right: `calc(${width}% + 6px)` }}>{signed(delta.deltaSeconds)}</b>
                    </>
                  ) : null}
                </span>
                <span className="split-delta__name">{delta.label}</span>
                <span className="split-delta__side split-delta__side--loss">
                  {delta.deltaSeconds > 0 ? (
                    <>
                      <i style={{ width: `${width}%` }} />
                      <b style={{ left: `calc(${width}% + 6px)` }}>{signed(delta.deltaSeconds)}</b>
                    </>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function GhostRace({
  raceA,
  raceB,
  nameA,
  nameB,
}: {
  raceA: SavedReport;
  raceB: SavedReport;
  nameA: string;
  nameB: string;
}) {
  const segmentsA = useMemo(() => reportSegments(raceA), [raceA]);
  const segmentsB = useMemo(() => reportSegments(raceB), [raceB]);
  const totalA = segmentsA.reduce((sum, segment) => sum + segment.seconds, 0);
  const totalB = segmentsB.reduce((sum, segment) => sum + segment.seconds, 0);
  const maxTime = Math.max(totalA, totalB, 1);
  const segmentCount = segmentsB.length;
  const pairKey = `${raceA.id}|${raceB.id}`;
  const [ghost, setGhost] = useState({ time: 0, playing: false, key: "" });
  // A new pairing starts from the line without an effect resetting state.
  const time = ghost.key === pairKey ? ghost.time : 0;
  const playing = ghost.key === pairKey && ghost.playing;
  const timeRef = useRef(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing) {
      return;
    }

    let frame = 0;
    let last = performance.now();
    const rate = maxTime / GHOST_DURATION_SECONDS;

    function step(now: number) {
      const next = Math.min(maxTime, timeRef.current + ((now - last) / 1000) * rate);
      last = now;
      timeRef.current = next;
      setGhost({ time: next, playing: next < maxTime, key: pairKey });

      if (next < maxTime) {
        frame = window.requestAnimationFrame(step);
      }
    }

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [maxTime, pairKey, playing]);

  function toggle() {
    if (playing) {
      setGhost({ time, playing: false, key: pairKey });
      return;
    }

    if (reducedMotion) {
      timeRef.current = maxTime;
      setGhost({ time: maxTime, playing: false, key: pairKey });
      return;
    }

    const start = time >= maxTime ? 0 : time;
    timeRef.current = start;
    setGhost({ time: start, playing: true, key: pairKey });
  }

  const positionA = racePosition(segmentsA, time);
  const positionB = racePosition(segmentsB, time);
  const lead = positionB.progress - positionA.progress;
  const leader =
    time === 0
      ? { text: "Start line", tone: "" }
      : positionA.done && positionB.done
        ? totalB < totalA
          ? { text: `${nameB} wins by ${formatTime(totalA - totalB)}`, tone: "b" }
          : totalA < totalB
            ? { text: `${nameA} wins by ${formatTime(totalB - totalA)}`, tone: "a" }
            : { text: "Dead heat", tone: "" }
        : Math.abs(lead) < 0.05
          ? { text: "Level", tone: "" }
          : lead > 0
            ? { text: `${nameB} ahead, on ${segmentsB[positionB.index].label}`, tone: "b" }
            : { text: `${nameA} ahead, on ${segmentsA[positionA.index].label}`, tone: "a" };

  // Each round (run + station) both races have completed goes into the log.
  const completed = Math.min(
    positionA.done ? segmentCount : positionA.index,
    positionB.done ? segmentCount : positionB.index,
  );
  const log: { index: number; label: string; gap: number }[] = [];
  for (let index = 1; index < completed; index += 2) {
    log.push({
      index,
      label: segmentsB[index].label,
      gap: cumulative(segmentsB, index) - cumulative(segmentsA, index),
    });
  }
  const maxGap = Math.max(1, ...log.map((entry) => Math.abs(entry.gap)));
  const buttonLabel = playing ? "Pause" : time > 0 && time < maxTime ? "Resume" : "Race them";

  return (
    <div className="compare__card ghost-race">
      <div className="compare__card-head">
        <h3>Ghost race</h3>
        <button className="btn btn--primary btn--sm" type="button" onClick={toggle}>
          <svg className="btn__icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            {playing ? <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" /> : <path d="M4 2.5v11l9-5.5z" />}
          </svg>
          {buttonLabel}
        </button>
      </div>

      <div className="ghost-race__clock">
        <strong>{formatTime(time)}</strong>
        <span
          className={
            leader.tone ? `ghost-race__lead ghost-race__lead--${leader.tone}` : "ghost-race__lead"
          }
        >
          {leader.text}
        </span>
      </div>

      <div className="ghost-race__lanes">
        {[
          { name: nameA, tone: "a", position: positionA },
          { name: nameB, tone: "b", position: positionB },
        ].map((lane) => {
          const percent = (lane.position.progress / segmentCount) * 100;
          return (
            <div className={`ghost-race__lane ghost-race__lane--${lane.tone}`} key={lane.tone}>
              <span className="ghost-race__name">{lane.name}</span>
              <span className="ghost-race__track" aria-hidden="true">
                <span className="ghost-race__fill" style={{ width: `${percent}%` }} />
                <span className="ghost-race__runner" style={{ left: `${percent}%` }} />
              </span>
            </div>
          );
        })}
        <div className="ghost-race__scale" aria-hidden="true">
          <span />
          <span>
            <span>Start</span>
            <span>Halfway</span>
            <span>Finish</span>
          </span>
        </div>
      </div>

      <label className="ghost-race__scrub">
        <span>Scrub</span>
        <input
          type="range"
          min={0}
          max={Math.round(maxTime)}
          value={Math.round(time)}
          onChange={(event) => {
            const next = Number(event.target.value);
            timeRef.current = next;
            setGhost({ time: next, playing: false, key: pairKey });
          }}
          aria-valuetext={`${formatTime(time)}, ${leader.text}`}
        />
      </label>

      <table className="round-log">
        <caption>Gap after each round</caption>
        <thead>
          <tr>
            <th scope="col">Round</th>
            <th scope="col">After</th>
            <th scope="col">
              <span className="sr-only">Gap size</span>
            </th>
            <th scope="col">
              {nameB} vs {nameA}
            </th>
          </tr>
        </thead>
        <tbody>
          {log.length === 0 ? (
            <tr>
              <td colSpan={4} className="round-log__empty">
                Fills in round by round as the race runs.
              </td>
            </tr>
          ) : (
            log.map((entry) => (
              <tr
                key={entry.index}
                className={
                  entry.gap < 0
                    ? "round-log__row round-log__row--up"
                    : entry.gap > 0
                      ? "round-log__row round-log__row--down"
                      : "round-log__row"
                }
              >
                <td className="round-log__round">{(entry.index + 1) / 2}</td>
                <td>{entry.label}</td>
                <td className="round-log__bar" aria-hidden="true">
                  <i style={{ width: `${(Math.abs(entry.gap) / maxGap) * 100}%` }} />
                </td>
                <td className="round-log__gap">
                  {entry.gap === 0
                    ? "Level"
                    : `${formatTime(Math.abs(entry.gap))} ${entry.gap < 0 ? "up" : "down"}`}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
