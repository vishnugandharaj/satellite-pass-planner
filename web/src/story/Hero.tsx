import { animate } from "animejs";
import { ArrowDown, Moon, Pause, Play, Sun } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import DotField from "@/components/reactbits/DotField";
import { type Forecast, REPO, type Story, type StoryPass, clock, day, weekday } from "@/lib/data";
import { useReducedMotion } from "@/lib/theme";
import { DishArt, SatelliteArt } from "./art";

const RAD = Math.PI / 180;
const DOME = { x: 400, y: 440, r: 380 };

/** The sky as someone standing side-on to the satellites' path would see it. */
function skyPath(pass: StoryPass, across: [number, number]) {
  return pass.elevation.map((el, i) => {
    const az = pass.azimuth[i] * RAD;
    const side = Math.sin(az) * across[0] + Math.cos(az) * across[1];
    return { el, x: DOME.x + DOME.r * Math.cos(el * RAD) * side, y: DOME.y - DOME.r * Math.sin(el * RAD) };
  });
}
type SkyPoint = ReturnType<typeof skyPath>[number];

function travelDirection(pass: StoryPass): [number, number] {
  const up = pass.elevation.flatMap((el, i) => (el > 0 ? [i] : []));
  const point = (i: number) => [Math.sin(pass.azimuth[i] * RAD), Math.cos(pass.azimuth[i] * RAD)];
  const [rise, set] = [point(up[0]), point(up[up.length - 1])];
  const length = Math.hypot(set[0] - rise[0], set[1] - rise[1]) || 1;
  return [(set[0] - rise[0]) / length, (set[1] - rise[1]) / length];
}
const line = (points: SkyPoint[]) =>
  points.filter((p) => p.el >= 0).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

