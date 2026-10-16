import Link from "next/link";
import { OchtShield } from "@/components/OchtShield";

const GUIDES = [
  { href: "/what-is-hyrox", label: "What is HYROX?" },
  { href: "/what-is-tryka", label: "What is TRYKA?" },
  { href: "/hyrox-pacing-calculator", label: "Pacing calculator" },
] as const;

type PublicHeaderProps = {
  /** The guide page being shown, so its link reads as the current page. */
  current?: (typeof GUIDES)[number]["href"];
};

/** Header for the public pages: brand, the race guides, and account actions. */
export function PublicHeader({ current }: PublicHeaderProps) {
  return (
    <header className="landing-header">
      <Link className="landing-header__brand" href="/">
        <OchtShield className="landing-header__shield" size={22} />
        <span className="landing-header__wordmark">
          ocht<em>.</em>
        </span>
        <span className="sr-only"> home</span>
      </Link>
      <nav className="landing-header__guides" aria-label="Race guides">
        {GUIDES.map((guide) => (
          <Link
            key={guide.href}
            href={guide.href}
            aria-current={guide.href === current ? "page" : undefined}
          >
            {guide.label}
          </Link>
        ))}
      </nav>
      <div className="landing-header__actions">
        <Link href="/app?auth=login">Log in</Link>
        <Link className="btn btn--primary btn--sm" href="/app?auth=signup">
          Sign up free
        </Link>
      </div>
    </header>
  );
}
