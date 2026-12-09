import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Calculation Method",
  description:
    "How Ocht calculates race splits, time leaks, target gaps and training priorities.",
  alternates: { canonical: "/calculations" },
};

export default function CalculationsPage() {
  return (
    <LegalPage title="How Ocht calculates reports">
      <p>
        Ocht uses fixed formulas rather than AI-generated judgement. The same
        inputs produce the same report, which makes the result easier to check,
        compare and explain to a coach.
      </p>

      <h2>Inputs</h2>
      <p>
        The model uses the race format, target time, athlete level, run splits,
        station splits and station order. Custom formats use the same scoring
        approach with the stations entered by the athlete.
      </p>

      <h2>Benchmarks</h2>
      <p>
        Station gaps are measured against the selected athlete level. The level
        changes the benchmark, not the athlete&apos;s entered result. This keeps
        beginner, competitive and elite reports readable without mixing the
        standard.
      </p>

      <h2>Time leaks</h2>
      <p>
        A leak is the difference between the athlete&apos;s actual split and the
        relevant target or benchmark. Ocht ranks leaks by size,
        recoverability and impact on the total finish time.
      </p>

      <h2>Recoverable time</h2>
      <p>
        Recoverable time is an estimate of the realistic improvement available
        from a leak. It is intentionally conservative: the goal is a next useful
        training target, not a fantasy best-case race.
      </p>

      <h2>Readiness score</h2>
      <p>
        Readiness compares the race with the benchmark for your selected athlete
        level. Each area is scored out of 100, where 70 means on par with the
        benchmark:
      </p>
      <ul>
        <li>
          <strong>Run engine:</strong> average run against the benchmark run
          pace.
        </li>
        <li>
          <strong>Stations:</strong> total station time against the station
          benchmarks.
        </li>
        <li>
          <strong>Durability:</strong> second-half run fade against a typical
          5%.
        </li>
        <li>
          <strong>Pacing:</strong> run-to-run variation against a typical 3%.
        </li>
        <li>
          <strong>Roxzone:</strong> transition share against a typical 8%, when
          you add your official finish.
        </li>
      </ul>
      <p>
        The overall score is the average of those areas. Your target time is not
        part of the score; the target check shows separately how much of your
        target gap your top leaks can cover. The score is a planning signal, not
        a medical or fitness diagnosis.
      </p>

      <h2>Athlete type</h2>
      <p>
        Your athlete type comes from four scores built from the same splits:
        engine, strength, durability and consistency. Fixed thresholds on those
        scores, plus your Roxzone share, are checked in a set order, and the
        first one your race meets names the type. It changes as your racing
        changes.
      </p>

      <h2>Patches and the Táin</h2>
      <p>
        Patches are stitched from official HYROX and TRYKA races you log, not
        from custom formats. Táin chapters unlock in order, one at a time, and
        each states its rule before you earn it, such as setting a personal
        best or holding every run within 5% of your first.
      </p>

      <h2>Training guidance</h2>
      <p>
        Training priorities are generated from the highest-impact leaks and the
        current target gap. Use them as planning guidance only. Do not use Ocht
        as medical advice, injury advice or a replacement for coaching.
      </p>

      <p className="legal-page__note">Calculation model version 2026-10.</p>
    </LegalPage>
  );
}
