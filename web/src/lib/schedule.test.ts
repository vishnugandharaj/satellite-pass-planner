import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Forecast, Pass } from "./data";
import { elevation, groundTrack, makeSatrec, position } from "./orbit";
import { assignAntennas, bestSchedule } from "./schedule";

const forecast: Forecast = JSON.parse(
  readFileSync(new URL("../../public/data.js", import.meta.url), "utf8").replace(/^window\.DATA=/, "").replace(/;\s*$/, "")
);

const make = (start_ts: number, end_ts: number, pass_id = 1): Pass => ({
  pass_id, start_ts, end_ts, satellite_id: 1, station_id: 1, max_elevation: 45, antenna: null,
});

describe("the scheduler in the browser", () => {
  it("gives every pass the same antenna as the Python scheduler", () => {
    const ours = assignAntennas(forecast.passes, forecast.turnaround_s, 2);
    const different = forecast.passes.filter((p) => ours.get(p.pass_id) !== p.antenna);
    expect(different).toEqual([]);
  });

  it("needs time to turn between satellites", () => {
    const passes = [make(0, 600, 1), make(660, 1260, 2)];
    expect(bestSchedule(passes, 120)).toHaveLength(1);
    expect(bestSchedule(passes, 60)).toHaveLength(2);
  });

  it("never catches less with a second antenna or a faster one", () => {
    const caught = (turn: number, antennas: 1 | 2) => {
      const result = assignAntennas(forecast.passes, turn, antennas);
      return forecast.passes.reduce((sum, p) => sum + (result.get(p.pass_id) ? p.end_ts - p.start_ts : 0), 0);
    };
    expect(caught(120, 2)).toBeGreaterThan(caught(120, 1));
    let last = Infinity;
    for (let turn = 0; turn <= 600; turn += 60) {
      const now = caught(turn, 1);
      expect(now).toBeLessThanOrEqual(last);
      last = now;
    }
  });
});

describe("live positions in the browser", () => {
  it("follow the same path as the Python orbit model", () => {
    const { story } = forecast;
    if (!story) return;
    const orbit = forecast.orbits.find((o) => Number(o.NORAD_CAT_ID) === story.missed.satellite_id)!;
    const middle = (story.missed.start_ts + story.missed.end_ts) / 2;
    const track = groundTrack(makeSatrec(orbit), middle - (story.lap.length - 1) * 60, story.lap.length - 1);
    track.forEach(([lon, lat], i) => {
      expect(Math.abs(lat - story.lap[i][1])).toBeLessThan(0.05);
      if (Math.abs(lat) < 70) expect(Math.abs(((lon - story.lap[i][0] + 540) % 360) - 180)).toBeLessThan(0.05);
    });
  });

  it("climb as high as the Python orbit model says", () => {
    for (const p of forecast.passes.filter((_, i) => i % 40 === 0)) {
      const satrec = makeSatrec(forecast.orbits.find((o) => Number(o.NORAD_CAT_ID) === p.satellite_id)!);
      const station = forecast.stations.find((s) => s.station_id === p.station_id)!;
      let highest = 0;
      for (let ts = p.start_ts; ts <= p.end_ts; ts += 2) highest = Math.max(highest, elevation(satrec, station, ts));
      expect(Math.abs(highest - p.max_elevation)).toBeLessThan(0.7);
    }
  });

  it("work for every satellite in the forecast", () => {
    for (const orbit of forecast.orbits) expect(position(makeSatrec(orbit), forecast.start_ts)).not.toBeNull();
  });
});
