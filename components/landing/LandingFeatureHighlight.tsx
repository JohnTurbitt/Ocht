import Link from "next/link";
import type { Patch } from "@/lib/patches";
import { PatchArt } from "../PatchArt";

// A sample collection drawn with the real patch artwork: one patch per race,
// shaped by format (octagon HYROX, roundel TRYKA 800, shield for teams).
const samplePatches: Patch[] = [
  {
    id: "sample-dublin",
    number: 1,
    event: { series: "HYROX", name: "Dublin", date: "2025-11-15", division: "open" },
    format: "hyrox",
    finishSeconds: 5051,
    shape: "octagon",
    wasPb: false,
    isCurrentPb: false,
  },
  {
    id: "sample-belfast",
    number: 2,
    event: { series: "TRYKA", name: "Belfast", date: "2026-02-07", division: "open" },
    format: "tryka800",
    finishSeconds: 3312,
    shape: "roundel",
    wasPb: false,
    isCurrentPb: true,
  },
  {
    id: "sample-birmingham",
    number: 3,
    event: { series: "HYROX", name: "Birmingham", date: "2026-04-18", division: "doubles" },
    format: "hyrox",
    finishSeconds: 4410,
    shape: "shield",
    wasPb: false,
    isCurrentPb: true,
  },
  {
    id: "sample-london",
    number: 4,
    event: { series: "HYROX", name: "London", date: "2026-09-26", division: "open" },
    format: "hyrox",
    finishSeconds: 4836,
    shape: "octagon",
    wasPb: true,
    pbImprovementSeconds: 215,
    isCurrentPb: true,
  },
];

export function LandingFeatureHighlight() {
  return (
    <section className="landing-section landing-feature">
      <div className="landing-wrap landing-feature__grid">
        <div className="landing-feature__copy">
          <p className="landing-section__kicker">Not a finish-time calculator</p>
          <h2>A finish time tells you how long. Ocht tells you why.</h2>
          <p>
            Your athlete type, your roxzone cost and where your pace fell away.
            Each race you log stitches a new patch onto your collection, so you
            can watch your season build.
          </p>
          <Link className="landing-feature__link" href="/calculations">
            See exactly how every number is calculated →
          </Link>
        </div>
        <figure className="landing-feature__collection">
          <div className="landing-feature__patches" role="img" aria-label="A sample patch collection: one stitched patch for each race logged">
            {samplePatches.map((patch) => (
              <div className="landing-feature__patch" key={patch.id}>
                <PatchArt patch={patch} />
              </div>
            ))}
          </div>
          <figcaption>Sample collection</figcaption>
        </figure>
      </div>
    </section>
  );
}
