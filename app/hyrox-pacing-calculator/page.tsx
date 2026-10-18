import type { Metadata } from "next";
import { PublicHeader } from "@/components/PublicHeader";
import { PacingCalculator } from "@/components/PacingCalculator";
import { FormatHero } from "@/components/hybrid-racing/FormatHero";

const pageDescription =
  "Free HYROX and TRYKA pacing calculator. Enter your target finish time and get a split for every run and station, roxzone included, in three plans: balanced, run-focused and station-focused. No signup required.";

export const metadata: Metadata = {
  title: "HYROX Pacing Calculator",
  description: pageDescription,
  alternates: { canonical: "/hyrox-pacing-calculator" },
  openGraph: {
    type: "website",
    url: "/hyrox-pacing-calculator",
    title: "HYROX Pacing Calculator - Ocht",
    description: pageDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: "HYROX Pacing Calculator - Ocht",
    description: pageDescription,
  },
};

const webAppJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "HYROX Pacing Calculator",
  applicationCategory: "SportsApplication",
  operatingSystem: "Web",
  description: pageDescription,
};

export default function PacingCalculatorPage() {
  return (
    <>
      <PublicHeader current="/hyrox-pacing-calculator" />
    <main id="main-content" className="format-page pacing-calculator-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppJsonLd) }}
      />

      <FormatHero
        title="HYROX pacing calculator"
        dek="Enter the finish time you're aiming for and get a split for every run and station, roxzone included. Three ways to get there: balanced, run-focused and station-focused. Free, no signup."
      />

      <PacingCalculator />
    </main>
    </>
  );
}
