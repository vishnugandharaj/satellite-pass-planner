import { CustomChart, BarChart, HeatmapChart, LinesChart, ScatterChart } from "echarts/charts";
import { DataZoomComponent, GeoComponent, GridComponent, MarkLineComponent, TooltipComponent, VisualMapComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

// Only the parts of ECharts this page uses, to keep the download small.
echarts.use([
  CustomChart, BarChart, HeatmapChart, LinesChart, ScatterChart,
  DataZoomComponent, GeoComponent, GridComponent, MarkLineComponent, TooltipComponent, VisualMapComponent, CanvasRenderer,
]);
export { echarts };
export type Chart = echarts.ECharts;

/** Creates an ECharts chart, keeps it the right size, and redraws when `option` changes. */
export function useChart(option: Record<string, unknown>, setup?: (chart: Chart) => void) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<Chart | null>(null);
  const ready = useRef(setup);
  useEffect(() => {
    if (!box.current) return;
    const made = echarts.init(box.current);
    chart.current = made;
    ready.current?.(made);
    const watcher = new ResizeObserver(() => made.resize());
    watcher.observe(box.current);
    return () => {
      watcher.disconnect();
      made.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    chart.current?.setOption(option);
  }, [option]);
  return { box, chart };
}

export const tooltipStyle = (c: { surface: string; line: string; ink: string }) => ({
  confine: true,
  backgroundColor: c.surface,
  borderColor: c.line,
  padding: [10, 14],
  textStyle: { color: c.ink, fontFamily: "Instrument Sans Variable, sans-serif", fontSize: 14 },
  extraCssText: "border-radius:10px;box-shadow:0 8px 28px rgb(0 0 0/.14);line-height:1.5",
});
export const FONT = "Instrument Sans Variable, sans-serif";
