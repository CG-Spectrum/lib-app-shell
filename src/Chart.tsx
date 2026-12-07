/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import {
  band,
  chartConfigError,
  markerIndex,
  pointColour,
  seriesBudgetError,
  seriesColour,
  sharedCeiling,
  stackSegments,
  stackTotals,
  targetValues,
  xScale,
  xValueScale,
  yDomain,
  yScale,
  yTicks,
  type ChartKind,
  type ChartMarker,
  type ChartTarget,
  type Point,
  type Series,
} from "./chart-logic";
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

const PAD = { top: 16, right: 56, bottom: 28, left: 44 };

export interface ChartProps {
  kind: ChartKind;
  series: Series[];
  /** Height of the plot area in px. Width is fluid. hbar defaults to 28px per row. */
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

/** Dash for a mark that is not a finished measurement (partial, projected). */
const PROVISIONAL_DASH = "3 2";
/** Dash for a target, paper. */
const TARGET_DASH = "4 3";
/** Dash for a soft reference line. */
const MARKER_DASH = "2 3";

function provisional(p: Point | undefined): boolean {
  return Boolean(p?.partial || p?.projected);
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

  if (kind === "hbar") {
    return (
      <HBarChart
        series={series}
        height={height}
        target={target as { value: number; label?: string } | undefined}
        ceiling={ceiling}
        unit={unit}
        title={title}
        format={format}
        className={className}
      />
    );
  }

  const plotH = height ?? 180;
  const stacked = kind === "stacked" || kind === "stack100";
  const share = kind === "stack100";
  const domainValues = stacked ? stackTotals(series) : points;
  const withTarget: [number, number] = share ? [0, 100] : yDomain([...domainValues, ...targetValues(target)]);
  const domain: [number, number] = [0, Math.max(withTarget[1], ceiling ?? 0)];
  const ticks = yTicks(domain);
  const tickLabel = share ? (t: number) => `${Math.round(t)}%` : format;
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  const barLike = kind !== "line";

  // viewBox leaves room for the outermost labels: the right pad holds the
  // end-of-line series label, the left pad the axis values.
  const vbW = 640;
  const plotW = vbW - PAD.left - PAD.right;
  const vbH = plotH + PAD.top + PAD.bottom;

  const catX = (j: number) =>
    barLike ? PAD.left + ((j + 0.5) * plotW) / Math.max(1, labels.length) : PAD.left + xScale(j, labels.length, plotW);
  const y = (v: number) => PAD.top + yScale(v, domain, plotH);

  return (
    <figure className={`m-0 min-w-0 ${className}`}>
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="h-auto w-full max-w-full"
        role="img"
        aria-label={title}
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Gridlines at 8%, recessive by design. */}
        {ticks.map((t) => {
          const ty = PAD.top + yScale(t, domain, plotH);
          return (
            <g key={`t-${t}`}>
              <line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={ty}
                y2={ty}
                stroke="var(--color-text)"
                strokeOpacity={0.08}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={ty + 3}
                textAnchor="end"
                className="font-mono"
                fontSize={10}
                fill="var(--color-text-3)"
              >
                {tickLabel(t)}
              </text>
            </g>
          );
        })}

        {/* Reference lines: thin, text-3, labelled at the top. Never a hue. */}
        {markers?.map((m) => {
          const idx = markerIndex(m.at, labels);
          if (idx === null) return null;
          const mx = catX(idx);
          return (
            <g key={`m-${m.label}-${String(m.at)}`} data-marker={m.label}>
              <line
                x1={mx}
                x2={mx}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke="var(--color-text-3)"
                strokeWidth={1}
                strokeDasharray={m.dashed ? MARKER_DASH : undefined}
              />
              <text x={mx + 4} y={PAD.top + 8} className="font-mono" fontSize={10} fill="var(--color-text-3)">
                {m.label}
              </text>
            </g>
          );
        })}

        {/* Target: dashed, in paper, labelled at the end. */}
        {target && !("values" in target) && (
          <g>
            <line
              x1={PAD.left}
              x2={PAD.left + plotW}
              y1={PAD.top + yScale(target.value, domain, plotH)}
              y2={PAD.top + yScale(target.value, domain, plotH)}
              stroke="var(--color-text)"
              strokeWidth={1}
              strokeDasharray={TARGET_DASH}
            />
            <text
              x={PAD.left + plotW + 6}
              y={PAD.top + yScale(target.value, domain, plotH) + 3}
              className="font-mono"
              fontSize={10}
              fill="var(--color-text-2)"
            >
              {target.label ?? "Target"}
            </text>
          </g>
        )}
        {target && "values" in target && <TargetCurve values={target.values} label={target.label} x={catX} y={y} labelX={PAD.left + plotW + 6} />}

        {stacked
          ? labels.map((l, j) => {
              const { x, w } = band(j, labels.length, plotW);
              return (
                <g key={`stack-${l}-${j}`}>
                  {stackSegments(series, j, share).map((seg, i) => {
                    const p = series[seg.seriesIndex]?.points[j];
                    if (!p || seg.y1 <= seg.y0) return null;
                    const top = y(seg.y1);
                    // 1px of surface between segments, so adjacent greys never
                    // touch: the gap is the separator, not a stroke colour.
                    const h = Math.max(0, y(seg.y0) - top - (i > 0 ? 1 : 0));
                    return (
                      <Bar
                        key={seg.key}
                        x={PAD.left + x}
                        y={top}
                        w={w}
                        h={h}
                        colour={pointColour(series, seg.seriesIndex, p)}
                        hollow={provisional(p)}
                      />
                    );
                  })}
                </g>
              );
            })
          : series.map((s, i) => {
              const colour = seriesColour(series, i);
              if (kind === "bar") {
                return (
                  <g key={s.key}>
                    {s.points.map((p, j) => {
                      const { x, w } = band(j, s.points.length, plotW);
                      const by = PAD.top + yScale(p.value, domain, plotH);
                      if (provisional(p) || p.accent) {
                        return (
                          <Bar
                            key={p.label}
                            x={PAD.left + x}
                            y={by}
                            w={w}
                            h={PAD.top + plotH - by}
                            colour={pointColour(series, i, p)}
                            hollow={provisional(p)}
                          />
                        );
                      }
                      return (
                        <rect
                          key={p.label}
                          x={PAD.left + x}
                          y={by}
                          width={w}
                          height={PAD.top + plotH - by}
                          fill={colour}
                        />
                      );
                    })}
                  </g>
                );
              }
              const last = s.points[s.points.length - 1];
              const flagged = s.points.some((p) => provisional(p) || p.accent);
              return (
                <g key={s.key}>
                  {flagged ? (
                    <LineSegments points={s.points} colour={colour} previous={s.previous} x={(j) => PAD.left + xScale(j, s.points.length, plotW)} y={y} />
                  ) : (
                    <path
                      d={s.points
                        .map((p, j) => `${j === 0 ? "M" : "L"}${PAD.left + xScale(j, s.points.length, plotW)},${PAD.top + yScale(p.value, domain, plotH)}`)
                        .join(" ")}
                      fill="none"
                      stroke={colour}
                      strokeWidth={2}
                      strokeDasharray={s.previous ? "4 3" : undefined}
                    />
                  )}
                  {/* Direct label at the end of the line. Not optional: see header. */}
                  {last && (
                    <text
                      x={PAD.left + plotW + 6}
                      y={PAD.top + yScale(last.value, domain, plotH) + 3}
                      className="font-mono"
                      fontSize={10}
                      fill="var(--color-text-2)"
                    >
                      {s.label}
                    </text>
                  )}
                </g>
              );
            })}

        {/* Stacks label each segment beside the last bar when it has the room;
            the legend under the chart names every series regardless. */}
        {stacked && labels.length > 0 &&
          stackSegments(series, labels.length - 1, share).map((seg) => {
            const mid = (y(seg.y0) + y(seg.y1)) / 2;
            if (y(seg.y0) - y(seg.y1) < 12) return null;
            return (
              <text
                key={`sl-${seg.key}`}
                x={PAD.left + plotW + 6}
                y={mid + 3}
                className="font-mono"
                fontSize={10}
                fill="var(--color-text-2)"
              >
                {series[seg.seriesIndex]?.label}
              </text>
            );
          })}

        {/* X labels. First and last only when crowded, so they never collide. */}
        {labels.map((l, j) => {
          const many = labels.length > 8;
          if (many && j !== 0 && j !== labels.length - 1) return null;
          const x =
            barLike
              ? PAD.left + band(j, labels.length, plotW).x + band(j, labels.length, plotW).w / 2
              : PAD.left + xScale(j, labels.length, plotW);
          return (
            <text
              key={l}
              x={x}
              y={vbH - 8}
              textAnchor={j === 0 ? "start" : j === labels.length - 1 ? "end" : "middle"}
              className="font-mono"
              fontSize={10}
              fill="var(--color-text-3)"
            >
              {l}
            </text>
          );
        })}
      </svg>

      {stacked && series.length > 1 && <ChartLegend series={series} />}

      {unit && (
        <figcaption className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
          {unit}
        </figcaption>
      )}
    </figure>
  );
}

