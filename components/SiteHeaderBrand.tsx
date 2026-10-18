"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { OchtOrbit } from "./OchtOrbit";
import {
  createOrbitState,
  hoverOrbit,
  isOrbitResting,
  leaveOrbit,
  stepOrbit,
  type OrbitState,
} from "@/lib/orbitMotion";

type SiteHeaderBrandProps = {
  href: string;
};

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/**
 * The header logo. The orbit spins when the page loads and coasts to a stop
 * over 8 seconds; hovering or focusing the logo spins it back up, and leaving
 * lets it coast down again. Reduced motion keeps it still.
 */
export function SiteHeaderBrand({ href }: SiteHeaderBrandProps) {
  const ringRef = useRef<SVGSVGElement>(null);
  const stateRef = useRef<OrbitState>(createOrbitState({ still: true }));
  const frameRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const [resting, setResting] = useState(false);

  const tick = useCallback((now: number) => {
    const dt = Math.min(0.05, (now - lastRef.current) / 1000);
    lastRef.current = now;
    const next = stepOrbit(stateRef.current, dt);
    stateRef.current = next;
    // Rotation is written straight to the element so the header doesn't
    // re-render every frame; only the resting flag goes through state.
    if (ringRef.current) ringRef.current.style.transform = `rotate(${next.angle.toFixed(2)}deg)`;

    if (isOrbitResting(next)) {
      frameRef.current = null;
      setResting(true);
      return;
    }
    frameRef.current = window.requestAnimationFrame(tick);
  }, []);

  const start = useCallback(() => {
    if (frameRef.current !== null) return;
    setResting(false);
    lastRef.current = performance.now();
    frameRef.current = window.requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setResting(true);
      return;
    }
    stateRef.current = createOrbitState();
    start();
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [start]);

  function handleEnter() {
    if (prefersReducedMotion()) return;
    stateRef.current = hoverOrbit(stateRef.current);
    start();
  }

  function handleLeave() {
    stateRef.current = leaveOrbit(stateRef.current);
    if (!isOrbitResting(stateRef.current)) start();
  }

  return (
    <Link
      className="site-header__brand"
      href={href}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      <OchtOrbit
        className="site-header__orbit"
        size={40}
        spin="controlled"
        resting={resting}
        ringRef={ringRef}
      />
      <span className="site-header__wordmark">
        ocht<em>.</em>
      </span>
      <span className="sr-only"> home</span>
    </Link>
  );
}
