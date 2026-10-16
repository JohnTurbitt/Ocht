import { formatTime } from "@/lib/analysis";
import { buildPacingScenarios, typicalFinishSeconds, type PacingScenarioInput } from "@/lib/pacingPredictor";
import { getRaceFormatOption } from "@/lib/raceFormats";

type FormatRaceSequenceProps = {
  heading: string;
  raceFormat: PacingScenarioInput["raceFormat"];
  /** One line per station slot, keyed like the format's stations. */
  descriptions: Record<string, string>;
};

/**
 * The race as it runs: every run leg and station in order, each with the
 * split a typical finisher posts, drawn to scale so the long stations show.
 */
export function FormatRaceSequence({ heading, raceFormat, descriptions }: FormatRaceSequenceProps) {
  const format = getRaceFormatOption(raceFormat);
  const finishSeconds = typicalFinishSeconds(raceFormat);
  const [plan] = buildPacingScenarios({ targetSeconds: finishSeconds, raceFormat });
  const legs = plan.segments.filter((segment) => segment.type !== "roxzone");
  const roxzone = plan.segments.find((segment) => segment.type === "roxzone");
  const longest = Math.max(...legs.map((segment) => segment.seconds));
  let stationNumber = 0;

  return (
    <section className="format-sequence">
      <h2>{heading}</h2>
      <p className="format-sequence__lede">
        Run, station, run, station, in this order every time. The times are Ocht&apos;s estimate
        for a mid-pack Open finish of about {formatTime(finishSeconds)}, so you can see where the
        minutes go.
      </p>
      <ol className="format-sequence__list">
        {legs.map((segment) => {
          const isStation = segment.type === "station";
          const station = isStation ? format.stations[stationNumber] : undefined;
          if (isStation) stationNumber += 1;
          const width = `${Math.max(6, (segment.seconds / longest) * 100)}%`;

          return (
            <li
              key={segment.id}
              className={isStation ? "format-sequence__leg is-station" : "format-sequence__leg is-run"}
            >
              <span className="format-sequence__mark" aria-hidden="true">
                {isStation ? String(stationNumber).padStart(2, "0") : ""}
              </span>
              <div className="format-sequence__body">
                <div className="format-sequence__line">
                  {isStation ? (
                    <h3>{segment.label}</h3>
                  ) : (
                    <span className="format-sequence__run">{format.runLabel}</span>
                  )}
                  <span className="format-sequence__time">{formatTime(segment.seconds)}</span>
                </div>
                <span className="format-sequence__bar" style={{ width }} aria-hidden="true" />
                {station && descriptions[station.key] ? <p>{descriptions[station.key]}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="format-sequence__foot">
        Plus about {formatTime(roxzone?.seconds ?? 0)} in the roxzone, moving between them.{" "}
        {raceFormat === "hyrox"
          ? "Station times come from HYROX Open results; run times from Ocht's pacing model."
          : "Station times come from HYROX Open results where the movement matches; run times and stations new to TRYKA are Ocht estimates."}
      </p>
    </section>
  );
}
