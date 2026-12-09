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
import { hyroxStationDescriptions } from "@/lib/formatStationCopy";

const format = getRaceFormatOption("hyrox");
const totalRunKm = getTotalRunDistance(8, "hyrox", "km");
const typicalFinish = typicalFinishSeconds("hyrox");

const pageDescription =
  "HYROX explained: the 8km run, the 8 stations in race order with typical splits, the divisions, and how it compares to TRYKA. A plain guide for first-time racers.";

export const metadata: Metadata = {
  title: "What Is HYROX?",
  description: pageDescription,
  alternates: { canonical: "/what-is-hyrox" },
  openGraph: {
    type: "article",
    url: "/what-is-hyrox",
    title: "What Is HYROX? - Ocht",
    description: pageDescription,
    images: [
      {
        url: "/hybrid-racing/hyrox-hero.jpg",
        width: 1200,
        height: 630,
        alt: "Competitor walking through a HYROX race floor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "What Is HYROX? - Ocht",
    description: pageDescription,
    images: ["/hybrid-racing/hyrox-hero.jpg"],
  },
};

const articleJsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "What Is HYROX?",
  description: pageDescription,
  image: "/hybrid-racing/hyrox-hero.jpg",
  author: { "@type": "Organization", name: "Ocht" },
  publisher: {
    "@type": "Organization",
    name: "Ocht",
  },
};

export default function WhatIsHyroxPage() {
  return (
    <>
      <PublicHeader current="/what-is-hyrox" />
    <main id="main-content" className="format-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <FormatHero
        title="What is HYROX?"
        dek="8km of running, 8 functional stations, one fixed order, the same course worldwide. Here's what a HYROX race actually involves."
        photo={{
          src: "/hybrid-racing/hyrox-hero.jpg",
          alt: "Competitor walking through a HYROX race floor with 'Last reps!' screens overhead",
        }}
        cta={{ href: "/hyrox-pacing-calculator?format=hyrox", label: "Plan my first HYROX" }}
        secondaryCta={{ href: "/app?auth=signup", label: "Already raced? Build my free report" }}
      />

      <FormatQuickFacts
        facts={[
          { value: `${totalRunKm}km`, label: "Total running" },
          { value: `${format.stations.length}`, label: "Stations" },
          { value: `~${formatTime(typicalFinish)}`, label: "Mid-pack finish" },
        ]}
      />

      <section className="format-body">
        <h2>How a HYROX race works</h2>
        <p>
          A HYROX race alternates 8 one-kilometre runs with 8 functional-fitness stations,
          always in the same order: run, station, run, station, until the wall balls close it
          out. Every event in every city runs the exact same course, which is why a time in
          London compares directly with a time in Chicago.
        </p>
        <p>
          Between the running track and each station sits the <strong>roxzone</strong>, the
          lane you walk or jog through to get in and out of the stations. Your chip keeps
          timing the whole way, so those transitions are part of your race. For most people
          they add up to around 8% of the finish time.
        </p>
      </section>

      <FormatRaceSequence
        heading={`The ${format.stations.length} HYROX stations, in race order`}
        raceFormat="hyrox"
        descriptions={hyroxStationDescriptions}
      />

      <section className="format-body">
        <h2>Divisions</h2>
        <dl className="format-terms">
          <div>
            <dt>Open</dt>
            <dd>The standard weights, and where most first-timers start.</dd>
          </div>
          <div>
            <dt>Pro</dt>
            <dd>The same course with heavier sleds, kettlebells, sandbags and wall balls.</dd>
          </div>
          <div>
            <dt>Doubles</dt>
            <dd>Two athletes run every leg together and split the work at each station.</dd>
          </div>
          <div>
            <dt>Relay</dt>
            <dd>A team of four, each racing two runs and two stations.</dd>
          </div>
        </dl>
      </section>

      <section className="format-body">
        <h2>HYROX vs TRYKA</h2>
        <p>
          <Link href="/what-is-tryka">TRYKA</Link> keeps the run-station-run shape but
          shortens the runs and changes the stations, so it leans harder on station strength
          and quick transitions.
        </p>
        <FormatComparison highlight="hyrox" />
      </section>

      <section className="format-body">
        <h2>Who HYROX is for</h2>
        <p>
          The same race floor holds first-timers and world-class athletes at once. You
          don&apos;t need to be an elite runner or an elite lifter: HYROX rewards being
          reasonably good at both over being exceptional at either. If you can run 8km at a
          controlled pace and handle moderate loads while tired, you can finish one.
        </p>
      </section>

      <section className="format-body">
        <h2>Training for HYROX</h2>
        <p>
          The two most common limiters aren&apos;t raw fitness. They&apos;re running the
          first few kilometres too hard and losing time in the roxzone. Training that mixes
          continuous running with station work, practised in the same alternating pattern as
          race day, transfers better than running and lifting on separate days.
        </p>
        <p>
          <Link href="/hyrox-pacing-calculator?format=hyrox">Ocht&apos;s pacing calculator</Link>{" "}
          turns a target time into a split for every run and station. After the race, Ocht&apos;s
          report shows which of them cost you the most.
        </p>
      </section>

      <section className="format-body format-faq">
        <h2>Frequently asked questions</h2>
        <details>
          <summary>How long does a HYROX race take?</summary>
          <p>
            Most people finish in one to two hours. Ocht estimates a mid-pack Open finish at
            about {formatTime(typicalFinish)}, and the fastest elite athletes finish in under an
            hour. Doubles and Relay teams are quicker because the work is shared.
          </p>
        </details>
        <details>
          <summary>Do I need to be a strong runner to do HYROX?</summary>
          <p>
            No. Running matters, but so do station strength and transition speed. HYROX
            rewards being well rounded over being fast in one discipline.
          </p>
        </details>
        <details>
          <summary>Is HYROX the same at every event?</summary>
          <p>
            Yes. The run distance, station order and station standards are fixed worldwide,
            which is what makes times comparable between venues.
          </p>
        </details>
      </section>

      <LandingFooterCta
        heading="Raced already? See where the time went."
        body="Log your splits and Ocht shows which run or station cost you the most. Free, no card."
        primary={{ href: "/app?auth=signup", label: "Build my free report" }}
        secondary={{ href: "/hyrox-pacing-calculator?format=hyrox", label: "Or plan your first race" }}
      />
    </main>
    </>
  );
}
