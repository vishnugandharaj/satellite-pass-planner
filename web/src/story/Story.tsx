import { createTimeline } from "animejs";
import { useEffect, useMemo, useRef } from "react";
import { type Forecast, type Story as StoryData, type StoryPass, clamp, clock, minutes, whole } from "@/lib/data";
import { reachDegrees } from "@/lib/orbit";
import { chartColours, useReducedMotion } from "@/lib/theme";
import { Globe, type GlobeHandle } from "./Globe";
import { SatelliteArt } from "./art";
import { Week, type WeekHandle } from "./Week";

const VIEW = { w: 760, h: 560, left: 44, right: 700, top: 70, ground: 350, bar: 396 };

export function Story({ forecast, story, dark }: { forecast: Forecast; story: StoryData; dark: boolean }) {
  const reduced = useReducedMotion();
  const colours = chartColours(dark);
  const section = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeHandle>(null);
  const week = useRef<WeekHandle>(null);
  const layers = useRef<Record<string, HTMLDivElement | null>>({});
  const marks = useRef<Record<string, SVGElement | null>>({});

  const { taken, missed } = story;
  const satellite = (p: StoryPass) => {
    const found = forecast.satellites.find((s) => s.satellite_id === p.satellite_id)!;
    return { ...found, name: found.name.replaceAll(" ", "\u00a0") }; // keep "Landsat 8" on one line
  };
  const [winner, loser] = [satellite(taken), satellite(missed)];
  const station = forecast.stations.find((s) => s.station_id === story.station_id)!;
  const shared = [Math.max(taken.start_ts, missed.start_ts), Math.min(taken.end_ts, missed.end_ts)];
  const sharedMinutes = ((shared[1] - shared[0]) / 60).toFixed(1);

  const worst = useMemo(() => {
    const totals = forecast.stations.map((s) => {
      const passes = forecast.passes.filter((p) => p.station_id === s.station_id);
      const sum = (list: typeof passes) => list.reduce((a, p) => a + minutes(p), 0);
      return { station: s, passes, lost: sum(passes) ? 1 - sum(passes.filter((p) => p.antenna === 1)) / sum(passes) : 0 };
    });
    return totals.sort((a, b) => b.lost - a.lost)[0];
  }, [forecast]);

  const chart = useMemo(() => {
    const t1 = story.t0 + (taken.elevation.length - 1) * story.step;
    const x = (ts: number) => VIEW.left + ((ts - story.t0) / (t1 - story.t0)) * (VIEW.right - VIEW.left);
    const y = (el: number) => VIEW.ground - (Math.max(0, el) / 90) * (VIEW.ground - VIEW.top);
    const curve = (p: StoryPass) =>
      p.elevation.flatMap((el, i) => (el >= 0 ? [{ x: x(story.t0 + i * story.step), y: y(el), ts: story.t0 + i * story.step }] : []));
    const d = (p: StoryPass) => curve(p).map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join("");
    return { x, y, taken: curve(taken), missed: curve(missed), dTaken: d(taken), dMissed: d(missed) };
  }, [story, taken, missed]);

  // One Anime.js timeline holds the whole story. Scrolling moves its playhead,
  // so it plays backwards when the visitor scrolls back up.
  useEffect(() => {
    const state = { lap: 0, missed: 0, taken: 0, clash: 0, drop: 0, week: 0, globeIn: 1, chartIn: 0, weekIn: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: "linear", duration: 100 } })
      .add(state, { lap: 1, duration: 850 }, 0)
      .add(state, { globeIn: 0 }, 900)
      .add(state, { chartIn: 1 }, 960)
      .add(state, { missed: 1, duration: 600 }, 1080)
      .add(state, { taken: 1, duration: 480 }, 2050)
      .add(state, { clash: 1, duration: 160 }, 2540)
      .add(state, { drop: 1, duration: 320, ease: "inOut(3)" }, 3120)
      .add(state, { chartIn: 0 }, 3900)
      .add(state, { weekIn: 1 }, 3960)
      .add(state, { week: 1, duration: 700 }, 4050)
      .add(state, { week: 1, duration: 150 }, 4850);

    const show = (name: string, value: number) => {
      const layer = layers.current[name];
      if (layer) {
        layer.style.opacity = value.toFixed(3);
        layer.style.visibility = value > 0.01 ? "visible" : "hidden";
      }
    };
    const set = (name: string, attributes: Record<string, string | number>) => {
      for (const [key, value] of Object.entries(attributes)) marks.current[name]?.setAttribute(key, String(value));
    };
    const alongCurve = (name: "taken" | "missed", amount: number) => {
      const points = chart[name];
      const f = amount * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(f));
      const [a, b] = [points[i], points[i + 1]];
      const [px, py, ts] = [a.x + (b.x - a.x) * (f - i), a.y + (b.y - a.y) * (f - i), a.ts + (b.ts - a.ts) * (f - i)];
      set(`${name}Clip`, { width: Math.max(0, px - VIEW.left + 2) });
      set(`${name}Mark`, { transform: `translate(${px} ${py})`, opacity: amount > 0 ? 1 : 0 });
      const pass = name === "taken" ? taken : missed;
      set(`${name}Bar`, { width: Math.max(0, chart.x(Math.min(ts, pass.end_ts)) - chart.x(pass.start_ts)) });
    };
    const render = () => {
      show("globe", state.globeIn);
      show("chart", state.chartIn);
      show("week", state.weekIn);
      if (state.globeIn > 0) globe.current?.draw(state.lap);
      if (state.chartIn > 0) {
        alongCurve("missed", state.missed);
        alongCurve("taken", state.taken);
        set("clash", { opacity: state.clash });
        set("missedSolid", { opacity: 1 - state.drop });
        set("missedDashed", { opacity: state.drop });
        set("missedBarFill", { opacity: 1 - state.drop });
        set("missedBarLine", { opacity: state.drop });
        set("missedLabel", { opacity: clamp(state.missed * 10 - 8) });
        set("takenLabel", { opacity: state.clash });
        set("missedMark", { opacity: state.missed > 0 ? 1 - state.drop * 0.65 : 0 });
      }
      if (state.weekIn > 0) week.current?.draw(state.week);
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const steps = [...(section.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])];
      const line = window.innerHeight * 0.72;
      let playhead = 0;
      steps.forEach((step, i) => {
        const box = step.getBoundingClientRect();
        const progress = clamp((line - box.top) / box.height);
        if (progress > 0) playhead = i + (reduced ? 0.85 : progress);
      });
      timeline.seek(Math.min(4999, playhead * 1000));
      render();
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
      timeline.pause();
    };
  }, [chart, reduced, taken, missed, dark]);

  const keep = (name: string) => (element: SVGElement | null) => {
    marks.current[name] = element;
  };
  const maker = (s: typeof winner) => (s.fleet.includes("/") ? "from a public Earth-observation programme" : `run by ${s.fleet}`);
  const reach = reachDegrees(loser.altitude_km, forecast.min_elevation);

  const steps = [
    {
      title: `Meet ${loser.name}`,
      text: `It is ${loser.sensor === "Radar" ? "a radar" : "an optical"} satellite ${maker(loser)}, about ${loser.altitude_km} km up. One lap of the Earth takes it ${story.lap.length - 1} minutes. This lap ends over ${station.name}.`,
    },
    {
      title: `${station.name} gets ${minutes(missed).toFixed(1)} minutes`,
      text: `They can only talk while the satellite is at least ${forecast.min_elevation}° above the horizon. Then it is gone. ${station.name} has ${missed.passes_this_week} chances like this in the week.`,
    },
    {
      title: missed.start_ts <= taken.start_ts ? `Then ${winner.name} rises too` : `But ${winner.name} got there first`,
      text: `For ${sharedMinutes} minutes, both are in reach. One antenna can point at only one of them.`,
    },
    {
      title: `The antenna takes ${winner.name}`,
      text: `That choice gives ${station.name} the most contact time over the whole week. ${loser.name} passes by unheard${missed.antenna === 2 ? `, unless ${station.name} has a second antenna` : ""}.`,
    },
    {
      title: `In ${worst.station.name}, it happens all week`,
      text: `The station could make ${whole(worst.passes.length)} contacts in ${forecast.days} days. With one antenna, it misses ${Math.round(worst.lost * 100)}% of the time it could spend talking.`,
    },
  ];

  return (
    <section id="story" ref={section} aria-label="How two satellites clash" className="shell relative grid gap-x-10 lg:grid-cols-[5fr_7fr]">
      <div className="sticky top-0 z-20 h-[54svh] self-start max-lg:-mx-[max(20px,4vw)] max-lg:border-line max-lg:border-b max-lg:bg-page lg:order-2 lg:h-svh" aria-hidden="true">
        <div ref={(e) => { layers.current.globe = e; }} className="absolute inset-0">
          <Globe ref={globe} track={story.lap} station={station} altitude={loser.altitude_km} reachDegrees={reach} name={loser.name} colours={colours} />
        </div>
        <div ref={(e) => { layers.current.chart = e; }} className="absolute inset-0 grid place-items-center opacity-0">
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="max-h-full w-full overflow-visible text-[17px]">
            <defs>
              {(["taken", "missed"] as const).map((name) => (
                <clipPath key={name} id={`${name}-clip`}>
                  <rect ref={keep(`${name}Clip`)} x={VIEW.left - 2} y="0" width="0" height={VIEW.h} />
                </clipPath>
              ))}
            </defs>
            <g ref={keep("clash")} opacity="0">
              <rect x={chart.x(shared[0])} y={VIEW.top - 26} width={chart.x(shared[1]) - chart.x(shared[0])} height={VIEW.bar + 94 - VIEW.top + 26} rx="6" fill="var(--c-clash)" />
              <text x={(chart.x(shared[0]) + chart.x(shared[1])) / 2} y={VIEW.top - 38} textAnchor="middle" fill="var(--c-ink)" fontWeight="600">
                {sharedMinutes} min clash
              </text>
            </g>
            <path d={`M${VIEW.left} ${chart.y(forecast.min_elevation)}H${VIEW.right}`} stroke="var(--c-soft)" strokeDasharray="6 5" opacity="0.7" />
            <text x={VIEW.left - 8} y={chart.y(forecast.min_elevation) + 5} textAnchor="end" fill="var(--c-soft)" fontSize="15">{forecast.min_elevation}°</text>
            <path d={`M${VIEW.left} ${VIEW.ground}H${VIEW.right}`} stroke="var(--c-ink)" strokeWidth="1.5" />
            <text x={VIEW.left} y={VIEW.ground + 22} fill="var(--c-soft)" fontSize="15">Horizon</text>

            <g clipPath="url(#missed-clip)" fill="none" stroke="var(--c-missed)" strokeWidth="4" strokeLinejoin="round">
              <path ref={keep("missedSolid")} d={chart.dMissed} />
              <path ref={keep("missedDashed")} d={chart.dMissed} strokeDasharray="1 10" strokeLinecap="round" opacity="0" />
            </g>
            <path clipPath="url(#taken-clip)" d={chart.dTaken} fill="none" stroke="var(--c-taken)" strokeWidth="4" strokeLinejoin="round" />

            {/* Below the curves: the minutes each one could spend talking, on the same time axis */}
            <g ref={keep("missedBarFill")}>
              <rect ref={keep("missedBar")} x={chart.x(missed.start_ts)} y={VIEW.bar} height="38" width="0" rx="6" fill="var(--c-missed)" />
              <text ref={keep("missedLabel")} x={chart.x(missed.start_ts) + 14} y={VIEW.bar + 25} fill="#12292d" fontWeight="600" opacity="0">{loser.name}, {minutes(missed).toFixed(1)} min</text>
            </g>
            <g ref={keep("missedBarLine")} opacity="0">
              <rect x={chart.x(missed.start_ts)} y={VIEW.bar} height="38" width={chart.x(missed.end_ts) - chart.x(missed.start_ts)} rx="6" fill="var(--c-page)" stroke="var(--c-missed)" strokeWidth="2.5" strokeDasharray="7 6" />
              <text x={chart.x(missed.start_ts) + 14} y={VIEW.bar + 25} fill="var(--c-ink)" fontWeight="600">{loser.name}, missed</text>
            </g>
            <rect ref={keep("takenBar")} x={chart.x(taken.start_ts)} y={VIEW.bar + 48} height="38" width="0" rx="6" fill="var(--c-taken)" />
            <text ref={keep("takenLabel")} x={chart.x(taken.start_ts) + 14} y={VIEW.bar + 73} fill="#fff" fontWeight="600" opacity="0">{winner.name}, {minutes(taken).toFixed(1)} min</text>

            {[missed.start_ts, missed.end_ts].map((ts) => (
              <text key={ts} x={chart.x(ts)} y={VIEW.h - 24} textAnchor="middle" fill="var(--c-soft)" fontSize="15">{clock(ts)}</text>
            ))}
            <text x={VIEW.right} y={VIEW.h - 24} textAnchor="end" fill="var(--c-soft)" fontSize="15">JST</text>

            {([["missedMark", "var(--c-missed)", loser.name], ["takenMark", "var(--c-taken)", winner.name]] as const).map(([mark, colour, label]) => (
              <g key={mark} ref={keep(mark)} opacity="0">
                <SatelliteArt colour={colour} scale={1.1} />
                <text y="-22" textAnchor="middle" fill="var(--c-ink)" fontWeight="600" stroke="var(--c-page)" strokeWidth="5" paintOrder="stroke">{label}</text>
              </g>
            ))}
          </svg>
        </div>
        <div ref={(e) => { layers.current.week = e; }} className="absolute inset-0 grid place-items-center opacity-0">
          <Week ref={week} forecast={forecast} passes={worst.passes} />
        </div>
      </div>

      <div className="relative z-10 lg:order-1">
        {steps.map((step, i) => (
          <div key={i} data-step={i} className="min-h-[105svh] lg:flex lg:items-center">
            <div className="max-lg:sticky max-lg:top-[calc(54svh+24px)]">
              <h2 className="text-[clamp(27px,3.6vw,50px)]">{step.title}</h2>
              <p className="mt-4 max-w-[42ch] text-[clamp(16px,1.4vw,19px)] text-soft">{step.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
