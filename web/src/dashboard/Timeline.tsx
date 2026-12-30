import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Forecast, type Pass, type Station, type Zone, clamp, clock, day, minutes } from "@/lib/data";
import type { Antenna } from "@/lib/schedule";
import { type Colours, useNarrow } from "@/lib/theme";
import { FONT, echarts, tooltipStyle, useChart } from "./useChart";

interface Props {
  forecast: Forecast;
  passes: Pass[];
  stations: Station[];
  result: Map<number, Antenna>;
  antennas: 1 | 2;
  zone: Zone;
  colours: Colours;
}

export function Timeline({ forecast, passes, stations, result, antennas, zone, colours }: Props) {
  const narrow = useNarrow();
  const span = (narrow ? 3 : 6) * 3600;
  const first = forecast.start_ts;
  const last = first + forecast.days * 86400;
  const now = useCallback(() => clamp(Math.floor(Date.now() / 1000) - 900, first, last - span), [first, last, span]);
  const [from, setFrom] = useState(now);
  const start = Math.min(from, last - span);
  const latest = useRef({ span, zone });
  latest.current = { span, zone };

  const bars = useMemo(() => {
    // Missed passes can overlap each other, so they stack into rows and none is hidden.
    // Rows are only as thin as each pile-up needs.
    type Bar = { p: Pass; depth: number; pile: { size: number } };
    const bars: Bar[] = [];
    for (const station of stations) {
      let free: number[] = [];
      let pile = { size: 1 };
      for (const p of passes.filter((q) => q.station_id === station.station_id)) {
        if (result.get(p.pass_id)) {
          bars.push({ p, depth: 0, pile: { size: 1 } });
          continue;
        }
        if (free.every((end) => end <= p.start_ts)) {
          free = [];
          pile = { size: 1 };
        }
        let depth = 0;
        while (free[depth] > p.start_ts) depth++;
        free[depth] = p.end_ts;
        pile.size = Math.max(pile.size, depth + 1);
        bars.push({ p, depth, pile });
      }
    }
    const line = new Map(stations.map((s, i) => [s.station_id, i]));
    return bars.map(({ p, depth, pile }) => ({
      value: [line.get(p.station_id)!, p.start_ts * 1000, p.end_ts * 1000, result.get(p.pass_id) ?? 0, depth, pile.size],
      pass: p,
    }));
  }, [passes, stations, result]);

  const option = useMemo(() => {
    const satellites = new Map(forecast.satellites.map((s) => [s.satellite_id, s]));
    const label = { color: colours.soft, fontFamily: FONT, fontSize: 13 };
    return {
      animation: false,
      grid: { left: narrow ? 8 : 88, right: 12, top: 28, bottom: 78 },
      tooltip: {
        ...tooltipStyle(colours),
        formatter: ({ data }: { data: { pass: Pass } }) => {
          const p = data.pass;
          const s = satellites.get(p.satellite_id)!;
          const antenna = result.get(p.pass_id);
          const outcome = antenna ? (antennas === 2 ? `Taken by antenna ${antenna}` : "Taken") : "Missed";
          return `<b>${s.name}</b>, ${s.fleet}<br>${day(p.start_ts, zone)}, ${clock(p.start_ts, zone)} to ${clock(p.end_ts, zone)}<br>${minutes(p).toFixed(1)} min, up to ${Math.round(p.max_elevation)}° high<br><b>${outcome}</b>`;
        },
      },
      xAxis: {
        type: "time", minInterval: 3600e3, maxInterval: narrow ? 3600e3 : 2 * 3600e3, min: first * 1000, max: last * 1000, position: "top",
        axisLine: { show: false }, axisTick: { show: false },
        splitLine: { show: true, lineStyle: { color: colours.line } },
        axisLabel: { ...label, hideOverlap: true, formatter: (ms: number) => {
          const text = clock(ms / 1000, zone);
          return text === "00:00" ? day(ms / 1000, zone) : text;
        } },
      },
      yAxis: {
        type: "category", inverse: true, data: stations.map((s) => s.name),
        axisLine: { show: false }, axisTick: { show: false },
        splitLine: { show: true, lineStyle: { color: colours.line } },
        axisLabel: { show: false }, // written in HTML below, so they stay sharp and selectable
      },
      dataZoom: [
        {
          type: "slider", height: 30, bottom: 12, left: narrow ? 8 : 88, right: 12, showDetail: false, brushSelect: false, zoomLock: true,
          borderColor: "transparent", backgroundColor: colours.panel, fillerColor: `${colours.taken}40`,
          handleSize: 0, moveHandleSize: 0, showDataShadow: false, filterMode: "weakFilter",
          startValue: start * 1000, endValue: (start + span) * 1000,
        },
      ],
      series: [
        {
          type: "custom", encode: { x: [1, 2], y: 0 }, data: bars, clip: true,
          markLine: {
            symbol: "none", silent: true, animation: false,
            data: [{ xAxis: Date.now() }], lineStyle: { color: colours.ink, width: 1.5, type: "solid" },
            label: { formatter: "Now", position: "end", ...label, color: colours.ink, fontWeight: 600, distance: 4 },
          },
          renderItem: (params: any, api: any) => {
            const [x0, y] = api.coord([api.value(1), api.value(0)]);
            const [x1] = api.coord([api.value(2), api.value(0)]);
            const height = api.size([0, 1])[1];
            const top = y - height / 2 + (narrow ? 26 : 9);
            const usable = height - (narrow ? 32 : 18);
            const [antenna, depth, depthMax] = [api.value(3), api.value(4), api.value(5)];
            const lane = antennas === 2 ? usable * 0.32 : usable * 0.48;
            const missedTop = lane * antennas + 3 * antennas;
            const missedLane = Math.min((usable - missedTop) / depthMax, lane);
            const box = antenna
              ? { y: top + (antenna - 1) * (lane + 3), height: lane }
              : { y: top + missedTop + depth * missedLane, height: Math.max(3, missedLane - 2) };
            const shape = echarts.graphic.clipRectByRect(
              { x: x0, width: Math.max(3, x1 - x0 - 1), ...box },
              params.coordSys
            );
            return shape && {
              type: "rect", shape: { ...shape, r: 3 },
              style: { fill: antenna ? colours.taken : colours.missed },
              emphasis: { style: { stroke: colours.ink, lineWidth: 2 } },
            };
          },
        },
      ],
    };
    // `start` is applied separately so that dragging doesn't rebuild the chart
  }, [bars, colours, zone, narrow, antennas, forecast, stations, first, last, span, result]);

  const { box, chart } = useChart(option, (made) => {
    made.on("datazoom", () => {
      const zoom = (made.getOption() as { dataZoom: { startValue: number }[] }).dataZoom[0];
      setFrom(Math.round(zoom.startValue / 1000));
    });
  });
  const go = (ts: number) => {
    const to = clamp(ts, first, last - span);
    setFrom(to);
    chart.current?.dispatchAction({ type: "dataZoom", startValue: to * 1000, endValue: (to + span) * 1000 });
  };
  useEffect(() => {
    chart.current?.resize();
  }, [stations.length, chart]);

  const seen = passes.filter((p) => p.end_ts > start && p.start_ts < start + span && stations.some((s) => s.station_id === p.station_id));
  const button = "press inline-flex min-h-11 items-center gap-1 rounded-full bg-panel px-4 font-medium text-[15px] disabled:opacity-40";
  const rowHeight = narrow ? 92 : 84;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" className={button} disabled={start <= first} onClick={() => go(start - span)}><ChevronLeft className="size-4" aria-hidden="true" />Earlier</button>
        <button type="button" className={button} onClick={() => go(now())}>Now</button>
        <button type="button" className={button} disabled={start >= last - span} onClick={() => go(start + span)}>Later<ChevronRight className="size-4" aria-hidden="true" /></button>
        <span className="font-semibold text-[15px] tabular-nums sm:ml-2">{day(start, zone)}, {clock(start, zone)} to {clock(start + span, zone)}</span>
      </div>
      <div className="relative">
        <div ref={box} role="img" aria-label="Timeline of satellite passes at each station. The same passes are in the table below."
          style={{ height: stations.length * rowHeight + 106 }} />
        {stations.map((s, i) => (
          <span key={s.station_id} aria-hidden="true" className="pointer-events-none absolute left-0 font-semibold text-[14px] max-md:left-2 md:text-[15px]"
            style={{ top: 28 + i * rowHeight + (narrow ? 2 : rowHeight / 2 - 24) }}>{s.name}</span>
        ))}
      </div>
      <details className="mt-1">
        <summary className="flex min-h-11 items-center font-semibold text-[15px]">Show these {seen.length} passes as a table</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[14px] tabular-nums sm:text-[15px]">
            <thead className="text-soft"><tr>{["Station", "Satellite", "Start", "Minutes", "Result"].map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {seen.map((p) => (
                <tr key={p.pass_id} className="border-line border-t">
                  <td className="py-2 pr-3">{forecast.stations.find((s) => s.station_id === p.station_id)?.name}</td>
                  <td className="py-2 pr-3">{forecast.satellites.find((s) => s.satellite_id === p.satellite_id)?.name}</td>
                  <td className="py-2 pr-3">{clock(p.start_ts, zone)}</td>
                  <td className="py-2 pr-3">{minutes(p).toFixed(1)}</td>
                  <td className="py-2">{result.get(p.pass_id) ? "Taken" : "Missed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
