"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { resetCookieConsent } from "@/lib/cookieConsent";
import { SUPPORT_EMAIL } from "@/lib/premium";
import { OchtOrbit } from "./OchtOrbit";

const PRODUCT_LINKS = [
  { href: "/calculations", label: "How it's calculated" },
  { href: "/hyrox-pacing-calculator", label: "Pacing calculator" },
  { href: "/what-is-hyrox", label: "What is HYROX?" },
  { href: "/what-is-tryka", label: "What is TRYKA?" },
] as const;

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
] as const;

export function SiteFooter() {
  const pathname = usePathname();

  // The live tap-to-lap tracker is a full-screen, dark-only recording
  // screen (styles/_live-session.scss) — the marketing/legal footer has
  // no place there and just eats space below the fold.
  if (pathname?.startsWith("/app/live")) {
    return null;
  }

  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <footer className="site-footer">
      <div className="site-footer__brand">
        <Link className="site-footer__mark" href="/">
          <OchtOrbit size={32} spin="controlled" resting />
          <span className="site-header__wordmark">
            ocht<em>.</em>
          </span>
          <span className="sr-only"> home</span>
        </Link>
        <p>Hybrid race split analytics for HYROX and TRYKA.</p>
      </div>

      <nav className="site-footer__nav" aria-label="Footer">
        <div className="site-footer__group">
          <h2>Product</h2>
          <ul>
            {PRODUCT_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={current(link.href)}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="site-footer__group">
          <h2>Support</h2>
          <ul>
            <li>
              <Link href="/contact" aria-current={current("/contact")}>
                Contact
              </Link>
            </li>
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}?subject=Ocht%20feedback`}>Send feedback</a>
            </li>
          </ul>
        </div>
        <div className="site-footer__group">
          <h2>Legal</h2>
          <ul>
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={current(link.href)}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => resetCookieConsent()}>
                Cookie preferences
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <p className="site-footer__legal">
        <span>© {new Date().getFullYear()} Ocht</span>
        <span>Model 2026-10</span>
      </p>
    </footer>
  );
}
