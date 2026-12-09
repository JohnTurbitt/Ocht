import { Analysis, formatTime } from "@/lib/analysis";

type RoxzoneCardProps = {
  analysis: Analysis;
};

export function RoxzoneCard({ analysis }: RoxzoneCardProps) {
  const {
    hasRoxzone,
    roxzoneSeconds,
    roxzonePercent,
    roxzonePerTransitionSeconds,
    stationResults,
  } = analysis;

  if (!hasRoxzone) {
    return (
      <div className="roxzone-card roxzone-card--empty">
        <p className="roxzone-card__eyebrow">Roxzone</p>
        <p className="roxzone-card__hint">
          Add your <strong>official finish</strong> to the race file to see your
          transition time and get an exact target gap.
        </p>
      </div>
    );
  }

  const worstStation = [...stationResults].sort((a, b) => b.gap - a.gap)[0];
  const beatsWorstStation =
    worstStation && worstStation.gap > 0 && roxzoneSeconds > worstStation.gap;
  const percentLabel = `${(roxzonePercent * 100).toFixed(1)}%`;

  return (
    <div className="roxzone-card">
      <div className="roxzone-card__head">
        <p className="roxzone-card__eyebrow">Roxzone · transition tax</p>
        <h3>Time lost between segments</h3>
      </div>

      <div className="roxzone-card__hero">
        <strong>{formatTime(roxzoneSeconds)}</strong>
        <span>{percentLabel} of your finish time</span>
      </div>

      <div className="roxzone-card__stats">
        <div>
          <span>Per station</span>
          <strong>{formatTime(roxzonePerTransitionSeconds)}</strong>
          <small>in and out, on average</small>
        </div>
        <div>
          <span>Official finish</span>
          <strong>{formatTime(analysis.officialFinishSeconds)}</strong>
          <small>{formatTime(analysis.finishSeconds)} moving</small>
        </div>
      </div>

      <p className="roxzone-card__verdict">
        {beatsWorstStation
          ? `That is more time than your worst station (${worstStation.label}, ${formatTime(
              worstStation.gap,
            )} over benchmark). Sharper transitions are the cheapest time on the course.`
          : "Decisive entries and exits, with gear ready and no standing recovery, are some of the cheapest seconds you can find."}
      </p>
    </div>
  );
}
