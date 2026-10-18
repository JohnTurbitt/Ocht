import Link from "next/link";
import { PublicAccountActions } from "@/components/PublicAccountActions";
import { SiteHeader } from "@/components/SiteHeader";

const GUIDES = [
  { href: "/what-is-hyrox", label: "What is HYROX?" },
  { href: "/what-is-tryka", label: "What is TRYKA?" },
  { href: "/hyrox-pacing-calculator", label: "Pacing calculator" },
] as const;

type PublicHeaderProps = {
  /** The guide page being shown, so its link reads as the current page. */
  current?: (typeof GUIDES)[number]["href"];
};

/** The site header on public pages: the race guides, then account actions. */
export function PublicHeader({ current }: PublicHeaderProps) {
  return (
    <SiteHeader brandHref="/" variant="public" actions={<PublicAccountActions />}>
      <nav className="site-header__guides" aria-label="Race guides">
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
    </SiteHeader>
  );
}
