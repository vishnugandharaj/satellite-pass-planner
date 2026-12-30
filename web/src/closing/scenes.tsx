/** Four moving pictures, one for each step of the pipeline. Schedule and Analyse draw real figures. */
import { animate, createTimeline, stagger } from "animejs";
import { useEffect, useMemo, useRef } from "react";
import { type Forecast, minutes } from "@/lib/data";
import { useReducedMotion } from "@/lib/theme";
import { SatelliteArt } from "@/story/art";
import { useSeen } from "./useSeen";

const FRAME = "absolute inset-0 size-full overflow-visible";

/** Satellites circle the Earth and their orbits drop into a file. */
export function FetchScene() {
  const { ref, seen } = useSeen<SVGSVGElement>(0.2);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!seen || reduced || !ref.current) return;
    const moving = [
      ...[...ref.current.querySelectorAll<SVGGElement>("[data-orbit]")].map((ring, i) =>
        animate(ring, { rotate: i % 2 ? -360 : 360, duration: 22000 + i * 7000, ease: "linear", loop: true })
      ),
      animate(ref.current.querySelectorAll("[data-drop]"), { translateY: [0, 120], opacity: [0, 1, 1, 0], duration: 1900, delay: stagger(430), ease: "inOut(2)", loop: true }),
    ];
    const watcher = new IntersectionObserver(([entry]) => moving.forEach((m) => (entry.isIntersecting ? m.resume() : m.pause())));
    watcher.observe(ref.current);
    return () => {
      watcher.disconnect();
      moving.forEach((m) => m.revert());
    };
  }, [seen, reduced, ref]);
  return (
    <svg ref={ref} viewBox="0 0 520 330" preserveAspectRatio="xMidYMid meet" className={FRAME} aria-hidden="true">
      <circle cx="260" cy="118" r="46" fill="var(--color-sky)" />
      <path d="M226 96q20-20 42-12 6 14-10 20t-14 18q-16-6-18-26ZM268 128q22-10 34 0-2 22-22 32-14-14-12-32Z" fill="#0b4a54" opacity="0.55" />
      {[78, 112].map((r, i) => (
        <g key={r}>
          <circle cx="260" cy="118" r={r} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 7" />
          <g data-orbit style={{ transformOrigin: "260px 118px" }}>
            {[0, 120, 240].map((angle) => (
              <g key={angle} transform={`rotate(${angle + i * 50} 260 118) translate(260 ${118 - r})`}><SatelliteArt colour={i ? "var(--color-flame)" : "var(--color-sky)"} scale={0.72} /></g>
            ))}
          </g>
        </g>
      ))}
      {[230, 260, 290].map((x) => <rect key={x} data-drop x={x - 5} y="160" width="10" height="10" rx="3" fill="#fff" />)}
      <g transform="translate(212 268)">
        <path d="M0 8a8 8 0 0 1 8-8h80a8 8 0 0 1 8 8v90H0Z" fill="#fff" />
        <path d="M14 20h68M14 36h50M14 52h60" stroke="#0b4a54" strokeWidth="6" strokeLinecap="round" opacity="0.45" />
      </g>
    </svg>
  );
}

/** A satellite climbs over a station. The sky lights up while it is above 10 degrees. */
export function PredictScene() {
  const { ref, seen } = useSeen<SVGSVGElement>(0.3);
  const reduced = useReducedMotion();
  const craft = useRef<SVGGElement>(null);
  const beam = useRef<SVGPathElement>(null);
  useEffect(() => {
    const draw = (degrees: number) => {
      const a = (degrees * Math.PI) / 180;
      const [x, y] = [360 - Math.cos(a) * 250, 262 - Math.sin(a) * 210];
      craft.current?.setAttribute("transform", `translate(${x} ${y})`);
      beam.current?.setAttribute("d", `M360 262L${x} ${y}`);
      beam.current?.setAttribute("opacity", degrees > 10 && degrees < 170 ? "1" : "0");
    };
    draw(125);
    if (!seen || reduced || !ref.current) return;
    const moment = { degrees: 2 };
    const pass = animate(moment, { degrees: 178, duration: 9000, ease: "inOut(1.4)", loop: true, loopDelay: 700, onUpdate: () => draw(moment.degrees) });
    const watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? pass.resume() : pass.pause()));
    watcher.observe(ref.current);
    return () => {
      watcher.disconnect();
      pass.pause();
    };
  }, [seen, reduced, ref]);
  const edge = (degrees: number) => `${360 + Math.cos((degrees * Math.PI) / 180) * 250} ${262 - Math.sin((degrees * Math.PI) / 180) * 210}`;
  return (
    <svg ref={ref} viewBox="0 0 720 330" preserveAspectRatio="xMidYMid meet" className={FRAME} aria-hidden="true">
      <path d={`M360 262L${edge(10)}A250 210 0 0 0 ${edge(170)}Z`} fill="#fff" opacity="0.13" />
      <path d="M110 262A250 210 0 0 1 610 262" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" />
      <path d={`M360 262L${edge(10)}M360 262L${edge(170)}`} stroke="#fff" strokeOpacity="0.6" strokeWidth="2" />
      <text x="628" y="232" fill="#fff" fontSize="20" fontWeight="650">10°</text>
      <path ref={beam} stroke="var(--color-sky)" strokeWidth="7" strokeLinecap="round" />
      <rect x="-1500" y="262" width="3720" height="600" fill="#0d2850" />
      <circle cx="360" cy="262" r="9" fill="#fff" />
      <g ref={craft}><SatelliteArt colour="var(--color-flame)" scale={1.25} /></g>
    </svg>
  );
}

