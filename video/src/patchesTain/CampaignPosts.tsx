import type { ReactNode } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { PatchArt } from "@/components/PatchArt";
import { stations } from "@/lib/analysis";
import { LIME } from "../brandMark";
import { ArtStyles } from "./kit";
import { cameraAt } from "./PatchesTainReel";
import { fonts, samplePatches } from "./samples";
import { TainTrailMap } from "./TainTrailMap";

// Single-image campaign posts (campaigns/hyrox-awareness, batch 4), matching
// the text-card treatment of posts 09/16: lime top bar, mono eyebrow,
// condensed sentence-case headline, Inter body, lime sign-off, ocht.app.
// One post per frame: `remotion still --frame=N`.

const inter = loadInter("normal", { weights: ["400"] });

const BG = "#0c1510";
const HEAD = "#eaf3ea";
const BODY = "#b9c6bb";
const EYEBROW = "#b9c6bb";
const FOOT = "#5d6b61";
const PAD = 96;

function Card({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: BG }}>
      <ArtStyles />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 6, background: LIME }} />
      <div
        style={{
          position: "absolute",
          top: 104,
          left: PAD,
          fontFamily: fonts.mono,
          fontSize: 30,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: EYEBROW,
        }}
      >
        {eyebrow}
      </div>
      {children}
      <div style={{ position: "absolute", bottom: 108, left: PAD, fontFamily: fonts.mono, fontSize: 28, letterSpacing: "0.1em", color: FOOT }}>
        ocht.app
      </div>
    </AbsoluteFill>
  );
}

const headline = (size: number) => ({
  fontFamily: fonts.display,
  fontWeight: 700,
  fontSize: size,
  lineHeight: 1,
  letterSpacing: "-0.01em",
  color: HEAD,
});
const body = { fontFamily: inter.fontFamily, fontSize: 38, lineHeight: 1.4, color: BODY };
const signoff = { fontFamily: fonts.display, fontWeight: 700, fontSize: 52, color: LIME };

/** Post 20: glossary card, same layout as post 09 ("roxzone tax"). */
function GlossaryTain() {
  return (
    <Card eyebrow="Ocht — Glossary">
      <div style={{ position: "absolute", top: 330, left: PAD, right: PAD }}>
        <div style={headline(120)}>the Táin</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 44, color: LIME, marginTop: 40 }}>(n.)</div>
        <div style={{ width: 320, height: 4, background: LIME, marginTop: 40 }} />
        <div style={{ ...body, marginTop: 52 }}>
          eight chapters of Cú Chulainn&rsquo;s story, each set where it happened and each sealed by something you do
          in a real race: a first official finish, a PB, even pacing, a full panel of patches.
        </div>
        <div style={{ ...signoff, marginTop: 70 }}>Your races, written into the story.</div>
      </div>
    </Card>
  );
}

