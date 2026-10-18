import Link from "next/link";
import { LandingSampleReport } from "./LandingSampleReport";

export function LandingHero() {
  return (
    <section className="landing-hero">
      <div className="landing-wrap landing-hero__grid">
        <div className="landing-hero__text">
          <p className="landing-hero__eyebrow">HYROX + TRYKA race analyser</p>
          <h1>Find the time leaks between your reps and runs.</h1>
          <p className="landing-hero__lead">
            Enter your splits and Ocht shows where the minutes went: run fade,
            station drag and roxzone time. Then it tells you what to train
            before the next one.
          </p>
          <div className="landing-hero__actions">
            <Link className="btn btn--primary btn--cut btn--lg" href="/app?sample=1">
              See a sample report
            </Link>
            <Link className="btn btn--secondary btn--cut btn--lg" href="/app?auth=signup">
              Build my free report
            </Link>
          </div>
          <ul className="landing-hero__proof">
            <li>8 runs · 8 stations · roxzone</li>
            <li>
              <Link href="/calculations">Formulas you can check</Link>
            </li>
            <li>Core report free</li>
          </ul>
        </div>
        <LandingSampleReport />
      </div>
    </section>
  );
}