/** Real passes from the story's station. The antenna's choices drop into its row. The rest stay out of reach. */
export function ScheduleScene({ forecast }: { forecast: Forecast }) {
  const { ref, seen } = useSeen<SVGSVGElement>(0.4);
  const reduced = useReducedMotion();
  const blocks = useMemo(() => {
    const place = forecast.story?.station_id ?? forecast.stations[0].station_id;
    const all = forecast.passes.filter((p) => p.station_id === place).sort((a, b) => a.start_ts - b.start_ts);
    // The busiest run of eight passes, so there is something to choose between
    let best = 0;
    for (let i = 0; i + 8 <= all.length; i++) {
      const length = (k: number) => all[k + 7].end_ts - all[k].start_ts;
      if (length(i) < length(best)) best = i;
    }
    const some = all.slice(best, best + 8);
    if (!some.length) return [];
    const [start, end] = [some[0].start_ts, Math.max(...some.map((p) => p.end_ts))];
    return some.map((p, i) => ({ id: p.pass_id, x: 60 + ((p.start_ts - start) / (end - start)) * 600, width: ((p.end_ts - p.start_ts) / (end - start)) * 600, y: 26 + (i % 4) * 36, taken: p.antenna === 1 }));
  }, [forecast]);
  useEffect(() => {
    if (!seen || !ref.current) return;
    const taken = ref.current.querySelectorAll<SVGRectElement>("[data-taken]");
    const missed = ref.current.querySelectorAll<SVGRectElement>("[data-missed]");
    const land = (e: Element) => 206 - Number(e.getAttribute("y"));
    const timeline = createTimeline({ defaults: { ease: "inOut(3)", duration: 800 } })
      .add(taken, { translateY: (e: unknown) => land(e as Element), delay: stagger(120) }, 700)
      .add(missed, { opacity: 0.4, delay: stagger(120) }, 1100);
    if (reduced) timeline.seek(timeline.duration);
    return () => {
      timeline.revert();
    };
  }, [seen, reduced, ref]);
  return (
    <svg ref={ref} viewBox="30 0 660 300" preserveAspectRatio="xMidYMid meet" className={FRAME} aria-hidden="true">
      <rect x="44" y="194" width="632" height="54" rx="14" fill="#fff" opacity="0.16" />
      <text x="60" y="275" fill="#fff" fontSize="19" fontWeight="650">What one antenna takes</text>
      {blocks.map((b) => (
        <rect key={b.id} {...(b.taken ? { "data-taken": true } : { "data-missed": true })} x={b.x} y={b.y} width={b.width} height="30" rx="8"
          fill={b.taken ? "var(--color-sky)" : "var(--color-flame)"} style={{ transformBox: "fill-box", transformOrigin: "center" }} />
      ))}
    </svg>
  );
}

/** Columns grow to each station's real missed share. */
export function AnalyseScene({ forecast }: { forecast: Forecast }) {
  const { ref, seen } = useSeen<SVGSVGElement>(0.4);
  const reduced = useReducedMotion();
  const columns = useMemo(
    () =>
      forecast.stations.map((s) => {
        const mine = forecast.passes.filter((p) => p.station_id === s.station_id);
        const sum = (list: typeof mine) => list.reduce((a, p) => a + minutes(p), 0);
        return { name: s.name, missed: mine.length ? 1 - sum(mine.filter((p) => p.antenna === 1)) / sum(mine) : 0 };
      }),
    [forecast]
  );
  useEffect(() => {
    if (!seen || reduced || !ref.current) return;
    const growing = animate(ref.current.querySelectorAll("[data-column]"), { scaleY: [0.05, 1], duration: 900, delay: stagger(90), ease: "out(4)" });
    return () => {
      growing.revert();
    };
  }, [seen, reduced, ref]);
  const width = 480 / columns.length;
  const most = Math.max(...columns.map((c) => c.missed), 0.01);
  return (
    <svg ref={ref} viewBox="0 0 520 330" preserveAspectRatio="xMidYMid meet" className={FRAME} aria-hidden="true">
      {columns.map((c, i) => {
        const height = (c.missed / most) * 170;
        const x = 20 + i * width;
        return (
          <g key={c.name} fill="#3a1420" textAnchor="middle" fontWeight="650">
            <rect data-column x={x + 7} y={226 - height} width={width - 14} height={height} rx="8" fill="#fff3e8" style={{ transformBox: "fill-box", transformOrigin: "bottom" }} />
            {height > 40 && <text x={x + width / 2} y={258 - height} fontSize="21">{Math.round(c.missed * 100)}%</text>}
            <text x={x + width / 2} y="250" fontSize="15">{c.name}</text>
          </g>
        );
      })}
    </svg>
  );
}
