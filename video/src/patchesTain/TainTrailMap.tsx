import { useMemo } from "react";
import { fonts, parchment as INK } from "./samples";

// Animated version of the app's Táin poster art (components/TainMap.tsx,
// TainPosterArt). Same projection, coastline, places and road, but the road
// inks itself in and each chapter seal stamps down as `ink` rises from 0 to 8,
// and the camera is a free viewBox so the reel can pan across the country.
// Geometry is copied from TainMap.tsx: keep the two in step if the map changes.

const project = (lon: number, lat: number): [number, number] => [(lon + 8.75) * 229, (55.45 - lat) * 388.5];

const COAST: [number, number][] = [[-7.37,55.38],[-7.1,55.3],[-6.98,55.2],[-6.75,55.17],[-6.5,55.24],[-6.15,55.22],[-6.05,55.06],[-5.98,54.98],[-5.8,54.85],[-5.72,54.73],[-5.9,54.66],[-5.68,54.67],[-5.53,54.65],[-5.45,54.5],[-5.53,54.33],[-5.66,54.22],[-5.89,54.21],[-6.0,54.06],[-6.25,54.1],[-6.13,54.03],[-6.15,53.98],[-6.33,53.97],[-6.33,53.88],[-6.22,53.79],[-6.25,53.72],[-6.1,53.58],[-6.05,53.38],[-6.15,53.25],[-6.0,52.97],[-6.13,52.72],[-6.35,52.33],[-6.36,52.17],[-6.93,52.12],[-7.6,52.08],[-8.25,51.8],[-8.53,51.6],[-9.3,51.48],[-9.82,51.45],[-9.5,51.68],[-10.15,51.6],[-9.6,51.85],[-10.4,51.88],[-9.8,52.08],[-10.48,52.1],[-9.85,52.28],[-9.9,52.42],[-9.6,52.58],[-9.93,52.56],[-9.45,52.95],[-9.27,53.15],[-9.05,53.27],[-9.6,53.25],[-10.0,53.4],[-10.24,53.42],[-9.9,53.6],[-9.7,53.8],[-10.25,53.95],[-10.0,54.25],[-9.35,54.32],[-8.6,54.28],[-8.45,54.4],[-8.2,54.6],[-8.75,54.62],[-8.8,54.7],[-8.45,54.9],[-8.3,55.15],[-7.97,55.2],[-7.63,55.27],[-7.5,55.05],[-7.45,55.25]];
const KINTYRE: [number, number][] = [[-5.8,55.29],[-5.6,55.31],[-5.45,55.6],[-5.5,55.95],[-5.72,55.92],[-5.68,55.6]];
const NEAGH: [number, number][] = [[-6.55,54.72],[-6.33,54.7],[-6.27,54.6],[-6.33,54.5],[-6.48,54.47],[-6.6,54.55],[-6.6,54.65]];

type Placement = { x: number; y: number; call?: [number, number]; label?: [number, number, "start" | "middle" | "end"] };

export const PLACES: Placement[] = [
  { x: 546, y: 560, call: [640, 580] },
  { x: 470, y: 427, label: [454, 431, "end"] },
  { x: 531, y: 518, label: [513, 512, "end"] },
  { x: 742, y: 112, label: [742, 146, "middle"] },
  { x: 103, y: 641, label: [103, 671, "middle"] },
  { x: 588, y: 540, call: [640, 528] },
  { x: 498, y: 630, call: [640, 662] },
  { x: 512, y: 592, call: [640, 621] },
];
const SEGMENT_STYLE = ["road", "road", "road", "sea", "host", "road", "road"] as const;
const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const PLACE_NAMES = ["Dún Dealgan", "Emain Macha", "Sliab Cuilinn", "Dún Scáith", "Crúachan", "Cúailnge", "Áth Fhirdiad", "Cloch an Fhir Mhóir"];

function smooth(points: [number, number][]) {
  const n = points.length;
  const f = (value: number) => value.toFixed(1);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}