/** A square bar. Hollow and dashed when the period is partial or projected. */
function Bar({
  x,
  y,
  w,
  h,
  colour,
  hollow,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  colour: string;
  hollow: boolean;
}) {
  if (!hollow) return <rect x={x} y={y} width={w} height={h} fill={colour} />;
  // The stroke is inset by half its width so the hollow bar occupies the same
  // box a filled one would: a partial month must not look wider.
  const sw = 1.5;
  return (
    <rect
      x={x + sw / 2}
      y={y + sw / 2}
      width={Math.max(0, w - sw)}
      height={Math.max(0, h - sw)}
      fill="none"
      stroke={colour}
      strokeWidth={sw}
      strokeDasharray={PROVISIONAL_DASH}
      data-provisional=""
    />
  );
}

/**
 * A line drawn segment by segment: a segment INTO a partial or projected point
 * is dashed (the projected tail), a partial point takes a hollow square, an
 * accented point a filled one. Only used when a series carries those flags,
 * so a plain line keeps its single path.
 */
function LineSegments({
  points,
  colour,
  previous,
  x,
  y,
}: {
  points: Point[];
  colour: string;
  previous?: boolean;
  x: (j: number) => number;
  y: (v: number) => number;
}) {
  const runs: { dashed: boolean; from: number; to: number }[] = [];
  for (let j = 1; j < points.length; j++) {
    const dashed = Boolean(previous) || provisional(points[j]);
    const last = runs[runs.length - 1];
    if (last && last.dashed === dashed && last.to === j - 1) last.to = j;
    else runs.push({ dashed, from: j - 1, to: j });
  }
  const m = 6;
  return (
    <>
      {runs.map((r) => (
        <path
          key={`${r.from}-${r.to}`}
          d={points
            .slice(r.from, r.to + 1)
            .map((p, k) => `${k === 0 ? "M" : "L"}${x(r.from + k)},${y(p.value)}`)
            .join(" ")}
          fill="none"
          stroke={colour}
          strokeWidth={2}
          strokeDasharray={r.dashed ? (previous ? TARGET_DASH : PROVISIONAL_DASH) : undefined}
          data-provisional={r.dashed && !previous ? "" : undefined}
        />
      ))}
      {points.map((p, j) =>
        p.partial || p.accent ? (
          <rect
            key={`pt-${j}`}
            x={x(j) - m / 2}
            y={y(p.value) - m / 2}
            width={m}
            height={m}
            fill={p.partial ? "var(--color-surface)" : "var(--color-accent-mark)"}
            stroke={p.accent ? "var(--color-accent-mark)" : colour}
            strokeWidth={1.5}
          />
        ) : null,
      )}
    </>
  );
}

