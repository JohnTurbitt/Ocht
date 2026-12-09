import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { PatchArt } from "@/components/PatchArt";
import { LIME, MUTED, PAPER, ShieldMark } from "../brandMark";
import { ArtStyles, Headline, LimeGlow, PatchPanelBoard } from "./kit";
import { cameraAt } from "./PatchesTainReel";
import { chapters, fonts, heroPatch, parchment, sampleMilestone, samplePatches } from "./samples";
import { TainTrailMap } from "./TainTrailMap";

// Five-slide 4:5 carousel, one slide per frame: `remotion still --frame=N`.
// Everything is static, so slides render fully formed (no entrance motion).

export const CAROUSEL_SLIDES = 5;

const PAD = 80;

function SlideNumber({ n }: { n: number }) {
  return (
    <div
      style={{
        position: "absolute",
        right: PAD,
        bottom: 60,
        fontFamily: fonts.mono,
        fontSize: 22,
        letterSpacing: "0.18em",
        color: MUTED,
      }}
    >
      {String(n).padStart(2, "0")} / {String(CAROUSEL_SLIDES).padStart(2, "0")}
    </div>
  );
}

function Wordmark() {
  return (
    <div style={{ position: "absolute", left: PAD, bottom: 52, display: "flex", alignItems: "center", gap: 14 }}>
      <ShieldMark size={34} displayFontFamily={fonts.display} />
      <span style={{ fontFamily: fonts.display, fontWeight: 900, fontSize: 38, color: "#f4f7ef" }}>
        ocht<span style={{ color: LIME }}>.</span>
      </span>
    </div>
  );
}

function Cover() {
  return (
    <AbsoluteFill style={{ background: PAPER, alignItems: "center" }}>
      <LimeGlow size={1100} style={{ top: 330 }} />
      <Headline eyebrow="New in Ocht" text="Patches & the Táin." size={120} delay={-30} style={{ marginTop: 120 }} />
      <div style={{ position: "relative", marginTop: 90, width: 880, height: 640 }}>
        <div style={{ position: "absolute", left: -10, top: 150, width: 370, height: 370, transform: "rotate(-11deg)", filter: "drop-shadow(0 24px 30px rgba(0,0,0,.6))" }}>
          <PatchArt patch={samplePatches[6]} className="pt-art" />
        </div>
        <div style={{ position: "absolute", right: -20, top: 180, width: 360, height: 360, transform: "rotate(9deg)", filter: "drop-shadow(0 24px 30px rgba(0,0,0,.6))" }}>
          <PatchArt patch={samplePatches[2]} className="pt-art" />
        </div>
        <div style={{ position: "absolute", left: 180, top: 30, width: 520, height: 520, transform: "rotate(-3deg)", filter: "drop-shadow(0 34px 40px rgba(0,0,0,.7))" }}>
          <PatchArt patch={heroPatch} className="pt-art" />
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 1020,
          fontFamily: fonts.mono,
          fontSize: 26,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: MUTED,
        }}
      >
        Your races, stitched and storied →
      </div>
      <Wordmark />
      <SlideNumber n={1} />
    </AbsoluteFill>
  );
}

const SHAPES = [
  ["Octagon", "HYROX"],
  ["Shield", "Team"],
  ["Roundel", "TRYKA 800"],
  ["Oblong", "TRYKA 500"],
];

function PanelSlide() {
  return (
    <AbsoluteFill style={{ background: PAPER, alignItems: "center" }}>
      <LimeGlow size={1000} opacity={0.6} style={{ top: 300 }} />
      <Headline
        eyebrow="Patches"
        text="One patch per official race."
        size={84}
        delay={-30}
        style={{ marginTop: 100, marginBottom: 46, padding: `0 ${PAD}px` }}
      />
      <PatchPanelBoard patches={samplePatches} milestone={sampleMilestone} cols={4} slot={196} gap={18} />
      <div style={{ display: "flex", gap: 34, marginTop: 44 }}>
        {SHAPES.map(([shape, format]) => (
          <div key={shape} style={{ textAlign: "center" }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 30, color: "#f4f7ef", textTransform: "uppercase" }}>{shape}</div>
            <div style={{ fontFamily: fonts.mono, fontSize: 19, letterSpacing: "0.14em", textTransform: "uppercase", color: LIME, marginTop: 4 }}>{format}</div>
          </div>
        ))}
      </div>
      <Wordmark />
      <SlideNumber n={2} />
    </AbsoluteFill>
  );
}

