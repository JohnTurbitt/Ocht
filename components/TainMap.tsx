"use client";

import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Chapter, TainProgress } from "@/lib/tain";

// The road of Cú Chulainn: an inked parchment map of the Táin country.
// Earned chapters are inked and sealed; the next one is drawn in pencil.
// Chapters sealed since the athlete last looked ink themselves in once.
// The parchment is a physical object, so its colours are fixed in both themes.

const SEEN_KEY = "ocht.tainSeen";

// Map projection: lon/lat onto the 820 x 800 sheet.
const project = (lon: number, lat: number): [number, number] => [(lon + 8.75) * 229, (55.45 - lat) * 388.5];

const COAST: [number, number][] = [[-7.37,55.38],[-7.1,55.3],[-6.98,55.2],[-6.75,55.17],[-6.5,55.24],[-6.15,55.22],[-6.05,55.06],[-5.98,54.98],[-5.8,54.85],[-5.72,54.73],[-5.9,54.66],[-5.68,54.67],[-5.53,54.65],[-5.45,54.5],[-5.53,54.33],[-5.66,54.22],[-5.89,54.21],[-6.0,54.06],[-6.25,54.1],[-6.13,54.03],[-6.15,53.98],[-6.33,53.97],[-6.33,53.88],[-6.22,53.79],[-6.25,53.72],[-6.1,53.58],[-6.05,53.38],[-6.15,53.25],[-6.0,52.97],[-6.13,52.72],[-6.35,52.33],[-6.36,52.17],[-6.93,52.12],[-7.6,52.08],[-8.25,51.8],[-8.53,51.6],[-9.3,51.48],[-9.82,51.45],[-9.5,51.68],[-10.15,51.6],[-9.6,51.85],[-10.4,51.88],[-9.8,52.08],[-10.48,52.1],[-9.85,52.28],[-9.9,52.42],[-9.6,52.58],[-9.93,52.56],[-9.45,52.95],[-9.27,53.15],[-9.05,53.27],[-9.6,53.25],[-10.0,53.4],[-10.24,53.42],[-9.9,53.6],[-9.7,53.8],[-10.25,53.95],[-10.0,54.25],[-9.35,54.32],[-8.6,54.28],[-8.45,54.4],[-8.2,54.6],[-8.75,54.62],[-8.8,54.7],[-8.45,54.9],[-8.3,55.15],[-7.97,55.2],[-7.63,55.27],[-7.5,55.05],[-7.45,55.25]];
const KINTYRE: [number, number][] = [[-5.8,55.29],[-5.6,55.31],[-5.45,55.6],[-5.5,55.95],[-5.72,55.92],[-5.68,55.6]];
const RATHLIN: [number, number][] = [[-6.3,55.3],[-6.15,55.29],[-6.17,55.31],[-6.28,55.31]];
const NEAGH: [number, number][] = [[-6.55,54.72],[-6.33,54.7],[-6.27,54.6],[-6.33,54.5],[-6.48,54.47],[-6.6,54.55],[-6.6,54.65]];

type Placement = {
  x: number;
  y: number;
  /** Callout position in the sea, for chapters that crowd together in Louth. */
  call?: [number, number];
  label?: [number, number, "start" | "middle" | "end"];
};

// One per chapter, in chapter order.
const PLACES: Placement[] = [
  { x: 546, y: 560, call: [640, 580] },
  { x: 470, y: 427, label: [454, 431, "end"] },
  { x: 531, y: 518, label: [513, 512, "end"] },
  { x: 742, y: 112, label: [742, 146, "middle"] },
  { x: 103, y: 641, label: [103, 671, "middle"] },
  { x: 588, y: 540, call: [640, 528] },
  { x: 498, y: 630, call: [640, 662] },
  { x: 512, y: 592, call: [640, 621] },
];
// The sea crossing to Skye is dashed; Medb's host marches in ochre.
const SEGMENT_STYLE = ["road", "road", "road", "sea", "host", "road", "road"] as const;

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
const SKYE: [number, number][] = [[-32, -16], [-14, -28], [-2, -14], [16, -30], [30, -12], [14, 0], [26, 18], [6, 12], [-6, 28], [-18, 8], [-34, 6]];
const HACHURES: [number, number][] = [[30, 0.1], [27, 0], [21, 0.13], [18, 0], [12, 0.17], [9, 0]];