const geo = (points: [number, number][]) => smooth(points.map(([lon, lat]) => project(lon, lat)));

function octagon(r: number) {
  return (
    Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    }).join("") + "Z"
  );
}

function segmentPath(i: number) {
  const a = PLACES[i];
  const b = PLACES[i + 1];
  if (i === 2) return `M${a.x} ${a.y} C620 470 690 260 ${b.x} ${b.y + 14}`;
  if (i === 3) return `M${a.x} ${a.y} C560 -10 20 290 ${b.x} ${b.y}`;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = (i % 2 ? -1 : 1) * 0.2;
  return `M${a.x} ${a.y} Q${(mx - dy * k).toFixed(1)} ${(my + dx * k).toFixed(1)} ${b.x} ${b.y}`;
}

const hill = (x: number, y: number) =>
  `M${x - 8} ${y + 3}Q${x} ${y - 9} ${x + 8} ${y + 3}M${x - 2} ${y - 3}l-2 6M${x + 2} ${y - 3}l-1 6`;
const HILLS: [number, number][] = [[372, 252], [396, 262], [420, 248], [444, 260], [180, 160], [204, 148], [160, 192], [228, 175], [614, 500], [632, 488], [650, 500], [560, 168], [586, 180], [217, 486], [240, 476], [300, 560]];
const HACHURES: [number, number][] = [[30, 0.1], [27, 0], [21, 0.13], [18, 0], [12, 0.17], [9, 0]];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export type Camera = { x: number; y: number; w: number; h: number };

type Props = {
  /** 0..8: seal i stamps as ink passes i; the road to i+1 draws over (i+0.25, i+1). */
  ink: number;
  camera: Camera;
  /** Chapter to ring in verdigris, or -1. */
  focusIndex?: number;
  width: number;
  height: number;
};