function MapSlide() {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: parchment.parch }}>
      <TainTrailMap ink={4.6} camera={cameraAt(445, 320, 880, width / height)} width={width} height={height} />
      <AbsoluteFill
        style={{ background: `linear-gradient(to bottom, ${PAPER}f5 0%, ${PAPER}d0 22%, ${PAPER}00 36%, ${PAPER}00 82%, ${PAPER}e6 100%)` }}
      />
      <Headline
        eyebrow="The Táin"
        text="Walk the road of Cú Chulainn."
        sub="8 chapters, placed where they happened"
        size={80}
        delay={-30}
        style={{ position: "absolute", top: 80, left: PAD, right: PAD }}
      />
      <Wordmark />
      <SlideNumber n={3} />
    </AbsoluteFill>
  );
}

function ChapterListSlide() {
  const earned = 3;
  return (
    <AbsoluteFill style={{ background: PAPER, padding: `84px ${PAD}px` }}>
      <Headline eyebrow="Earned on race day" text="Every chapter has a challenge." size={72} align="left" delay={-30} />
      <div style={{ marginTop: 38, display: "flex", flexDirection: "column", gap: 10 }}>
        {chapters.map((chapter, i) => {
          const state = i < earned ? "earned" : i === earned ? "current" : "locked";
          return (
            <div
              key={chapter.numeral}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                padding: "12px 22px",
                borderRadius: 18,
                background: state === "current" ? "#14241d" : "transparent",
                boxShadow: state === "current" ? `inset 0 0 0 2px ${LIME}` : "inset 0 0 0 1px #284237",
                opacity: state === "locked" ? 0.55 : 1,
              }}
            >
              <div
                style={{
                  flex: "0 0 auto",
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  fontFamily: fonts.fell,
                  fontStyle: "normal",
                  fontSize: chapter.numeral.length > 2 ? 20 : 25,
                  background: state === "earned" ? parchment.verdigris : "transparent",
                  color: state === "earned" ? parchment.land : state === "current" ? LIME : MUTED,
                  boxShadow: state === "earned" ? "none" : `inset 0 0 0 2px ${state === "current" ? LIME : "#4a5e54"}`,
                }}
              >
                {chapter.numeral}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: fonts.uncial, fontSize: 29, color: "#f4f7ef" }}>{chapter.title}</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, letterSpacing: "0.06em", color: MUTED, marginTop: 2 }}>{chapter.rule}</div>
              </div>
              <div
                style={{
                  fontFamily: fonts.mono,
                  fontSize: 17,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: state === "earned" ? LIME : state === "current" ? "#f4f7ef" : MUTED,
                }}
              >
                {state === "earned" ? "Sealed" : state === "current" ? "Next" : ""}
              </div>
            </div>
          );
        })}
      </div>
      <Wordmark />
      <SlideNumber n={4} />
    </AbsoluteFill>
  );
}

function CtaSlide() {
  return (
    <AbsoluteFill style={{ background: PAPER, alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <LimeGlow size={900} />
      <ShieldMark size={150} displayFontFamily={fonts.display} />
      <div
        style={{
          marginTop: 50,
          fontFamily: fonts.display,
          fontWeight: 900,
          fontSize: 104,
          lineHeight: 1,
          textTransform: "uppercase",
          color: "#f4f7ef",
          textAlign: "center",
        }}
      >
        Log a race.
        <br />
        Stitch a patch.
        <br />
        <span style={{ color: LIME }}>Start the Táin.</span>
      </div>
      <div style={{ marginTop: 44, fontFamily: fonts.mono, fontSize: 28, letterSpacing: "0.18em", textTransform: "uppercase", color: MUTED }}>
        Live now · ocht.app
      </div>
      <SlideNumber n={5} />
    </AbsoluteFill>
  );
}

const SLIDES = [Cover, PanelSlide, MapSlide, ChapterListSlide, CtaSlide];

export function PatchesTainCarousel() {
  const frame = useCurrentFrame();
  const Slide = SLIDES[Math.min(SLIDES.length - 1, frame)];
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <ArtStyles />
      <Slide />
    </AbsoluteFill>
  );
}
