import { useId } from "react";
import { formatTime } from "@/lib/analysis";
import type { Milestone, Patch, PatchShape } from "@/lib/patches";
import { raceDivisionLabels } from "@/lib/raceEvent";

// Embroidered patch artwork, drawn in SVG: twill base, satin-stitch lettering
// and a merrowed (wrapped-thread) edge. Colours are fixed thread colours, not
// theme tokens, so a patch looks the same on the panel, in light mode and in
// an exported poster. Event names are stitched as text, never as a logo.

type Colourway = { base: string; thread: string; alt: string; edge: string };

const COLOURWAYS: Record<PatchShape | "rocker", Colourway> = {
  octagon: { base: "#151815", thread: "#c8ff2e", alt: "#eef2e6", edge: "#0b0d0b" },
  shield: { base: "#5c1e1d", thread: "#e9c35c", alt: "#f3e7c9", edge: "#e9c35c" },
  roundel: { base: "#1c3a4a", thread: "#f1e6c8", alt: "#9fd8e6", edge: "#f1e6c8" },
  oblong: { base: "#8d7752", thread: "#17150f", alt: "#2a2418", edge: "#4b3e28" },
  rocker: { base: "#c8ff2e", thread: "#121510", alt: "#121510", edge: "#121510" },
};

function octagonPath(cx: number, cy: number, r: number) {
  return (
    Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join("") + "Z"
  );
}