function compassPath(cx: number, cy: number) {
  let d = "";
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    const r = i % 2 ? 7 : i % 4 === 0 ? 32 : 20;
    d += `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

function readSeen(): number {
  try {
    const value = Number(window.localStorage.getItem(SEEN_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeSeen(count: number) {
  try {
    window.localStorage.setItem(SEEN_KEY, String(count));
  } catch {
    // Storage blocked: the map still works, it just replays the ink next time.
  }
}

function longDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// How far over target a station was, e.g. "1:12".
function gapLabel(item: { target: string; current?: string }) {
  const toSeconds = (value: string) => value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  if (!item.current) return "";
  const over = toSeconds(item.current) - toSeconds(item.target);
  return over > 0 ? `${Math.floor(over / 60)}:${String(over % 60).padStart(2, "0")}` : "";
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type TainMapProps = {
  progress: TainProgress;
  /** e.g. "HYROX Glasgow, 1:27:52" for the race that sealed a chapter. */
  describeRace: (reportId: string) => string | null;
  onOpenReport: (reportId: string) => void;
};

export function TainMap({ progress, describeRace, onOpenReport }: TainMapProps) {
  const rawId = useId();
  const id = `tain${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { chapters, earnedCount } = progress;
  const [selected, setSelected] = useState(Math.min(earnedCount, chapters.length - 1));
  // How many chapters show as inked; starts at what was last seen so new ones can animate.
  const [inked, setInked] = useState(earnedCount);
  const maskRefs = useRef<(SVGPathElement | null)[]>([]);
  const blotRef = useRef<SVGCircleElement>(null);
  const stampRefs = useRef<(SVGGElement | null)[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const geometry = useMemo(
    () => ({
      coast: geo(COAST),
      kintyre: geo(KINTYRE),
      rathlin: geo(RATHLIN),
      neagh: geo(NEAGH),
      skye: smooth(SKYE.map(([dx, dy]) => [736 + dx, 104 + dy])),
      segments: PLACES.slice(0, -1).map((_, i) => segmentPath(i)),
      seal: octagon(13.5),
      sealInner: octagon(10),
    }),
    [],
  );

  // Ink the chapters sealed since the last visit, one stretch of road at a time.
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = Math.min(readSeen(), earnedCount);
    if (reduceMotion || seen >= earnedCount || seen < 1) {
      setInked(earnedCount);
      writeSeen(earnedCount);
      return;
    }

    setInked(seen);
    let frame = 0;
    let cancelled = false;

    const inkChapter = (index: number) => {
      // Segment index-1 runs from chapter index-1 to chapter index.
      const mask = maskRefs.current[index - 1];
      const blot = blotRef.current;
      if (!mask || cancelled) return;
      const length = mask.getTotalLength();
      const duration = Math.min(2400, 900 + length * 1.6);
      const start = performance.now();
      setSelected(index);

      const step = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, (now - start) / duration);
        const eased = easeInOut(t);
        mask.style.strokeDashoffset = String(length * (1 - eased));
        const point = mask.getPointAtLength(length * eased);
        if (blot) {
          blot.setAttribute("cx", String(point.x));
          blot.setAttribute("cy", String(point.y));
          blot.setAttribute("r", (3.2 + Math.sin(t * Math.PI) * 1.8).toFixed(2));
        }
        if (t < 1) {
          frame = window.requestAnimationFrame(step);
          return;
        }
        blot?.setAttribute("r", "0");
        setInked(index + 1);
        stampRefs.current[index]?.animate(
          [
            { transform: "scale(2.4)", opacity: 0 },
            { transform: "scale(0.88)", opacity: 1, offset: 0.7 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 420, easing: "cubic-bezier(.5,0,.75,0)" },
        );
        if (index + 1 < earnedCount) {
          window.setTimeout(() => inkChapter(index + 1), 450);
        } else {
          writeSeen(earnedCount);
        }
      };
      frame = window.requestAnimationFrame(step);
    };

    const timer = window.setTimeout(() => inkChapter(seen), 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
    };
  }, [earnedCount]);

  // Outside the animation, keep each mask's dash in step with what's inked.
  useEffect(() => {
    maskRefs.current.forEach((mask, i) => {
      if (!mask) return;
      const length = mask.getTotalLength();
      mask.style.strokeDasharray = `${length} ${length}`;
      if (i + 1 < inked) mask.style.strokeDashoffset = "0";
      else if (i + 1 > inked) mask.style.strokeDashoffset = String(length);
    });
  }, [inked, geometry]);

  // On phones the sheet scrolls sideways; keep the selected chapter in view
  // (the chapters sit in the east, far from the sheet's left edge).
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    const x = (PLACES[selected].x / 820) * scroller.scrollWidth - scroller.clientWidth / 2;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ left: Math.max(0, x), behavior: reduceMotion ? "auto" : "smooth" });
  }, [selected]);

  const stateAt = (i: number): Chapter["state"] => (i < inked ? "earned" : i === inked ? "current" : "locked");

  function onNodeKey(event: KeyboardEvent<SVGGElement>, index: number) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelected(index);
    }
  }

  const chapter = chapters[selected];
  const chapterState = stateAt(selected);
  const sealedBy = chapter.earnedReportId ? describeRace(chapter.earnedReportId) : null;

  return (
    <section className="tain" aria-labelledby={`${id}-title`}>
      <header className="tain__head">
        <h2 id={`${id}-title`}>The road of Cú Chulainn</h2>
        <p>
          Eight chapters of the Táin, each placed where its story happens. Earn one and the road
          inks itself to that place. {earnedCount} of 8 sealed.
        </p>
      </header>

      <div className="tain__layout">
        <div className="tain__sheet">
          <div className="tain__scroll" ref={scrollRef}>
            <svg
              className="tain__map"
              viewBox="0 0 820 800"
              role="group"
              aria-label="Map of the Táin country with eight chapter locations"
            >
              <defs>
                <filter id={`${id}-rough`} x="-5%" y="-5%" width="110%" height="110%">
                  <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves={2} seed={11} result="t" />
                  <feDisplacementMap in="SourceGraphic" in2="t" scale="3.2" />
                </filter>
                <filter id={`${id}-paper`} x="0" y="0" width="100%" height="100%">
                  <feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves={4} seed={7} />
                  <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .9 -.4" />
                </filter>
                <radialGradient id={`${id}-vig`} cx="50%" cy="48%" r="70%">
                  <stop offset=".55" stopColor="#5a3c14" stopOpacity="0" />
                  <stop offset="1" stopColor="#5a3c14" stopOpacity=".42" />
                </radialGradient>
                <clipPath id={`${id}-inset`}>
                  <circle cx="742" cy="118" r="50" />
                </clipPath>
                {geometry.segments.map((d, i) => (
                  <mask key={d} id={`${id}-seg${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="820" height="800">
                    <path
                      ref={(el) => {
                        maskRefs.current[i] = el;
                      }}
                      className="tain-seg-mask"
                      d={d}
                    />
                  </mask>
                ))}
              </defs>

              <rect width="820" height="800" className="tain-sea" />
              <g filter={`url(#${id}-rough)`}>
                {[geometry.coast, geometry.kintyre].flatMap((d, shape) =>
                  HACHURES.map(([width, opacity]) => (
                    <path
                      key={`${shape}-${width}`}
                      d={d}
                      className={opacity ? "tain-hach" : "tain-hach tain-hach--gap"}
                      strokeWidth={width}
                      strokeOpacity={opacity || undefined}
                    />
                  )),
                )}
              </g>
              <path d={geometry.coast} className="tain-land" />
              <path d={geometry.kintyre} className="tain-land" />
              <path d={geometry.rathlin} className="tain-land" />
              <g filter={`url(#${id}-rough)`}>
                <path d={geometry.coast} className="tain-coast" />
                <path d={geometry.kintyre} className="tain-coast" />
                <path d={geometry.rathlin} className="tain-coast" />
              </g>
              <path d={geometry.neagh} className="tain-lake" filter={`url(#${id}-rough)`} />
              <text x="532" y="336" textAnchor="middle" className="tain-sealbl" fontSize="10.5">
                Loch nEachach
              </text>
              <g filter={`url(#${id}-rough)`}>
                {HILLS.map(([x, y]) => (
                  <path key={`${x}-${y}`} d={hill(x, y)} className="tain-hill" />
                ))}
              </g>
              <text x="300" y="372" className="tain-prov">ULAID</text>
              <text x="70" y="560" className="tain-prov">CONNACHTA</text>
              <text x="380" y="706" className="tain-prov">MIDE</text>
              <text x="640" y="198" className="tain-sealbl" transform="rotate(-38 640 198)">Sruth na Maoile</text>
              <text x="704" y="420" className="tain-sealbl" transform="rotate(-72 704 420)">An Mhuir Mheann</text>
              <text x="56" y="392" className="tain-sealbl" transform="rotate(20 56 392)">Cuan Dhún na nGall</text>
              <text x="694" y="716" className="tain-sealbl" textAnchor="middle">Muir Éireann</text>
              <path d={compassPath(742, 744)} className="tain-ink" opacity=".85" />
              <circle cx="742" cy="744" r="3" className="tain-parch" />
              <text x="742" y="707" textAnchor="middle" className="tain-sub">N</text>

              <circle cx="742" cy="118" r="56" className="tain-sea tain-inset-ring" />
              <circle cx="742" cy="118" r="50" className="tain-sea tain-inset-ring tain-inset-ring--inner" />
              <g clipPath={`url(#${id}-inset)`}>
                <path d={geometry.skye} className="tain-land tain-skye" filter={`url(#${id}-rough)`} />
              </g>
              <text x="742" y="190" textAnchor="middle" className="tain-sub" fontSize="11">
                inset · 300 km north
              </text>

              <rect x="18" y="700" width="292" height="84" className="tain-cart" />
              <rect x="23" y="705" width="282" height="74" className="tain-frame" />
              <text x="164" y="737" textAnchor="middle" className="tain-title">Táin Bó Cúailnge</text>
              <text x="164" y="758" textAnchor="middle" className="tain-sub">The road of Cú Chulainn, in eight chapters</text>
              <text x="164" y="773" textAnchor="middle" className="tain-sub" fontSize="10.5">
                Each one earned inks the next stretch
              </text>

              {geometry.segments.map((d, i) => (
                <g key={d}>
                  <path className={`tain-seg-pencil${i + 1 === inked ? " is-next" : ""}`} d={d} />
                  <path
                    className={`tain-seg-ink tain-seg-ink--${SEGMENT_STYLE[i]}`}
                    d={d}
                    mask={`url(#${id}-seg${i})`}
                    filter={`url(#${id}-rough)`}
                  />
                </g>
              ))}

              {chapters.map((item, i) => {
                const place = PLACES[i];
                const className = stateAt(i) === "locked" ? "tain-label is-locked" : "tain-label";
                if (place.call) {
                  const [lx, ly] = place.call;
                  return (
                    <g key={item.id} className={className}>
                      <path className="tain-leader" d={`M${place.x + 14} ${place.y}L${lx - 6} ${ly - 4}`} />
                      <text x={lx} y={ly} className="tain-name">{item.numeral} · {item.place}</text>
                      <text x={lx} y={ly + 13} className="tain-en">{item.placeEn}</text>
                    </g>
                  );
                }
                const [lx, ly, anchor] = place.label ?? [place.x, place.y + 30, "middle"];
                return (
                  <g key={item.id} className={className}>
                    <text x={lx} y={ly} textAnchor={anchor} className="tain-name">{item.numeral} · {item.place}</text>
                    <text x={lx} y={ly + 13} textAnchor={anchor} className="tain-en">{item.placeEn}</text>
                  </g>
                );
              })}

              {chapters.map((item, i) => {
                const place = PLACES[i];
                const state = stateAt(i);
                return (
                  <g
                    key={item.id}
                    className={`tain-node is-${state}${i === selected ? " is-selected" : ""}`}
                    transform={`translate(${place.x} ${place.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Chapter ${item.numeral}, ${item.place}, ${state === "earned" ? "sealed" : state === "current" ? "next to earn" : "locked"}`}
                    aria-pressed={i === selected}
                    onClick={() => setSelected(i)}
                    onKeyDown={(event) => onNodeKey(event, i)}
                  >
                    <circle className="tain-hit" r="20" />
                    <circle className="tain-pulse" r="14" />
                    <circle className="tain-sel" r="20" />
                    <g
                      className="tain-seal"
                      ref={(el) => {
                        stampRefs.current[i] = el;
                      }}
                    >
                      <path className="tain-seal-shape" d={geometry.seal} />
                      <path className="tain-seal-inner" d={geometry.sealInner} />
                      <text
                        className="tain-seal-num"
                        y={item.numeral.length > 2 ? 3.4 : 4}
                        fontSize={item.numeral.length > 2 ? 9 : 11}
                      >
                        {item.numeral}
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle ref={blotRef} className="tain-blot" r="0" />
              <g pointerEvents="none">
                <rect width="820" height="800" filter={`url(#${id}-paper)`} style={{ mixBlendMode: "multiply" }} />
                <rect width="820" height="800" fill={`url(#${id}-vig)`} />
              </g>
            </svg>
          </div>
        </div>

        <aside className="tain__side">
          <article className="tain-chapter" aria-live="polite">
            <div className="tain-chapter__top">
              <span className="tain-chapter__num" aria-hidden="true">{chapter.numeral}</span>
              <div>
                <h3>{chapter.title}</h3>
                <p className="tain-chapter__place">
                  {chapter.place} · {chapter.placeEn}
                </p>
              </div>
            </div>
            <p className="tain-chapter__story">{chapter.story}</p>
            <div className="tain-chapter__rule">
              <span>What to do</span>
              <p>{chapter.rule}</p>
            </div>
            <div className="tain-chapter__status">
              {chapterState === "earned" ? (
                <>
                  <span className="tain-chip tain-chip--earned">Sealed</span>
                  <p>
                    {chapter.earnedAt ? longDate(chapter.earnedAt) : ""}
                    {sealedBy ? ` · ${sealedBy}` : ""}
                  </p>
                  {chapter.earnedReportId ? (
                    <button
                      className="btn btn--secondary btn--sm"
                      type="button"
                      onClick={() => onOpenReport(chapter.earnedReportId!)}
                    >
                      Open the race that sealed it
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <span className={`tain-chip${chapterState === "current" ? " tain-chip--current" : ""}`}>
                    {chapterState === "current" ? "Next to earn" : "Locked"}
                  </span>
                  {chapter.progress?.total ? (
                    <div className="tain-pips" aria-label={`${chapter.progress.done ?? 0} of ${chapter.progress.total}`}>
                      {Array.from({ length: chapter.progress.total }, (_, k) => (
                        <i key={k} className={k < (chapter.progress?.done ?? 0) ? "on" : ""} />
                      ))}
                    </div>
                  ) : null}
                  <p>
                    {chapterState === "locked" && selected > 0
                      ? `Opens after chapter ${chapters[selected - 1].numeral}. `
                      : ""}
                    {chapter.progress?.note ?? ""}
                  </p>
                  {chapter.progress?.checklist ? (
                    <table className="tain-checklist">
                      <caption className="sr-only">Target time for each station against your best attempt</caption>
                      <thead>
                        <tr>
                          <th scope="col">Station</th>
                          <th scope="col">Target</th>
                          <th scope="col">You</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chapter.progress.checklist.map((item) => (
                          <tr key={item.label} className={item.met ? "is-met" : "is-open"}>
                            <th scope="row">{item.label}</th>
                            <td>{item.target}</td>
                            <td>
                              {item.current ?? "Not entered"}
                              <span className="tain-checklist__mark">
                                {item.met ? "Beaten" : item.current ? `+${gapLabel(item)}` : ""}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : null}
                </>
              )}
            </div>
          </article>

          <ol className="tain-list">
            {chapters.map((item, i) => {
              const state = stateAt(i);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="tain-list__row"
                    aria-current={i === selected}
                    onClick={() => setSelected(i)}
                  >
                    <span className="tain-list__n">{item.numeral}</span>
                    <span className="tain-list__t">
                      {item.title}
                      <small>{item.place}</small>
                    </span>
                    <span
                      className={`tain-chip${state === "earned" ? " tain-chip--earned" : state === "current" ? " tain-chip--current" : ""}`}
                    >
                      {state === "earned" ? "Sealed" : state === "current" ? "Next" : "Locked"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Static map art for share posters. Exported images don't pick up stylesheet
// fills on SVG, so every colour here is written on the shape itself.

const INK = {
  parch: "#ead9b5",
  land: "#f2e6c8",
  iron: "#2b1d10",
  sepia: "#6b4a2a",
  verdigris: "#2f6b55",
  pencil: "#7b7468",
  ochre: "#9c3b22",
};
const UNCIAL = "Uncial Antiqua, IM Fell English, Georgia, serif";
const FELL = "IM Fell English, Georgia, serif";

type TainPosterArtProps = {
  /** Chapters sealed, in order. */
  earnedCount: number;
  /** The chapter the poster is about; the crop centres on it. */
  focusIndex: number;
  /** Crop width / height. */
  aspect: number;
};

export function TainPosterArt({ earnedCount, focusIndex, aspect }: TainPosterArtProps) {
  const rawId = useId();
  const id = `tainposter${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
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

  const width = 460;
  const height = Math.round(width / aspect);
  const focus = PLACES[Math.max(0, Math.min(PLACES.length - 1, focusIndex))];
  const x = Math.round(Math.max(0, Math.min(820 - width, focus.x - width / 2)));
  const y = Math.round(Math.max(0, Math.min(800 - height, focus.y - height / 2)));

  return (
    <svg viewBox={`${x} ${y} ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id={`${id}-rough`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves={2} seed={11} result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="3.2" />
        </filter>
        <filter id={`${id}-paper`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".03 .045" numOctaves={4} seed={7} />
          <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .7 -.32" />
        </filter>
        <radialGradient id={`${id}-vig`} cx="50%" cy="50%" r="70%">
          <stop offset=".5" stopColor="#5a3c14" stopOpacity="0" />
          <stop offset="1" stopColor="#5a3c14" stopOpacity=".5" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="820" height="800" fill={INK.parch} />
      <g filter={`url(#${id}-rough)`}>
        {HACHURES.map(([w, opacity]) => (
          <path
            key={w}
            d={geometry.coast}
            fill="none"
            stroke={opacity ? INK.sepia : INK.parch}
            strokeOpacity={opacity || undefined}
            strokeWidth={w}
          />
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
      <text x="300" y="372" fontFamily={UNCIAL} fontSize="25" letterSpacing="12" fill={INK.sepia} opacity=".5">ULAID</text>
      <text x="694" y="716" textAnchor="middle" fontFamily={FELL} fontStyle="italic" fontSize="13" fill={INK.sepia}>Muir Éireann</text>

      {geometry.segments.map((d, i) => {
        const inked = i + 1 < earnedCount;
        const style = SEGMENT_STYLE[i];
        return inked ? (
          <path
            key={d}
            d={d}
            fill="none"
            stroke={style === "host" ? INK.ochre : INK.iron}
            strokeWidth={style === "host" ? 3 : style === "sea" ? 2.3 : 2.7}
            strokeDasharray={style === "sea" ? "8 6" : undefined}
            strokeLinecap="round"
            filter={`url(#${id}-rough)`}
          />
        ) : (
          <path
            key={d}
            d={d}
            fill="none"
            stroke={INK.pencil}
            strokeWidth={i + 1 === earnedCount ? 1.6 : 1.3}
            strokeDasharray={i + 1 === earnedCount ? "6 4" : "2 5"}
            strokeLinecap="round"
            opacity={i + 1 === earnedCount ? 1 : 0.65}
          />
        );
      })}

      {PLACES.map((place, i) => {
        const earned = i < earnedCount;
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
            <text x={label[0]} y={label[1]} textAnchor={anchor} fontFamily={UNCIAL} fontSize="12.5" fill={earned ? INK.iron : INK.pencil}>
              {CHAPTER_NUMERALS[i]} · {CHAPTER_PLACES[i]}
            </text>
          </g>
        ) : null;
      })}

      {PLACES.map((place, i) => {
        const earned = i < earnedCount;
        const fresh = i === focusIndex;
        return (
          <g key={`seal-${i}`} transform={`translate(${place.x} ${place.y})`}>
            {fresh ? (
              <>
                <circle r="21" fill="none" stroke={INK.verdigris} strokeWidth={1.4} />
                <circle r="28" fill="none" stroke={INK.verdigris} strokeWidth={1.4} opacity=".4" />
              </>
            ) : null}
            <path
              d={geometry.seal}
              fill={earned ? INK.verdigris : INK.land}
              stroke={earned ? "#1c4536" : i === earnedCount ? INK.iron : INK.pencil}
              strokeWidth={i === earnedCount ? 1.8 : 1.4}
              strokeDasharray={earned || i === earnedCount ? undefined : "3 2.4"}
            />
            {earned ? <path d={geometry.sealInner} fill="none" stroke="rgba(242,230,200,.55)" strokeWidth={0.8} /> : null}
            <text
              y={CHAPTER_NUMERALS[i].length > 2 ? 3.4 : 4}
              textAnchor="middle"
              fontFamily={FELL}
              fontSize={CHAPTER_NUMERALS[i].length > 2 ? 9 : 11}
              fill={earned ? INK.land : i === earnedCount ? INK.iron : INK.pencil}
            >
              {CHAPTER_NUMERALS[i]}
            </text>
          </g>
        );
      })}

      <rect x="0" y="0" width="820" height="800" filter={`url(#${id}-paper)`} />
      <rect x={x} y={y} width={width} height={height} fill={`url(#${id}-vig)`} />
    </svg>
  );
}

const CHAPTER_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const CHAPTER_PLACES = [
  "Dún Dealgan",
  "Emain Macha",
  "Sliab Cuilinn",
  "Dún Scáith",
  "Crúachan",
  "Cúailnge",
  "Áth Fhirdiad",
  "Cloch an Fhir Mhóir",
];