/** Post 21: community prompt, panel count in the comments. */
function PanelPrompt() {
  const filled = samplePatches.slice(0, 3);
  return (
    <Card eyebrow="Ocht — Patches">
      <div style={{ position: "absolute", top: 230, left: PAD, right: PAD }}>
        <div style={headline(112)}>How full is your panel?</div>
        <div style={{ ...body, marginTop: 44 }}>
          Every official race you log in Ocht stitches a patch. Eight fill a panel. Drop your count in the comments,
          and the race you want stitched next.
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 760,
          left: PAD,
          right: PAD,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 20,
        }}
      >
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} style={{ height: 190, display: "grid", placeItems: "center", position: "relative" }}>
            {filled[i] ? (
              <div style={{ width: 176, height: 176, filter: "drop-shadow(0 10px 14px rgba(0,0,0,.55))" }}>
                <PatchArt patch={filled[i]} className="pt-art" />
              </div>
            ) : (
              <div style={{ position: "absolute", inset: 12, borderRadius: 18, border: "3px dashed rgba(200,255,46,.25)" }} />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Post 22: chapter spotlight, Chapter VI's even-pacing rule as a training point. */
function ChapterSpotlight() {
  return (
    <Card eyebrow="Ocht — The Táin · Chapter VI">
      <div style={{ position: "absolute", top: 230, left: PAD, right: PAD }}>
        <div style={headline(112)}>Holding the gap.</div>
        <div style={{ ...body, marginTop: 44 }}>
          Going out hot on run 1 is the easiest time to lose and the hardest to notice. Chapter VI only seals when
          every run lands within 5% of your first.
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 720,
          left: PAD,
          right: PAD,
          height: 340,
          borderRadius: 22,
          overflow: "hidden",
          boxShadow: `inset 0 0 0 2px ${LIME}55`,
        }}
      >
        <TainTrailMap ink={5.6} camera={cameraAt(585, 560, 440, 888 / 340)} focusIndex={5} width={888} height={340} />
      </div>
      <div style={{ ...signoff, position: "absolute", top: 1110, left: PAD, fontSize: 48 }}>Which chapter are you on?</div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Batch 5: feature + HYROX-fact posts. Every number is derived from the app's
// own code (lib/analysis.ts benchmarks, app/calculations/page.tsx), so the
// posts can't drift from what Ocht actually calculates.

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

/** Median (Starter benchmark) minus top 10% (Elite benchmark), per station. */
const stationGaps = stations
  .map((station) => ({ label: station.label, gap: station.benchmarkSec.starter - station.benchmarkSec.elite }))
  .sort((a, b) => b.gap - a.gap);
const totalGap = stationGaps.reduce((total, item) => total + item.gap, 0);
const wallBalls = stationGaps.find((item) => item.label === "Wall balls")!;

const SOURCE = "Ocht station benchmarks · public HYROX results 2025/26, Open Men (709,816 finishes, via RoxHype/RoxTimes)";

function SourceNote({ top }: { top: number }) {
  return (
    <div style={{ position: "absolute", top, left: PAD, right: PAD, fontFamily: fonts.mono, fontSize: 19, lineHeight: 1.5, letterSpacing: "0.04em", color: FOOT }}>
      {SOURCE}
    </div>
  );
}

/** Post 23: one big number. */
function WallBallStat() {
  return (
    <Card eyebrow="Ocht — By the numbers">
      <div style={{ position: "absolute", top: 230, left: PAD, right: PAD }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 900, fontSize: 300, lineHeight: 0.9, color: LIME, letterSpacing: "-0.02em" }}>
          {mmss(wallBalls.gap)}
        </div>
        <div style={{ ...headline(84), marginTop: 30 }}>The biggest station gap in HYROX.</div>
        <div style={{ ...body, marginTop: 40 }}>
          That&rsquo;s how much longer the typical finisher spends on wall balls than the top 10%. More than any other
          station, and it comes last, on the most tired legs of the day.
        </div>
        <div style={{ ...signoff, marginTop: 50, fontSize: 48 }}>The race is still open at station 8.</div>
      </div>
      <SourceNote top={1124} />
    </Card>
  );
}

/** Post 24: sorted bar chart of the median-vs-top-10% gap per station. */
function StationGapChart() {
  const max = stationGaps[0].gap;
  const trackWidth = 500;
  return (
    <Card eyebrow="Ocht — By the numbers">
      <div style={{ position: "absolute", top: 200, left: PAD, right: PAD }}>
        <div style={headline(88)}>Where the typical finisher loses time to the top 10%.</div>
        <div style={{ ...body, fontSize: 32, marginTop: 26 }}>
          Station by station, median vs top-10% finish. {mmss(totalGap)} in total, and the biggest gaps sit at burpees, lunges and wall balls.
        </div>
      </div>
      <div style={{ position: "absolute", top: 560, left: PAD, right: PAD, display: "flex", flexDirection: "column", gap: 14 }}>
        {stationGaps.map((item) => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ flex: "0 0 270px", whiteSpace: "nowrap", fontFamily: fonts.display, fontWeight: 700, fontSize: 32, color: HEAD, textAlign: "right" }}>
              {item.label}
            </div>
            <div style={{ flex: "0 0 auto", width: (item.gap / max) * trackWidth, height: 46, background: LIME, borderRadius: "0 4px 4px 0" }} />
            <div style={{ fontFamily: fonts.mono, fontSize: 28, color: HEAD }}>+{mmss(item.gap)}</div>
          </div>
        ))}
      </div>
      <SourceNote top={1080} />
    </Card>
  );
}

/** Post 25: fixed formulas, not AI judgement (app/calculations/page.tsx). */
function FixedFormulas() {
  return (
    <Card eyebrow="Ocht — How it works">
      <div style={{ position: "absolute", top: 300, left: PAD, right: PAD }}>
        <div style={headline(120)}>Same splits. Same report.</div>
        <div style={{ ...body, marginTop: 56 }}>
          Ocht runs on fixed formulas, not AI-generated judgement. Put the same race in twice and you get the same
          answer, so you can check it, compare it with your last race and explain it to your coach.
        </div>
        <div style={{ ...signoff, marginTop: 70 }}>Every formula is published: ocht.app/calculations</div>
      </div>
    </Card>
  );
}

