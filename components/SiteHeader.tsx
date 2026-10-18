import type { ReactNode } from "react";
import { SiteHeaderBrand } from "@/components/SiteHeaderBrand";

type SiteHeaderProps = {
  /** Where the logo goes: the app home when signed in, the landing page otherwise. */
  brandHref: string;
  /** The middle of the bar: the app tabs, or the race guides on public pages. */
  children?: ReactNode;
  /** The right of the bar: race chip and account, or log in and sign up. */
  actions: ReactNode;
  variant?: "app" | "public";
};

/** The one header for every page: same height, logo, grid and spacing. */
export function SiteHeader({ brandHref, children, actions, variant = "app" }: SiteHeaderProps) {
  return (
    <header className={`site-header site-header--${variant}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <SiteHeaderBrand href={brandHref} />
      <div className="site-header__middle">{children}</div>
      <div className="site-header__actions">{actions}</div>
    </header>
  );
}
