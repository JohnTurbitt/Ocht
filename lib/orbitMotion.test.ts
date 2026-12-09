import { describe, expect, it } from "vitest";
import {
  ORBIT_FULL_SPEED,
  ORBIT_LOAD_SPIN_SECONDS,
  createOrbitState,
  hoverOrbit,
  leaveOrbit,
  stepOrbit,
} from "./orbitMotion";

function run(state: ReturnType<typeof createOrbitState>, seconds: number) {
  let next = state;
  for (let t = 0; t < seconds; t += 0.016) next = stepOrbit(next, 0.016);
  return next;
}

describe("orbit motion", () => {
  it("starts at full speed and coasts to a stop after the load spin", () => {
    const start = createOrbitState();
    expect(start.speed).toBe(ORBIT_FULL_SPEED);

    const halfway = run(start, ORBIT_LOAD_SPIN_SECONDS / 2);
    expect(halfway.speed).toBeGreaterThan(0);
    expect(halfway.speed).toBeLessThan(ORBIT_FULL_SPEED);

    const end = run(start, ORBIT_LOAD_SPIN_SECONDS + 0.1);
    expect(end.speed).toBe(0);
    expect(end.angle).toBeGreaterThan(0);
  });

  it("spins back up to full speed on hover and holds it", () => {
    const resting = run(createOrbitState(), ORBIT_LOAD_SPIN_SECONDS + 0.1);
    const hovered = run(hoverOrbit(resting), 3);

    expect(hovered.speed).toBe(ORBIT_FULL_SPEED);
  });

  it("coasts down again after the pointer leaves", () => {
    const spinning = run(hoverOrbit(createOrbitState()), 1);
    const left = leaveOrbit(spinning);

    expect(run(left, 1).speed).toBeLessThan(ORBIT_FULL_SPEED);
    expect(run(left, 6).speed).toBe(0);
  });

  it("keeps the angle within one turn", () => {
    const state = run(hoverOrbit(createOrbitState()), 20);
    expect(state.angle).toBeGreaterThanOrEqual(0);
    expect(state.angle).toBeLessThan(360);
  });

  it("can start at rest for reduced motion", () => {
    const still = createOrbitState({ still: true });
    expect(still.speed).toBe(0);
    expect(stepOrbit(still, 1)).toEqual(still);
  });
});