function Sky({ story, names }: { story: Story; names: { taken: string; missed: string } }) {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  const player = useRef<ReturnType<typeof animate> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const beam = useRef<SVGPathElement>(null);
  const dish = useRef<SVGGElement>(null);
  const takenMark = useRef<SVGGElement>(null);
  const missedMark = useRef<SVGGElement>(null);
  const time = useRef<HTMLSpanElement>(null);

  const paths = useMemo(() => {
    const across = travelDirection(story.taken);
    return { taken: skyPath(story.taken, across), missed: skyPath(story.missed, across) };
  }, [story]);

  useEffect(() => {
    const at = (points: SkyPoint[], ts: number) => {
      const f = Math.min(points.length - 1.001, Math.max(0, (ts - story.t0) / story.step));
      const [a, b] = [points[Math.floor(f)], points[Math.floor(f) + 1]];
      const mix = f % 1;
      return { x: a.x + (b.x - a.x) * mix, y: a.y + (b.y - a.y) * mix, el: a.el + (b.el - a.el) * mix };
    };
    const draw = (ts: number) => {
      const taken = at(paths.taken, ts);
      const missed = at(paths.missed, ts);
      for (const [mark, p] of [[takenMark, taken], [missedMark, missed]] as const) {
        mark.current?.setAttribute("transform", `translate(${p.x} ${p.y})`);
        mark.current?.setAttribute("opacity", String(Math.min(1, Math.max(0, p.el / 4))));
      }
      const [ox, oy] = [DOME.x, DOME.y - 44];
      const aim = at(paths.taken, Math.min(story.taken.end_ts, Math.max(story.taken.start_ts, ts)));
      const angle = Math.atan2(aim.x - ox, oy - aim.y);
      dish.current?.setAttribute("transform", `rotate(${angle / RAD})`);
      const talking = ts >= story.taken.start_ts && ts <= story.taken.end_ts;
      const [nx, ny] = [Math.cos(angle) * 15, Math.sin(angle) * 15];
      beam.current?.setAttribute(
        "d",
        `M${ox + Math.sin(angle) * 36} ${oy - Math.cos(angle) * 36}L${aim.x - nx} ${aim.y - ny}L${aim.x + nx} ${aim.y + ny}Z`
      );
      beam.current?.setAttribute("opacity", talking ? "0.5" : "0");
      if (time.current) time.current.textContent = `${clock(ts)} JST`;
    };
    const first = Math.min(story.taken.start_ts, story.missed.start_ts) - 60;
    const last = Math.max(story.taken.end_ts, story.missed.end_ts) + 60;
    if (reduced) {
      draw((Math.max(story.taken.start_ts, story.missed.start_ts) + Math.min(story.taken.end_ts, story.missed.end_ts)) / 2);
      return;
    }
    const moment = { ts: first };
    draw(first);
    const animation = animate(moment, {
      ts: last,
      duration: 20000,
      ease: "linear",
      loop: true,
      onUpdate: () => draw(moment.ts),
    });
    player.current = animation;
    return () => {
      animation.pause();
      player.current = null;
    };
  }, [paths, reduced, story]);

  // Stop drawing when the visitor pauses it or scrolls past.
  useEffect(() => {
    if (!box.current) return;
    const watcher = new IntersectionObserver(([entry]) => {
      if (playing && entry.isIntersecting) player.current?.resume();
      else player.current?.pause();
    });
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [playing, reduced]);

  return (
    <div ref={box} className="relative">
      <svg viewBox="0 0 800 500" className="block w-full overflow-visible" role="img"
        aria-label={`${names.taken} and ${names.missed} crossing the sky together while one antenna follows ${names.taken}`}>
        <defs>
          <linearGradient id="dome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1d7483" stopOpacity="0.75" />
            <stop offset="1" stopColor="#1d7483" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path d={`M${DOME.x - DOME.r} ${DOME.y}A${DOME.r} ${DOME.r} 0 0 1 ${DOME.x + DOME.r} ${DOME.y}Z`} fill="url(#dome)" />
        <path d={line(paths.missed)} fill="none" stroke="var(--color-flame)" strokeWidth="2.5" strokeDasharray="1 9" strokeLinecap="round" />
        <path d={line(paths.taken)} fill="none" stroke="var(--color-sky)" strokeWidth="2.5" />
        <path ref={beam} fill="var(--color-sky)" opacity="0" />
        <path d="M-2000 440H2800V1200H-2000Z" fill="var(--color-deeper)" />
        <g transform="translate(400 396)"><DishArt ref={dish} /></g>
        {([[missedMark, "var(--color-flame)", names.missed, 46], [takenMark, "var(--color-sky)", names.taken, -30]] as const).map(
          ([mark, colour, name, dy]) => (
            <g key={name} ref={mark} opacity="0">
              <SatelliteArt colour={colour} scale={1.25} />
              <text y={dy} textAnchor="middle" fill="#fff" fontSize="21" fontWeight="600">{name}</text>
            </g>
          )
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 text-[15px] text-mist">
        <span className="tabular-nums">{day(story.taken.start_ts)}, <span ref={time} /></span>
        {!reduced && (
          <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause the animation" : "Play the animation"}
            className="press grid size-11 place-items-center rounded-full hover:bg-white/10">
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function Hero({ forecast, dark, onToggleTheme }: { forecast: Forecast; dark: boolean; onToggleTheme: () => void }) {
  const { story } = forecast;
  const name = (id: number) => forecast.satellites.find((s) => s.satellite_id === id)?.name ?? "";
  const names = story && { taken: name(story.taken.satellite_id), missed: name(story.missed.satellite_id) };
  const station = story && forecast.stations.find((s) => s.station_id === story.station_id)?.name;

  return (
    <header className="relative isolate overflow-clip bg-deep text-white">
      <div className="absolute inset-0 -z-10 opacity-70" aria-hidden="true">
        <DotField pattern="scatter" dotRadius={1} dotSpacing={34} gradientFrom="#cfe2e4" gradientTo="#7db8f5" bulgeStrength={0.25}
          cursorRadius={220} waveAmplitude={0} sparkle glowIntensity={0} baseOpacity={0.5} holdToZoom={false} />
      </div>
      <nav className="shell flex items-center justify-between gap-4 py-4 text-[15px]" aria-label="Page">
        <span className="font-semibold">Satellite pass planner</span>
        <span className="flex items-center gap-1">
          <a href="#dashboard" className="press rounded-full px-4 py-2.5 hover:bg-white/10 max-sm:hidden">Dashboard</a>
          <a href="#how" className="press rounded-full px-4 py-2.5 hover:bg-white/10 max-sm:hidden">How it works</a>
          <a href={REPO} className="press rounded-full px-4 py-2.5 hover:bg-white/10">Code</a>
          <button type="button" onClick={onToggleTheme} aria-label={dark ? "Use light mode" : "Use dark mode"}
            className="press grid size-11 place-items-center rounded-full hover:bg-white/10">
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
        </span>
      </nav>
      <div className="shell grid items-end gap-x-6 pt-6 lg:min-h-[calc(100svh-76px)] lg:grid-cols-[5fr_7fr] lg:pt-0">
        <div className="lg:self-center lg:pb-24">
          <h1 className="relative z-10 text-[clamp(42px,5.3vw,78px)] leading-[1] tracking-[-0.035em]">
            <span className="block whitespace-nowrap">Two satellites.</span> <span className="block whitespace-nowrap">One antenna.</span>
          </h1>
          {story && names ? (
            <p className="mt-6 max-w-[36ch] text-[clamp(17px,1.5vw,20px)] text-mist">
              On {weekday(story.taken.start_ts)}, {names.taken} and {names.missed} cross the {station} sky at the same time.
              A ground station there could follow only one of them.
            </p>
          ) : (
            <p className="mt-6 max-w-[36ch] text-[clamp(17px,1.5vw,20px)] text-mist">
              When two satellites are overhead at once, a ground station can follow only one of them.
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3 font-semibold">
            <a href={story ? "#story" : "#dashboard"} className="press inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-deep hover:bg-mist">
              {story ? "See which one wins" : "See this week"} <ArrowDown className="size-4" aria-hidden="true" />
            </a>
            <a href="#dashboard" className="press inline-flex min-h-12 items-center rounded-full border border-white/40 px-6 hover:bg-white/10">
              Go to the dashboard
            </a>
          </div>
        </div>
        {story && names && <div className="max-lg:-mx-3 max-lg:mt-6 lg:-mr-10"><Sky story={story} names={names} /></div>}
      </div>
    </header>
  );
}
