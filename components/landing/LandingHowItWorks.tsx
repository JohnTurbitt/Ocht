// Drawn as a race course: two stations and a finish, not three equal cards.
const steps = [
  {
    marker: "Station 01",
    tone: "lime",
    title: "Enter your splits",
    body: "Type them in from the results page, round by round. 8 runs, 8 stations, plus your official finish if you want the roxzone maths.",
  },
  {
    marker: "Station 02",
    tone: "leak",
    title: "See the leaks",
    body: "Every segment against your target, ranked by time lost. Run fade, station drag and transition time, each shown separately.",
  },
  {
    marker: "Finish",
    tone: "finish",
    title: "Train the gap",
    body: "Get the sessions that win back the most time, and earn a patch for every race you log.",
  },
] as const;

export function LandingHowItWorks() {
  return (
    <section className="landing-section landing-how" id="how-it-works">
      <div className="landing-wrap">
        <h2>Three stations. About two minutes.</h2>
        <ol className="landing-how__course">
          {steps.map((step) => (
            <li className={`landing-how__step landing-how__step--${step.tone}`} key={step.marker}>
              <span className="landing-how__marker">{step.marker}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
