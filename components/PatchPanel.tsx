"use client";

import { KeyboardEvent, PointerEvent, ReactNode, RefObject, useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/analysis";
import { fullPanelSize, type Milestone, type Patch, type PatchCollection } from "@/lib/patches";
import { persistPatchOffsets, readPatchOffsets, type PatchOffsets } from "@/lib/preferences";
import { raceDivisionLabels } from "@/lib/raceEvent";
import { PatchArt } from "./PatchArt";

// The velcro patch panel. Patches sit in home slots on a hook-and-loop panel;
// grab one and it peels up from the side you grabbed, follows on a spring, and
// sticks wherever it's dropped on the panel (or springs home if dropped off it).
// Positions are remembered per browser as offsets from each home slot.

const ROTATIONS = [-4, 3, -6, 5, -2, 6, -5, 2];

function longDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function patchTitle(patch: Patch) {
  return `${patch.event.series} ${patch.event.name}`;
}

type DraggableProps = {
  id: string;
  label: string;
  rotation: number;
  offset?: [number, number];
  selected: boolean;
  panelRef: RefObject<HTMLDivElement | null>;
  onSelect: (id: string) => void;
  onSettle: (id: string, offset: [number, number] | null) => void;
  resetKey: number;
  children: ReactNode;
};

type Physics = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  lift: number;
  vl: number;
  tl: number;
  gx: number;
  gy: number;
  press: number;
  down: { px: number; py: number; ox: number; oy: number } | null;
  moved: boolean;
};

