import Link from "next/link";

type FooterLink = { href: string; label: string };

type LandingFooterCtaProps = {
  heading?: string;
  body?: string;
  primary?: FooterLink;
  secondary?: FooterLink;
};

export function LandingFooterCta({
  heading = "Your next race starts with your last one.",
  body = "Free to build. No card required.",
  primary = { href: "/app?auth=signup", label: "Build my free report" },
  secondary,
}: LandingFooterCtaProps) {
  return (
    <section className="landing-footer-cta">
      <div className="landing-wrap landing-footer-cta__inner">
        <h2>{heading}</h2>
        <div className="landing-footer-cta__aside">
          <div className="landing-footer-cta__actions">
            <Link className="btn btn--primary btn--cut btn--lg" href={primary.href}>
              {primary.label}
            </Link>
            {secondary ? (
              <Link className="landing-footer-cta__secondary" href={secondary.href}>
                {secondary.label}
              </Link>
            ) : null}
          </div>
          <p>{body}</p>
        </div>
      </div>
    </section>
  );
}
