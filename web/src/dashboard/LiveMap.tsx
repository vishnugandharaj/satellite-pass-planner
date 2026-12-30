import { geoCircle } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useEffect, useMemo, useState } from "react";
import { RollingNumber } from "@/components/watermelon/rolling-number";
import { type Forecast, type Pass, type Station, type Zone, clock, day, zoneName } from "@/lib/data";
import { LAND } from "@/lib/land";
import { type LonLat, flatten, groundTrack, makeSatrec, position, reachDegrees, splitAtDateLine } from "@/lib/orbit";
import type { Antenna } from "@/lib/schedule";
import { type Colours, useNarrow } from "@/lib/theme";

import { FONT, echarts, tooltipStyle, useChart } from "./useChart";

const world: FeatureCollection = {
  type: "FeatureCollection",
  features: LAND.flatMap(flatten).map((ring, i) => ({
    type: "Feature", properties: { name: `land-${i}` }, geometry: { type: "Polygon", coordinates: [ring] },
  })),
};
echarts.registerMap("world", world as unknown as Parameters<typeof echarts.registerMap>[1]);

interface Props {
  forecast: Forecast;
  passes: Pass[];
  stations: Station[];
  fleet: string;
  result: Map<number, Antenna>;
  zone: Zone;
  colours: Colours;
}