export function TainTrailMap({ ink, camera, focusIndex = -1, width, height }: Props) {
  const geometry = useMemo(
    () => ({
      coast: geo(COAST),
      kintyre: geo(KINTYRE),
      neagh: geo(NEAGH),
      segments: PLACES.slice(0, -1).map((_, i) => segmentPath(i)),
      seal: octagon(13.5),
      sealInner: octagon(10),
    }),
    [],
  );
  const id = "tainreel";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`${camera.x} ${camera.y} ${camera.w} ${camera.h}`}
      preserveAspectRatio="xMidYMid slice"
      style={{ display: "block" }}
    >
      <defs>
        <filter id={`${id}-rough`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves={2} seed={11} result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="3.2" />
        </filter>
        <filter id={`${id}-paper`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".03 .045" numOctaves={4} seed={7} />
          <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .7 -.32" />
        </filter>
        {geometry.segments.map((d, i) => {
          const p = clamp01((ink - i - 0.25) / 0.75);
          return (
            <mask key={d} id={`${id}-draw${i}`} maskUnits="userSpaceOnUse" x="-100" y="-100" width="1020" height="1000">
              <path
                d={d}
                fill="none"
                stroke="#fff"
                strokeWidth={10}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - p}
                opacity={p > 0 ? 1 : 0}
              />
            </mask>
          );
        })}
      </defs>
      <rect x="-400" y="-400" width="1620" height="1600" fill={INK.parch} />
      <g filter={`url(#${id}-rough)`}>
        {HACHURES.map(([w, opacity]) => (
          <path key={w} d={geometry.coast} fill="none" stroke={opacity ? INK.sepia : INK.parch} strokeOpacity={opacity || undefined} strokeWidth={w} />
        ))}
      </g>
      <path d={geometry.coast} fill={INK.land} />
      <path d={geometry.kintyre} fill={INK.land} />
      <g filter={`url(#${id}-rough)`}>
        <path d={geometry.coast} fill="none" stroke={INK.iron} strokeWidth={1.5} />
        <path d={geometry.kintyre} fill="none" stroke={INK.iron} strokeWidth={1.5} />
      </g>
      <path d={geometry.neagh} fill={INK.parch} stroke={INK.iron} strokeWidth={1.1} filter={`url(#${id}-rough)`} />
      <g filter={`url(#${id}-rough)`}>
        {HILLS.map(([hx, hy]) => (
          <path key={`${hx}-${hy}`} d={hill(hx, hy)} fill="none" stroke={INK.sepia} strokeWidth={1.1} strokeLinecap="round" />
        ))}
      </g>
      <text x="300" y="372" fontFamily={fonts.uncial} fontSize="25" letterSpacing="12" fill={INK.sepia} opacity=".5">ULAID</text>
      <text x="694" y="716" textAnchor="middle" fontFamily={fonts.fell} fontStyle="italic" fontSize="13" fill={INK.sepia}>Muir Éireann</text>

      {geometry.segments.map((d, i) => {
        const style = SEGMENT_STYLE[i];
        return (
          <g key={d}>
            <path d={d} fill="none" stroke={INK.pencil} strokeWidth={1.3} strokeDasharray="2 5" strokeLinecap="round" opacity={0.65} />
            <path
              d={d}
              fill="none"
              mask={`url(#${id}-draw${i})`}
              stroke={style === "host" ? INK.ochre : INK.iron}
              strokeWidth={style === "host" ? 3 : style === "sea" ? 2.3 : 2.7}
              strokeDasharray={style === "sea" ? "8 6" : undefined}
              strokeLinecap="round"
              filter={`url(#${id}-rough)`}
            />
          </g>
        );
      })}

      {PLACES.map((place, i) => {
        const earned = ink > i;
        const label = place.call ?? (place.label ? [place.label[0], place.label[1]] : null);
        const anchor = place.label?.[2] ?? "start";
        return label ? (
          <g key={`label-${i}`}>
            {place.call ? (
              <path
                d={`M${place.x + 14} ${place.y}L${place.call[0] - 6} ${place.call[1] - 4}`}
                fill="none"
                stroke={earned ? INK.sepia : INK.pencil}
                strokeWidth={0.7}
                strokeDasharray={earned ? undefined : "2 2"}
              />
            ) : null}
            <text x={label[0]} y={label[1]} textAnchor={anchor} fontFamily={fonts.uncial} fontSize="12.5" fill={earned ? INK.iron : INK.pencil}>
              {NUMERALS[i]} · {PLACE_NAMES[i]}
            </text>
          </g>
        ) : null;
      })}

      {PLACES.map((place, i) => {
        const stamp = clamp01((ink - i) / 0.25);
        const earned = ink > i;
        // Seal drops from 1.6x and settles, like a wax stamp.
        const scale = earned ? 1 + 0.6 * Math.pow(1 - stamp, 2) : 1;
        return (
          <g key={`seal-${i}`} transform={`translate(${place.x} ${place.y}) scale(${scale})`}>
            {i === focusIndex ? (
              <>
                <circle r="21" fill="none" stroke={INK.verdigris} strokeWidth={1.4} />
                <circle r="28" fill="none" stroke={INK.verdigris} strokeWidth={1.4} opacity=".4" />
              </>
            ) : null}
            <path
              d={geometry.seal}
              fill={earned ? INK.verdigris : INK.land}
              stroke={earned ? "#1c4536" : INK.pencil}
              strokeWidth={1.4}
              strokeDasharray={earned ? undefined : "3 2.4"}
            />
            {earned ? <path d={geometry.sealInner} fill="none" stroke="rgba(242,230,200,.55)" strokeWidth={0.8} /> : null}
            <text
              y={NUMERALS[i].length > 2 ? 3.4 : 4}
              textAnchor="middle"
              fontFamily={fonts.fell}
              fontSize={NUMERALS[i].length > 2 ? 9 : 11}
              fill={earned ? INK.land : INK.pencil}
            >
              {NUMERALS[i]}
            </text>
          </g>
        );
      })}

      <rect x="-400" y="-400" width="1620" height="1600" filter={`url(#${id}-paper)`} />
    </svg>
  );
}
