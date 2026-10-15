"use client";

import { useState } from "react";
import { formatTime, levelLabels } from "@/lib/analysis";
import {
  finishStaircase,
  racePodium,
  stationRecords,
  type StationRecord,
} from "@/lib/raceHistory";
import type { SavedReport } from "@/lib/reportStorage";

type RecordsBoardProps = {
  reports: SavedReport[];
  formatLabel: string;
  onSelectReport: (report: SavedReport) => void;
};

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

const PLACES = ["1st", "2nd", "3rd"];

function Staircase({ points }: { points: ReturnType<typeof finishStaircase> }) {
  const width = 640;
  const height = 220;
  const pad = { left: 56, right: 24, top: 26, bottom: 30 };
  const times = points.map((point) => point.finishSeconds);
  const low = Math.min(...times) - 50;
  const high = Math.max(...times) + 50;
  const x = (index: number) =>
    pad.left + (index / Math.max(1, points.length - 1)) * (width - pad.left - pad.right);
  const y = (seconds: number) =>
    pad.top + (1 - (seconds - low) / (high - low)) * (height - pad.top - pad.bottom);
  const step = points
    .map((point, index) =>
      index === 0 ? `M${x(0)},${y(point.bestSoFar)}` : `H${x(index)}V${y(point.bestSoFar)}`,
    )
    .join("");
  const ticks = [low + (high - low) * 0.2, (low + high) / 2, high - (high - low) * 0.2];
  // Long histories only label the first and last dates so they don't collide.
  const labelEveryDate = points.length <= 8;

  return (
    <svg
      className="pb-stair"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Finish times by race: ${points
        .map((point) => `${shortDate(point.report.createdAt)} ${formatTime(point.finishSeconds)}`)
        .join(", ")}.`}
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line className="pb-stair__grid" x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} />
          <text className="pb-stair__tick" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">
            {formatTime(tick)}
          </text>
        </g>
      ))}
      <path className="pb-stair__area" d={`${step}V${height - pad.bottom}H${pad.left}Z`} />
      <path className="pb-stair__step" d={step} />
      {points.map((point, index) => (
        <g key={point.report.id}>
          <circle
            className={point.isPb ? "pb-stair__race pb-stair__race--pb" : "pb-stair__race"}
            cx={x(index)}
            cy={y(point.finishSeconds)}
            r={6}
          />
          {/* End labels anchor inward so they stay clear of the axis and edge. */}
          <text
            className="pb-stair__value"
            x={x(index)}
            y={y(point.finishSeconds) - 12}
            textAnchor={
              index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"
            }
          >
            {formatTime(point.finishSeconds)}
          </text>
          {labelEveryDate || index === 0 || index === points.length - 1 ? (
            <text className="pb-stair__tick" x={x(index)} y={height - 8} textAnchor="middle">
              {shortDate(point.report.createdAt)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

function StationTile({
  record,
  open,
  onToggle,
}: {
  record: StationRecord;
  open: boolean;
  onToggle: () => void;
}) {
  const values = record.attempts.map((attempt) => attempt.seconds);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const width = 160;
  const height = 34;
  const sx = (index: number) =>
    values.length === 1 ? width / 2 : 5 + (index / (values.length - 1)) * (width - 10);
  // Faster is drawn higher, so an improving station trends upward.
  const sy = (seconds: number) => 5 + ((seconds - low) / Math.max(1, high - low)) * (height - 10);
  const vsBenchmark = record.bestSeconds - record.benchmarkSeconds;

  return (
    <button
      type="button"
      className={record.isNew ? "pb-tile pb-tile--new" : "pb-tile"}
      aria-expanded={open}
      aria-controls="pb-history"
      onClick={onToggle}
    >
      {record.isNew ? <span className="pb-tile__badge">New PB</span> : null}
      <span className="pb-tile__name">{record.label}</span>
      <span className="pb-tile__time">{formatTime(record.bestSeconds)}</span>
      <span
        className={vsBenchmark <= 0 ? "pb-tile__bench pb-tile__bench--ahead" : "pb-tile__bench"}
      >
        {signed(vsBenchmark)} vs benchmark
      </span>
      {values.length > 1 ? (
        <svg
          className="pb-tile__spark"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={values.map((value, index) => `${index ? "L" : "M"}${sx(index)},${sy(value)}`).join("")} />
          {values.map((value, index) => (
            <circle
              key={index}
              className={value === record.bestSeconds ? "is-best" : undefined}
              cx={sx(index)}
              cy={sy(value)}
              r={value === record.bestSeconds ? 3.5 : 2.2}
            />
          ))}
        </svg>
      ) : null}
      <span className="pb-tile__meta">
        {longDate(record.bestReport.createdAt)} · {record.attempts.length}{" "}
        {record.attempts.length === 1 ? "attempt" : "attempts"}
      </span>
    </button>
  );
}

export function RecordsBoard({ reports, formatLabel, onSelectReport }: RecordsBoardProps) {
  const [openKey, setOpenKey] = useState("");
  const points = finishStaircase(reports);
  const podium = racePodium(reports);
  const latest = points[points.length - 1]?.report;
  const records = latest ? stationRecords(reports, latest.level) : [];
  const best = podium[0];
  const openRecord = records.find((record) => record.key === openKey) ?? null;

  if (!best || !latest) {
    return (
      <section className="records-board records-board--empty">
        <p>No {formatLabel} races saved yet. Your personal bests will build up here.</p>
      </section>
    );
  }

  const improvement = points.length > 1 ? best.finishSeconds - points[0].finishSeconds : 0;
  // Podium in classic order: 2nd, 1st, 3rd.
  const podiumOrder = [podium[1], podium[0], podium[2]].filter(
    (report): report is SavedReport => Boolean(report),
  );

  return (
    <section className="records-board" aria-label={`${formatLabel} records`}>
      <div className="records-board__hero">
        <div className="records-board__best">
          <span className="records-board__label">{formatLabel} personal best</span>
          <strong>{formatTime(best.finishSeconds)}</strong>
          <small>
            {longDate(best.createdAt)} · {levelLabels[best.level]}
          </small>
          {improvement < 0 ? (
            <span className="records-board__gain">{signed(improvement)} since your first race</span>
          ) : null}
        </div>
        {points.length > 1 ? <Staircase points={points} /> : null}
      </div>

      <div
        className="records-podium"
        aria-label="Fastest races"
        style={{ gridTemplateColumns: `repeat(${podiumOrder.length}, minmax(0, 1fr))` }}
      >
        {podiumOrder.map((report) => {
          const place = podium.indexOf(report);
          return (
            <button
              type="button"
              key={report.id}
              className={`records-podium__step records-podium__step--${place + 1}`}
              onClick={() => onSelectReport(report)}
              aria-label={`${PLACES[place]} place, ${formatTime(report.finishSeconds)} on ${longDate(report.createdAt)}. View archetype.`}
            >
              <b>{PLACES[place]}</b>
              <strong>{formatTime(report.finishSeconds)}</strong>
              <small>{longDate(report.createdAt)}</small>
            </button>
          );
        })}
      </div>

      {records.length > 0 ? (
        <div className="records-board__stations">
          <div className="records-board__stations-head">
            <h3>Station PBs</h3>
            <span>Select a station to see every attempt</span>
          </div>
          <div className="pb-grid">
            {records.map((record) => (
              <StationTile
                key={record.key}
                record={record}
                open={record.key === openKey}
                onToggle={() =>
                  setOpenKey((current) => (current === record.key ? "" : record.key))
                }
              />
            ))}
          </div>
          {openRecord ? (
            <div className="pb-history" id="pb-history">
              <div className="pb-history__head">
                <h4>{openRecord.label}: every attempt</h4>
                <span>Fastest first</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Race</th>
                    <th scope="col">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {[...openRecord.attempts]
                    .sort((a, b) => a.seconds - b.seconds)
                    .map((attempt) => (
                      <tr
                        key={attempt.report.id}
                        className={attempt.seconds === openRecord.bestSeconds ? "is-best" : undefined}
                      >
                        <td>{longDate(attempt.report.createdAt)}</td>
                        <td>{formatTime(attempt.seconds)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