export const PATCH_SHAPES: Record<PatchShape | "rocker", { viewBox: [number, number]; d: string }> = {
  octagon: { viewBox: [200, 200], d: octagonPath(100, 100, 93) },
  roundel: { viewBox: [200, 200], d: "M7 100a93 93 0 1 0 186 0a93 93 0 1 0-186 0Z" },
  shield: { viewBox: [200, 206], d: "M100 7 L188 30 V96 C188 152 148 184 100 199 C52 184 12 152 12 96 V30 Z" },
  oblong: { viewBox: [240, 150], d: "M24 6H216A18 18 0 0 1 234 24V126A18 18 0 0 1 216 144H24A18 18 0 0 1 6 126V24A18 18 0 0 1 24 6Z" },
  rocker: { viewBox: [260, 100], d: "M8 80 Q130 -34 252 80 L236 96 Q130 22 24 96 Z" },
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function patchMonth(date: string) {
  const [year, month] = date.split("-");
  return `${MONTHS[Number(month) - 1] ?? ""} ${year}`;
}

type Line = {
  text: string;
  y: number;
  size: number;
  weight?: number;
  spacing?: number;
  maxWidth: number;
  alt?: boolean;
};

type Arc = { d: string; text: string; size: number; spacing: number; maxWidth: number };

type Stitched = {
  lines: Line[];
  rules: { x: number; y: number; w: number; alt?: boolean }[];
  arcs: Arc[];
};

/** Squeeze long names to fit instead of letting them run off the patch. */
function fitLength(text: string, size: number, spacing: number, maxWidth: number) {
  const estimate = text.length * (size * 0.5 + spacing);
  return estimate > maxWidth ? maxWidth : undefined;
}

function layoutFor(patch: Patch): Stitched {
  const { event } = patch;
  const name = event.name.toUpperCase();
  const time = formatTime(patch.finishSeconds);
  const month = `${patch.isCurrentPb ? "PB · " : ""}${patchMonth(event.date)}`;

  switch (patch.shape) {
    case "shield":
      return {
        lines: [
          { text: event.series, y: 58, size: 17, spacing: 5, maxWidth: 120 },
          { text: name, y: 89, size: 29, weight: 900, spacing: 2, maxWidth: 140 },
          { text: time, y: 124, size: 30, weight: 900, maxWidth: 120, alt: true },
          {
            text: `${raceDivisionLabels[event.division].toUpperCase()} · ${patchMonth(event.date)}`,
            y: 156,
            size: 12.5,
            spacing: 2.5,
            maxWidth: 110,
          },
        ],
        rules: [{ x: 70, y: 132, w: 60 }],
        arcs: [],
      };
    case "roundel":
      return {
        lines: [{ text: time, y: 116, size: 42, weight: 900, maxWidth: 130 }],
        rules: [{ x: 62, y: 128, w: 76, alt: true }],
        arcs: [
          { d: "M28 100 A72 72 0 0 1 172 100", text: `${event.series} · ${name}`, size: 16.5, spacing: 3, maxWidth: 190 },
          { d: "M22 100 A78 78 0 0 0 178 100", text: month, size: 14, spacing: 4, maxWidth: 150 },
        ],
      };
    case "oblong":
      return {
        lines: [
          { text: `${event.series} 500 · ${name}`, y: 40, size: 16, spacing: 4, maxWidth: 190 },
          { text: time, y: 96, size: 52, weight: 900, maxWidth: 200 },
          { text: month, y: 124, size: 13.5, spacing: 3, maxWidth: 170, alt: true },
        ],
        rules: [],
        arcs: [],
      };
    default:
      return {
        lines: [
          {
            text: event.division === "pro" ? `${event.series} PRO` : event.series,
            y: 54,
            size: 17,
            spacing: 6,
            maxWidth: 110,
          },
          { text: name, y: 82, size: 27, weight: 900, spacing: 3, maxWidth: 124 },
          { text: time, y: 136, size: 45, weight: 900, maxWidth: 140 },
          { text: month, y: 162, size: 13.5, spacing: 3, maxWidth: 100, alt: true },
        ],
        rules: [{ x: 56, y: 90, w: 88 }],
        arcs: [],
      };
  }
}

const FONT = "Saira Condensed, Arial Narrow, sans-serif";

type PatchArtProps = {
  patch?: Patch;
  milestone?: Milestone;
  className?: string;
  /** Accessible name; without it the artwork is decorative. */
  title?: string;
};

export function PatchArt({ patch, milestone, className, title }: PatchArtProps) {
  const rawId = useId();
  const id = `patch${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const kind = patch ? patch.shape : "rocker";
  const shape = PATCH_SHAPES[kind];
  const colours = COLOURWAYS[kind];
  const [w, h] = shape.viewBox;
  const stitched: Stitched = patch
    ? layoutFor(patch)
    : {
        lines: [],
        rules: [],
        arcs: [
          {
            d: "M26 92 Q130 12 234 92",
            text: (milestone?.label ?? "").toUpperCase(),
            size: 19,
            spacing: 2.5,
            maxWidth: 190,
          },
        ],
      };
  const satin = `url(#${id}-satin)`;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${h}`}
      overflow="visible"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={shape.d} />
        </clipPath>
        <pattern id={`${id}-twill`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <rect width="1.4" height="3" fill="#000" fillOpacity=".17" />
          <rect x="1.6" width=".6" height="3" fill="#fff" fillOpacity=".06" />
        </pattern>
        <pattern id={`${id}-satin`} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-64)">
          <rect width=".85" height="2.2" fill="#000" fillOpacity=".3" />
          <rect x="1.1" width=".5" height="2.2" fill="#fff" fillOpacity=".18" />
        </pattern>
        <radialGradient id={`${id}-pillow`} cx="34%" cy="28%" r="85%">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".34" />
        </radialGradient>
        <filter id={`${id}-fabric`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.95 0.4" numOctaves={2} seed={4} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 .8" result="d" />
          <feComposite in="d" in2="SourceAlpha" operator="in" result="d2" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="d2" />
          </feMerge>
        </filter>
        <filter id={`${id}-raised`} x="-5%" y="-10%" width="110%" height="130%">
          <feDropShadow dx="0" dy="1.4" stdDeviation=".6" floodColor="#000" floodOpacity=".6" />
        </filter>
        {stitched.arcs.map((arc, index) => (
          <path key={arc.d} id={`${id}-arc${index}`} d={arc.d} fill="none" />
        ))}
      </defs>

      <path d={shape.d} fill={colours.base} filter={`url(#${id}-fabric)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <rect width={w} height={h} fill={`url(#${id}-twill)`} />
        <rect width={w} height={h} fill={`url(#${id}-pillow)`} />
      </g>

      <g filter={`url(#${id}-raised)`} fontFamily={FONT} textAnchor="middle">
        {stitched.arcs.map((arc, index) =>
          [colours.thread, satin].map((fill) => (
            <text key={`${arc.d}${fill}`} fill={fill} fontWeight={800} fontSize={arc.size} letterSpacing={arc.spacing}>
              <textPath
                href={`#${id}-arc${index}`}
                startOffset="50%"
                textLength={fitLength(arc.text, arc.size, arc.spacing, arc.maxWidth)}
                lengthAdjust="spacingAndGlyphs"
              >
                {arc.text}
              </textPath>
            </text>
          )),
        )}
        {stitched.lines.map((line) =>
          [line.alt ? colours.alt : colours.thread, satin].map((fill) => (
            <text
              key={`${line.y}${fill}`}
              x={w / 2}
              y={line.y}
              fill={fill}
              fontWeight={line.weight ?? 800}
              fontSize={line.size}
              letterSpacing={line.spacing ?? 0}
              textLength={fitLength(line.text, line.size, line.spacing ?? 0, line.maxWidth)}
              lengthAdjust="spacingAndGlyphs"
            >
              {line.text}
            </text>
          )),
        )}
        {stitched.rules.map((rule) =>
          [rule.alt ? colours.alt : colours.thread, satin].map((fill) => (
            <rect key={`${rule.y}${fill}`} x={rule.x} y={rule.y} width={rule.w} height={2.8} fill={fill} />
          )),
        )}
      </g>

      <path d={shape.d} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth={11.5} />
      <path d={shape.d} fill="none" stroke={colours.edge} strokeWidth={8.5} />
      <path d={shape.d} fill="none" stroke="rgba(0,0,0,.32)" strokeWidth={8.5} strokeDasharray=".9 1.5" />
      <path
        d={shape.d}
        fill="none"
        stroke="rgba(255,255,255,.14)"
        strokeWidth={8.5}
        strokeDasharray=".5 1.9"
        strokeDashoffset={1.1}
      />
    </svg>
  );
}