const READINESS = [
  ["Run engine", "average run vs the benchmark pace"],
  ["Stations", "total station time vs the benchmarks"],
  ["Durability", "second-half run fade vs a typical 5%"],
  ["Pacing", "run-to-run variation vs a typical 3%"],
  ["Roxzone", "transition share vs a typical 8%"],
];

/** Post 26: what the readiness score means. */
function ReadinessExplained() {
  return (
    <Card eyebrow="Ocht — Readiness score">
      <div style={{ position: "absolute", top: 210, left: PAD, right: PAD }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 28 }}>
          <span style={{ fontFamily: fonts.display, fontWeight: 900, fontSize: 200, lineHeight: 0.9, color: LIME }}>70</span>
          <span style={headline(84)}>= on par.</span>
        </div>
        <div style={{ ...body, marginTop: 34 }}>
          Five areas, each scored out of 100 against the benchmark for your level. 70 is on par. Above it, that part of
          your race is a strength.
        </div>
      </div>
      <div style={{ position: "absolute", top: 690, left: PAD, right: PAD }}>
        {READINESS.map(([area, rule]) => (
          <div key={area} style={{ display: "flex", alignItems: "baseline", gap: 26, padding: "18px 0", borderTop: "1px solid #24362c" }}>
            <div style={{ width: 230, fontFamily: fonts.display, fontWeight: 700, fontSize: 38, color: HEAD }}>{area}</div>
            <div style={{ fontFamily: inter.fontFamily, fontSize: 28, color: BODY }}>{rule}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

const HYROX_FORMAT = [
  ["SkiErg", "1,000 m"],
  ["Sled push", "50 m"],
  ["Sled pull", "50 m"],
  ["Burpee broad jumps", "80 m"],
  ["Row", "1,000 m"],
  ["Farmers carry", "200 m"],
  ["Sandbag lunges", "100 m"],
  ["Wall balls", "100 reps"],
];

/** Post 27: the HYROX format, and what Ocht reads from it. */
function HyroxFormat() {
  return (
    <Card eyebrow="Ocht — The format">
      <div style={{ position: "absolute", top: 200, left: PAD, right: PAD }}>
        <div style={headline(110)}>8 × 1 km. 8 stations.</div>
        <div style={{ ...body, fontSize: 32, marginTop: 24 }}>Run 1 km, then a station. Eight times, always in this order.</div>
      </div>
      <div style={{ position: "absolute", top: 430, left: PAD, right: PAD }}>
        {HYROX_FORMAT.map(([station, amount], i) => (
          <div key={station} style={{ display: "flex", alignItems: "baseline", gap: 26, padding: "9px 0", borderTop: "1px solid #24362c" }}>
            <div style={{ width: 70, fontFamily: fonts.mono, fontSize: 28, color: LIME }}>{String(i + 1).padStart(2, "0")}</div>
            <div style={{ flex: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 36, color: HEAD }}>{station}</div>
            <div style={{ fontFamily: fonts.mono, fontSize: 28, color: BODY }}>{amount}</div>
          </div>
        ))}
      </div>
      <div style={{ ...signoff, position: "absolute", top: 1050, left: PAD, right: PAD, fontSize: 44, lineHeight: 1.1 }}>
        16 splits plus the roxzone. Ocht reads all of it.
      </div>
    </Card>
  );
}

/** Post 28: recoverable time is deliberately conservative. */
function RecoverableTime() {
  return (
    <Card eyebrow="Ocht — How it works">
      <div style={{ position: "absolute", top: 300, left: PAD, right: PAD }}>
        <div style={headline(120)}>Recoverable, not fantasy.</div>
        <div style={{ ...body, marginTop: 56 }}>
          Not every slow split is worth chasing. Ocht ranks each leak by its size, how much of it is realistically
          recoverable, and what it does to your finish time. The recoverable estimate is deliberately conservative.
        </div>
        <div style={{ ...signoff, marginTop: 70 }}>Your next useful target, not a best-case race.</div>
      </div>
    </Card>
  );
}

const POSTS = [
  GlossaryTain,
  PanelPrompt,
  ChapterSpotlight,
  WallBallStat,
  StationGapChart,
  FixedFormulas,
  ReadinessExplained,
  HyroxFormat,
  RecoverableTime,
];
export const CAMPAIGN_POST_COUNT = POSTS.length;

export function CampaignPosts() {
  const Post = POSTS[Math.min(POSTS.length - 1, useCurrentFrame())];
  return <Post />;
}
