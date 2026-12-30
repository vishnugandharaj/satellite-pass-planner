import { Suspense, lazy } from "react";
import { Contact } from "./closing/Contact";
import { HowItWorks } from "./closing/HowItWorks";
import { Hero } from "./story/Hero";
import { Story } from "./story/Story";
import { Sunrise } from "./story/Sunrise";
import { useTheme } from "./lib/theme";

// The charts are the heaviest part, so they load after the opening is on screen.
const Dashboard = lazy(() => import("./dashboard/Dashboard"));

export function App() {
  const { dark, toggle } = useTheme();
  const forecast = window.DATA;
  if (!forecast) {
    return (
      <main className="shell py-24">
        <h1 className="text-4xl">The forecast didn't load</h1>
        <p className="mt-4 text-soft">Please refresh the page, or try again in a few minutes.</p>
      </main>
    );
  }
  const age = (Date.now() / 1000 - forecast.start_ts) / 86400;
  const warnings = [...forecast.notes];
  if (age > 2) warnings.unshift(`This forecast is ${Math.floor(age)} days old, so the times may be out of date.`);

  return (
    <>
      {warnings.length > 0 && (
        <p role="status" className="bg-[#fbb315] px-5 py-3 text-center text-[#1a1300] text-[15px]">
          {warnings.join(" ")}
        </p>
      )}
      <Hero forecast={forecast} dark={dark} onToggleTheme={toggle} />
      <main>
        {forecast.story && <Story forecast={forecast} story={forecast.story} />}
        {forecast.story && <Sunrise />}
        <section id="dashboard" className="sky-sunrise">
          <Suspense fallback={<p className="shell min-h-[200svh] py-28 text-soft">Loading the dashboard</p>}>
            <Dashboard forecast={forecast} dark={dark} />
          </Suspense>
        </section>
        <HowItWorks forecast={forecast} />
      </main>
      <Contact forecast={forecast} />
    </>
  );
}
