"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { LiveConfirmModal } from "./LiveConfirmModal";
import { StationProgressOctagon } from "./StationProgressOctagon";
import { Level } from "@/lib/analysis";
import {
  LiveSessionDraft,
  LiveSessionFormat,
  buildSegmentSequence,
  clearDraft,
  draftToReportInputs,
  isSessionComplete,
  recordLap,
  saveDraft,
  startDraft,
  undoLastLap,
} from "@/lib/liveSession";
import { StationKey } from "@/lib/analysis";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { maskTimeInput, normalizeTimeInput } from "@/lib/validation";
import { releaseWakeLock, requestWakeLock } from "@/lib/wakeLock";

type LiveSessionTrackerProps = {
  raceFormat: LiveSessionFormat;
  level: Level;
  targetTime: string;
  initialDraft?: LiveSessionDraft;
  onExit: () => void;
  onFinish: (input: {
    runs: string[];
    stationSplits: Record<StationKey, string>;
    officialFinishTime: string;
  }) => void;
};

function formatSegmentTime(seconds: number) {
  const rounded = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function formatRaceTime(seconds: number) {
  const rounded = Math.max(0, Math.round(seconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = String(rounded % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${secs}`
    : `${minutes}:${secs}`;
}

function secondsSince(iso: string, nowMs: number = Date.now()): number {
  const start = Date.parse(iso);
  return Number.isNaN(start) ? 0 : Math.max(0, (nowMs - start) / 1000);
}

// A short buzz confirms a lap without the athlete looking down. Unsupported
// on iOS Safari, where it is a silent no-op.
function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

// The current (not-yet-tapped) segment's start time, resolved from the
// persisted draft when resuming (e.g. after a tab-switch remount) so the
// elapsed-time clock reflects when the segment actually began rather than
// resetting to "now". Falls back to "now" for a genuinely fresh session, or
// for an old/malformed draft that predates the currentSegmentStartedAt field.
function resolveSegmentStart(initialDraft?: LiveSessionDraft): number {
  const iso = initialDraft?.currentSegmentStartedAt;
  if (!iso) {
    return Date.now();
  }

  const parsed = new Date(iso).getTime();
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

export function LiveSessionTracker({
  raceFormat,
  level,
  targetTime,
  initialDraft,
  onExit,
  onFinish,
}: LiveSessionTrackerProps) {
  const [draft, setDraft] = useState<LiveSessionDraft>(
    () => initialDraft ?? startDraft(raceFormat, level, targetTime),
  );
  const [elapsedOnCurrent, setElapsedOnCurrent] = useState(() =>
    Math.round((Date.now() - resolveSegmentStart(initialDraft)) / 1000),
  );
  const [stage, setStage] = useState<"tapping" | "beat" | "finishTime">(() =>
    initialDraft && isSessionComplete(initialDraft) ? "finishTime" : "tapping",
  );
  const [raceElapsed, setRaceElapsed] = useState(() => secondsSince(draft.startedAt));
  const [officialFinishTime, setOfficialFinishTime] = useState("");
  const [splitsOpen, setSplitsOpen] = useState(false);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  // One-line confirmation after a lap or undo. Rendered in a role="status"
  // region so screen readers hear each lap, and sighted athletes get proof
  // the tap registered without looking away for long.
  const [statusMessage, setStatusMessage] = useState("");
  const statusTimerRef = useRef<number | null>(null);
  const justFinished = stage !== "tapping";
  const segmentStartRef = useRef<number>(resolveSegmentStart(initialDraft));
  // Whole-race clock anchors on the draft's startedAt so it survives remounts;
  // it freezes once the last lap lands.
  const draftStartRef = useRef<string>(draft.startedAt);
  const justFinishedRef = useRef(false);
  justFinishedRef.current = justFinished;
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const sequence = buildSegmentSequence(raceFormat);
  const currentIndex = draft.segments.length;
  const currentSegment = sequence[currentIndex];
  const doneStationCount = draft.segments.filter((s) => s.type === "station").length;
  const currentIsStation = currentSegment?.type === "station";

  useEffect(() => {
    let active = true;

    requestWakeLock().then((sentinel) => {
      if (active) {
        wakeLockRef.current = sentinel;
      } else {
        releaseWakeLock(sentinel);
      }
    });

    // The Screen Wake Lock API auto-releases the sentinel when the document
    // is hidden (tab backgrounded, phone locked) and does NOT reacquire it
    // automatically when the document becomes visible again. Re-request it
    // ourselves so an athlete who glances away or takes a call mid-race
    // doesn't come back to a dimmed/locked screen.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && active) {
        requestWakeLock().then((sentinel) => {
          if (active) {
            wakeLockRef.current = sentinel;
          } else {
            releaseWakeLock(sentinel);
          }
        });
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      releaseWakeLock(wakeLockRef.current);
      wakeLockRef.current = null;
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setElapsedOnCurrent(Math.round((Date.now() - segmentStartRef.current) / 1000));
      if (!justFinishedRef.current) {
        setRaceElapsed(secondsSince(draftStartRef.current));
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [currentIndex]);

  useEffect(
    () => () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    },
    [],
  );

  function announce(message: string) {
    setStatusMessage(message);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(""), 4000);
  }

  function handleTap() {
    if (!currentSegment) {
      return;
    }

    const nowMs = Date.now();
    const seconds = (nowMs - segmentStartRef.current) / 1000;
    vibrate(15);
    const nextDraft = recordLap(draft, seconds, new Date(nowMs).toISOString());
    setDraft(nextDraft);
    saveDraft(nextDraft);
    segmentStartRef.current = nowMs;
    setElapsedOnCurrent(0);

    const nextSegment = sequence[nextDraft.segments.length];
    announce(
      nextSegment
        ? `${currentSegment.label} done in ${formatSegmentTime(seconds)}. Next: ${nextSegment.label}.`
        : `${currentSegment.label} done in ${formatSegmentTime(seconds)}. Session complete.`,
    );

    if (isSessionComplete(nextDraft)) {
      setRaceElapsed(secondsSince(draftStartRef.current, nowMs));
      setStage("beat");
      window.setTimeout(() => {
        setStage("finishTime");
      }, 700);
    }
  }

  function handleFinishTimeSubmit() {
    clearDraft();
    onFinish({ ...draftToReportInputs(draft), officialFinishTime });
  }

  // Leaving keeps the draft (Record offers to resume it), so only ask when
  // there is actual progress an accidental tap could walk away from.
  function handleExit() {
    if (draft.segments.length === 0) {
      onExit();
      return;
    }
    setExitConfirmOpen(true);
  }

  function handleStop() {
    setStopConfirmOpen(true);
  }

  function confirmStop() {
    setStopConfirmOpen(false);
    clearDraft();
    onExit();
  }

  function handleUndo() {
    if (draft.segments.length === 0) {
      return;
    }

    const nowMs = Date.now();
    const nextDraft = undoLastLap(draft, new Date(nowMs).toISOString());
    // The reopened segment keeps the time already run on it — resume its
    // clock from when it really started, not from the moment of the undo.
    const reopenedStart = resolveSegmentStart(nextDraft);
    vibrate([10, 60, 10]);
    const resumedSeconds = Math.max(0, Math.round((nowMs - reopenedStart) / 1000));
    setDraft(nextDraft);
    saveDraft(nextDraft);
    segmentStartRef.current = reopenedStart;
    setElapsedOnCurrent(resumedSeconds);

    const reopened = sequence[nextDraft.segments.length];
    announce(
      `Lap removed. ${reopened?.label ?? "Segment"} back to ${formatSegmentTime(resumedSeconds)}.`,
    );
  }

  return (
    <div className="live-page">
      <div className="live-page__topbar">
        <button
          type="button"
          className="live-page__exit"
          onClick={handleExit}
          aria-label="Leave session"
        >
          {stage === "finishTime" ? "✕" : "‹"}
        </button>
        <span className="live-page__topbar-label">
          {justFinished
            ? "FINISHED"
            : `STATION ${Math.min(doneStationCount + (currentIsStation ? 1 : 0), 8)}/8 · SEG ${currentIndex + 1}/16`}
        </span>
        {!justFinished ? (
          <button
            type="button"
            className="live-page__stop"
            onClick={handleStop}
          >
            End
          </button>
        ) : (
          <span className="live-page__topbar-spacer" aria-hidden="true" />
        )}
      </div>

      {stage === "finishTime" ? (
        <div className="live-session-tracker__finish-time">
          <label className="field">
            <span>Official finish time (optional)</span>
            <input
              value={officialFinishTime}
              onChange={(event) =>
                setOfficialFinishTime(maskTimeInput(event.target.value, "race"))
              }
              onBlur={(event) =>
                setOfficialFinishTime(normalizeTimeInput(event.target.value, "race"))
              }
              inputMode="numeric"
              placeholder="From the results board or your chip"
            />
          </label>
          <p className="live-session-tracker__finish-time-hint">
            Enter this to see your roxzone tax in the report — or leave it
            blank and continue without one.
          </p>
          <button
            type="button"
            className="live-session-tracker__continue"
            onClick={handleFinishTimeSubmit}
          >
            Continue
          </button>
        </div>
      ) : (
        <>
          <div className="live-session-tracker__hero">
            <div className="live-session-tracker__badge">
              <StationProgressOctagon
                doneCount={justFinished ? 8 : doneStationCount}
                inProgress={!justFinished && currentIsStation}
                size={44}
              />
            </div>
            <p className="live-session-tracker__segment-name">
              {justFinished ? "" : "Currently on"}
            </p>
            <h1 className="live-session-tracker__segment-title">
              {justFinished ? "Nice work." : (currentSegment?.label ?? "")}
            </h1>
            <p className="live-session-tracker__timer">
              {formatSegmentTime(elapsedOnCurrent)}
            </p>
            <p className="live-session-tracker__timer-label">
              Elapsed on this segment
            </p>
            <p className="live-session-tracker__race-clock">
              <span>Race {formatRaceTime(raceElapsed)}</span>
              {targetTime ? <span>Target {targetTime}</span> : null}
            </p>
            <p className="live-session-tracker__status" role="status">
              {statusMessage}
            </p>
          </div>

          <div className="live-session-tracker__bottom">
            <button
              type="button"
              className="live-session-tracker__drawer-handle"
              onClick={() => setSplitsOpen(true)}
              aria-expanded={splitsOpen}
              disabled={draft.segments.length === 0}
            >
              <span className="live-session-tracker__grabber" aria-hidden="true" />
              <span>Splits</span>
            </button>

            <button
              type="button"
              className="live-session-tracker__tap"
              onClick={handleTap}
              disabled={justFinished || !currentSegment}
            >
              <span className="live-session-tracker__tap-label">
                {currentSegment ? `Finish ${currentSegment.label}` : "Finished"}
              </span>
              {sequence[currentIndex + 1] && !justFinished ? (
                <span className="live-session-tracker__tap-next">
                  Next: {sequence[currentIndex + 1].label}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              className="live-session-tracker__undo"
              onClick={handleUndo}
              disabled={draft.segments.length === 0 || justFinished}
            >
              Undo last lap
            </button>
          </div>
        </>
      )}

      {splitsOpen ? (
        <div
          className="live-session-tracker__drawer-backdrop"
          onClick={() => setSplitsOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {splitsOpen ? (
        <SplitsDrawer onClose={() => setSplitsOpen(false)}>
          {draft.segments.map((segment, index) => (
            <div
              className="live-session-tracker__split-row"
              key={`${segment.key}-${index}`}
            >
              <span>{sequence[index]?.label ?? segment.key}</span>
              <span>{formatSegmentTime(segment.seconds)}</span>
            </div>
          ))}
        </SplitsDrawer>
      ) : null}

      {exitConfirmOpen ? (
        <LiveConfirmModal
          title="Leave this session?"
          body="Your laps are saved on this device. Open Record to pick up where you left off."
          primaryLabel="Keep going"
          onPrimary={() => setExitConfirmOpen(false)}
          secondaryLabel="Leave for now"
          onSecondary={() => {
            setExitConfirmOpen(false);
            onExit();
          }}
        />
      ) : null}

      {stopConfirmOpen ? (
        <LiveConfirmModal
          title="End this session?"
          body="Save your laps to finish later from Record, or discard them for good."
          primaryLabel="Keep going"
          onPrimary={() => setStopConfirmOpen(false)}
          neutralLabel="Save laps & leave"
          onNeutral={() => {
            // The draft is already saved after every lap; leaving keeps it.
            setStopConfirmOpen(false);
            onExit();
          }}
          secondaryLabel="Discard session"
          onSecondary={confirmStop}
        />
      ) : null}
    </div>
  );
}

function SplitsDrawer({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  useDialogFocus(drawerRef, onClose);

  return (
    <div
      ref={drawerRef}
      className="live-session-tracker__drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-splits-title"
    >
      <button
        type="button"
        className="live-session-tracker__drawer-close"
        onClick={onClose}
        aria-label="Close splits"
      >
        <span className="live-session-tracker__grabber" aria-hidden="true" />
        <span>Close</span>
      </button>
      <p className="live-session-tracker__drawer-title" id="live-splits-title">
        Splits so far
      </p>
      <div className="live-session-tracker__split-rows">{children}</div>
    </div>
  );
}
