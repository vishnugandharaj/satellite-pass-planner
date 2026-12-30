/** Where a satellite is right now, worked out in the browser with SGP4. */
import { type GeoPermissibleObjects, geoEquirectangular, geoStream } from "d3-geo";
import {
  degreesLat, degreesLong, degreesToRadians, ecfToLookAngles, eciToEcf, eciToGeodetic, gstime, json2satrec, propagate, radiansToDegrees,
  type SatRec,
} from "satellite.js";
import type { Station } from "./data";

export type LonLat = [number, number];

export const makeSatrec = (orbit: Record<string, string>): SatRec =>
  json2satrec(orbit as unknown as Parameters<typeof json2satrec>[0]);

/** [longitude, latitude] under the satellite, or null if the orbit model fails. */
export function position(satrec: SatRec, ts: number): LonLat | null {
  const date = new Date(ts * 1000);
  const state = propagate(satrec, date);
  if (!state || !state.position || typeof state.position === "boolean") return null;
  const place = eciToGeodetic(state.position, gstime(date));
  const lonLat: LonLat = [degreesLong(place.longitude), degreesLat(place.latitude)];
  return lonLat.every(Number.isFinite) ? lonLat : null;
}

/** One point per minute. */
export function groundTrack(satrec: SatRec, start: number, minutes: number): LonLat[] {
  const points: LonLat[] = [];
  for (let m = 0; m <= minutes; m++) {
    const p = position(satrec, start + m * 60);
    if (p) points.push(p);
  }
  return points;
}

/** Break a path where it leaves one edge of the map and comes back on the other. */
export function splitAtDateLine(points: LonLat[]): LonLat[][] {
  const parts: LonLat[][] = [[]];
  points.forEach((p, i) => {
    if (i && Math.abs(p[0] - points[i - 1][0]) > 180) parts.push([]);
    parts[parts.length - 1].push(p);
  });
  return parts.filter((part) => part.length > 1);
}

/** Cut a shape where it crosses the edge of a flat map. d3 also handles shapes over a pole. */
export function flatten(shape: GeoPermissibleObjects): LonLat[][] {
  const rings: LonLat[][] = [];
  const flat = geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).precision(0);
  geoStream(shape, flat.stream({
    point: (x, y) => rings[rings.length - 1]?.push([x, -y]),
    lineStart: () => rings.push([]),
    lineEnd() {},
    polygonStart() {},
    polygonEnd() {},
  }));
  return rings.filter((ring) => ring.length > 2);
}

/** How far a station can reach, in degrees around the Earth, for a satellite at this height. */
export function reachDegrees(altitudeKm: number, minElevation: number) {
  const e = (minElevation * Math.PI) / 180;
  return ((Math.acos((6371 / (6371 + altitudeKm)) * Math.cos(e)) - e) * 180) / Math.PI;
}

/** How high the satellite is above a station's horizon, in degrees. */
export function elevation(satrec: SatRec, station: Station, ts: number) {
  const date = new Date(ts * 1000);
  const state = propagate(satrec, date);
  if (!state || !state.position || typeof state.position === "boolean") return 0;
  const observer = { latitude: degreesToRadians(station.latitude), longitude: degreesToRadians(station.longitude), height: 0 };
  return radiansToDegrees(ecfToLookAngles(observer, eciToEcf(state.position, gstime(date))).elevation);
}
