import { useMemo } from "react";
import { type Pass, minutes, whole } from "@/lib/data";
import type { Antenna } from "@/lib/schedule";
import { type Colours, useNarrow } from "@/lib/theme";
import { FONT, tooltipStyle, useChart } from "./useChart";

interface Props {
  title: string;
  note: string;
  rows: { name: string; passes: Pass[] }[];
  result: Map<number, Antenna>;
  colours: Colours;
}

/** One thick bar per station or fleet: how much of its contact time is taken. */
export function ShareBars({ title, note, rows, result, colours }: Props) {
  const narrow = useNarrow();
  const totals = useMemo(
    () =>
      rows.map(({ name, passes }) => {
        let [possible, taken] = [0, 0];
        for (const p of passes) {
          possible += minutes(p);
          if (result.get(p.pass_id)) taken += minutes(p);
        }
        return { name, count: passes.length, taken, missed: possible - taken, share: possible ? Math.round((taken / possible) * 100) : 0 };
      }),
    [rows, result]
  );
  const option = useMemo(() => {
    const text = { fontFamily: FONT, fontWeight: 650 };
    const category = { type: "category", inverse: true, axisLine: { show: false }, axisTick: { show: false }, data: totals.map((t) => t.name) };
    const label = (name: "taken" | "missed", color: string) => ({
      ...text, show: true, color, fontSize: narrow ? 16 : 20, position: name === "taken" ? "insideLeft" : "insideRight", distance: narrow ? 10 : 18,
      formatter: ({ value }: { value: number }) => (value < (narrow ? 14 : 12) ? "" : narrow ? `${value}%` : `${value}% ${name}`),
    });
    return {
      animationDuration: 500, animationDurationUpdate: 350, animationEasing: "cubicOut", animationEasingUpdate: "cubicOut",
      grid: { left: narrow ? 92 : 168, right: narrow ? 0 : 150, top: 0, bottom: 0 },
      tooltip: { ...tooltipStyle(colours), trigger: "axis", axisPointer: { type: "none" }, formatter: (items: { dataIndex: number }[]) => {
        const t = totals[items[0].dataIndex];
        return `<b>${t.name}</b><br>${whole(t.taken)} min taken<br>${whole(t.missed)} min missed<br>${whole(t.count)} passes`;
      } },
      xAxis: { type: "value", max: 100, show: false },
      yAxis: [
        { ...category, axisLabel: { ...text, color: colours.ink, fontSize: narrow ? 14 : 19, align: "left", margin: narrow ? 92 : 168, formatter: (n: string) => (narrow ? n.replace("/", "/\n") : n) } },
        { ...category, position: "right", axisLabel: { ...text, show: !narrow, color: colours.soft, fontWeight: 500, fontSize: 15, align: "right", margin: 150, formatter: (_: string, i: number) => `${whole(totals[i].missed)} min missed` } },
      ],
      series: [
        { type: "bar", stack: "share", barWidth: narrow ? 44 : 54, data: totals.map((t) => (t.count ? t.share : 0)), label: label("taken", colours.onTaken),
          itemStyle: { color: colours.taken, borderRadius: 10, borderColor: colours.surface, borderWidth: 2 }, emphasis: { disabled: true } },
        { type: "bar", stack: "share", data: totals.map((t) => (t.count ? 100 - t.share : 0)), label: label("missed", colours.onMissed),
          itemStyle: { color: colours.missed, borderRadius: 10, borderColor: colours.surface, borderWidth: 2 }, emphasis: { disabled: true } },
      ],
    };
  }, [totals, colours, narrow]);
  const { box } = useChart(option);
  return (
    <div>
      <h3 className="text-[clamp(24px,2.6vw,34px)]">{title}</h3>
      <p className="mt-1.5 max-w-[70ch] text-soft">{note}</p>
      <div ref={box} role="img" className="mt-7" style={{ height: totals.length * (narrow ? 66 : 82) }}
        aria-label={totals.map((t) => (t.count ? `${t.name}: ${t.share}% taken, ${whole(t.missed)} minutes missed` : `${t.name}: no passes`)).join(". ")} />
    </div>
  );
}
