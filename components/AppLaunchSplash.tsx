"use client";

import { useEffect, useRef, useState } from "react";
import { OchtOrbit } from "./OchtOrbit";

type AppLaunchSplashProps = {
  ready: boolean;
  onDone: () => void;
  score?: number;
  tierLabel?: string;
};

// Keep the splash up long enough to register as a deliberate launch screen,
// even when the session resolves instantly.
const MIN_VISIBLE_MS = 1400;
const EXIT_MS = 450;
const SEEN_KEY = "ocht.splashSeen";

export function AppLaunchSplash({ ready, onDone, score, tierLabel }: AppLaunchSplashProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);
  // Keep the latest onDone without making it an effect dependency, so the
  // dismiss timer is never cancelled by an unrelated parent re-render.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    // The deliberate minimum is for the first launch in a session; later
    // visits (tab switches, returning from /app/live) leave as soon as ready.
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "1";
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage blocked (private mode): fall back to the full launch timing.
    }

    if (seen) {
      setMinElapsed(true);
      return;
    }

    const timer = window.setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed) {
      return;
    }

    setExiting(true);
    const timer = window.setTimeout(() => onDoneRef.current(), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [ready, minElapsed]);

  return (
    <div
      className={exiting ? "app-splash app-splash--exiting" : "app-splash"}
      role="status"
      aria-live="polite"
      aria-label="Loading Ocht"
    >
      <div className="app-splash__logo">
        <OchtOrbit size={200} />
      </div>

      <div className="app-splash__wordmark">
        ocht<em>.</em>
      </div>
      <div className="app-splash__tagline">8 stations · 8 runs · 1 race</div>

      {/* The tier row keeps its space while the score loads, so the logo never jumps. */}
      {score !== undefined && tierLabel !== undefined ? (
        <div className="app-splash__tier" aria-label={`${tierLabel} score ${score}`}>
          <span className="app-splash__tier-label">{tierLabel.toUpperCase()}</span>
          <span className="app-splash__tier-score">{score}</span>
        </div>
      ) : (
        <div className="app-splash__tier app-splash__tier--pending" aria-hidden="true" />
      )}

      <div className="app-splash__dots" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="app-splash__progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
