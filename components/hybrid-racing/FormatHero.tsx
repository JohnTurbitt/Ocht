import type { CSSProperties } from "react";
import Link from "next/link";

type HeroLink = {
  href: string;
  label: string;
};

type FormatHeroProps = {
  title: string;
  dek: string;
  /** Pages without a photo (the calculator) get a single-column hero. */
  photo?: { src: string; alt: string };
  cta?: HeroLink;
  secondaryCta?: HeroLink;
};

export function FormatHero({ title, dek, photo, cta, secondaryCta }: FormatHeroProps) {
  const photoStyle = photo
    ? ({ "--format-hero-photo": `url(${photo.src})` } as CSSProperties)
    : undefined;

  return (
    <section className={photo ? "format-hero" : "format-hero format-hero--plain"}>
      <div className="format-hero__text">
        <h1>{title}</h1>
        <p className="format-hero__dek">{dek}</p>
        {cta || secondaryCta ? (
          <div className="format-hero__actions">
            {cta ? (
              <Link className="btn btn--primary btn--lg" href={cta.href}>
                {cta.label}
              </Link>
            ) : null}
            {secondaryCta ? (
              <Link className="format-hero__secondary" href={secondaryCta.href}>
                {secondaryCta.label}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
      {photo ? (
        <div className="format-hero__photo" role="img" aria-label={photo.alt} style={photoStyle} />
      ) : null}
    </section>
  );
}
