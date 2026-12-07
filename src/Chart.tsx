/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import {
  chartConfigError,
  seriesBudgetError,
  seriesColour,
  sharedCeiling,
  stackTotals,
  targetValues,
  yDomain,
  yTicks,
  type ChartKind,
  type ChartMarker,
  type ChartTarget,
  type Series,
} from "./chart-logic";
import type { ChartModel } from "./chart-draw";
import { ChartCanvas } from "./ChartCanvas";
import { Notice } from "./Status";

// Line and bar charts for the app layer.
//
// ⚖️ CHART FIRST. If a shape answers the question faster than the numbers do —
// a drop-off, a trend, a gap to target — the panel leads with the chart and
// the table sits behind the segmented control. ⛔ No page runs three tables in
// a row. The table is never dropped though: every chart has one, with the same
// numbers in the same order, which is also the relief the contrast measurement
// below requires.
//
// 🔴 SQUARE MARKS. No rounded bar tops, no gradient fills, no glows. This is
// the one place the house chart rules and the general dataviz guidance
// disagree (that guidance asks for 4px rounded data-ends), and CGSI wins.
//
// 🔴 THREE GREY STEPS, MEASURED NOT ASSUMED (v0.2 standard, re-measured 22 Oct
// 2026: worst adjacent ΔE 20.4 dark, 20.7 light; four steps fail). Plus the
// accent for the one series that matters, and at most one further hue: the
// info comparator, or sage for a goodness measure. Five series is the ceiling.
// All of it is enforced in chart-logic.ts, and over budget the component
// renders the reason rather than an unreadable chart.
//
// 🔴 DIRECT LABELS ARE NOT OPTIONAL. series-3 measures 2.03:1 against the dark
// surface, under the 3:1 a graphical object needs, which obliges visible
// labels or a table view. This ships both. Identity never rests on colour.
//
// ⚖️ KINDS (v3.14): line, bar, hbar (ranked categories, value at the bar end),
// stacked, and stack100 (part of a whole). Partial periods draw hollow and
// dashed; projected points draw on a dashed tail. Reference lines (Today,
// Deadline) are thin rules in --color-text-3, never a hue. A target is a
// dashed PAPER line, one value or a curve — ⛔ never amber.
//
// ⛔ ONE AXIS. Never two y-scales. Two measures of different scale are two
// charts, small multiples, or both indexed to a common base.
//
// 🔴 LABELS ARE PIXELS, THE PLOT STRETCHES (v3.15). Chart builds a model of
// plain data here, formatting every string on whichever side it runs, and
// ChartCanvas lays it out at the container's measured width. See
// chart-draw.tsx for the layout and ChartCanvas.tsx for why only the
// measuring is a client component.

export interface ChartProps {
  kind: ChartKind;
  series: Series[];
  /**
   * Height of the plot area in px. Width is fluid: the plot stretches to the
   * container and the labels stay at their standard pixel size (v3.15).
   * hbar defaults to 28px per row.
   */
  height?: number;
  /**
   * Dashed paper line, labelled at the end. One value, or a curve with one
   * value per category (line and bar kinds). ⛔ Not amber — a target is not a
   * warning.
   */
  target?: ChartTarget;
  /** Vertical reference lines on the category axis: Today, Deadline. */
  markers?: ChartMarker[];
  /**
   * Top of the value axis, when several charts must share one (small
   * multiples). Raised to the data if the data goes higher: a ceiling never
   * clips a bar.
   */
  ceiling?: number;
  /** Axis units, in the label rather than repeated on every tick. */
  unit?: string;
  /** Names the chart for screen readers and for the table caption. */
  title: string;
  /** Formats a value for ticks, labels and the table. */
  format?: (value: number) => string;
  className?: string;
}

/**
 * The chart as plain data: domain, ticks and every string formatted, so it
 * can cross into ChartCanvas (a client component) even when Chart runs on the
 * server with a `format` function. Assumes the set passed the budget checks.
 */
export function chartModel({
  kind,
  series,
  height,
  target,
  markers,
  ceiling,
  title,
  format = (v) => String(v),
}: Omit<ChartProps, "unit" | "className">): ChartModel {
  const points = series.flatMap((s) => s.points.map((p) => p.value));
  if (kind === "hbar") {
    const hTarget = target as { value: number; label?: string } | undefined;
    const rows = series[0]?.points.length ?? 0;
    const auto = yDomain(points, hTarget?.value);
    const domain: [number, number] = [0, Math.max(auto[1], ceiling ?? 0)];
    return {
      kind,
      series,
      plotH: height ?? Math.max(56, rows * 28),
      domain,
      ticks: yTicks(domain).map((t) => ({ value: t, text: format(t) })),
      valueText: series.map((s) => s.points.map((p) => format(p.value))),
      target: hTarget,
      title,
    };
  }
  const stacked = kind === "stacked" || kind === "stack100";
  const share = kind === "stack100";
  const domainValues = stacked ? stackTotals(series) : points;
  const withTarget: [number, number] = share ? [0, 100] : yDomain([...domainValues, ...targetValues(target)]);
  const domain: [number, number] = [0, Math.max(withTarget[1], ceiling ?? 0)];
  const tickLabel = share ? (t: number) => `${Math.round(t)}%` : format;
  return {
    kind,
    series,
    plotH: height ?? 180,
    domain,
    ticks: yTicks(domain).map((t) => ({ value: t, text: tickLabel(t) })),
    target,
    markers,
    title,
  };
}

