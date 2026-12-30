import { Mountain, RadioTower, Satellite } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import SmoothTab from "@/components/kokonutui/smooth-tab";
import CountUp from "@/components/reactbits/CountUp";
import { Segmented } from "@/components/watermelon/segmented";
import { type Forecast, type Pass, type Zone, minutes, whole } from "@/lib/data";
import { type Antenna, assignAntennas } from "@/lib/schedule";
import { chartColours } from "@/lib/theme";
import { LiveMap } from "./LiveMap";
import { ShareBars } from "./ShareBars";
import { Sky } from "./Sky";

const caught = (passes: Pass[], result: Map<number, Antenna>) =>
  passes.reduce((sum, p) => sum + (result.get(p.pass_id) ? minutes(p) : 0), 0);

export default function Dashboard({ forecast, dark }: { forecast: Forecast; dark: boolean }) {
  const colours = chartColours("sunrise", dark);
  const usual = forecast.turnaround_s / 60;
  const [station, setStation] = useState("all");
  const [fleet, setFleet] = useState("all");
  const [antennas, setAntennas] = useState<"1" | "2">("1");
  const [turning, setTurning] = useState(usual);
  const [zone, setZone] = useState<Zone>("Asia/Tokyo");
  const calmTurning = useDeferredValue(turning); // the slider stays smooth while charts catch up

  // The schedule always covers every satellite. Filters only change what is shown.
  const standard = useMemo(() => assignAntennas(forecast.passes, forecast.turnaround_s, 1), [forecast]);
  const one = useMemo(() => assignAntennas(forecast.passes, calmTurning * 60, 1), [forecast, calmTurning]);
  const two = useMemo(() => assignAntennas(forecast.passes, calmTurning * 60, 2), [forecast, calmTurning]);
  const result = antennas === "2" ? two : one;

  const fleets = useMemo(() => [...new Set(forecast.satellites.map((s) => s.fleet))].sort(), [forecast]);
  const shownStations = useMemo(() => forecast.stations.filter((s) => station === "all" || String(s.station_id) === station), [forecast, station]);
  const shownFleets = useMemo(() => fleets.filter((f) => fleet === "all" || f === fleet), [fleets, fleet]);
  const passes = useMemo(() => {
    const satellites = new Set(forecast.satellites.filter((s) => fleet === "all" || s.fleet === fleet).map((s) => s.satellite_id));
    const places = new Set(shownStations.map((s) => s.station_id));
    return forecast.passes.filter((p) => satellites.has(p.satellite_id) && places.has(p.station_id));
  }, [forecast, fleet, shownStations]);

  const possible = passes.reduce((sum, p) => sum + minutes(p), 0);
  const now = caught(passes, result);
  const share = possible ? Math.round((now / possible) * 100) : 0;
  const [firstShare] = useState(share); // start at the true figure and only animate changes
  const change = Math.round(now - caught(passes, standard));
  const extra = Math.round(caught(passes, two) - caught(passes, one));
  const where = station === "all" ? `the ${forecast.stations.length} stations` : shownStations[0].name;
  const who = fleet === "all" ? "" : ` with ${fleet}`;
  const changed = antennas === "2" || turning !== usual;

  const stationOptions = [{ id: "all", label: "All stations" }, ...forecast.stations.map((s) => ({ id: String(s.station_id), label: s.name }))];
  const fleetOptions = [{ id: "all", label: "All fleets" }, ...fleets.map((f) => ({ id: f, label: f }))];
  const place = station === "all" ? forecast.stations.find((s) => s.station_id === forecast.story?.station_id) ?? forecast.stations[0] : shownStations[0];
  const stationRows = useMemo(() => shownStations.map((s) => ({ name: s.name, passes: passes.filter((p) => p.station_id === s.station_id) })), [shownStations, passes]);
  const fleetRows = useMemo(() => {
    const fleetOf = new Map(forecast.satellites.map((s) => [s.satellite_id, s.fleet]));
    return shownFleets.map((f) => ({ name: f, passes: passes.filter((p) => fleetOf.get(p.satellite_id) === f) }));
  }, [forecast, shownFleets, passes]);

  return (
    <div className="pt-10 lg:pt-14">
      <div className="shell">
        <h2 className="text-[clamp(34px,4.6vw,60px)]">Now you run the stations</h2>
        <p className="mt-4 max-w-[60ch] text-[clamp(17px,1.4vw,19px)] text-soft">
          Add an antenna or change how fast it turns, and the whole week is scheduled again in your browser.
        </p>

        <div className="mt-10 grid gap-x-14 gap-y-8 lg:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col gap-7">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="whitespace-nowrap font-semibold">Each station has</span>
              <Segmented label="Antennas at each station" value={antennas} onChange={setAntennas}
                options={[{ id: "1", label: "One antenna" }, { id: "2", label: "Two antennas" }]} />
            </div>
            <label className="block">
              <span className="flex justify-between font-semibold">
                Time to turn between satellites
                <span className="tabular-nums">{turning === 0 ? "None" : `${turning} min`}</span>
              </span>
              <input type="range" min={0} max={10} step={0.5} value={turning} onChange={(e) => setTurning(Number(e.target.value))}
                aria-valuetext={`${turning} minutes`} style={{ "--fill": `${turning * 10}%` } as React.CSSProperties} />
              <span className="flex justify-between text-[14px] text-soft"><span>Instant</span><span>10 min</span></span>
            </label>
          </div>
          <div aria-live="polite" className="lg:border-line lg:border-l lg:pl-14">
            <p className="font-semibold text-[clamp(72px,9vw,124px)] leading-[0.9] tracking-[-0.045em]">
              <CountUp from={firstShare} to={share} duration={0.6} suffix="%" />
            </p>
            <p className="mt-4 max-w-[40ch] text-lg">
              of possible contact time{who} is taken by {where}. <b>{whole(possible - now)} minutes</b> are missed this week.
            </p>
            <p className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 text-soft">
              {changed ? (
                <>
                  {change === 0 ? "No change from" : `${whole(Math.abs(change))} minutes ${change > 0 ? "more" : "less"} than`} one antenna turning in {usual} min.
                  <button type="button" onClick={() => { setAntennas("1"); setTurning(usual); }} className="press min-h-11 font-semibold text-ink underline underline-offset-4">Reset</button>
                </>
              ) : (
                `A second antenna at ${station === "all" ? "every station" : where} would win back ${whole(extra)} of them.`
              )}
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-3 border-line border-t pt-6">
          <div className="max-md:hidden"><Segmented label="Station" value={station} onChange={setStation} options={stationOptions} /></div>
          <div className="max-md:hidden"><Segmented label="Fleet" value={fleet} onChange={setFleet} options={fleetOptions} /></div>
          {([["Station", station, setStation, stationOptions], ["Fleet", fleet, setFleet, fleetOptions]] as const).map(([label, value, set, options]) => (
            <select key={label} aria-label={label} value={value} onChange={(e) => set(e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 md:hidden">
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 font-medium text-[15px]">
          <span className="flex items-center gap-2"><i className="size-4 rounded bg-taken" />Taken</span>
          <span className="flex items-center gap-2"><i className="size-4 rounded bg-missed" />Missed</span>
          <Segmented className="ml-auto" label="Time zone" value={zone} onChange={setZone} options={[{ id: "Asia/Tokyo", label: "JST" }, { id: "UTC", label: "UTC" }]} />
        </div>
        <SmoothTab className="mt-6 gap-6" label="Views" swipe={false} items={[
          { id: "stations", title: "Stations", icon: RadioTower, content: <ShareBars title="Which station misses the most?" note="Each full bar is all the time a station could spend talking this week." rows={stationRows} result={result} colours={colours} /> },
          { id: "fleets", title: "Fleets", icon: Satellite, content: <ShareBars title="Which fleet gets heard?" note="The schedule only counts minutes, so when two satellites clash it tends to favour the longer pass." rows={fleetRows} result={result} colours={colours} /> },
          { id: "sky", title: "Sky", icon: Mountain, content: <Sky forecast={forecast} passes={passes} station={place} result={result} antennas={antennas === "2" ? 2 : 1} zone={zone} /> },
        ]} />
      </div>

      <div className="sky-day mt-20 py-20 lg:mt-28 lg:py-28">
        <div className="shell">
          <h2 className="mb-10 text-[clamp(34px,4.6vw,60px)]">Where they are right now</h2>
          <LiveMap forecast={forecast} passes={passes} stations={shownStations} fleet={fleet} result={result} zone={zone} colours={chartColours("day", dark)} />
        </div>
      </div>
    </div>
  );
}
