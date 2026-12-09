type OchtShieldProps = {
  size?: number;
  className?: string;
  title?: string;
  /**
   * Fixed colours for exported images. html-to-image doesn't carry the theme
   * classes into a PNG, so share posters pass literal fills here.
   */
  fills?: { body: string; glyph: string };
};

/**
 * The static Ocht "8" shield, for places that shouldn't move: share posters,
 * the Premium badge, the archetype card and empty states. Anything animated
 * uses OchtOrbit. Fills come from CSS classes (loader-shield-body /
 * loader-shield-glyph); posters pass literal fills for image export.
 */
export function OchtShield({ size = 26, className, title, fills }: OchtShieldProps) {
  const width = size;
  const height = Math.round((size * 78) / 64);

  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 64 78"
      fill="none"
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path
        className="loader-shield-body"
        d="M32 2L62 16V44C62 60 32 76 32 76C32 76 2 60 2 44V16L32 2Z"
        style={fills ? { fill: fills.body } : undefined}
      />
      <text
        className="loader-shield-glyph"
        x="32"
        y="56"
        textAnchor="middle"
        fontFamily={fills ? "Saira Condensed, Arial Narrow, sans-serif" : "var(--font-display), sans-serif"}
        fontWeight="900"
        fontSize="46"
        style={fills ? { fill: fills.glyph } : undefined}
      >
        8
      </text>
    </svg>
  );
}