const ARROW_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function DraggablePatch({
  id,
  label,
  rotation,
  offset,
  selected,
  panelRef,
  onSelect,
  onSettle,
  resetKey,
  children,
}: DraggableProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const reduceMotion = useRef(false);
  const physics = useRef<Physics>({
    x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lift: 0, vl: 0, tl: 0, gx: 0, gy: 0, press: 0, down: null, moved: false,
  });

  function render() {
    const p = physics.current;
    const rx = Math.max(-30, Math.min(30, p.gy * 17 * p.lift - p.vy * 1.1));
    const ry = Math.max(-30, Math.min(30, -p.gx * 17 * p.lift + p.vx * 1.1));
    if (moverRef.current) {
      moverRef.current.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0)`;
    }
    if (tiltRef.current) {
      tiltRef.current.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${(1 + 0.07 * p.lift - 0.035 * p.press).toFixed(4)})`;
    }
    if (shadowRef.current) {
      shadowRef.current.style.transform = `translate(${(p.lift * 7).toFixed(2)}px, ${(3 + p.lift * 22).toFixed(2)}px) rotate(${rotation}deg) scale(${(1 + p.lift * 0.05).toFixed(3)})`;
      shadowRef.current.style.opacity = (0.6 - p.lift * 0.22).toFixed(3);
    }
  }

  function step() {
    const p = physics.current;
    const k = p.down ? 0.34 : 0.15;
    const d = p.down ? 0.6 : 0.74;
    p.vx = (p.vx + (p.tx - p.x) * k) * d;
    p.vy = (p.vy + (p.ty - p.y) * k) * d;
    p.x += p.vx;
    p.y += p.vy;
    p.vl = (p.vl + (p.tl - p.lift) * 0.2) * 0.7;
    p.lift += p.vl;
    p.press *= 0.84;
    render();

    const settled =
      !p.down &&
      Math.abs(p.vx) + Math.abs(p.vy) < 0.04 &&
      Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) < 0.3 &&
      Math.abs(p.tl - p.lift) < 0.003 &&
      p.press < 0.01;
    frame.current = settled ? 0 : window.requestAnimationFrame(step);
  }

  function kick() {
    if (!frame.current) frame.current = window.requestAnimationFrame(step);
  }

  // Place at the saved offset on mount, and again whenever the panel resets.
  useEffect(() => {
    reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = panelRef.current?.clientWidth ?? 0;
    const p = physics.current;
    p.x = p.tx = offset ? offset[0] * width : 0;
    p.y = p.ty = offset ? offset[1] * width : 0;
    p.vx = 0;
    p.vy = 0;
    render();
    // Only re-place on reset; live drags own the position otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  function settle() {
    const p = physics.current;
    const panel = panelRef.current?.getBoundingClientRect();
    const slot = slotRef.current?.getBoundingClientRect();
    if (!panel || !slot) return;

    const homeX = slot.left + slot.width / 2;
    const homeY = slot.top + slot.height / 2;
    const cx = homeX + p.tx;
    const cy = homeY + p.ty;
    const inside = cx > panel.left && cx < panel.right && cy > panel.top && cy < panel.bottom;

    if (!inside) {
      p.tx = 0;
      p.ty = 0;
      onSettle(id, null);
      return;
    }

    // Keep most of the patch on the velcro.
    p.tx = Math.max(panel.left + slot.width * 0.4 - homeX, Math.min(panel.right - slot.width * 0.4 - homeX, p.tx));
    p.ty = Math.max(panel.top + slot.height * 0.4 - homeY, Math.min(panel.bottom - slot.height * 0.4 - homeY, p.ty));
    p.press = reduceMotion.current ? 0 : 1;
    const width = panel.width || 1;
    onSettle(id, Math.abs(p.tx) + Math.abs(p.ty) < 2 ? null : [p.tx / width, p.ty / width]);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    // Capture keeps the drag when the finger leaves the patch; it can throw
    // for a pointer that's already gone, which mustn't abort the drag.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Carry on without capture.
    }
    const p = physics.current;
    const box = event.currentTarget.getBoundingClientRect();
    p.down = { px: event.clientX, py: event.clientY, ox: event.clientX - p.x, oy: event.clientY - p.y };
    p.gx = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
    p.gy = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
    if (tiltRef.current) tiltRef.current.style.transformOrigin = `${50 - p.gx * 50}% ${50 - p.gy * 50}%`;
    p.tl = reduceMotion.current ? 0 : 1;
    p.moved = false;
    slotRef.current?.parentElement?.querySelectorAll(".patch-slot.is-top").forEach((el) => el.classList.remove("is-top"));
    slotRef.current?.classList.add("is-top");
    kick();
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const p = physics.current;
    if (!p.down) return;
    if (!p.moved && Math.hypot(event.clientX - p.down.px, event.clientY - p.down.py) > 5) {
      p.moved = true;
      moverRef.current?.classList.add("is-dragging");
    }
    if (p.moved) {
      p.tx = event.clientX - p.down.ox;
      p.ty = event.clientY - p.down.oy;
      kick();
    }
  }

  function onPointerUp() {
    const p = physics.current;
    if (!p.down) return;
    const moved = p.moved;
    p.down = null;
    p.tl = 0;
    moverRef.current?.classList.remove("is-dragging");
    if (moved) settle();
    else onSelect(id);
    kick();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(id);
      return;
    }
    const move = ARROW_MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    const distance = event.shiftKey ? 32 : 10;
    physics.current.tx += move[0] * distance;
    physics.current.ty += move[1] * distance;
    settle();
    kick();
  }

  return (
    <div className="patch-slot" ref={slotRef}>
      <div
        ref={moverRef}
        className={`patch${selected ? " is-selected" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={`${label}. Press Enter for details, arrow keys to move.`}
        aria-pressed={selected}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <div className="patch__shadow" ref={shadowRef} />
        <div className="patch__tilt" ref={tiltRef}>
          <div className="patch__body" style={{ transform: `rotate(${rotation}deg)` }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

type BoardProps = {
  collection: PatchCollection;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Static boards (share posters) choose how many empty slots to show. */
  emptySlots?: number;
};

/** The panel itself: interactive in the app, static inside a share poster. */
export function PatchBoard({ collection, interactive = false, selectedId = null, onSelect, emptySlots }: BoardProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [offsets, setOffsets] = useState<PatchOffsets>({});
  const [resetKey, setResetKey] = useState(0);
  const { patches, milestone } = collection;
  const empty = emptySlots ?? Math.max(1, fullPanelSize - patches.length);

  useEffect(() => {
    if (!interactive) return;
    setOffsets(readPatchOffsets());
    setResetKey((key) => key + 1);
  }, [interactive]);

  function settle(id: string, offset: [number, number] | null) {
    setOffsets((current) => {
      const next = { ...current };
      if (offset) next[id] = offset;
      else delete next[id];
      persistPatchOffsets(next);
      return next;
    });
  }

  function reset() {
    setOffsets({});
    persistPatchOffsets({});
    setResetKey((key) => key + 1);
  }

  return (
    <div className={`patch-board${interactive ? " patch-board--interactive" : ""}`}>
      <div className="patch-panel" ref={panelRef}>
        {milestone ? (
          <div className="patch-panel__tabs">
            {interactive ? (
              <DraggablePatch
                id={milestone.id}
                label={milestone.label}
                rotation={0}
                offset={offsets[milestone.id]}
                selected={selectedId === milestone.id}
                panelRef={panelRef}
                onSelect={(id) => onSelect?.(id)}
                onSettle={settle}
                resetKey={resetKey}
              >
                <PatchArt milestone={milestone} />
              </DraggablePatch>
            ) : (
              <div className="patch-slot patch-slot--static">
                <PatchArt milestone={milestone} />
              </div>
            )}
          </div>
        ) : null}
        <div className="patch-panel__grid">
          {patches.map((patch, index) => {
            const rotation = ROTATIONS[index % ROTATIONS.length];
            return interactive ? (
              <DraggablePatch
                key={patch.id}
                id={patch.id}
                label={`${patchTitle(patch)}, ${formatTime(patch.finishSeconds)}`}
                rotation={rotation}
                offset={offsets[patch.id]}
                selected={selectedId === patch.id}
                panelRef={panelRef}
                onSelect={(id) => onSelect?.(id)}
                onSettle={settle}
                resetKey={resetKey}
              >
                <PatchArt patch={patch} />
              </DraggablePatch>
            ) : (
              <div key={patch.id} className="patch-slot patch-slot--static">
                <div style={{ transform: `rotate(${rotation}deg)` }}>
                  <PatchArt patch={patch} />
                </div>
              </div>
            );
          })}
          {Array.from({ length: empty }, (_, index) => (
            <div key={`empty-${index}`} className="patch-slot patch-slot--empty" aria-hidden="true">
              <span>{index === 0 ? "Next official race" : ""}</span>
            </div>
          ))}
        </div>
        <span className="patch-panel__label" aria-hidden="true">
          ocht. · race panel
        </span>
      </div>
      {interactive && Object.keys(offsets).length > 0 ? (
        <button className="btn btn--ghost btn--sm patch-board__reset" type="button" onClick={reset}>
          Tidy the panel
        </button>
      ) : null}
    </div>
  );
}

type Readout = {
  title: string;
  kind: string;
  facts: [string, string][];
  note: string;
  reportId: string;
};

function readoutFor(collection: PatchCollection, id: string | null): Readout | null {
  const milestone: Milestone | null = collection.milestone;
  if (milestone && id === milestone.id) {
    const source = collection.patches.find((patch) => patch.id === milestone.reportId);
    return {
      title: milestone.label,
      kind: "Milestone tab",
      facts: [
        ["Earned", longDate(milestone.date)],
        ["At", source ? patchTitle(source) : "Official race"],
        ["Rule", `Official finish under ${formatTime(milestone.thresholdSeconds)}`],
      ],
      note: "Your fastest finish band so far. A faster band replaces this tab.",
      reportId: milestone.reportId,
    };
  }

  const patch = collection.patches.find((item) => item.id === id);
  if (!patch) return null;

  const facts: [string, string][] = [
    ["Date", longDate(patch.event.date)],
    ["Division", raceDivisionLabels[patch.event.division]],
    ["Finish", formatTime(patch.finishSeconds)],
  ];
  if (patch.wasPb && patch.pbImprovementSeconds) {
    facts.push(["Vs last PB", `−${formatTime(patch.pbImprovementSeconds)}`]);
  }

  const status = patch.isCurrentPb ? "current PB" : patch.wasPb ? "PB at the time" : `patch ${patch.number}`;
  const remaining = fullPanelSize - collection.patches.length;

  return {
    title: patchTitle(patch),
    kind: `${raceDivisionLabels[patch.event.division]} · ${status}`,
    facts,
    note:
      remaining > 0
        ? `Patch ${patch.number} on your panel. ${remaining} more official ${remaining === 1 ? "race" : "races"} for a full panel of ${fullPanelSize}.`
        : `Patch ${patch.number} on a full panel.`,
    reportId: patch.id,
  };
}

type PanelProps = {
  collection: PatchCollection;
  onOpenReport: (reportId: string) => void;
  onAddRace: () => void;
};

/** Records › Patches: the interactive panel plus the selected patch's race. */
export function PatchPanel({ collection, onOpenReport, onAddRace }: PanelProps) {
  const latest = collection.patches[collection.patches.length - 1];
  const [selectedId, setSelectedId] = useState<string | null>(latest?.id ?? null);
  const readout = readoutFor(collection, selectedId) ?? readoutFor(collection, latest?.id ?? null);
  const activeId = readout ? (readoutFor(collection, selectedId) ? selectedId : (latest?.id ?? null)) : null;

  return (
    <section className="patches" aria-labelledby="patches-heading">
      <header className="patches__head">
        <h2 id="patches-heading">Patches</h2>
        <p>
          {collection.patches.length > 0
            ? "One patch per official race. Grab a patch to peel it off the velcro and drop it anywhere on the panel."
            : "Every official HYROX or TRYKA race you save is stitched as a patch here."}
        </p>
      </header>

      <details className="patch-guide" open={collection.patches.length === 0}>
        <summary>How to earn patches</summary>
        <ol className="patch-guide__steps">
          <li>
            <strong>Race an official event</strong>
            <span>Any HYROX or TRYKA race counts. Training sims and custom formats don&apos;t.</span>
          </li>
          <li>
            <strong>Save it as an official race</strong>
            <span>
              Enter your splits, tick <b>Official race</b>, and add the event, race date and division.
            </span>
          </li>
          <li>
            <strong>Get your patch</strong>
            <span>
              It&apos;s stitched onto this panel. The shape shows the format: octagon for HYROX, roundel for
              TRYKA 800, oblong for TRYKA 500, shield for doubles and relay.
            </span>
          </li>
          <li>
            <strong>Go faster for a tab</strong>
            <span>
              Beat your best and the patch is marked PB. Your fastest solo HYROX finish earns a tab above the
              panel: Sub 1:30, then 1:20, 1:10 and 1:00.
            </span>
          </li>
        </ol>
        <div className="patch-guide__foot">
          <p>
            {collection.patches.length >= fullPanelSize
              ? "Your panel is full."
              : `${collection.patches.length} of ${fullPanelSize} patches for a full panel.`}
          </p>
          <button className="btn btn--primary btn--sm" type="button" onClick={onAddRace}>
            Add an official race
          </button>
        </div>
      </details>

      <PatchBoard collection={collection} interactive selectedId={activeId} onSelect={setSelectedId} />

      {readout ? (
        <div className="patches__readout" aria-live="polite">
          <div className="patches__title">
            <h3>{readout.title}</h3>
            <p>{readout.kind}</p>
          </div>
          <dl className="patches__facts">
            {readout.facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="patches__note">{readout.note}</p>
          <button className="btn btn--secondary btn--sm" type="button" onClick={() => onOpenReport(readout.reportId)}>
            Open race report
          </button>
        </div>
      ) : null}

    </section>
  );
}
