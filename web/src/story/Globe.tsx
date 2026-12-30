import { geoCircle, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { LAND } from "@/lib/land";
import type { Station } from "@/lib/data";
import type { LonLat } from "@/lib/orbit";
import type { Colours } from "@/lib/theme";

export interface GlobeHandle {
  draw: (lap: number) => void;
}
interface GlobeProps {
  ref?: Ref<GlobeHandle>;
  track: LonLat[];
  station: Station;
  altitude: number;
  reachDegrees: number;
  name: string;
  colours: Colours;
}

/** A globe that turns with the satellite. `draw(0..1)` places it along one lap. */
export function Globe({ ref, track, station, altitude, reachDegrees, name, colours }: GlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef(0);

  const draw = (lap: number) => {
    last.current = lap;
    const element = canvas.current;
    const c = element?.getContext("2d");
    if (!element || !c) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const { clientWidth: w, clientHeight: h } = element;
    if (!w || !h) return;
    if (element.width !== Math.round(w * ratio) || element.height !== Math.round(h * ratio)) {
      element.width = Math.round(w * ratio);
      element.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);

    const at = lap * (track.length - 1);
    const i = Math.min(track.length - 2, Math.floor(at));
    const here = geoInterpolate(track[i], track[i + 1])(at - i);
    const r = Math.min(w, h) * 0.4;
    // Look at the satellite, but not straight down on the poles.
    const projection = geoOrthographic().scale(r).translate([w / 2, h / 2]).rotate([-here[0] + 14, -here[1] * 0.75]);
    const path = geoPath(projection, c);

    c.beginPath();
    c.arc(w / 2, h / 2, r, 0, 7);
    c.fillStyle = colours.panel;
    c.fill();
    c.beginPath();
    for (const polygon of LAND) path(polygon);
    c.fillStyle = colours.land;
    c.fill();

    // The area where the station can see this satellite
    c.beginPath();
    path(geoCircle().center([station.longitude, station.latitude]).radius(reachDegrees)());
    c.fillStyle = `${colours.taken}45`;
    c.fill();
    c.strokeStyle = colours.taken;
    c.lineWidth = 1.5;
    c.stroke();

    const done = [...track.slice(0, i + 1), here];
    const spot = projection(here) ?? [w / 2, h / 2];
    c.beginPath();
    path({ type: "LineString", coordinates: done });
    c.strokeStyle = colours.missed;
    c.lineWidth = 3;
    c.lineJoin = c.lineCap = "round";
    c.stroke();

    const facing = geoPath(projection)({ type: "Point", coordinates: [station.longitude, station.latitude] });
    if (facing) {
      const [x, y] = projection([station.longitude, station.latitude])!;
      c.beginPath();
      c.arc(x, y, 5, 0, 7);
      c.fillStyle = colours.ink;
      c.fill();
      label(c, station.name, x, y + 48, colours, "center"); // clear of the satellite when it arrives
    }

    // The satellite floats at its true height above the surface
    const lift = 1 + altitude / 6371;
    const [sx, sy] = [w / 2 + (spot[0] - w / 2) * lift, h / 2 + (spot[1] - h / 2) * lift];
    c.save();
    c.translate(sx, sy);
    c.rotate(-0.3);
    c.fillStyle = colours.missed;
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    for (const x of [-33, 11]) {
      c.beginPath();
      c.roundRect(x, -8, 22, 16, 2);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.roundRect(-8, -10, 16, 20, 3);
    c.fillStyle = "#fff";
    c.strokeStyle = "#12292d";
    c.fill();
    c.stroke();
    c.restore();
    label(c, name, sx, sy - 24, colours, "center");
  };

  useImperativeHandle(ref, () => ({ draw }));
  useEffect(() => {
    draw(last.current);
    const watcher = new ResizeObserver(() => draw(last.current));
    if (canvas.current) watcher.observe(canvas.current);
    document.fonts?.ready.then(() => draw(last.current)).catch(() => undefined);
    return () => watcher.disconnect();
  });

  return <canvas ref={canvas} className="absolute inset-0 size-full" />;
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, colours: Colours, align: CanvasTextAlign) {
  c.font = '600 17px "Instrument Sans Variable", sans-serif';
  c.textAlign = align;
  c.lineWidth = 5;
  c.lineJoin = "round";
  c.strokeStyle = colours.surface;
  c.strokeText(text, x, y);
  c.fillStyle = colours.ink;
  c.fillText(text, x, y);
}
