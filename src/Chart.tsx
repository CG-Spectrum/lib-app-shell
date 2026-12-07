/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import {
  TAIL_LABEL,
  bandList,
  bandValues,
  chartConfigError,
  inTail,
  foldRank,
  foldSeries,
  hasValue,
  intervalDomain,
  seriesBudgetError,
  seriesColour,
  seriesValues,
  sharedCeiling,
  stackTotals,
  targetValues,
  yDomain,
  yTicks,
  type ChartBand,
  type ChartFold,
  type ChartKind,
  type ChartMarker,
  type ChartTarget,
  type Point,
  type Series,
} from "./chart-logic";
import { HatchPattern, INTERVAL_ROW_PX, NO_DATA, intervalRowCount, type ChartModel } from "./chart-draw";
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
// stacked, and stack100 (part of a whole). v3.16 adds grouped (series side by
// side per category) and interval (an estimate and its range per row, for A/B
// tests). Partial periods draw hollow and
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
  /**
   * Fold the grey tail into one "Other (n)" series (v3.16): `{ keep: 2 }`
   * keeps the two largest grey series and sums the rest, so a set of unknown
   * size (theme trends, regions) never breaks the budget. See foldSeries.
   */
  fold?: ChartFold;
  /**
   * Hatched interval bands behind the line (v3.18), `kind="line"` only: a
   * projected range, a run-rate range. One band or several; a category with a
   * gap either side draws as a single hatched interval bar. See ChartBand.
   */
  band?: ChartBand | ChartBand[];
  /**
   * `"lines"` (v3.18): a legend under the chart whose swatches DRAW each
   * mark's style: a solid or dashed line per series (and the dashed tail as
   * its own entry), the hatch for each band, the dashed paper target. For a
   * line chart whose marks differ by line style, so the key is the style and
   * the word, never a colour chip. The direct labels still draw.
   */
  legend?: "lines";
  className?: string;
}

/**
 * The hatch pattern's id for a chart (v3.18): derived from the title, so the
 * server and client renders agree. Two charts on one page with the same
 * title share it, which is harmless: the pattern is the same.
 */
export function chartHatchId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) | 0;
  return `chart-hatch-${slug || "chart"}-${(h >>> 0).toString(36)}`;
}

/** The series a chart draws: folded when the caller asked for it. */
export function drawnSeries(series: Series[], fold: ChartFold | undefined): Series[] {
  return fold ? foldSeries(series, fold) : series;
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
  band,
}: Omit<ChartProps, "unit" | "className" | "fold" | "legend">): ChartModel {
  // Gaps (null) never reach the domain: a missing month is not a zero.
  const points = seriesValues(series);
  if (kind === "interval") {
    const ref = target as { value: number; label?: string } | undefined;
    const ends = series.flatMap((s) => s.points.flatMap((p) => [p.low, p.high].filter(hasValue)));
    const auto = intervalDomain([...points, ...ends, ...(ref ? [ref.value] : [])]);
    const domain: [number, number] = [auto[0], Math.max(auto[1], ceiling ?? auto[1])];
    return {
      kind,
      series,
      plotH: height ?? Math.max(INTERVAL_ROW_PX * 2, intervalRowCount(series) * INTERVAL_ROW_PX),
      domain,
      ticks: yTicks(domain).map((t) => ({ value: t, text: format(t) })),
      valueText: series.map((s) => s.points.map((p) => (hasValue(p.value) ? format(p.value) : NO_DATA))),
      target: ref,
      title,
    };
  }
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
      valueText: series.map((s) => s.points.map((p) => (hasValue(p.value) ? format(p.value) : NO_DATA))),
      target: hTarget,
      title,
    };
  }
  const stacked = kind === "stacked" || kind === "stack100";
  const share = kind === "stack100";
  const domainValues = stacked ? stackTotals(series) : points;
  const bands = kind === "line" ? bandList(band) : [];
  const withTarget: [number, number] = share
    ? [0, 100]
    : yDomain([...domainValues, ...targetValues(target), ...bandValues(bands)]);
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
    // Only when a band is drawn, so a chart without one keeps its model.
    ...(bands.length ? { bands, hatchId: chartHatchId(title) } : null),
  };
}

