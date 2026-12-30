import { useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { type Forecast, type Pass, clamp } from "@/lib/data";

export interface WeekHandle {
  draw: (amount: number) => void;
}
const DAY = 86400;
const BOX = { w: 760, h: 560, left: 62, right: 744, top: 60, row: 66 };

/** Every pass of the week at one station, one row per day. */
export function Week({ ref, forecast, passes }: { ref?: Ref<WeekHandle>; forecast: Forecast; passes: Pass[] }) {
  const clips = useRef<(SVGRectElement | null)[]>([]);
  // Each row is 24 hours, counted from the start of the forecast.
  const days = Math.min(7, forecast.days);
  const width = BOX.right - BOX.left;

  useImperativeHandle(ref, () => ({
    draw: (amount) => {
      clips.current.forEach((clip, i) => clip?.setAttribute("width", String(clamp(amount * days - i) * width)));
    },
  }));

  const rows = useMemo(
    () =>
      Array.from({ length: days }, (_, i) => {
        const start = forecast.start_ts + i * DAY;
        const x = (ts: number) => BOX.left + ((ts - start) / DAY) * width;
        const y = BOX.top + i * BOX.row;
        const mine = passes.filter((p) => p.start_ts >= start && p.start_ts < start + DAY);
        const path = (list: Pass[], top: number) =>
          list.map((p) => `M${x(p.start_ts).toFixed(1)} ${top}h${Math.max(2, x(p.end_ts) - x(p.start_ts)).toFixed(1)}v20h-${Math.max(2, x(p.end_ts) - x(p.start_ts)).toFixed(1)}z`).join("");
        return {
          y,
          taken: path(mine.filter((p) => p.antenna === 1), y),
          missed: path(mine.filter((p) => p.antenna !== 1), y + 22),
        };
      }),
    [forecast, passes, days, width]
  );

  return (
    <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} className="max-h-full w-full text-[16px]">
      <defs>
        {rows.map((row, i) => (
          <clipPath key={i} id={`week-${i}`}>
            <rect ref={(e) => { clips.current[i] = e; }} x={BOX.left} y={row.y} width="0" height="44" />
          </clipPath>
        ))}
      </defs>
      <g fill="var(--c-ink)" fontWeight="600">
        <rect x={BOX.left} y="16" width="14" height="14" rx="3" fill="var(--c-taken)" />
        <text x={BOX.left + 22} y="29">Taken</text>
        <rect x={BOX.left + 92} y="16" width="14" height="14" rx="3" fill="var(--c-missed)" />
        <text x={BOX.left + 114} y="29">Missed</text>
      </g>
      {rows.map((row, i) => (
        <g key={i}>
          <text x="0" y={row.y + 27} fill="var(--c-soft)">Day {i + 1}</text>
          <path d={`M${BOX.left} ${row.y + 50}H${BOX.right}`} stroke="var(--c-line)" />
          <g clipPath={`url(#week-${i})`}>
            <path d={row.taken} fill="var(--c-taken)" />
            <path d={row.missed} fill="var(--c-missed)" />
          </g>
        </g>
      ))}
    </svg>
  );
}