const useNow = () => {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setNow(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
};
const two = (n: number) => String(n).padStart(2, "0");
const countdown = (s: number) => `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;

export function LiveMap({ forecast, passes, stations, fleet, result, zone, colours }: Props) {
  const now = useNow();
  const narrow = useNarrow();
  const [picked, setPicked] = useState<number | null>(null);
  const satrecs = useMemo(() => new Map(forecast.orbits.map((o) => [Number(o.NORAD_CAT_ID), makeSatrec(o)])), [forecast]);
  const shown = useMemo(() => forecast.satellites.filter((s) => fleet === "all" || s.fleet === fleet), [forecast, fleet]);

  const sorted = useMemo(() => [...passes].sort((a, b) => a.start_ts - b.start_ts), [passes]);
  const overhead = sorted.filter((p) => p.start_ts <= now && p.end_ts > now);
  const next = sorted.find((p) => p.start_ts > now);
  const focus = shown.find((s) => s.satellite_id === picked) ?? shown.find((s) => s.satellite_id === next?.satellite_id) ?? shown[0];
  const nameOf = (id: number) => forecast.satellites.find((s) => s.satellite_id === id)?.name ?? "";
  const stationOf = (id: number) => forecast.stations.find((s) => s.station_id === id)?.name ?? "";

  // The path ahead only needs working out again once a minute.
  const minute = Math.floor(now / 60) * 60;
  const path = useMemo(() => splitAtDateLine(groundTrack(satrecs.get(focus.satellite_id)!, minute, 100)), [satrecs, focus, minute]);
  const circles = useMemo(
    () => {
      const reach = reachDegrees(focus.altitude_km, forecast.min_elevation);
      return stations.flatMap((s) => flatten(geoCircle().center([s.longitude, s.latitude]).radius(reach).precision(3)()));
    },
    [stations, focus, forecast.min_elevation]
  );

  const option = useMemo(() => {
    const text = { fontFamily: FONT, fontWeight: 600, color: colours.ink, textBorderColor: colours.surface, textBorderWidth: 3 };
    const places = shown.flatMap((s) => {
      const p = position(satrecs.get(s.satellite_id)!, now);
      return p ? [{ s, p }] : [];
    });
    return {
      animation: false,
      tooltip: { ...tooltipStyle(colours), formatter: ({ data }: { data?: { tip?: string } }) => data?.tip ?? "" },
      geo: {
        map: "world", aspectScale: 1, silent: true, left: 0, right: 0, top: 0, bottom: 0,
        boundingCoords: [[-180, 88], [180, -66]],
        itemStyle: { areaColor: colours.land, borderColor: colours.land, borderWidth: 0.5 },
      },
      series: [
        {
          type: "custom", coordinateSystem: "geo", silent: true, z: 2, data: circles.map((_, i) => [i]),
          renderItem: (_: unknown, api: { value: (i: number) => number; coord: (p: LonLat) => number[] }) => ({
            type: "polygon", shape: { points: circles[api.value(0)].map((p) => api.coord(p)) },
            style: { fill: `${colours.taken}2e`, stroke: colours.taken, lineWidth: 1.2 },
          }),
        },
        { type: "lines", coordinateSystem: "geo", polyline: true, silent: true, z: 3, data: path.map((coords) => ({ coords })), lineStyle: { color: colours.missed, width: 2, opacity: 0.9 } },
        {
          type: "scatter", coordinateSystem: "geo", silent: true, z: 4, symbol: "rect", symbolSize: 8, itemStyle: { color: colours.ink, borderColor: colours.surface, borderWidth: 1.5 },
          data: stations.map((s) => ({ value: [s.longitude, s.latitude], label: { formatter: s.name, position: s.name === "Tokyo" ? "bottom" : "top" } })),
          label: { show: true, distance: 5, fontSize: narrow ? 11 : 13, ...text },
        },
        {
          type: "scatter", coordinateSystem: "geo", z: 5, symbolSize: narrow ? 9 : 11, itemStyle: { color: colours.soft, borderColor: colours.panel, borderWidth: 2 },
          data: places.filter((q) => q.s !== focus).map(({ s, p }) => ({ value: p, id: s.satellite_id, tip: `<b>${s.name}</b><br>${s.fleet}<br>${s.altitude_km} km up` })),
        },
        {
          type: "scatter", coordinateSystem: "geo", z: 6, symbolSize: narrow ? 15 : 18, itemStyle: { color: colours.missed, borderColor: colours.surface, borderWidth: 3 },
          data: places.filter((q) => q.s === focus).map(({ s, p }) => ({ value: p, id: s.satellite_id, tip: `<b>${s.name}</b><br>${s.fleet}<br>${s.altitude_km} km up`, label: { position: p[0] > 120 ? "left" : "right" } })),
          label: { show: true, formatter: focus.name, distance: 7, fontSize: narrow ? 13 : 15, ...text },
        },
      ],
    };
  }, [now, shown, satrecs, circles, path, stations, focus, colours, narrow]);

  const { box } = useChart(option, (made) => {
    made.on("click", (event) => {
      const id = (event.data as { id?: number } | undefined)?.id;
      if (id) setPicked(id);
    });
  });

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1fr_300px]">
      <div className="self-start overflow-hidden rounded-2xl max-lg:order-2 max-lg:-mx-[max(20px,4vw)] max-lg:rounded-none">
        <div ref={box} role="img" aria-label={`World map with ${shown.length} satellites at their positions now, and the path of ${focus.name}`} className="aspect-[360/154] w-full" style={{ background: colours.panel }} />
      </div>
      <div className="flex flex-col justify-between gap-6 max-lg:contents">
        <div className="max-lg:order-1">
          {next ? (
            <>
              <p className="text-soft">Next pass</p>
              <p className="mt-1 font-semibold text-2xl leading-tight">{nameOf(next.satellite_id)} over {stationOf(next.station_id)}</p>
              <RollingNumber text={countdown(next.start_ts - now)} className="mt-2 font-semibold text-[52px] tracking-tight" />
              <p className="mt-1 text-[15px] text-soft">
                {day(next.start_ts, zone)}, {clock(next.start_ts, zone)} {zoneName(zone)}. {result.get(next.pass_id) ? "The antenna will take it." : "It will be missed for another satellite."}
              </p>
            </>
          ) : (
            <p className="font-semibold text-xl">This forecast has no more passes for your filters.</p>
          )}
          <p className="mt-5 text-[15px]">
            {overhead.length ? (
              <><b>In reach right now:</b> {overhead.slice(0, 4).map((p) => `${nameOf(p.satellite_id)} (${stationOf(p.station_id)})`).join(", ")}{overhead.length > 4 && ` and ${overhead.length - 4} more`}</>
            ) : (
              <span className="text-soft">Nothing is in reach right now.</span>
            )}
          </p>
        </div>
        <label className="block max-lg:order-3">
          <span className="mb-1.5 block font-semibold text-[15px]">Follow a satellite</span>
          <select value={focus.satellite_id} onChange={(e) => setPicked(Number(e.target.value))} className="min-h-12 w-full rounded-xl border border-line bg-surface px-3">
            {[...new Set(shown.map((s) => s.fleet))].map((f) => (
              <optgroup key={f} label={f}>
                {shown.filter((s) => s.fleet === f).map((s) => <option key={s.satellite_id} value={s.satellite_id}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
          <span className="mt-2 block text-[14px] text-soft">The line is its path for the next 100 minutes. Circles show where each station can reach it.</span>
        </label>
      </div>
    </div>
  );
}