/** A dashed paper curve through the per-category target, gaps where null. */
function TargetCurve({
  values,
  label,
  x,
  y,
  labelX,
}: {
  values: (number | null)[];
  label?: string;
  x: (j: number) => number;
  y: (v: number) => number;
  labelX: number;
}) {
  let d = "";
  let pen = false;
  values.forEach((v, j) => {
    if (v === null || !Number.isFinite(v)) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(j)},${y(v)} `;
    pen = true;
  });
  const lastIndex = values.map((v) => v !== null).lastIndexOf(true);
  const lastValue = lastIndex >= 0 ? values[lastIndex] : null;
  return (
    <g data-target="curve">
      <path d={d.trim()} fill="none" stroke="var(--color-text)" strokeWidth={1} strokeDasharray={TARGET_DASH} />
      {lastValue !== null && (
        <text x={labelX} y={y(lastValue) + 3} className="font-mono" fontSize={10} fill="var(--color-text-2)">
          {label ?? "Target"}
        </text>
      )}
    </g>
  );
}

/**
 * Horizontal bars: categories down the side, values along, the figure at the
 * end of each bar. For ranked categories (cost per lead by audience), where
 * the label is long and the order is the finding. Several series sit as
 * sub-bars inside each row.
 */
function HBarChart({
  series,
  height,
  target,
  ceiling,
  unit,
  title,
  format,
  className,
}: {
  series: Series[];
  height?: number;
  target?: { value: number; label?: string };
  ceiling?: number;
  unit?: string;
  title: string;
  format: (value: number) => string;
  className: string;
}) {
  const drawn = series;
  const labels = drawn[0]?.points.map((p) => p.label) ?? [];
  const rows = labels.length;
  const plotH = height ?? Math.max(56, rows * 28);
  const values = drawn.flatMap((s) => s.points.map((p) => p.value));
  const auto = yDomain(values, target?.value);
  const domain: [number, number] = [0, Math.max(auto[1], ceiling ?? 0)];
  const ticks = yTicks(domain);

  // The label column is sized to the longest category, in mono at 10px
  // (about 6 units a character), within bounds so a long name truncates
  // rather than eating the plot.
  const longest = Math.max(0, ...labels.map((l) => l.length));
  const left = Math.min(200, Math.max(PAD.left, longest * 6 + 12));
  const vbW = 640;
  const plotW = vbW - left - PAD.right;
  const vbH = plotH + PAD.top + PAD.bottom;
  const x = (v: number) => left + xValueScale(v, domain, plotW);

  return (
    <figure className={`m-0 min-w-0 ${className}`}>
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="h-auto w-full max-w-full"
        role="img"
        aria-label={title}
        preserveAspectRatio="xMidYMid meet"
      >
        {ticks.map((t) => (
          <g key={`t-${t}`}>
            <line x1={x(t)} x2={x(t)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-text)" strokeOpacity={0.08} strokeWidth={1} />
            <text x={x(t)} y={vbH - 8} textAnchor="middle" className="font-mono" fontSize={10} fill="var(--color-text-3)">
              {format(t)}
            </text>
          </g>
        ))}

        {labels.map((l, j) => {
          const row = band(j, rows, plotH, 4);
          const sub = row.w / Math.max(1, drawn.length);
          return (
            <g key={`row-${l}-${j}`}>
              <text
                x={left - 8}
                y={PAD.top + row.x + row.w / 2 + 3}
                textAnchor="end"
                className="font-mono"
                fontSize={10}
                fill="var(--color-text-2)"
              >
                {l.length > 32 ? `${l.slice(0, 31)}…` : l}
              </text>
              {drawn.map((s, i) => {
                const p = s.points[j];
                if (!p) return null;
                const by = PAD.top + row.x + i * sub;
                const bh = Math.max(1, sub - (drawn.length > 1 ? 1 : 0));
                const end = x(Math.max(0, p.value));
                return (
                  <g key={s.key}>
                    <Bar x={left} y={by} w={Math.max(0, end - left)} h={bh} colour={pointColour(drawn, i, p)} hollow={provisional(p)} />
                    {/* The figure at the bar end: the direct label. */}
                    <text x={end + 4} y={by + bh / 2 + 3} className="font-mono" fontSize={10} fill="var(--color-text-2)">
                      {format(p.value)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {target && (
          <g>
            <line
              x1={x(target.value)}
              x2={x(target.value)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="var(--color-text)"
              strokeWidth={1}
              strokeDasharray={TARGET_DASH}
            />
            <text x={x(target.value) + 4} y={PAD.top - 4} className="font-mono" fontSize={10} fill="var(--color-text-2)">
              {target.label ?? "Target"}
            </text>
          </g>
        )}
      </svg>

      {drawn.length > 1 && <ChartLegend series={drawn} />}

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
