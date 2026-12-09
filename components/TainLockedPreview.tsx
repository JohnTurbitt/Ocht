"use client";

import type { TainProgress } from "@/lib/tain";
import { usePlanPrice } from "@/lib/hooks/usePlanPrice";
import { TRIAL_DAYS } from "@/lib/premium";
import { OchtOrbit } from "./OchtOrbit";

type TainLockedPreviewProps = {
  progress: TainProgress;
  signedIn: boolean;
  billingLoading: boolean;
  onStartTrial: () => void;
  onJoinThenUnlock: () => void;
};

/**
 * The Táin is Premium, but chapters are earned for everyone. Free athletes
 * see what they've already sealed and what's next, so upgrading reveals a
 * map that is already being written rather than an empty one.
 */
export function TainLockedPreview({
  progress,
  signedIn,
  billingLoading,
  onStartTrial,
  onJoinThenUnlock,
}: TainLockedPreviewProps) {
  const price = usePlanPrice();
  const earned = progress.chapters.filter((chapter) => chapter.state === "earned");
  const next = progress.chapters.find((chapter) => chapter.state !== "earned");
  const shown = [...earned.slice(-3), ...(next ? [next] : [])];

  return (
    <section className="tain-locked" aria-labelledby="tain-locked-title">
      <svg className="tain-locked__map" viewBox="0 0 1120 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path
          className="tain-locked__land"
          d="M640 40 C 760 70, 860 140, 900 240 C 940 340, 980 420, 940 520 C 900 600, 780 620, 700 600 C 600 580, 560 520, 520 470 C 470 410, 420 380, 360 330 C 300 280, 300 200, 360 140 C 420 80, 540 20, 640 40 Z"
        />
        <path className="tain-locked__road" d="M860 180 L 820 260 L 770 330 L 700 380 L 640 440 L 560 470 L 470 420 L 420 340" />
        {[
          [860, 180],
          [820, 260],
          [770, 330],
          [700, 380],
          [640, 440],
          [560, 470],
          [470, 420],
          [420, 340],
        ].map(([cx, cy], index) => (
          <circle
            key={`${cx}-${cy}`}
            className={index < progress.earnedCount ? "tain-locked__stop is-earned" : "tain-locked__stop"}
            cx={cx}
            cy={cy}
            r={index < progress.earnedCount ? 11 : 9}
          />
        ))}
      </svg>

      <div className="tain-locked__panel">
        <span className="tain-locked__eyebrow">Included in Premium</span>
        <h2 id="tain-locked-title">
          {progress.earnedCount > 0 ? "Your season is already being written." : "Your season, as an epic."}
        </h2>
        <p>
          The Táin turns your races into an eight-chapter journey across Ireland. Every race you log
          seals the next chapter{progress.earnedCount > 0 ? ", and you've been earning them all along." : "."}
        </p>

        {shown.length > 0 ? (
          <ol className="tain-locked__chapters">
            {shown.map((chapter) => (
              <li key={chapter.id} className={chapter.state === "earned" ? "is-earned" : undefined}>
                <span className="tain-locked__numeral">{chapter.numeral}</span>
                <span className="tain-locked__title">{chapter.title}</span>
                <span className="tain-locked__state">{chapter.state === "earned" ? "Earned" : "Next"}</span>
              </li>
            ))}
          </ol>
        ) : null}

        <div className="tain-locked__offer">
          {signedIn ? (
            <button
              className="btn btn--cut btn--lg tain-locked__cta"
              type="button"
              onClick={onStartTrial}
              disabled={billingLoading}
              aria-busy={billingLoading}
            >
              {billingLoading ? <OchtOrbit size={26} tone="inline" /> : null}
              {billingLoading ? "Opening secure checkout" : `Start ${TRIAL_DAYS}-day free trial`}
            </button>
          ) : (
            <button className="btn btn--cut btn--lg tain-locked__cta" type="button" onClick={onJoinThenUnlock}>
              Join free, then unlock
            </button>
          )}
          <span className="tain-locked__terms">
            {price ? `Then ${price.amount} ${price.per} · cancel anytime` : "Cancel anytime"}
            <br />
            Your earned chapters are kept either way.
          </span>
        </div>
      </div>
    </section>
  );
}
