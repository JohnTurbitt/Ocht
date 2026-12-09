"use client";

import { useEffect, useRef, useState } from "react";
import { Analysis, formatTime } from "@/lib/analysis";
import { calculateRaceReadiness, readinessLabel } from "@/lib/readiness";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import type { Patch } from "@/lib/patches";
import type { Chapter } from "@/lib/tain";
import { TRIAL_DAYS } from "@/lib/premium";
import { CountUp } from "./CountUp";
import { PatchArt } from "./PatchArt";
import { patchTitle } from "./PatchPanel";
import { ScoreGauge } from "./ScoreGauge";

type ResultsRevealProps = {
  analysis: Analysis;
  isNewPB?: boolean;
  /** The patch this race stitched, when it was an official race. */
  patch?: Patch | null;
  /** Táin chapters this race sealed. */
  chapters?: Chapter[];
  /** Free athletes still earn chapters; the map itself is Premium. */
  tainLocked?: boolean;
  onUnlockTain?: () => void;
  onViewMap?: () => void;
  onClose: () => void;
  onViewArchetype: () => void;
  onViewPatches?: () => void;
  /** Offered when this HYROX/TRYKA race was saved without the event. */
  onMarkOfficial?: () => void;
};

export function ResultsReveal({
  analysis,
  isNewPB = false,
  patch = null,
  chapters = [],
  tainLocked = false,
  onUnlockTain,
  onViewMap,
  onClose,
  onViewArchetype,
  onViewPatches,
  onMarkOfficial,
}: ResultsRevealProps) {
  const readiness = calculateRaceReadiness(analysis);
  const topLeak = analysis.topLeaks[0];
  const { archetype } = analysis;
  // Start the gauge + bars at 0 and release on mount so they visibly sweep up.
  const [revealed, setRevealed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, onClose);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => setRevealed(true));

    return () => {
      document.body.style.overflow = previousOverflow;
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={dialogRef}
      className="results-reveal"
      role="dialog"
      aria-modal="true"
      aria-label="Race report ready"
    >
      <div className="results-reveal__card">
        <p className="results-reveal__eyebrow">Race report ready</p>
        {isNewPB ? (
          <p className="results-reveal__pb">New personal best</p>
        ) : null}

        <div className="results-reveal__finish">
          {/* finishSeconds is the sum of entered splits (no Roxzone), the
              same "moving" time the Roxzone card shows, not a projection. */}
          <span className="results-reveal__finish-label">Moving time</span>
          {/* Shares a view-transition name with the report cockpit time, so
              "View full report" morphs this number into the cockpit. */}
          <strong className="results-reveal__finish-value">
            <CountUp
              value={analysis.finishSeconds}
              format={formatTime}
              durationMs={1100}
            />
          </strong>
          {analysis.hasRoxzone ? (
            <small className="results-reveal__finish-note">excl. Roxzone</small>
          ) : null}
        </div>

        <div className="results-reveal__grid">
          <div className="results-reveal__gauge">
            <ScoreGauge
              score={revealed ? readiness.overall : 0}
              label={readinessLabel(readiness.overall)}
              size={124}
              variant="score"
            />
            <p className="results-reveal__gauge-caption">
              <span>Race readiness</span>
              <strong>{readinessLabel(readiness.overall)}</strong>
            </p>
          </div>

          <div className="results-reveal__panels">
            <button
              className="results-reveal__panel results-reveal__panel--clickable"
              type="button"
              onClick={onViewArchetype}
            >
              <span>Athlete archetype</span>
              <strong>{archetype.label}</strong>
              <small className="results-reveal__confidence">
                {archetype.confidence} confidence
              </small>
              <em>{archetype.tagline}</em>
            </button>
            {topLeak ? (
              <div className="results-reveal__panel results-reveal__panel--leak">
                <span>Biggest leak</span>
                <strong>{topLeak.label}</strong>
                <em>{formatTime(topLeak.recoverableSeconds)} realistic gain</em>
              </div>
            ) : null}
          </div>
        </div>

        {chapters.length > 0 ? (
          <div className="results-reveal__chapter">
            <span className="results-reveal__chapter-num" aria-hidden="true">
              {chapters[chapters.length - 1].numeral}
            </span>
            <div>
              <span>
                {chapters.length > 1
                  ? `${chapters.length} chapters ${tainLocked ? "earned" : "sealed"} · the Táin`
                  : `Chapter ${chapters[0].numeral} ${tainLocked ? "earned" : "sealed"} · the Táin`}
              </span>
              <strong>{chapters[chapters.length - 1].title}</strong>
              {tainLocked ? (
                <>
                  <p>Earned and kept. Unlock the Táin to see it on the map.</p>
                  {onUnlockTain ? (
                    <button className="btn btn--sm results-reveal__unlock" type="button" onClick={onUnlockTain}>
                      Unlock the Táin · {TRIAL_DAYS} days free
                    </button>
                  ) : null}
                </>
              ) : (
                <p>{chapters[chapters.length - 1].place}</p>
              )}
              {!tainLocked && onViewMap ? (
                <button className="btn btn--secondary btn--sm" type="button" onClick={onViewMap}>
                  See the map
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {patch ? (
          <div className="results-reveal__patch">
            <div className="results-reveal__patch-art">
              <PatchArt patch={patch} />
            </div>
            <div>
              <span>New patch stitched</span>
              <strong>{patchTitle(patch)}</strong>
              <p>Patch {patch.number} on your panel.</p>
              {onViewPatches ? (
                <button className="btn btn--secondary btn--sm" type="button" onClick={onViewPatches}>
                  See your panel
                </button>
              ) : null}
            </div>
          </div>
        ) : onMarkOfficial ? (
          <div className="results-reveal__official">
            <p>
              <strong>Was this an official race?</strong> Mark it to stitch a patch for your panel.
            </p>
            <button className="btn btn--secondary btn--sm" type="button" onClick={onMarkOfficial}>
              Mark as official
            </button>
          </div>
        ) : null}

        <button
          className="btn btn--primary btn--cut btn--block btn--lg"
          type="button"
          onClick={onClose}
          data-autofocus
        >
          View full report
        </button>
      </div>
    </div>
  );
}
