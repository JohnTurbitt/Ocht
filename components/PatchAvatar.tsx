import { useId } from "react";
import type { PatchEmblem, ResolvedPatch } from "@/lib/avatarPatch";

type PatchAvatarProps = {
  patch: ResolvedPatch;
  size: number;
  /**
   * Skip the twill texture and sheen. Share posters pass this: the image
   * exporter can drop SVG pattern fills, and flat colour exports reliably.
   */
  plain?: boolean;
  className?: string;
  /** Give it a name when it stands alone; next to the athlete's name it stays decorative. */
  labelled?: boolean;
};

const DISPLAY_FONT = { fontFamily: "var(--font-display), sans-serif" };
const MONO_FONT = { fontFamily: "var(--font-mono), monospace" };

// Line glyphs on a 24 grid, drawn in the emblem colour.
function Glyph({ emblem, color }: { emblem: PatchEmblem; color: string }) {
  switch (emblem) {
    case "bolt":
      return <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z" />;
    case "pulse":
      return <path d="M3 12h4l2 6 4-13 2.5 7H21" />;
    case "flame":
      return <path d="M12 3c1.2 3 4 4.2 4 8a4 4 0 0 1-8 0c0-1.2.5-2.2 1.3-3C9 11 9.6 7 12 3z" />;
    case "target":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="0.6" fill={color} />
        </>
      );
    case "shield":
      return <path d="M12 2.5l7.5 3.2v5.4c0 4.5-3.2 7.3-7.5 8.8-4.3-1.5-7.5-4.3-7.5-8.8V5.7z" />;
    case "kettlebell":
      return (
        <>
          <path d="M9 10V8a3 3 0 0 1 6 0v2" />
          <circle cx="12" cy="15.5" r="5.5" />
        </>
      );
    case "sled":
      return (
        <>
          <path d="M2.5 18.5h17a1.8 1.8 0 0 0 1.8-1.8" />
          <path d="M5 18.5l1.8-7.5h8.4l1.8 7.5" />
          <path d="M15.2 11 18.8 4.5" />
        </>
      );
    case "oar":
      return (
        <>
          <path d="M4 20 14 10" />
          <path d="M14 10l2.6-6 3.4 3.4z" />
        </>
      );
    case "wallball":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17" />
          <path d="M12 3.5c3 2.4 3 14.6 0 17" />
          <path d="M12 3.5c-3 2.4-3 14.6 0 17" />
        </>
      );
    case "stopwatch":
      return (
        <>
          <circle cx="12" cy="13.5" r="7" />
          <path d="M12 13.5V10" />
          <path d="M10 3h4" />
          <path d="M12 3v3.5" />
          <path d="M18 7l1.5-1.5" />
        </>
      );
    case "hills":
      return <path d="M2.5 19.5 9 9.5l3.6 5.2 2.6-3.7 6.3 8.5z" />;
    case "shamrock":
      return (
        <>
          <circle cx="12" cy="7.6" r="3.4" />
          <circle cx="7.6" cy="12" r="3.4" />
          <circle cx="16.4" cy="12" r="3.4" />
          <path d="M12 13c0 3 1 5.6 3 8" />
        </>
      );
    case "octo":
      return (
        <>
          <polygon points="8,2.5 16,2.5 21.5,8 21.5,16 16,21.5 8,21.5 2.5,16 2.5,8" />
          <text
            x="12"
            y="12.6"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="12"
            fontWeight="900"
            stroke="none"
            fill={color}
            style={DISPLAY_FONT}
          >
            8
          </text>
        </>
      );
    default:
      return null;
  }
}

const LETTER_SIZES: Record<number, number> = { 1: 112, 2: 88, 3: 68 };

/** The athlete's stitched patch avatar, drawn on a 200-unit grid at any size. */
export function PatchAvatar({ patch, size, plain = false, className, labelled = false }: PatchAvatarProps) {
  const id = useId().replace(/:/g, "");
  // Below 56px fine detail would vanish: the stitch thickens and the ring text drops.
  const small = size < 56;
  const ringed = size >= 96 && patch.ringText.length > 0;
  const twillR = patch.edgeStyle === "raw" ? 97 : patch.edgeStyle === "double" ? 84 : 86;
  const stitchW = small ? 6 : 3.2;
  const dash = {
    running: small ? "14 10" : "9 6",
    tight: small ? "8 6" : "4 3.5",
    double: small ? "14 10" : "7 5",
    beaded: small ? "0.1 12" : "0.1 8",
    none: "0",
  }[patch.stitch];
  const glyphScale = ringed ? 2.5 : small ? 3.6 : 3.3;
  const glyphOffset = 100 - 12 * glyphScale;
  const letterSize = Math.round((LETTER_SIZES[patch.letters.length] ?? 68) * (ringed ? 0.74 : 1));

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={labelled ? "img" : undefined}
      aria-label={labelled ? patch.label : undefined}
      aria-hidden={labelled ? undefined : true}
      style={{ display: "block" }}
    >
      <defs>
        <pattern id={`tw-${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3" height="7" fill="rgba(0,0,0,0.11)" />
        </pattern>
        <radialGradient id={`hl-${id}`} cx="34%" cy="28%" r="72%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <path id={`rp-${id}`} d="M100,100 m-66,0 a66,66 0 1,1 132,0 a66,66 0 1,1 -132,0" />
      </defs>

      {patch.edgeStyle !== "raw" ? <circle cx="100" cy="100" r="98" fill={patch.edge} /> : null}
      {patch.edgeStyle === "double" ? (
        <circle cx="100" cy="100" r="90" fill="none" stroke={patch.twill} strokeWidth="2.5" />
      ) : null}
      <circle cx="100" cy="100" r={twillR} fill={patch.twill} />
      {plain ? null : (
        <>
          <circle cx="100" cy="100" r={twillR} fill={`url(#tw-${id})`} />
          <circle cx="100" cy="100" r={twillR} fill={`url(#hl-${id})`} />
        </>
      )}
      {patch.edgeStyle === "raw" ? (
        <circle cx="100" cy="100" r={twillR} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="2" />
      ) : null}

      {patch.stitch !== "none" ? (
        <circle
          cx="100"
          cy="100"
          r={twillR - (small ? 11 : 8)}
          fill="none"
          stroke={patch.thread}
          strokeWidth={stitchW}
          strokeDasharray={dash}
          strokeLinecap="round"
        />
      ) : null}
      {patch.stitch === "double" && !small ? (
        <circle
          cx="100"
          cy="100"
          r={twillR - 15}
          fill="none"
          stroke={patch.thread}
          strokeWidth={stitchW}
          strokeDasharray={dash}
          strokeLinecap="round"
        />
      ) : null}

      {ringed ? (
        <text fontSize="15" letterSpacing="3" fill={patch.thread} style={MONO_FONT}>
          <textPath href={`#rp-${id}`} startOffset="25%" textAnchor="middle">
            {patch.ringText}
          </textPath>
        </text>
      ) : null}

      {patch.emblem === "letters" ? (
        <text
          x="100"
          y="104"
          textAnchor="middle"
          dominantBaseline="central"
          fontWeight="900"
          fontSize={letterSize}
          fill={patch.emblemColor}
          style={DISPLAY_FONT}
        >
          {patch.letters}
        </text>
      ) : (
        <g
          transform={`translate(${glyphOffset} ${glyphOffset}) scale(${glyphScale})`}
          fill="none"
          stroke={patch.emblemColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Glyph emblem={patch.emblem} color={patch.emblemColor} />
        </g>
      )}
    </svg>
  );
}
