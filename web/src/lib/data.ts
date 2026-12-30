/** The forecast that build.py writes to data.js, plus small helpers for reading it. */
export interface Satellite {
  satellite_id: number;
  name: string;
  fleet: string;
  sensor: string;
  inclination: number;
  altitude_km: number;
  orbit_epoch: string;
}
export interface Station {
  station_id: number;
  name: string;
  latitude: number;
  longitude: number;
}
export interface Pass {
  pass_id: number;
  satellite_id: number;
  station_id: number;
  start_ts: number;
  end_ts: number;
  max_elevation: number;
  /** 1 = today's antenna, 2 = only a second one could, null = missed even with two */
  antenna: 1 | 2 | null;
}
export interface StoryPass {
  satellite_id: number;
  start_ts: number;
  end_ts: number;
  max_elevation: number;
  antenna: 1 | 2 | null;
  elevation: number[];
  azimuth: number[];
  passes_this_week: number;
}
export interface Story {
  station_id: number;
  t0: number;
  step: number;
  taken: StoryPass;
  missed: StoryPass;
  lap: [number, number][];
}
export interface Forecast {
  start_ts: number;
  days: number;
  min_elevation: number;
  turnaround_s: number;
  notes: string[];
  satellites: Satellite[];
  stations: Station[];
  passes: Pass[];
  orbits: Record<string, string>[];
  story: Story | null;
}

declare global {
  interface Window {
    DATA?: Forecast;
  }
}

export const REPO = "https://github.com/vishnugandharaj/satellite-pass-planner";

export type Zone = "Asia/Tokyo" | "UTC";
export const zoneName = (zone: Zone) => (zone === "UTC" ? "UTC" : "JST");

const formatters = new Map<string, Intl.DateTimeFormat>();
function format(ts: number, zone: Zone, options: Intl.DateTimeFormatOptions) {
  const key = zone + JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...options });
    formatters.set(key, formatter);
  }
  return formatter.format(ts * 1000);
}
export const clock = (ts: number, zone: Zone = "Asia/Tokyo") =>
  format(ts, zone, { hour: "2-digit", minute: "2-digit" });
export const day = (ts: number, zone: Zone = "Asia/Tokyo") =>
  format(ts, zone, { weekday: "short", day: "numeric", month: "short" });
export const weekday = (ts: number, zone: Zone = "Asia/Tokyo") => format(ts, zone, { weekday: "long" });

export const whole = (n: number) => Math.round(n).toLocaleString("en");
export const minutes = (p: { start_ts: number; end_ts: number }) => (p.end_ts - p.start_ts) / 60;
export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
