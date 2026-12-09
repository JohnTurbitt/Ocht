import type { CSSProperties, Ref } from "react";

// The octagon's eight corners in a 110×110 box: one per station.
const ORBIT_POINTS: Array<[number, number]> = [
  [55, 5],
  [90, 18],
  [105, 55],
  [90, 92],
  [55, 105],
  [20, 92],
  [5, 55],
  [20, 18],
];
const OCTAGON = ORBIT_POINTS.map(([x, y]) => `${x},${y}`).join(" ");
// The chase lights one corner after another, 0.2s apart.
const CHASE_STEP_MS = 200;

type OchtOrbitProps = {
  /**
   * Width and height: px, or a CSS length such as "100%" to fill a sized
   * wrapper. 200 for big moments, 40 in the header, 26 in a button.
   */
  size: number | string;
  /** "inline" draws the mark in the surrounding text colour, for buttons and small status icons. */
  tone?: "default" | "inline";
  /**
   * "loop" spins forever (loaders). "controlled" leaves rotation to the caller
   * through `ringRef`, which the header logo uses to coast to a stop.
   */
  spin?: "loop" | "controlled";
  /** Stops the chase and pulse and lights every corner: the orbit at rest. */
  resting?: boolean;
  ringRef?: Ref<SVGSVGElement>;
  className?: string;
};

/**
 * The Ocht orbit: the 8 shield inside a turning octagon whose corners light in
 * sequence. It is the brand's motion mark (launch, header, log in, join, report
 * loader, button spinners) and looks the same everywhere; only its size and
 * tone change. Where nothing should move (posters, badges) use OchtShield.
 * Purely decorative, so hidden from screen readers; the surrounding UI carries
 * the status text.
 */
export function OchtOrbit({
  size,
  tone = "default",
  spin = "loop",
  resting = false,
  ringRef,
  className,
}: OchtOrbitProps) {
  // Small orbits need bigger corner dots to read at all.
  const dotRadius = typeof size === "number" && size < 64 ? 7 : 3.2;
  const classes = [
    "ocht-orbit",
    tone === "inline" ? "ocht-orbit--inline" : null,
    spin === "loop" ? "ocht-orbit--loop" : null,
    resting ? "is-resting" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} style={{ width: size, height: size }} aria-hidden="true">
      {tone === "default" ? <span className="ocht-orbit__pulse" /> : null}
      <svg ref={ringRef} className="ocht-orbit__ring" viewBox="0 0 110 110" fill="none">
        <polygon className="ocht-orbit__line" points={OCTAGON} vectorEffect="non-scaling-stroke" />
        {ORBIT_POINTS.map(([cx, cy], index) => (
          <circle
            key={`${cx}-${cy}`}
            className="ocht-orbit__dot"
            cx={cx}
            cy={cy}
            r={dotRadius}
            style={{ animationDelay: `${index * CHASE_STEP_MS}ms` } as CSSProperties}
          />
        ))}
      </svg>
      <svg className="ocht-orbit__shield" viewBox="0 0 64 78" fill="none">
        <path
          className="ocht-orbit__body"
          d="M32 2L62 16V44C62 60 32 76 32 76C32 76 2 60 2 44V16L32 2Z"
        />
        {tone === "default" ? (
          <text
            className="ocht-orbit__glyph"
            x="32"
            y="56"
            textAnchor="middle"
            fontFamily="var(--font-display), sans-serif"
            fontWeight="900"
            fontSize="46"
          >
            8
          </text>
        ) : null}
      </svg>
    </span>
  );
}
