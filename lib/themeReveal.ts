// The circular theme reveal: the new theme grows out of the point that was
// clicked, over the old one. Styles live with the settings page
// (styles/_settings.scss, :root.is-theme-reveal).

export type RevealOrigin = { x: number; y: number };

/** Where a click landed, falling back to the control's centre for keyboard presses. */
export function revealOriginFrom(event: { clientX: number; clientY: number; currentTarget: Element }): RevealOrigin {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: event.clientX || box.left + box.width / 2,
    y: event.clientY || box.top + box.height / 2,
  };
}

/**
 * Runs `commit` (which must apply the new theme synchronously) inside a view
 * transition, so the change sweeps out from `origin`. Without support, without
 * an origin, or with reduced motion it just commits.
 */
export function runThemeReveal(commit: () => void, origin?: RevealOrigin) {
  const root = document.documentElement;
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished: Promise<void> };
  };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!doc.startViewTransition || reduceMotion || !origin) {
    commit();
    return;
  }

  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );
  root.style.setProperty("--reveal-x", `${origin.x}px`);
  root.style.setProperty("--reveal-y", `${origin.y}px`);
  root.style.setProperty("--reveal-r", `${radius}px`);
  root.classList.add("is-theme-reveal");
  doc.startViewTransition(commit).finished.finally(() => {
    root.classList.remove("is-theme-reveal");
  });
}
