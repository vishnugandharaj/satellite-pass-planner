import { type Forecast, REPO, clock, day } from "@/lib/data";

const STEPS = [
  ["Fetch", "Public orbit data is downloaded from CelesTrak and checked every day."],
  ["Predict", "Python works out when each satellite clears each station's horizon, using the standard SGP4 orbit model."],
  ["Schedule", "The scheduler finds the set of passes that gives one antenna the most contact time."],
  ["Analyse", "SQL finds the clashes and totals, and this page is rebuilt from the results."],
];

export function About({ forecast }: { forecast: Forecast }) {
  const oldest = [...forecast.satellites].sort((a, b) => a.orbit_epoch.localeCompare(b.orbit_epoch))[0].orbit_epoch;
  const link = "underline underline-offset-4 hover:text-taken";
  return (
    <section id="how" className="border-line border-t bg-surface py-20 lg:py-28">
      <div className="shell">
        <h2 className="text-[clamp(30px,3.6vw,46px)]">How it works</h2>
        <ol className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text]) => (
            <li key={title} className="border-brand border-t-2 pt-4">
              <h3 className="text-xl">{title}</h3>
              <p className="mt-2 text-[16px] text-soft">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-16 grid gap-x-16 gap-y-10 lg:grid-cols-2">
          <div>
            <h3 className="text-2xl">Is it right?</h3>
            <p className="mt-3 text-soft">
              A second astronomy library, PyEphem, recalculated 1,936 pass times from the 27 December 2026 data, and they agreed to within 1 second.
              The scheduler matches trying every combination on 150 small cases. Before each update, a test checks that your browser's schedule is the same as Python's.
            </p>
          </div>
          <div>
            <h3 className="text-2xl">What to keep in mind</h3>
            <p className="mt-3 text-soft">
              The stations are illustrative locations, not any operator's real network, and these are possible contacts, not real bookings.
              This project is not affiliated with the operators. It ignores hills, weather and radio licences. Predictions get less exact towards day {forecast.days}.
              The two-antenna result is slightly cautious, because it fills the first antenna before the second.
            </p>
          </div>
        </div>
        <footer className="mt-16 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-5 border-line border-t pt-6">
          <p className="max-w-[70ch] text-[15px] text-soft">
            Forecast starts {day(forecast.start_ts)}, {clock(forecast.start_ts)} JST. Oldest orbit measurement: {day(Date.parse(`${oldest.slice(0, 19)}Z`) / 1000)}.
            Orbit data: CelesTrak. Map outline: Natural Earth.
          </p>
          <p className="flex gap-6 font-semibold">
            <a className={link} href={REPO}>Code on GitHub</a>
            <a className={link} href="https://www.linkedin.com/in/vishnugandharaj">LinkedIn</a>
          </p>
        </footer>
      </div>
    </section>
  );
}
