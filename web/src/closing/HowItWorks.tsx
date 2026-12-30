import { CloudRain, Handshake, MapPin, Mountain, Radio, Timer } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type Forecast, whole } from "@/lib/data";
import { assignAntennas } from "@/lib/schedule";
import { useReducedMotion } from "@/lib/theme";
import { AnalyseScene, FetchScene, PredictScene, ScheduleScene } from "./scenes";
import { useSeen } from "./useSeen";

function Tile({ title, text, colour, ink = "#fff", className, children }: { title: string; text: string; colour: string; ink?: string; className: string; children: ReactNode }) {
  return (
    <li className={`relative flex min-h-[400px] flex-col overflow-hidden rounded-[28px] ${className}`} style={{ background: colour, color: ink }}>
      <div className="relative min-h-[270px] flex-1">{children}</div>
      <div className="relative px-7 pt-4 pb-7">
        <h3 className="text-[clamp(28px,3vw,40px)]">{title}</h3>
        <p className="mt-1.5 text-[17px] opacity-90">{text}</p>
      </div>
    </li>
  );
}

/** One dot per pass, filled in as the browser's schedule is compared with Python's. */
function MatchField({ forecast }: { forecast: Forecast }) {
  const { ref, seen } = useSeen<HTMLDivElement>(0.3);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const matches = useMemo(() => {
    const ours = assignAntennas(forecast.passes, forecast.turnaround_s, 2);
    return forecast.passes.map((p) => ours.get(p.pass_id) === p.antenna);
  }, [forecast]);
  const right = matches.filter(Boolean).length;

  useEffect(() => {
    if (!canvas.current) return;
    const watcher = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watcher.observe(canvas.current);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    const element = canvas.current;
    const c = element?.getContext("2d");
    if (!element || !c || !width) return;
    const cell = Math.max(8, Math.sqrt((width * 300) / matches.length));
    const across = Math.floor(width / cell);
    const height = Math.ceil(matches.length / across) * cell;
    const ratio = Math.min(2, devicePixelRatio || 1);
    element.width = width * ratio;
    element.height = height * ratio;
    element.style.height = `${height}px`;
    c.scale(ratio, ratio);
    const style = getComputedStyle(element);
    const [empty, good, bad] = ["--c-panel", "--c-brand", "--c-missed"].map((name) => style.getPropertyValue(name));
    const dot = (i: number, colour: string) => {
      c.fillStyle = colour;
      c.beginPath();
      c.arc((i % across) * cell + cell / 2, Math.floor(i / across) * cell + cell / 2, cell * 0.36, 0, 7);
      c.fill();
    };
    matches.forEach((_, i) => dot(i, empty));
    if (!seen) return;
    let done = 0;
    let frame = 0;
    const fill = () => {
      const target = reduced ? matches.length : Math.min(matches.length, done + Math.ceil(matches.length / 90));
      for (; done < target; done++) dot(done, matches[done] ? good : bad);
      if (done < matches.length) frame = requestAnimationFrame(fill);
    };
    fill();
    return () => cancelAnimationFrame(frame);
  }, [width, seen, reduced, matches]);

  return (
    <div ref={ref} className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-[5fr_7fr]">
      <div>
        <h3 className="text-[clamp(30px,3.8vw,50px)]">{right === matches.length ? `${whole(right)} passes. All match.` : `${whole(right)} of ${whole(matches.length)} passes match.`}</h3>
        <p className="mt-4 max-w-[42ch] text-lg text-soft">
          Every dot is one pass. Your browser has just rebuilt the week's schedule and compared it with the one made in Python.
        </p>
        <p className="mt-7 max-w-[42ch] text-lg text-soft">
          <b className="block text-[clamp(44px,5vw,68px)] text-ink leading-none tracking-[-0.03em]">Within 1 second</b>
          <span className="mt-3 block">A second astronomy library, PyEphem, agreed this closely on 1,936 passes from the 27 December 2026 data.</span>
        </p>
      </div>
      <canvas ref={canvas} className="w-full" role="img" aria-label={`${right} of ${matches.length} passes match`} />
    </div>
  );
}

export function HowItWorks({ forecast }: { forecast: Forecast }) {
  const limits = [
    [MapPin, "Example stations, not a real network"],
    [Handshake, "Not affiliated with the operators"],
    [Mountain, "Hills are ignored"],
    [CloudRain, "Weather is ignored"],
    [Radio, "Radio licences are ignored"],
    [Timer, `Day ${forecast.days} is less exact than today`],
  ] as const;
  return (
    <section id="how" className="sky-afternoon py-20 lg:py-28">
      <div className="shell">
        <h2 className="text-[clamp(34px,4.6vw,60px)]">From orbit to answer, every day</h2>
        <ol className="mt-10 grid gap-5 lg:grid-cols-12">
          <Tile title="Fetch" text={`Fresh public orbits for ${forecast.satellites.length} satellites, from CelesTrak.`} colour="#0b4a54" className="lg:col-span-5"><FetchScene /></Tile>
          <Tile title="Predict" text="Python finds every moment a satellite climbs above 10°." colour="#173b6c" className="lg:col-span-7"><PredictScene /></Tile>
          <Tile title="Schedule" text="The scheduler keeps the passes that add up to the most talking time." colour="#5c2a55" className="lg:col-span-7"><ScheduleScene forecast={forecast} /></Tile>
          <Tile title="Analyse" text="SQL adds up what each station misses." colour="#fca468" ink="#3a1420" className="lg:col-span-5"><AnalyseScene forecast={forecast} /></Tile>
        </ol>
        <div className="mt-24 lg:mt-32"><MatchField forecast={forecast} /></div>
        <div className="mt-24 lg:mt-32">
          <h3 className="text-[clamp(26px,3vw,40px)]">What it leaves out</h3>
          <ul className="mt-8 grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-3 lg:grid-cols-6">
            {limits.map(([Icon, text]) => (
              <li key={text}>
                <Icon className="size-12 text-brand dark:text-ink" strokeWidth={1.4} aria-hidden="true" />
                <p className="mt-3 max-w-[18ch] font-medium leading-snug">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
