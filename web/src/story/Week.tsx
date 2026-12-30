import { useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { useNarrow } from "@/lib/theme";
import { type Forecast, type Pass, clamp, minutes } from "@/lib/data";

export interface WeekHandle {
  draw: (amount: number) => void;
}
const DAY = 86400;
const WIDE = { w: 760, h: 560, top: 34, base: 500, bar: 84, gap: 24 };
const PHONE = { ...WIDE, w: 470, bar: 60, gap: 8 };

/** One bar per day at one station: hours the antenna takes, and hours it misses. */
export function Week({ ref, forecast, passes }: { ref?: Ref<WeekHandle>; forecast: Forecast; passes: Pass[] }) {
  const BOX = useNarrow() ? PHONE : WIDE;
  const bars = useRef<(SVGGElement | null)[]>([]);
  const lost = useRef<(SVGGElement | null)[]>([]);

  const days = useMemo(() => {
    const list = Array.from({ length: Math.min(7, forecast.days) }, (_, i) => {
      const start = forecast.start_ts + i * DAY;
      const mine = passes.filter((p) => p.start_ts >= start && p.start_ts < start + DAY);
      const hours = (some: Pass[]) => some.reduce((sum, p) => sum + minutes(p), 0) / 60;
      return { taken: hours(mine.filter((p) => p.antenna === 1)), missed: hours(mine.filter((p) => p.antenna !== 1)) };
    });
    const most = Math.max(...list.map((d) => d.taken + d.missed), 0.1);
    const scale = (BOX.base - BOX.top) / most;
    return list.map((d) => ({ ...d, takenHeight: d.taken * scale, missedHeight: d.missed * scale }));
  }, [forecast, passes, BOX]);

  // Each day's blue part grows first, then the orange part it loses lands on top.
  useImperativeHandle(ref, () => ({
    draw: (amount) => {
      days.forEach((_, i) => {
        const grow = clamp(amount * 2.6 - i * 0.12);
        const drop = clamp(amount * 2.6 - 1 - i * 0.12);
        const ease = 1 - (1 - grow) ** 3;
        bars.current[i]?.setAttribute("transform", `translate(0 ${BOX.base}) scale(1 ${ease.toFixed(3)}) translate(0 ${-BOX.base})`);
        lost.current[i]?.setAttribute("transform", `translate(0 ${(-50 * (1 - drop) ** 3).toFixed(1)})`);
        lost.current[i]?.setAttribute("opacity", drop.toFixed(3));
      });
    },
  }));

  const width = days.length * BOX.bar + (days.length - 1) * BOX.gap;
  return (
    <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} className="absolute inset-0 size-full">
      {days.map((d, i) => {
        const x = (BOX.w - width) / 2 + i * (BOX.bar + BOX.gap);
        const middle = x + BOX.bar / 2;
        const seam = BOX.base - d.takenHeight;
        return (
          <g key={i} fontWeight="650" textAnchor="middle" fill="#12292d">
            <g ref={(e) => { bars.current[i] = e; }}>
              <rect x={x} y={seam} width={BOX.bar} height={d.takenHeight} rx="8" fill="var(--color-sky)" />
              {d.takenHeight > 60 && <text x={middle} y={BOX.base - 22} fontSize="25">{Math.round(d.taken)} h</text>}
            </g>
            <g ref={(e) => { lost.current[i] = e; }} opacity="0">
              <rect x={x} y={seam - d.missedHeight} width={BOX.bar} height={Math.max(0, d.missedHeight - 5)} rx="8" fill="var(--color-flame)" />
              {d.missedHeight > 44 && <text x={middle} y={seam - d.missedHeight + 36} fontSize="25">{Math.round(d.missed)} h</text>}
            </g>
            <text x={middle} y={BOX.base + 34} fontSize="20" fill="var(--color-mist)">Day {i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}
