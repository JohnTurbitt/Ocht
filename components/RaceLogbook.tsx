"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildAnalysis, formatTime, levelLabels, parseTime } from "@/lib/analysis";
import { getRaceFormatStations } from "@/lib/raceFormats";
import { logbookEntries, type LogbookEntry } from "@/lib/raceHistory";
import type { SavedReport } from "@/lib/reportStorage";
import { minPlausibleRunSeconds } from "@/lib/validation";

type RaceLogbookProps = {
  reports: SavedReport[];
  storageLabel: string;
  loading: boolean;
  onLoadReport: (report: SavedReport) => void;
  /** Deletes a race and every duplicate save of it. */
  onDeleteRace: (reportIds: string[]) => void;
  onRemoveDuplicates: (reportIds: string[]) => void;
  onCompare: (previous: SavedReport, report: SavedReport) => void;
};

// Export palette shared with the share poster's waveform.
const WAVE_COLORS = { strong: "#60c878", steady: "#e3a94a", leak: "#f06b5d" } as const;

function signed(seconds: number) {
  const rounded = Math.round(seconds);
  if (rounded === 0) return "0:00";
  return `${rounded > 0 ? "+" : "−"}${formatTime(Math.abs(rounded))}`;
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function MiniWave({ report }: { report: SavedReport }) {
  const segments = useMemo(() => {
    const format = report.raceFormat ?? "hyrox";
    const analysis = buildAnalysis(
      report.goal,
      report.targetTime,
      report.level,
      report.runs,
      report.stationSplits,
      report.stationDefinitions ?? getRaceFormatStations(format),
      format,
      report.officialFinishTime ?? "",
    );
    return analysis.raceSegments.filter((segment) => segment.actualSeconds > 0);
  }, [report]);

  const total = segments.reduce((sum, segment) => sum + segment.actualSeconds, 0);
  if (segments.length < 2 || total <= 0) {
    return <span className="logbook-race__wave" aria-hidden="true" />;
  }

  const width = 150;
  const base = 26;
  const maxLeak = Math.max(1, ...segments.map((segment) => segment.leakSeconds));
  const starts = segments.reduce<number[]>((acc, segment, index) => {
    acc.push(index === 0 ? 0 : acc[index - 1] + (segments[index - 1].actualSeconds / total) * width);
    return acc;
  }, []);

  return (
    <svg
      className="logbook-race__wave"
      viewBox={`0 0 ${width} 30`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {segments.map((segment, index) => {
        const segmentWidth = (segment.actualSeconds / total) * width;
        const barHeight = 6 + (segment.leakSeconds / maxLeak) * (base - 8);
        return (
          <rect
            key={segment.id}
            x={starts[index] + 0.6}
            y={base - barHeight}
            width={Math.max(1, segmentWidth - 1.2)}
            height={barHeight}
            rx={1.5}
            fill={WAVE_COLORS[segment.status]}
            opacity={segment.type === "run" ? 1 : 0.75}
          />
        );
      })}
    </svg>
  );
}

/** Which kind of split failed the plausibility floor, in words. */
function implausibleNote(report: SavedReport) {
  const runFloor = minPlausibleRunSeconds(report.raceFormat ?? "hyrox");
  const fastRun = report.runs.some((run) => {
    const seconds = parseTime(run);
    return seconds > 0 && seconds < runFloor;
  });
  return fastRun
    ? "Some run splits are faster than is physically possible"
    : "Some station times are faster than is physically possible";
}

function RowMenu({
  label,
  canOpen,
  open,
  onToggle,
  onClose,
  onLoad,
  onCompare,
  onDelete,
}: {
  label: string;
  canOpen: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onLoad: () => void;
  onCompare?: () => void;
  onDelete: () => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();

    function handlePointer(event: PointerEvent) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        onClose();
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose, open]);

  function run(action: () => void) {
    onClose();
    action();
  }

  return (
    <>
      <button
        ref={triggerRef}
        className="logbook-race__menu"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${label}`}
        onClick={onToggle}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open ? (
        <div className="logbook-menu" role="menu" ref={menuRef}>
          {canOpen ? (
            <button role="menuitem" type="button" onClick={() => run(onLoad)}>
              Open report
            </button>
          ) : null}
          {onCompare ? (
            <button role="menuitem" type="button" onClick={() => run(onCompare)}>
              Compare with previous race
            </button>
          ) : null}
          <button
            role="menuitem"
            type="button"
            className="logbook-menu__danger"
            onClick={() => run(onDelete)}
          >
            Delete
          </button>
        </div>
      ) : null}
    </>
  );
}

export function RaceLogbook({
  reports,
  storageLabel,
  loading,
  onLoadReport,
  onDeleteRace,
  onRemoveDuplicates,
  onCompare,
}: RaceLogbookProps) {
  const entries = useMemo(() => logbookEntries(reports), [reports]);
  const [openId, setOpenId] = useState("");
  const duplicateIds = entries.flatMap((entry) => entry.duplicateIds);
  const flagged = entries.filter((entry) => !entry.plausible).length;
  const raceCount = entries.length - flagged;
  const months = useMemo(() => {
    const groups = new Map<string, LogbookEntry[]>();
    for (const entry of entries) {
      const label = new Date(entry.report.createdAt).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      });
      groups.set(label, [...(groups.get(label) ?? []), entry]);
    }
    return [...groups.entries()];
  }, [entries]);

  return (
    <section className="logbook" aria-labelledby="logbook-title">
      <div className="logbook__head">
        <h2 id="logbook-title">Logbook</h2>
        <span>{storageLabel}</span>
      </div>

      {loading ? (
        <div className="history-skeleton" role="status" aria-busy="true">
          <span className="sr-only">Loading reports…</span>
          {[0, 1, 2].map((row) => (
            <div className="history-skeleton__card" key={row} aria-hidden="true">
              <div className="skeleton skeleton--title" />
              <div className="skeleton skeleton--line" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="logbook__empty">
          No races saved yet. Generate a race report and it will be logged here.
        </p>
      ) : (
        <>
          <p className="logbook__tools">
            <span>
              {raceCount} {raceCount === 1 ? "race" : "races"}
              {duplicateIds.length
                ? `, ${duplicateIds.length} duplicate ${duplicateIds.length === 1 ? "save" : "saves"}`
                : ""}
              {flagged ? `, ${flagged} flagged` : ""}.
            </span>
            {duplicateIds.length ? (
              <button type="button" onClick={() => onRemoveDuplicates(duplicateIds)}>
                Remove {duplicateIds.length}{" "}
                {duplicateIds.length === 1 ? "duplicate" : "duplicates"}
              </button>
            ) : null}
          </p>

          <div className="logbook__months">
            {months.map(([month, monthEntries]) => (
              <div className="logbook-month" key={month}>
                <div className="logbook-month__label">
                  <b>{month}</b>
                  <span>
                    {monthEntries.length} {monthEntries.length === 1 ? "entry" : "entries"}
                  </span>
                </div>
                {monthEntries.map((entry) => {
                  const { report, previous } = entry;
                  const date = new Date(report.createdAt);
                  const change = previous ? report.finishSeconds - previous.finishSeconds : null;
                  const title = report.goal || "Race report";
                  const rowClass = [
                    "logbook-race",
                    entry.isPb ? "logbook-race--pb" : "",
                    entry.plausible ? "" : "logbook-race--flag",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <div className={rowClass} key={report.id}>
                      <div className="logbook-race__date">
                        <b>{date.getDate()}</b>
                        <small>{date.toLocaleDateString(undefined, { weekday: "short" })}</small>
                      </div>
                      <div className="logbook-race__title">
                        <strong>{title}</strong>
                        {entry.plausible ? (
                          <small>
                            {entry.isPb ? (
                              <span className="logbook-race__pb">Personal best · </span>
                            ) : entry.isFirst ? (
                              "First race · "
                            ) : null}
                            {levelLabels[report.level]}
                            {entry.copies > 1 ? (
                              <span className="logbook-race__dupes">
                                {" "}
                                · Saved {entry.copies} times
                              </span>
                            ) : null}
                          </small>
                        ) : (
                          <small className="logbook-race__flag-note">
                            {implausibleNote(report)}, so it&apos;s left out of your stats.
                          </small>
                        )}
                      </div>
                      {entry.plausible ? (
                        <MiniWave report={report} />
                      ) : (
                        <span className="logbook-race__wave" aria-hidden="true" />
                      )}
                      <div className="logbook-race__time">{formatTime(report.finishSeconds)}</div>
                      <div
                        className={
                          change === null || change === 0
                            ? "logbook-race__change"
                            : change < 0
                              ? "logbook-race__change logbook-race__change--faster"
                              : "logbook-race__change logbook-race__change--slower"
                        }
                      >
                        {!entry.plausible ? (
                          <small>Not counted</small>
                        ) : change === null ? (
                          <>
                            —<small>baseline</small>
                          </>
                        ) : (
                          <>
                            {signed(change)}
                            <small>vs {shortDate(previous!.createdAt)}</small>
                          </>
                        )}
                      </div>
                      <RowMenu
                        label={title}
                        canOpen={entry.plausible}
                        open={openId === report.id}
                        onToggle={() =>
                          setOpenId((current) => (current === report.id ? "" : report.id))
                        }
                        onClose={() => setOpenId("")}
                        onLoad={() => onLoadReport(report)}
                        onCompare={previous ? () => onCompare(previous, report) : undefined}
                        onDelete={() => onDeleteRace([report.id, ...entry.duplicateIds])}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