export function Chart({
  kind,
  series,
  height,
  target,
  markers,
  ceiling,
  unit,
  title,
  format = (v) => String(v),
  className = "",
}: ChartProps) {
  const budgetError = seriesBudgetError(series) ?? chartConfigError(kind, series, { markers, target });
  if (budgetError) {
    // The numbers are still true when the shape is not drawable, so the panel
    // gets a reason it can act on rather than a blank box.
    return (
      <Notice tone="warning" label="Chart not drawn" className={className}>
        {budgetError}
      </Notice>
    );
  }

  const points = series.flatMap((s) => s.points.map((p) => p.value));
  if (points.length === 0) {
    return (
      <div className={`py-6 text-[13px] text-text-3 ${className}`}>
        Nothing to plot for this selection.
      </div>
    );
  }

  const model = chartModel({ kind, series, height, target, markers, ceiling, title, format });

  // A legend for the kinds whose marks have no line end to carry a label:
  // stacks, and grouped horizontal bars.
  const legend = kind === "hbar" ? series.length > 1 : (kind === "stacked" || kind === "stack100") && series.length > 1;

  return (
    <figure className={`m-0 min-w-0 ${className}`}>
      <ChartCanvas model={model} />

      {legend && <ChartLegend series={series} />}

      {unit && (
        <figcaption className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
          {unit}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * Swatch and name for each series, mono caps. For the kinds whose marks have
 * no line end to carry a label (stacks, grouped horizontal bars). The swatch
 * is the third signal; the word is the first.
 */
export function ChartLegend({ series }: { series: Series[] }): ReactNode {
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap gap-4 p-0 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
      {series.map((s, i) => (
        <li key={s.key} className="inline-flex items-center gap-2">
          <span aria-hidden className="inline-block h-[10px] w-[10px]" style={{ background: seriesColour(series, i) }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export interface ChartMultiplesProps {
  kind: Exclude<ChartKind, "hbar">;
  /** One entry per multiple. Every set should declare the same series. */
  panels: { key: string; title: string; series: Series[]; target?: ChartTarget }[];
  /** Names the set for screen readers. */
  title: string;
  /** Height of EACH plot. Small by design. */
  height?: number;
  markers?: ChartMarker[];
  format?: (value: number) => string;
  /** "table" renders each multiple's ChartTable: every chart has a table. */
  view?: "chart" | "table";
  className?: string;
}

/**
 * Small multiples: the same chart once per segment, on ONE shared ceiling, so
 * the panels compare. The answer the standard gives to a sixth series.
 *
 * 🔴 THE CEILING IS SHARED. Each multiple scaled to its own maximum draws a 40
 * and a 400 at the same height, which is exactly what this form exists to
 * avoid.
 */
export function ChartMultiples({
  kind,
  panels,
  title,
  height = 96,
  markers,
  format,
  view = "chart",
  className = "",
}: ChartMultiplesProps) {
  const stacked = kind === "stacked" || kind === "stack100";
  const ceiling =
    kind === "stack100"
      ? 100
      : sharedCeiling(
          panels.map((p) => p.series),
          stacked,
          panels.flatMap((p) => targetValues(p.target)),
        );
  return (
    <div
      role="group"
      aria-label={title}
      className={`grid min-w-0 gap-6 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))] ${className}`}
    >
      {panels.map((p) => (
        <div key={p.key} className="min-w-0">
          <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">{p.title}</div>
          {view === "chart" ? (
            <Chart
              kind={kind}
              series={p.series}
              target={p.target}
              markers={markers}
              title={`${title}: ${p.title}`}
              height={height}
              ceiling={ceiling}
              format={format}
            />
          ) : (
            <ChartTable series={p.series} title={`${title}: ${p.title}`} format={format} />
          )}
        </div>
      ))}
    </div>
  );
}

function provisionalWord(series: Series[], j: number): string | null {
  if (series.some((s) => s.points[j]?.partial)) return "Partial";
  if (series.some((s) => s.points[j]?.projected)) return "Projected";
  return null;
}

// The table every chart has: same numbers, same order. Rendered behind the
// panel's segmented control, and the reason a low-contrast grey series is
// still readable at all.
export function ChartTable({
  series,
  title,
  format = (v) => String(v),
}: {
  series: Series[];
  title: string;
  format?: (value: number) => string;
}) {
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  return (
    <table className="w-full border-collapse tabular-nums">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr>
          <th
            scope="col"
            className="border-b border-border-strong px-4 py-3 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
          >
            Period
          </th>
          {series.map((s) => (
            <th
              key={s.key}
              scope="col"
              className="border-b border-border-strong px-4 py-3 text-right font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
            >
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {labels.map((l, j) => (
          <tr key={l} style={{ height: "var(--density-row)" }} className="border-b border-border">
            <td className="whitespace-nowrap px-4 text-[length:var(--density-body)] text-text-2">
              {l}
              {/* The chart says partial or projected with a dash; the table
                  says it in a word, so the distinction never rests on a mark. */}
              {provisionalWord(series, j) && (
                <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
                  {provisionalWord(series, j)}
                </span>
              )}
            </td>
            {series.map((s) => (
              <td
                key={s.key}
                className="whitespace-nowrap px-4 text-right text-[length:var(--density-body)] text-text-2"
              >
                {s.points[j] ? format(s.points[j].value) : "—"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A chart with its table behind the segmented control, in a panel.
//
// This exists so an app cannot ship the chart and forget the table. Composing
// Panel + Segmented + Chart + ChartTable by hand works and is four chances to
// leave the table out; the low-contrast grey series makes that table the
// accessibility relief, not a nicety. Taking the whole panel is one chance.
//
// Needs `"use client"` at the import site for the view state, which is why it
// lives in ChartPanel.tsx rather than here — this file stays server-renderable
// so a static panel can use Chart directly.
export type ChartView = "chart" | "table";
