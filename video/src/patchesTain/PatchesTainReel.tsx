import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PatchArt } from "@/components/PatchArt";
import { LIME, MUTED, PAPER, ShieldMark } from "../brandMark";
import { RevealBookend } from "../RevealBookend";
import { ArtStyles, clampOpts, Headline, LimeGlow, PatchPanelBoard, useIsTall, useSceneFade } from "./kit";
import { chapters, fonts, heroPatch, parchment, sampleMilestone, samplePatches } from "./samples";
import { type Camera, TainTrailMap } from "./TainTrailMap";

// "New in Ocht: Patches + the Táin" reel. Same bookends and dark/lime language
// as the sneak-peek reels, but the patches and the map are drawn live from the
// app's own artwork rather than screenshots. Renders at 9:16 and 1:1.

const SCENES = [
  { id: "intro", frames: 45 },
  { id: "hero", frames: 120 },
  { id: "panel", frames: 195 },
  { id: "tain", frames: 255 },
  { id: "chapter", frames: 135 },
  { id: "outro", frames: 90 },
] as const;

export const PATCHES_TAIN_REEL_FRAMES = SCENES.reduce((total, scene) => total + scene.frames, 0);

function HeroScene() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tall = useIsTall();
  const fade = useSceneFade();
  const size = Math.min(width, height) * (tall ? 0.72 : 0.5);
  const drop = spring({ frame: frame - 6, fps, config: { damping: 10, mass: 0.8, stiffness: 120 } });
  const float = Math.sin(frame / 18) * 6;
  const rotate = interpolate(drop, [0, 1], [-18, -4]) + Math.sin(frame / 30) * 1.2;

  return (
    <AbsoluteFill style={{ background: PAPER, opacity: fade, alignItems: "center", justifyContent: "center" }}>
      <LimeGlow size={size * 1.6} opacity={drop} />
      <div
        style={{
          width: size,
          height: size,
          marginTop: tall ? 120 : 150,
          transform: `translateY(${float}px) scale(${0.3 + 0.7 * drop}) rotate(${rotate}deg)`,
          opacity: Math.min(1, drop * 2),
          filter: "drop-shadow(0 30px 40px rgba(0,0,0,.6))",
        }}
      >
        <PatchArt patch={heroPatch} className="pt-art" />
      </div>
      <Headline
        eyebrow="New in Ocht · Patches"
        text="Every race. Stitched."
        delay={22}
        size={tall ? 104 : 84}
        style={{ position: "absolute", top: tall ? 250 : 70, left: 60, right: 60 }}
      />
      <div
        style={{
          position: "absolute",
          bottom: tall ? 360 : 60,
          fontFamily: fonts.mono,
          fontSize: 24,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: MUTED,
          opacity: interpolate(frame, [48, 60], [0, 1], clampOpts),
        }}
      >
        One patch for every official race
      </div>
    </AbsoluteFill>
  );
}

function PanelScene() {
  const tall = useIsTall();
  const { width } = useVideoConfig();
  const fade = useSceneFade();
  const cols = tall ? 2 : 4;
  const slot = tall ? 228 : 190;
  const gap = tall ? 22 : 16;

  return (
    <AbsoluteFill style={{ background: PAPER, opacity: fade, alignItems: "center", justifyContent: tall ? "flex-start" : "center" }}>
      <LimeGlow size={width * 1.1} opacity={0.6} />
      <Headline
        eyebrow="8 races · 1 panel"
        text="Fill your panel."
        size={tall ? 96 : 76}
        style={{ marginTop: tall ? 230 : 0, marginBottom: tall ? 30 : 26 }}
      />
      <PatchPanelBoard
        patches={samplePatches}
        milestone={sampleMilestone}
        cols={cols}
        slot={slot}
        gap={gap}
        landAt={(i) => 16 + i * 13}
        milestoneAt={132}
      />
    </AbsoluteFill>
  );
}

const lerpCam = (a: Camera, b: Camera, t: number): Camera => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  w: a.w + (b.w - a.w) * t,
  h: a.h + (b.h - a.h) * t,
});

