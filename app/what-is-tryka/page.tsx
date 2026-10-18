import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { LandingFooterCta } from "@/components/landing/LandingFooterCta";
import { FormatComparison } from "@/components/hybrid-racing/FormatComparison";
import { FormatHero } from "@/components/hybrid-racing/FormatHero";
import { FormatQuickFacts } from "@/components/hybrid-racing/FormatQuickFacts";
import { FormatRaceSequence } from "@/components/hybrid-racing/FormatRaceSequence";
import { formatTime } from "@/lib/analysis";
import { typicalFinishSeconds } from "@/lib/pacingPredictor";
import { getRaceFormatOption } from "@/lib/raceFormats";
import { getTotalRunDistance } from "@/lib/units";
import { trykaStationDescriptions } from "@/lib/formatStationCopy";

const format = getRaceFormatOption("tryka800");
const totalRunKm = getTotalRunDistance(8, "tryka800", "km");
const typicalFinish = typicalFinishSeconds("tryka800");

const pageDescription =
  "TRYKA explained: the 800m and 500m run formats, the 8 stations in race order with typical splits, and how it compares to HYROX. A plain guide for first-time racers.";

export const metadata: Metadata = {
  title: "What Is TRYKA?",
  description: pageDescription,
  alternates: { canonical: "/what-is-tryka" },
  openGraph: {
    type: "article",
    url: "/what-is-tryka",
    title: "What Is TRYKA? - Ocht",
    description: pageDescription,
    images: [
      {
        url: "/hybrid-racing/tryka-hero.jpg",
        width: 1200,
        height: 630,
        alt: "Hybrid-race event floor with rowing ergs set up in rows",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "What Is TRYKA? - Ocht",
    description: pageDescription,
    images: ["/hybrid-racing/tryka-hero.jpg"],
  },
};

const articleJsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "What Is TRYKA?",
  description: pageDescription,
  image: "/hybrid-racing/tryka-hero.jpg",
  author: { "@type": "Organization", name: "Ocht" },
  publisher: {
    "@type": "Organization",
    name: "Ocht",
  },
};

export default function WhatIsTrykaPage() {
  return (
    <>
      <PublicHeader current="/what-is-tryka" />
    <main id="main-content" className="format-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <FormatHero
        title="What is TRYKA?"
        dek="Shorter run legs, 8 stations, the same run-station-run structure as HYROX. Here's what sets a TRYKA race apart."
        photo={{
          src: "/hybrid-racing/tryka-hero.jpg",
          alt: "Rows of rowing ergometers set up on a hybrid-race event floor",
        }}
        cta={{ href: "/hyrox-pacing-calculator?format=tryka800", label: "Plan my first TRYKA" }}
        secondaryCta={{ href: "/app?auth=signup", label: "Already raced? Build my free report" }}
      />

      <FormatQuickFacts
        facts={[
          { value: "500m / 800m", label: "Run legs" },
          { value: `${format.stations.length}`, label: "Stations" },
          { value: `${totalRunKm}km`, label: "Running in TRYKA 800" },
        ]}
      />

      <section className="format-body">
        <h2>How a TRYKA race works</h2>
        <p>
          TRYKA follows the same shape as HYROX: 8 runs alternating with 8 functional-fitness
          stations, with your chip timing straight through every transition. What changes is
          the running. TRYKA 800 has 8 runs of 800m, TRYKA 500 has 8 runs of 500m, so you run{" "}
          {getTotalRunDistance(8, "tryka800", "km")}km or {getTotalRunDistance(8, "tryka500", "km")}km
          in total against HYROX&apos;s 8km.
        </p>
        <p>
          The stations change too. TRYKA opens with the same 1,000m SkiErg, then brings the
          farmers carry forward, adds ram thrusters, moves the sleds to the middle of the race
          and finishes on burpee broad jumps instead of wall balls. TRYKA events currently run
          in Ireland, the UK and Portugal, including RDS Dublin, London and Lisbon.
        </p>
      </section>

      <FormatRaceSequence
        heading={`The ${format.stations.length} TRYKA stations, in race order`}
        raceFormat="tryka800"
        descriptions={trykaStationDescriptions}
      />

      <section className="format-body">
        <h2>TRYKA vs HYROX</h2>
        <p>
          <Link href="/what-is-hyrox">HYROX</Link> is the longer-established format, with full
          1km run legs. Shorter legs put relatively more of a TRYKA race on the stations and
          transitions; HYROX puts more weight on sustained running pace.
        </p>
        <FormatComparison highlight="tryka" />
      </section>

      <section className="format-body">
        <h2>Who TRYKA is for</h2>
        <p>
          The shorter runs make TRYKA a good first hybrid race if you come from strength or
          CrossFit-style training rather than running, since less of the race is sustained
          aerobic work. It&apos;s also a good next step after HYROX, to see how a different
          run-to-station ratio changes your pacing.
        </p>
      </section>

      <section className="format-body">
        <h2>Training for TRYKA</h2>
        <p>
          With shorter runs, transitions make up a bigger share of your time than in HYROX, so
          practising fast entries and exits at each station pays off. Intervals at race-leg
          distance (500m or 800m repeats) done back to back with the TRYKA station movements are
          the closest training match to race day.
        </p>
        <p>
          <Link href="/hyrox-pacing-calculator?format=tryka800">Ocht&apos;s pacing calculator</Link>{" "}
          plans every run and station for TRYKA 800 and 500, and Ocht&apos;s report shows where
          your time went afterwards.
        </p>
      </section>

      <section className="format-body format-faq">
        <h2>Frequently asked questions</h2>
        <details>
          <summary>What&apos;s the difference between TRYKA 500 and TRYKA 800?</summary>
          <p>
            Only the run legs: 500m or 800m each, 8 legs either way. The stations and their
            order stay the same.
          </p>
        </details>
        <details>
          <summary>How long does a TRYKA race take?</summary>
          <p>
            Ocht estimates a mid-pack TRYKA 800 finish at about {formatTime(typicalFinish)} and
            TRYKA 500 at about {formatTime(typicalFinishSeconds("tryka500"))}. TRYKA publishes less
            split data than HYROX, so treat these as estimates.
          </p>
        </details>
        <details>
          <summary>Is TRYKA easier than HYROX?</summary>
          <p>
            Not easier, just different. Less running means more of the race is decided at the
            stations and in the transitions.
          </p>
        </details>
        <details>
          <summary>Where are TRYKA races held?</summary>
          <p>Current events include RDS Dublin (Ireland), London (UK) and Lisbon (Portugal).</p>
        </details>
      </section>

      <LandingFooterCta
        heading="Raced already? See where the time went."
        body="Log your splits and Ocht shows which run or station cost you the most. Free, no card."
        primary={{ href: "/app?auth=signup", label: "Build my free report" }}
        secondary={{ href: "/hyrox-pacing-calculator?format=tryka800", label: "Or plan your first race" }}
      />
    </main>
    </>
  );
}
