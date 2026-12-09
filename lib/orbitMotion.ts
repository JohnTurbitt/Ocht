// Motion for the header orbit: it spins at full speed when the page loads,
// coasts to a stop, spins back up while hovered and coasts down on leave.
// Pure so the timing can be tested without a browser.

/** Degrees per second at full speed: one turn every 9s, like every other orbit. */
export const ORBIT_FULL_SPEED = 40;
/** How long the load spin takes to coast to a stop. */
export const ORBIT_LOAD_SPIN_SECONDS = 8;
const SPIN_UP_SECONDS = 1.5;
const LEAVE_SPIN_DOWN_SECONDS = 4;

export type OrbitState = {
  angle: number;
  speed: number;
  target: number;
  /** Degrees per second shed each second while slowing down. */
  decel: number;
};

export function createOrbitState({ still = false } = {}): OrbitState {
  return {
    angle: 0,
    speed: still ? 0 : ORBIT_FULL_SPEED,
    target: 0,
    decel: ORBIT_FULL_SPEED / ORBIT_LOAD_SPIN_SECONDS,
  };
}

export function hoverOrbit(state: OrbitState): OrbitState {
  return { ...state, target: ORBIT_FULL_SPEED };
}

export function leaveOrbit(state: OrbitState): OrbitState {
  return { ...state, target: 0, decel: ORBIT_FULL_SPEED / LEAVE_SPIN_DOWN_SECONDS };
}

export function isOrbitResting(state: OrbitState) {
  return state.speed === 0 && state.target === 0;
}

export function stepOrbit(state: OrbitState, dt: number): OrbitState {
  if (isOrbitResting(state)) return state;

  let speed = state.speed;
  if (speed < state.target) {
    speed = Math.min(state.target, speed + (ORBIT_FULL_SPEED / SPIN_UP_SECONDS) * dt);
  } else if (speed > state.target) {
    speed = Math.max(state.target, speed - state.decel * dt);
  }

  return { ...state, speed, angle: (state.angle + speed * dt) % 360 };
}
