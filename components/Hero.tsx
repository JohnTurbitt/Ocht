import { OchtOrbit } from "./OchtOrbit";

type HeroProps = {
  showHints: boolean;
  onAnalyse: () => void;
  onLoadSample: () => void;
  onShowHintsChange: (checked: boolean) => void;
};

export function Hero({
  showHints,
  onAnalyse,
  onLoadSample,
  onShowHintsChange,
}: HeroProps) {
  return (
    <section className="intro hero">
      <div className="hero__copy">
        <p className="hero__eyebrow">HYROX + TRYKA race analyser</p>
        <h1>Find the time leaks between your reps and runs.</h1>
        <p className="hero__lead">
          Add the times from your race or training simulation and Ocht shows
          where you lost time, what is already strong and what target looks
          realistic next.
        </p>
        <div className="hero__actions">
          <button
            className="btn btn--primary btn--cut btn--lg"
            type="button"
            onClick={onAnalyse}
          >
            Analyse a race
          </button>
          <button
            className="btn btn--secondary btn--lg"
            type="button"
            onClick={onLoadSample}
          >
            Load sample race
          </button>
        </div>
        <ul className="hero__trust" aria-label="What you get">
          <li>Deterministic formulas</li>
          <li>Share-ready race posters</li>
          <li>Free core report</li>
        </ul>
        <label className="hint-toggle">
          <input
            checked={showHints}
            onChange={(event) => onShowHintsChange(event.target.checked)}
            type="checkbox"
          />
          <span>Show beginner hints</span>
        </label>
      </div>
      <aside className="hero__motif" aria-hidden="true">
        <div className="hero__ring">
          <OchtOrbit size="100%" />
        </div>
        <p className="hero__identity">8 stations · 8 runs · 1 race</p>
      </aside>
    </section>
  );
}