export function Chart({
  kind,
  series: declared,
  height,
  target,
  markers,
  ceiling,
  unit,
  title,
  format = (v) => String(v),
  fold,
  band,
  legend: legendStyle,
  className = "",
}: ChartProps) {
  const series = drawnSeries(declared, fold);
  const budgetError = seriesBudgetError(series) ?? chartConfigError(kind, series, { markers, target, band });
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
  // Every value a gap is as empty as no values at all.
  if (points.length === 0 || !points.some(hasValue)) {
    return (
      <div className={`py-6 text-[13px] text-text-3 ${className}`}>
        Nothing to plot for this selection.
      </div>
    );
  }

  const model = chartModel({ kind, series, height, target, markers, ceiling, title, format, band });

  // A legend for the kinds whose marks have no line end to carry a label:
  // stacks, and grouped horizontal bars.
  const legend =
    kind === "hbar"
      ? series.length > 1
      : (kind === "stacked" || kind === "stack100" || kind === "grouped") && series.length > 1;
  const notes = kind === "interval" || kind === "hbar" ? [] : (markers ?? []).filter((m) => m.note);

  return (
    <figure className={`m-0 min-w-0 ${className}`}>
      <ChartCanvas model={model} />

      {legend && <ChartLegend series={series} />}

      {legendStyle === "lines" && kind === "line" && (
        <ChartLineLegend
          series={series}
          bands={bandList(band)}
          target={target}
          hatchId={chartHatchId(title)}
        />
      )}

      {notes.length > 0 && <ChartNotes markers={notes} />}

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

/** Swatch box of the line legend, in px. */
const SWATCH_W = 22;
const SWATCH_H = 10;

function LineSwatch({ colour, dash, width = 2 }: { colour: string; dash?: string; width?: number }) {
  return (
    <svg aria-hidden width={SWATCH_W} height={SWATCH_H} className="shrink-0" data-swatch="line" data-dash={dash ?? "solid"}>
      <line x1={0} y1={SWATCH_H / 2} x2={SWATCH_W} y2={SWATCH_H / 2} stroke={colour} strokeWidth={width} strokeDasharray={dash} />
    </svg>
  );
}

/**
 * A legend whose swatches draw each mark's style (v3.18): a solid line for a
 * series, a dashed one for a previous period, a second dashed entry for a
 * series' tail, the hatch for each band and the dashed paper target. Mono
 * caps, as ChartLegend. The style is the second signal and the word the
 * first; the hue is never needed to tell two entries apart.
 */
export function ChartLineLegend({
  series,
  bands = [],
  target,
  hatchId,
}: {
  series: Series[];
  bands?: ChartBand[];
  target?: ChartTarget;
  /** Base for the swatches' pattern ids. Each hatched swatch defines its own. */
  hatchId: string;
}): ReactNode {
  return (
    <ul
      className="m-0 mt-3 flex list-none flex-wrap gap-4 p-0 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
      data-chart-legend="lines"
    >
      {series.map((s, i) => {
        const colour = seriesColour(series, i);
        const hasTail = typeof s.tailFrom === "number" && Number.isFinite(s.tailFrom);
        return [
          <li key={s.key} className="inline-flex items-center gap-2">
            <LineSwatch colour={colour} dash={s.previous ? "4 3" : undefined} width={s.previous ? 1.5 : 2} />
            {s.label}
          </li>,
          hasTail && !s.previous ? (
            <li key={`${s.key}-tail`} className="inline-flex items-center gap-2">
              <LineSwatch colour={colour} dash="3 2" />
              {`${s.label}, ${s.tailLabel ?? TAIL_LABEL}`}
            </li>
          ) : null,
        ];
      })}
      {bands.map((b, i) => (
        <li key={`band-${i}-${b.label}`} className="inline-flex items-center gap-2">
          <svg aria-hidden width={SWATCH_W} height={SWATCH_H} className="shrink-0" data-swatch="hatch">
            <defs>
              <HatchPattern id={`${hatchId}-legend-${i}`} />
            </defs>
            <rect x={0.5} y={0.5} width={SWATCH_W - 1} height={SWATCH_H - 1} fill={`url(#${hatchId}-legend-${i})`} stroke="var(--color-text-3)" strokeWidth={1} strokeDasharray="2 3" />
          </svg>
          {b.label}
        </li>
      ))}
      {target && (
        <li className="inline-flex items-center gap-2">
          <LineSwatch colour="var(--color-text)" dash="4 3" width={1} />
          {target.label ?? "Target"}
        </li>
      )}
    </ul>
  );
}

/**
 * The annotations on a chart's reference lines, in full (v3.16): the label
 * in mono caps, the note in the body face. On the chart a note truncates to
 * the room beside its line; here it never does.
 */
export function ChartNotes({ markers }: { markers: ChartMarker[] }): ReactNode {
  return (
    <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0" data-chart-notes="">
      {markers.map((m) => (
        <li key={`${m.label}-${String(m.at)}`} className="flex min-w-0 flex-wrap items-baseline gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">{m.label}</span>
          <span className="min-w-0 text-[13px] text-text-2">{m.note}</span>
        </li>
      ))}
    </ul>
  );
}

export interface ChartMultiplesProps {
  kind: Exclude<ChartKind, "hbar" | "interval">;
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
  /**
   * Fold each multiple's grey tail into "Other" (v3.16), ranked on the totals
   * across ALL the multiples, so every panel keeps the same series and they
   * still compare.
   */
  fold?: ChartFold;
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
  fold,
  className = "",
}: ChartMultiplesProps) {
  if (fold) {
    const rank = foldRank(panels.map((p) => p.series));
    panels = panels.map((p) => ({ ...p, series: foldSeries(p.series, fold, rank) }));
  }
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
  // v3.18: a point in a series' dashed tail, named in the series' own word.
  const tailed = series.find((s) => inTail(s, j));
  if (tailed) return tailed.tailLabel ?? TAIL_LABEL;
  return null;
}

// The table every chart has: same numbers, same order. Rendered behind the
// panel's segmented control, and the reason a low-contrast grey series is
// still readable at all.
export function ChartTable({
  series,
  title,
  format = (v) => String(v),
  kind,
  bands = [],
}: {
  series: Series[];
  title: string;
  format?: (value: number) => string;
  /** The chart's kind. An interval chart's table lists rows with their ranges (v3.16). */
  kind?: ChartKind;
  /** The chart's bands (v3.18): one column each, the range written "low to high". */
  bands?: ChartBand[];
}) {
  if (kind === "interval") return <IntervalTable series={series} title={title} format={format} />;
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
          {bands.map((b, i) => (
            <th
              key={`band-${i}`}
              scope="col"
              className="border-b border-border-strong px-4 py-3 text-right font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
            >
              {b.label}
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
                {cellText(s.points[j], format)}
              </td>
            ))}
            {bands.map((b, i) => (
              <td
                key={`band-${i}`}
                className="whitespace-nowrap px-4 text-right text-[length:var(--density-body)] text-text-2"
              >
                {hasValue(b.low[j]) && hasValue(b.high[j]) ? `${format(b.low[j] as number)} to ${format(b.high[j] as number)}` : "—"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A table cell's figure: the value, "No data" for a gap, a dash when the series has no point there. */
function cellText(p: Point | undefined, format: (value: number) => string): string {
  if (!p) return "—";
  return hasValue(p.value) ? format(p.value) : NO_DATA;
}

const TH = "border-b border-border-strong px-4 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3";
const TD_NUM = "whitespace-nowrap px-4 text-right font-mono text-[length:var(--density-data)] font-medium text-text-2";

/**
 * The interval chart's table: one row per point, its group when there are
 * several, the estimate, and the range written "low to high". Same rows, same
 * order as the chart.
 */
function IntervalTable({
  series,
  title,
  format,
}: {
  series: Series[];
  title: string;
  format: (value: number) => string;
}) {
  const grouped = series.length > 1;
  return (
    <table className="w-full border-collapse tabular-nums">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr>
          <th scope="col" className={`${TH} text-left`}>
            Row
          </th>
          {grouped && (
            <th scope="col" className={`${TH} text-left`}>
              Group
            </th>
          )}
          <th scope="col" className={`${TH} text-right`}>
            Estimate
          </th>
          <th scope="col" className={`${TH} text-right`}>
            Range
          </th>
        </tr>
      </thead>
      <tbody>
        {series.flatMap((s) =>
          s.points.map((p, j) => (
            <tr key={`${s.key}-${j}`} style={{ height: "var(--density-row)" }} className="border-b border-border">
              <th scope="row" className="whitespace-nowrap px-4 text-left text-[length:var(--density-body)] font-normal text-text-2">
                {p.label}
              </th>
              {grouped && <td className="whitespace-nowrap px-4 text-[length:var(--density-body)] text-text-2">{s.label}</td>}
              <td className={TD_NUM}>{hasValue(p.value) ? format(p.value) : NO_DATA}</td>
              <td className={TD_NUM}>
                {hasValue(p.low) && hasValue(p.high) ? `${format(p.low)} to ${format(p.high)}` : NO_DATA}
              </td>
            </tr>
          )),
        )}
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
