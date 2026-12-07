/** @jsxRuntime automatic */
"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawChart, layoutWidth, SSR_WIDTH, type ChartModel } from "./chart-draw";

// Measures the container and lays the chart out at its real width, so one SVG
// unit is one CSS pixel and labels stay at their standard size in any panel.
//
// ⚖️ WHY A CLIENT ISLAND AND NOT A CLIENT CHART. Chart.tsx stays
// server-renderable, so a static panel can still pass a `format` FUNCTION to
// Chart from a server component. Chart applies `format` on the server and
// hands this component a model of plain data (strings and numbers), which is
// all that can cross into a client component. Only the measuring is client.
//
// The server render, and the first client render before the effect, lay out
// at SSR_WIDTH; the height is fixed in px from the start, so correcting the
// width after hydration never moves the content below the chart.

// useLayoutEffect measures before the first client paint; on the server it
// would warn, and there is nothing to measure there anyway.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function ChartCanvas({ model }: { model: ChartModel }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = (measured: number) => {
      const next = layoutWidth(measured);
      if (next !== null) setWidth((prev) => (prev === next ? prev : next));
    };
    update(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    // contentRect is in the element's own CSS px, so the estate's display
    // scale (`zoom` on the root) scales the chart like everything else.
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) update(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full min-w-0" data-chart-width={width ?? undefined}>
      {drawChart(model, width ?? SSR_WIDTH)}
    </div>
  );
}
