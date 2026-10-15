import { Analysis } from "@/lib/analysis";
import { CountUp } from "./CountUp";
import { OchtShield } from "./OchtShield";

type AthleteArchetypeCardProps = {
  analysis: Analysis;
  /** When set, the score bars are replaced by a link to the full profile. */
  profileHref?: string;
};

const SCORE_LABELS: { key: keyof Analysis["archetype"]["scores"]; label: string }[] =
  [
    { key: "engine", label: "Run engine" },
    { key: "strength", label: "Strength" },
    { key: "durability", label: "Durability" },
    { key: "consistency", label: "Consistency" },
  ];

function scoreTier(score: number) {
  if (score >= 75) {
    return "high";
  }

  if (score >= 50) {
    return "mid";
  }

  return "low";
}

export function AthleteArchetypeCard({
  analysis,
  profileHref,
}: AthleteArchetypeCardProps) {
  const { archetype } = analysis;

  return (
    <div className="archetype-card">
      <div className="archetype-card__head">
        <div className="archetype-card__mark">
          <OchtShield size={30} />
        </div>
        <div>
          <p className="archetype-card__eyebrow">Athlete archetype</p>
          <h3 className="archetype-card__name">{archetype.label}</h3>
          <p className="archetype-card__confidence">
            {archetype.confidence} confidence
          </p>
          <p className="archetype-card__tagline">{archetype.tagline}</p>
        </div>
      </div>

      <p className="archetype-card__desc">{archetype.description}</p>

      {profileHref ? (
        <a className="archetype-card__profile-link" href={profileHref}>
          See your profile against the {analysis.levelLabel} benchmark
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" />
          </svg>
        </a>
      ) : (
      <div className="archetype-card__scores">
        {SCORE_LABELS.map(({ key, label }) => {
          const score = archetype.scores[key];

          return (
            <div className="archetype-score" key={key}>
              <div className="archetype-score__head">
                <span>{label}</span>
                <strong>
                  <CountUp value={score} />
                </strong>
              </div>
              <div className="archetype-score__track">
                <div
                  className={`archetype-score__fill archetype-score__fill--${scoreTier(
                    score,
                  )}`}
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      )}

      {archetype.traits.length > 0 ? (
        <div className="archetype-card__traits">
          {archetype.traits.map((trait) => (
            <span key={trait}>{trait}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