export function cameraAt(cx: number, cy: number, w: number, aspect: number): Camera {
  const h = w / aspect;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function TainScene() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tall = useIsTall();
  const fade = useSceneFade();
  const aspect = width / height;

  // Ink runs I → VIII; the camera starts tight on Louth, pulls out for the
  // voyage to Skye and Medb's march from Connacht, then settles back in.
  const ink = interpolate(frame, [20, 215], [0, 8], clampOpts);
  const keys: [number, Camera][] = [
    [0, cameraAt(545, 520, tall ? 460 : 480, aspect)],
    [70, cameraAt(520, 480, tall ? 540 : 560, aspect)],
    [105, cameraAt(450, 400, 860, aspect)],
    [165, cameraAt(440, 410, 860, aspect)],
    [225, cameraAt(570, 570, tall ? 500 : 500, aspect)],
    [255, cameraAt(570, 570, tall ? 480 : 480, aspect)],
  ];
  let camera = keys[keys.length - 1][1];
  for (let k = 0; k < keys.length - 1; k++) {
    const [f0, c0] = keys[k];
    const [f1, c1] = keys[k + 1];
    if (frame <= f1) {
      const t = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, (frame - f0) / (f1 - f0))));
      camera = lerpCam(c0, c1, t);
      break;
    }
  }
  const current = Math.min(7, Math.max(0, Math.ceil(ink) - 1));
  const chapter = chapters[current];

  return (
    <AbsoluteFill style={{ background: parchment.parch, opacity: fade }}>
      <TainTrailMap ink={ink} camera={camera} width={width} height={height} />
      <AbsoluteFill
        style={{
          background: `linear-gradient(to bottom, ${PAPER}f0 0%, ${PAPER}c0 ${tall ? 26 : 22}%, ${PAPER}00 ${tall ? 40 : 38}%, ${PAPER}00 ${tall ? 66 : 72}%, ${PAPER}e6 100%)`,
        }}
      />
      <Headline
        eyebrow="New in Ocht · The Táin"
        text="Walk the Táin."
        sub="8 chapters of Cú Chulainn's story"
        size={tall ? 104 : 80}
        delay={6}
        style={{ position: "absolute", top: tall ? 230 : 56, left: 60, right: 60 }}
      />
      {ink > 0.05 ? (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: tall ? 330 : 56, display: "flex", justifyContent: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 22,
              padding: "18px 34px 18px 18px",
              borderRadius: 999,
              background: "rgba(8,16,13,.88)",
              boxShadow: `inset 0 0 0 2px ${LIME}55`,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                background: parchment.verdigris,
                color: parchment.land,
                fontFamily: fonts.fell,
                fontStyle: "normal",
                fontSize: chapter.numeral.length > 2 ? 22 : 28,
              }}
            >
              {chapter.numeral}
            </div>
            <div>
              <div style={{ fontFamily: fonts.mono, fontSize: 20, letterSpacing: "0.16em", textTransform: "uppercase", color: LIME }}>
                {chapter.place}
              </div>
              <div style={{ fontFamily: fonts.uncial, fontSize: 36, color: "#f4f7ef", marginTop: 4 }}>{chapter.title}</div>
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

function ChapterScene() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tall = useIsTall();
  const fade = useSceneFade();
  const aspect = width / height;
  const ink = interpolate(frame, [18, 38], [2, 3], clampOpts);
  const zoom = interpolate(frame, [0, 135], [tall ? 480 : 520, tall ? 430 : 460], clampOpts);
  const camera = cameraAt(560, tall ? 610 : 560, zoom, aspect);
  const card = spring({ frame: frame - 34, fps, config: { damping: 14, mass: 0.8 } });
  const check = interpolate(frame, [66, 76], [0, 1], clampOpts);

  return (
    <AbsoluteFill style={{ background: parchment.parch, opacity: fade }}>
      <TainTrailMap ink={ink} camera={camera} focusIndex={2} width={width} height={height} />
      <AbsoluteFill
        style={{
          background: `linear-gradient(to bottom, ${PAPER}e6 0%, ${PAPER}00 ${tall ? 34 : 30}%, ${PAPER}00 55%, ${PAPER}f0 100%)`,
        }}
      />
      <Headline
        eyebrow="Earned on race day"
        text="Race it. Seal it."
        size={tall ? 96 : 76}
        style={{ position: "absolute", top: tall ? 230 : 56, left: 60, right: 60 }}
      />
      <div
        style={{
          position: "absolute",
          left: tall ? 70 : 150,
          right: tall ? 70 : 150,
          bottom: tall ? 330 : 50,
          padding: "34px 40px 36px",
          borderRadius: 26,
          background: "#0e1914",
          borderTop: `6px solid ${LIME}`,
          boxShadow: "0 30px 80px rgba(0,0,0,.55)",
          opacity: card,
          transform: `translateY(${(1 - card) * 80}px)`,
        }}
      >
        <div style={{ fontFamily: fonts.mono, fontSize: 22, letterSpacing: "0.18em", textTransform: "uppercase", color: LIME }}>
          Chapter III · Sliab Cuilinn
        </div>
        <div style={{ fontFamily: fonts.uncial, fontSize: tall ? 58 : 50, color: "#f4f7ef", marginTop: 10 }}>The hound of Culann</div>
        <div
          style={{
            marginTop: 22,
            display: "flex",
            alignItems: "center",
            gap: 18,
            fontFamily: fonts.display,
            fontWeight: 700,
            fontSize: 34,
            color: MUTED,
            textTransform: "uppercase",
            letterSpacing: "0.02em",
          }}
        >
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              background: check > 0 ? LIME : "transparent",
              boxShadow: `inset 0 0 0 3px ${LIME}`,
              color: PAPER,
              fontSize: 30,
              transform: `scale(${1 + 0.25 * Math.sin(check * Math.PI)})`,
            }}
          >
            {check > 0 ? "✓" : ""}
          </span>
          <span>Set a PB in an official race</span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function OutroScene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tall = useIsTall();
  const fadeIn = interpolate(frame, [0, 10], [0, 1], clampOpts);
  const mark = spring({ frame: frame - 4, fps, config: { damping: 12 } });
  const line = (offset: number) => interpolate(frame, [offset, offset + 12], [0, 1], clampOpts);

  return (
    <AbsoluteFill style={{ background: PAPER, opacity: fadeIn, alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <LimeGlow size={760} opacity={mark} />
      <ShieldMark size={tall ? 150 : 120} displayFontFamily={fonts.display} scale={0.8 + 0.2 * mark} opacity={mark} />
      <div
        style={{
          marginTop: 40,
          fontFamily: fonts.display,
          fontWeight: 900,
          fontSize: tall ? 92 : 78,
          lineHeight: 1,
          textTransform: "uppercase",
          color: "#f4f7ef",
          textAlign: "center",
          opacity: line(14),
        }}
      >
        Patches <span style={{ color: LIME }}>+</span> the Táin
      </div>
      <div
        style={{
          marginTop: 18,
          fontFamily: fonts.mono,
          fontSize: 26,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: MUTED,
          opacity: line(24),
        }}
      >
        Live now · ocht.app
      </div>
    </AbsoluteFill>
  );
}

const SCENE_COMPONENTS: Record<(typeof SCENES)[number]["id"], () => React.ReactNode> = {
  intro: () => <RevealBookend mode="intro" />,
  hero: HeroScene,
  panel: PanelScene,
  tain: TainScene,
  chapter: ChapterScene,
  outro: OutroScene,
};

export function PatchesTainReel() {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <ArtStyles />
      {SCENES.map((scene) => {
        const start = from;
        from += scene.frames;
        const Scene = SCENE_COMPONENTS[scene.id];
        return (
          <Sequence key={scene.id} from={start} durationInFrames={scene.frames}>
            <Scene />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
