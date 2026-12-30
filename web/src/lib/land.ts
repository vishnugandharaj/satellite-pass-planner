import { geoArea } from "d3-geo";
import type { Polygon } from "geojson";
import rings from "../land.json";
import type { LonLat } from "./orbit";

// d3 reads a ring drawn the "wrong" way round as everything except that shape.
export const LAND = (rings as LonLat[][]).map((ring): Polygon => {
  const polygon: Polygon = { type: "Polygon", coordinates: [ring] };
  return geoArea(polygon) > 2 * Math.PI ? { type: "Polygon", coordinates: [[...ring].reverse()] } : polygon;
});
