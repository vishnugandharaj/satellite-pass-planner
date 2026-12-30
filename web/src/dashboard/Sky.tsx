import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Forecast, type Pass, type Station, type Zone, clamp, clock, day, minutes, zoneName } from "@/lib/data";
import { elevation, makeSatrec } from "@/lib/orbit";
import type { Antenna } from "@/lib/schedule";
import { DishArt } from "@/story/art";

interface Props {
  forecast: Forecast;
  passes: Pass[];
  station: Station;
  result: Map<number, Antenna>;
  antennas: 1 | 2;
  zone: Zone;
}
const TALL = { height: 430, top: 74, ground: 350 };

/** The sky over one station. Every hill is a satellite rising, passing over and setting. */
export function Sky({ forecast, passes, station, result, antennas, zone }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const span = width < 560 ? 5400 : width < 900 ? 7200 : 10800;
  const first = forecast.start_ts;
  const last = first + forecast.days * 86400 - span;
  const now = useCallback(() => clamp(Math.floor(Date.now() / 1000) - 600, first, last), [first, last]);
  const [from, setFrom] = useState(now);
  const start = clamp(from, first, last);
  const x = (ts: number) => ((ts - start) / span) * width;
  const y = (degrees: number) => TALL.ground - (degrees / 90) * (TALL.ground - TALL.top);

  const satrecs = useMemo(() => new Map(forecast.orbits.map((o) => [Number(o.NORAD_CAT_ID), makeSatrec(o)])), [forecast]);
  const names = useMemo(() => new Map(forecast.satellites.map((s) => [s.satellite_id, s])), [forecast]);

  const hills = useMemo(() => {
    const seen = passes
      .filter((p) => p.station_id === station.station_id && p.end_ts > start && p.start_ts < start + span)
      .sort((a, b) => a.start_ts - b.start_ts);
    const labels: { left: number; right: number; y: number }[] = [];
    return seen.flatMap((p) => {
      const satrec = satrecs.get(p.satellite_id)!;
      // From horizon to horizon, wider than the pass itself, which starts at 10 degrees
      const points: [number, number][] = [];
      for (let ts = p.start_ts - 480; ts <= p.end_ts + 480; ts += 20) {
        const height = elevation(satrec, station, ts);
        if (height >= 0) points.push([((ts - start) / span) * width, y(height)]);
      }
      if (!points.length) return [];
      const peak = points.reduce((a, b) => (b[1] < a[1] ? b : a), points[0]);
      const name = names.get(p.satellite_id)!.name;
      const half = name.length * 4.3 + 4;
      const middle = clamp(peak[0], half, width - half);
      let labelY = peak[1] - 12;
      // Move a name up until it is clear of the others
      for (let tries = 0; tries < 6 && labels.some((l) => middle + half > l.left && middle - half < l.right && Math.abs(l.y - labelY) < 19); tries++) labelY -= 19;
      labels.push({ left: middle - half, right: middle + half, y: labelY });
      const line = points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
      const area = `${line}L${points[points.length - 1][0].toFixed(1)} ${TALL.ground}L${points[0][0].toFixed(1)} ${TALL.ground}Z`;
      return [{ p, name, line, area, middle, labelY, peak, visible: peak[0] > 0 && peak[0] < width, taken: result.get(p.pass_id) ?? null }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passes, station, start, span, width, satrecs, names, result]);

  const chosen = hills.find((h) => h.p.pass_id === picked) ?? null;
  const go = (ts: number) => setFrom(clamp(ts, first, last));
  const time = Date.now() / 1000;
  const step = span / 6;
  const ticks = Array.from({ length: 8 }, (_, i) => (Math.ceil(start / step) + i) * step).filter((t) => x(t) > 24 && x(t) < width - 24);
  const button = "press inline-flex min-h-11 items-center gap-1 rounded-full bg-panel px-4 font-medium text-[15px] disabled:opacity-40";
  const missed = hills.filter((h) => !h.taken).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h3 className="text-[clamp(24px,2.6vw,34px)]">The sky over {station.name}</h3>
          <p className="mt-1.5 text-soft">Each hill is a satellite rising, passing over and setting.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} disabled={start <= first} onClick={() => go(start - span)}><ChevronLeft className="size-4" aria-hidden="true" />Earlier</button>
          <button type="button" className={button} onClick={() => go(now())}>Now</button>
          <button type="button" className={button} disabled={start >= last} onClick={() => go(start + span)}>Later<ChevronRight className="size-4" aria-hidden="true" /></button>
        </div>
      </div>

      <p className="mt-5 min-h-7 font-semibold tabular-nums" aria-live="polite">
        {chosen
          ? `${chosen.name}, ${names.get(chosen.p.satellite_id)!.fleet}: ${clock(chosen.p.start_ts, zone)} to ${clock(chosen.p.end_ts, zone)}, ${minutes(chosen.p).toFixed(1)} min, ${chosen.taken ? (antennas === 2 ? `taken by antenna ${chosen.taken}` : "taken") : "missed"}`
          : `${day(start, zone)}, ${clock(start, zone)} to ${clock(start + span, zone)} ${zoneName(zone)}: ${hills.length} passes, ${missed} missed`}
      </p>

      <div ref={box} className="mt-2 overflow-hidden rounded-2xl">
        <svg width={width} height={TALL.height} viewBox={`0 0 ${width} ${TALL.height}`} className="block" role="group" aria-label={`Passes over ${station.name}`}>
          <rect width={width} height={TALL.height} fill="var(--c-panel)" opacity="0.55" />
          {[30, 60].map((degrees) => <path key={degrees} d={`M0 ${y(degrees)}H${width}`} stroke="var(--c-line)" />)}
          {[...hills].sort((a, b) => Number(Boolean(b.taken)) - Number(Boolean(a.taken))).map((h) => (
            <g key={h.p.pass_id} tabIndex={0} role="button" className="cursor-pointer outline-none"
              aria-label={`${h.name}, ${clock(h.p.start_ts, zone)}, ${h.taken ? "taken" : "missed"}`}
              onPointerEnter={() => setPicked(h.p.pass_id)} onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
              onClick={() => setPicked(h.p.pass_id)} onFocus={() => setPicked(h.p.pass_id)} onBlur={() => setPicked(null)}>
              <path d={h.area} fill={h.taken ? "var(--c-taken)" : "var(--c-missed)"} opacity={picked === h.p.pass_id ? 0.95 : h.taken ? 0.8 : 0.28} />
              <path d={h.line} fill="none" stroke={h.taken ? "var(--c-taken)" : "var(--c-missed)"} strokeWidth="3" strokeLinecap="round" strokeDasharray={h.taken ? undefined : "1 8"} />
            </g>
          ))}
          {hills.filter((h) => h.visible).map((h) => (
            <g key={h.p.pass_id} className="pointer-events-none">
              {h.peak[1] - h.labelY > 16 && <path d={`M${h.middle} ${h.labelY + 5}V${h.peak[1] - 3}`} stroke="var(--c-soft)" />}
              <text x={h.middle} y={h.labelY} textAnchor="middle" fontSize="14.5" fontWeight="650" fill="var(--c-ink)" stroke="var(--c-surface)" strokeWidth="4" paintOrder="stroke">{h.name}</text>
            </g>
          ))}
          <rect y={TALL.ground} width={width} height={TALL.height - TALL.ground} fill="var(--c-brand)" />
          {ticks.map((t) => (
            <g key={t}>
              <path d={`M${x(t)} ${TALL.ground}v9`} stroke="#fff" strokeWidth="1.5" />
              <text x={x(t)} y={TALL.ground + 30} textAnchor="middle" fontSize="15" fontWeight="600" fill="#fff" className="tabular-nums">{clock(t, zone)}</text>
            </g>
          ))}
          {time > start && time < start + span && (
            <g transform={`translate(${x(time)} 0)`}>
              <path d={`M0 24V${TALL.ground}`} stroke="var(--c-ink)" strokeWidth="2" />
              <text x="8" y="36" fontSize="15" fontWeight="650" fill="var(--c-ink)">Now</text>
              <g transform={`translate(0 ${TALL.ground - 21}) scale(0.46)`}><DishArt colour="var(--c-ink)" /></g>
            </g>
          )}
        </svg>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Move through the week</span>
        <input type="range" min={first} max={last} step={600} value={start} onChange={(e) => go(Number(e.target.value))}
          aria-valuetext={`${day(start, zone)}, ${clock(start, zone)}`} style={{ "--fill": `${((start - first) / (last - first)) * 100}%` } as React.CSSProperties} />
        <span aria-hidden="true" className="flex justify-between text-[14px] text-soft"><span>{day(first, zone)}</span><span>Drag to move through the week</span><span>{day(last + span, zone)}</span></span>
      </label>
    </div>
  );
}
