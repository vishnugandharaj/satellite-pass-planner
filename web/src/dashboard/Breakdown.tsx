import { useMemo } from "react";
import { type Forecast, type Pass, type Station, minutes, whole } from "@/lib/data";
import type { Antenna } from "@/lib/schedule";
import { type Colours, useNarrow } from "@/lib/theme";
import { FONT, tooltipStyle, useChart } from "./useChart";

interface Props {
  forecast: Forecast;
  passes: Pass[];
  stations: Station[];
  fleets: string[];
  result: Map<number, Antenna>;
  colours: Colours;
}
function totals(passes: Pass[], result: Map<number, Antenna>) {
  let [possible, taken] = [0, 0];
  for (const p of passes) {
    possible += minutes(p);
    if (result.get(p.pass_id)) taken += minutes(p);
  }
  return { count: passes.length, possible, taken, missed: possible - taken, share: possible ? taken / possible : 0 };
}

export function StationBars({ passes, stations, result, colours }: Props) {
  const narrow = useNarrow();
  const rows = useMemo(
    () => stations.map((s) => ({ name: s.name, ...totals(passes.filter((p) => p.station_id === s.station_id), result) })),
    [passes, stations, result]
  );
  const option = useMemo(() => {
    const series = (name: "taken" | "missed", colour: string, text: string) => ({
      type: "bar", stack: "time", name, barWidth: 34,
      itemStyle: { color: colour, borderRadius: 4, borderColor: colours.surface, borderWidth: 1 },
      emphasis: { disabled: true },
      label: { show: true, color: text, fontFamily: FONT, fontWeight: 600, fontSize: 14,
        formatter: ({ value }: { value: number }) => (value > (narrow ? 1300 : 450) ? whole(value) : "") },
      data: rows.map((r) => r[name]),
    });
    return {
      animationDurationUpdate: 250, animationDuration: 0,
      grid: { left: 88, right: 16, top: 6, bottom: 34 },
      tooltip: { ...tooltipStyle(colours), trigger: "axis", axisPointer: { type: "none" },
        formatter: (items: { dataIndex: number }[]) => {
          const r = rows[items[0].dataIndex];
          return `<b>${r.name}</b><br>${whole(r.taken)} min taken (${Math.round(r.share * 100)}%)<br>${whole(r.missed)} min missed<br>${whole(r.count)} passes`;
        } },
      xAxis: { type: "value", splitNumber: 4, axisLabel: { color: colours.soft, fontFamily: FONT, fontSize: 13, hideOverlap: true, formatter: (v: number) => whole(v) }, splitLine: { lineStyle: { color: colours.line } } },
      yAxis: { type: "category", inverse: true, data: rows.map((r) => r.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: colours.ink, fontFamily: FONT, fontSize: 15, fontWeight: 600 } },
      series: [series("taken", colours.taken, "#fff"), series("missed", colours.missed, "#12292d")],
    };
  }, [rows, colours, narrow]);
  const { box } = useChart(option);
  return (
    <div>
      <p className="mb-4 text-soft">Contact minutes in the whole forecast. The full bar is what a station could have if its antennas never had to choose.</p>
      <div ref={box} role="img" aria-label={rows.map((r) => `${r.name}: ${whole(r.taken)} minutes taken, ${whole(r.missed)} missed`).join(". ")}
        style={{ height: rows.length * 62 + 44 }} />
    </div>
  );
}

export function FleetHeatmap({ forecast, passes, stations, fleets, result, colours }: Props) {
  const narrow = useNarrow();
  const cells = useMemo(() => {
    const fleetOf = new Map(forecast.satellites.map((s) => [s.satellite_id, s.fleet]));
    return fleets.flatMap((fleet, y) =>
      stations.map((s, x) => {
        const t = totals(passes.filter((p) => p.station_id === s.station_id && fleetOf.get(p.satellite_id) === fleet), result);
        return { value: [x, y, t.count ? Math.round(t.share * 100) : "-"], fleet, station: s.name, ...t, label: { color: t.share >= 0.72 === colours.dark ? "#0f191b" : "#fff" } };
      })
    );
  }, [forecast, passes, stations, fleets, result, colours]);
  const option = useMemo(() => {
    const axis = { axisLine: { show: false }, axisTick: { show: false }, splitArea: { show: false } };
    const text = { color: colours.ink, fontFamily: FONT, fontWeight: 600, fontSize: narrow ? 10.5 : 15 };
    return {
      animationDurationUpdate: 250, animationDuration: 0,
      grid: { left: narrow ? 74 : 140, right: narrow ? 0 : 8, top: 34, bottom: 8 },
      tooltip: { ...tooltipStyle(colours), formatter: ({ data: d }: { data: (typeof cells)[number] }) =>
        `<b>${d.fleet}</b> at ${d.station}<br>${d.count ? `${whole(d.taken)} of ${whole(d.possible)} min taken` : "No passes in this forecast"}<br>${whole(d.count)} passes` },
      xAxis: { type: "category", position: "top", data: stations.map((s) => s.name), axisLabel: { ...text, interval: 0 }, ...axis },
      yAxis: { type: "category", inverse: true, data: fleets.map((f) => f.replace("/", narrow ? "/\n" : "/")), axisLabel: text, ...axis },
      visualMap: { show: false, min: 40, max: 100, inRange: { color: [colours.low, colours.high] } },
      series: [{
        type: "heatmap", data: cells, itemStyle: { borderColor: colours.surface, borderWidth: 3, borderRadius: 8 },
        emphasis: { itemStyle: { borderColor: colours.ink, borderWidth: 2 } },
        label: { show: true, fontFamily: FONT, fontWeight: 600, fontSize: narrow ? 14 : 18, formatter: ({ value }: { value: (number | string)[] }) => (value[2] === "-" ? "" : `${value[2]}%`) },
      }],
    };
  }, [cells, colours, narrow, stations, fleets]);
  const { box } = useChart(option);
  return (
    <div>
      <p className="mb-4 text-soft">Share of each fleet's possible contact time that the station takes. The schedule only counts minutes, so when two satellites clash it tends to favour the longer pass.</p>
      <div ref={box} role="img" aria-label={cells.map((c) => `${c.fleet} at ${c.station}: ${c.count ? `${c.value[2]}%` : "no passes"}`).join(". ")}
        style={{ height: fleets.length * (fleets.length < 3 ? 110 : 76) + 42 }} />
    </div>
  );
}
