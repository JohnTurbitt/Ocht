import type { ReactNode } from "react";
import { PublicHeader } from "./PublicHeader";

type LegalPageProps = {
  title: string;
  /** ISO date the content last changed, shown under the title. */
  updated?: string;
  children: ReactNode;
};

/** Shell for the trust pages: the site header, then a readable single column. */
export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="legal-page">
        <h1>{title}</h1>
        {updated ? (
          <p className="legal-page__updated">
            Last updated{" "}
            <time dateTime={updated}>
              {new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </time>
          </p>
        ) : null}
        {children}
      </main>
    </>
  );
}
