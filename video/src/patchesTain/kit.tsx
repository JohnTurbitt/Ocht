import type { CSSProperties } from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PatchArt } from "@/components/PatchArt";
import type { Milestone, Patch } from "@/lib/patches";
import { LIME, MUTED, PAPER } from "../brandMark";
import { fonts } from "./samples";

export const clampOpts = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Scene-level fade so cuts between scenes dissolve instead of snapping. */
export function useSceneFade(fadeFrames = 10) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return interpolate(frame, [0, fadeFrames, durationInFrames - fadeFrames, durationInFrames], [0, 1, 1, 0], clampOpts);
}

/** True for 9:16 frames, where the Reels UI covers the top and bottom. */
export function useIsTall() {
  const { width, height } = useVideoConfig();
  return height / width > 1.4;
}

type HeadlineProps = {
  eyebrow: string;
  text: string;
  sub?: string;
  /** Frame the headline starts entering. */
  delay?: number;
  size?: number;
  align?: "center" | "left";
  style?: CSSProperties;
};

export function Headline({ eyebrow, text, sub, delay = 0, size = 96, align = "center", style }: HeadlineProps) {
  const frame = useCurrentFrame() - delay;
  const enter = (offset: number) => ({
    opacity: interpolate(frame, [offset, offset + 9], [0, 1], clampOpts),
    transform: `translateY(${interpolate(frame, [offset, offset + 12], [26, 0], { ...clampOpts, easing: Easing.out(Easing.cubic) })}px)`,
  });
  return (
    <div style={{ textAlign: align, ...style }}>
      <div
        style={{
          ...enter(0),
          fontFamily: fonts.mono,
          fontWeight: 500,
          fontSize: 26,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: LIME,
          marginBottom: 14,
        }}
      >
        {eyebrow}
      </div>
      <div
        style={{
          ...enter(4),
          fontFamily: fonts.display,
          fontWeight: 900,
          fontSize: size,
          lineHeight: 0.98,
          letterSpacing: "-0.01em",
          textTransform: "uppercase",
          color: "#f4f7ef",
          textShadow: `0 6px 30px ${PAPER}`,
        }}
      >
        {text}
      </div>
      {sub ? (
        <div
          style={{
            ...enter(9),
            marginTop: 18,
            fontFamily: fonts.mono,
            fontWeight: 400,
            fontSize: 24,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: MUTED,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
}

export function LimeGlow({ size, opacity = 1, style }: { size: number; opacity?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: "50%",
        background: `radial-gradient(circle, ${LIME}40 0%, ${LIME}00 68%)`,
        filter: "blur(40px)",
        opacity,
        ...style,
      }}
    />
  );
}

type BoardProps = {
  patches: Patch[];
  milestone?: Milestone;
  cols: number;
  slot: number;
  gap: number;
  /** Frame each patch lands, by index. */
  landAt?: (index: number) => number;
  milestoneAt?: number;
};

/**
 * A felt panel of patch slots, like the app's PatchBoard. Empty slots are a
 * dashed outline; each patch lands with a small overshoot, as if pressed on.
 */
export function PatchPanelBoard({ patches, milestone, cols, slot, gap, landAt = () => -100, milestoneAt = -100 }: BoardProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows = Math.ceil(patches.length / cols);
  const tilts = [-4, 3, -2, 5, -3, 2, -5, 3];

  const rockerIn = spring({ frame: frame - milestoneAt, fps, config: { damping: 11, mass: 0.7 } });

  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
      {milestone ? (
        <div
          style={{
            width: slot * 2.2,
            height: slot * 2.2 * (100 / 260),
            marginBottom: slot * 0.08,
            opacity: Math.min(1, rockerIn * 1.5),
            transform: `translateY(${(1 - rockerIn) * -60}px) scale(${0.7 + rockerIn * 0.3})`,
            filter: "drop-shadow(0 14px 18px rgba(0,0,0,.55))",
          }}
        >
          <PatchArt milestone={milestone} className="pt-art" />
        </div>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, ${slot}px)`,
          gridTemplateRows: `repeat(${rows}, ${slot}px)`,
          gap,
          padding: gap * 1.1,
          borderRadius: 28,
          background: "linear-gradient(160deg, #18271f 0%, #0d1612 100%)",
          boxShadow: "inset 0 0 0 2px #284237, 0 30px 80px rgba(0,0,0,.5)",
        }}
      >
        {patches.map((patch, i) => {
          const local = frame - landAt(i);
          const s = spring({ frame: local, fps, config: { damping: 12, mass: 0.6, stiffness: 140 } });
          const landed = local >= 0;
          return (
            <div key={patch.id} style={{ position: "relative", width: slot, height: slot, display: "grid", placeItems: "center" }}>
              <div
                style={{
                  position: "absolute",
                  inset: slot * 0.08,
                  borderRadius: 18,
                  border: "3px dashed rgba(200,255,46,.22)",
                  opacity: landed ? 1 - s : 1,
                }}
              />
              {landed ? (
                <div
                  style={{
                    width: slot * 0.92,
                    height: slot * 0.92,
                    display: "grid",
                    placeItems: "center",
                    opacity: Math.min(1, s * 2),
                    transform: `scale(${1.35 - 0.35 * s}) rotate(${tilts[i % tilts.length]}deg)`,
                    filter: `drop-shadow(0 ${4 + 14 * (1 - s)}px ${8 + 16 * (1 - s)}px rgba(0,0,0,.6))`,
                  }}
                >
                  <PatchArt patch={patch} className="pt-art" />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** PatchArt sizes from its container; drop once at the root of each composition. */
export function ArtStyles() {
  return <style>{`.pt-art{display:block;width:100%;height:100%;overflow:visible}`}</style>;
}
