/** @jsxRuntime automatic */
"use client";
import { useState } from "react";
import { Panel } from "./Panel";
import { Segmented } from "./Filters";
import type { ReactNode } from "react";
import { Chart, ChartTable, drawnSeries, type ChartProps, type ChartView } from "./Chart";

// A chart, its table, and the control that switches them, in one panel.
//
// ⚖️ WHY THIS IS ONE COMPONENT AND NOT FOUR. Composing Panel + Segmented +
// Chart + ChartTable by hand works, and is four chances to leave the table
// out. The table is not a nicety here: both grey series measure under 3:1
// against the panel surface, and the validator calls that relief-required.
// Taking the whole panel is one chance instead of four.
//
// The view is local state rather than a prop: which representation somebody is
// looking at is not application state, and lifting it would put a useState in
// every board for no gain. An app that genuinely needs it in the URL should
// use useUrlState and compose the pieces itself.

export interface ChartPanelProps extends Omit<ChartProps, "className"> {
  /** Panel title. The chart's own `title` stays the accessible name. */
  heading?: string;
  /** "Updated 11:30 · HubSpot". Name the source. */
  freshness?: string;
  /** Href for "How it's counted". Methodology never sits in the body. */
  howCounted?: string;
  defaultView?: ChartView;
  /**
   * The table view, when the auto-generated one is not the right table
   * (v3.16): a Ledger with the test state, the base and the submissions
   * beside the estimate. Replaces ChartTable when given.
   *
   * ⚖️ IT IS STILL THE CHART'S TABLE. Same numbers, same order as the chart:
   * it may add columns, it may not drop the ones the chart draws.
   */
  table?: ReactNode;
  className?: string;
}

export function ChartPanel({
  heading,
  freshness,
  howCounted,
  defaultView = "chart",
  table,
  className = "",
  ...chart
}: ChartPanelProps) {
  const [view, setView] = useState<ChartView>(defaultView);

  return (
    <Panel
      title={heading ?? chart.title}
      freshness={freshness}
      howCounted={howCounted}
      className={className}
      actions={
        <Segmented
          label="Panel view"
          value={view}
          onChange={setView}
          options={[
            { value: "chart", label: "Chart" },
            { value: "table", label: "Table" },
          ]}
        />
      }
      /* The table draws its own row padding and wants the panel's edges. */
      flush={view === "table"}
    >
      {view === "chart" ? (
        <Chart {...chart} />
      ) : (
        (table ?? (
          <ChartTable
            series={drawnSeries(chart.series, chart.fold)}
            title={chart.title}
            format={chart.format}
            kind={chart.kind === "interval" ? chart.kind : undefined}
          />
        ))
      )}
    </Panel>
  );
}
