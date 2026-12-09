/**
 * The stopwatch mark on a solid lime circle — used for the "Record live" nav
 * entry point (the raised mobile bottom-nav button and the desktop tab-row
 * pill). The hand sweeps slowly to say "this starts the race clock"; it holds
 * still for reduced motion (see _record-badge.scss).
 *
 * Sizing is controlled entirely by the wrapping element's CSS (width/height
 * on `.record-badge`), not a prop — it renders at two very different sizes
 * depending on breakpoint, and CSS is what actually varies there.
 */
export function RecordBadge({ className }: { className?: string }) {
  return (
    <span
      className={className ? `record-badge ${className}` : "record-badge"}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="record-badge__icon">
        <rect className="record-badge__crown" x="10" y="1" width="4" height="3" rx="1" />
        <circle className="record-badge__face" cx="12" cy="13" r="8.5" />
        <line className="record-badge__hand" x1="12" y1="13" x2="12" y2="7.5" />
      </svg>
    </span>
  );
}
