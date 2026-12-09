/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import {
  band,
  bandRuns,
  hasValue,
  inTail,
  markerIndex,
  pointColour,
  seriesColour,
  stackSegments,
  xScale,
  xValueScale,
  yScale,
  type ChartBand,
  type ChartKind,
  type ChartMarker,
  type ChartTarget,
  type Point,
  type Series,
} from "./chart-logic";

// The SVG for Chart, laid out at a given width in CSS px.
//
// 🔴 ONE USER UNIT IS ONE CSS PIXEL. The viewBox is exactly as wide as the
// container ChartCanvas measured, so `fontSize={LABEL_PX}` renders at
// LABEL_PX on screen whatever the panel's width. Until v3.15 every chart drew
// into a fixed 640-wide viewBox scaled to the container, so a label was 10px
// in a 640px panel and ~28px in an 1,800px one, and the end-of-line labels
// fell off the right edge. ⛔ Do not reintroduce a fixed viewBox width: the
// plot stretches, the text does not.
//
// ⚖️ PURE. No hooks, no DOM: every string is already formatted by the caller
// (Chart, which may run on the server with a `format` function), so the model
// that reaches the client component is plain data. Layout is a function of
// (model, width), which is what the tests pin.

/** On-screen size of every label the chart draws. Standard: axis labels mono 9–10. */
export const LABEL_PX = 10;
/** Advance of one IBM Plex Mono character at LABEL_PX (600/1000 em). */
export const MONO_CHAR_PX = LABEL_PX * 0.6;
/** Width the chart is laid out at before the container has been measured (SSR). */
export const SSR_WIDTH = 640;
/** Narrowest layout. Below this the panel is not a chart's panel. */
export const MIN_WIDTH = 160;

const PAD = { top: 16, right: 56, bottom: 28, left: 44 };

/** Dash for a mark that is not a finished measurement (partial, projected). */
const PROVISIONAL_DASH = "3 2";
/** Dash for a target, paper. */
const TARGET_DASH = "4 3";
/** Dash for a soft reference line, and a band's edges. */
const MARKER_DASH = "2 3";
/** Hatch: one line every HATCH_GAP px at 45°, in the weakest grey (v3.18). */
export const HATCH_GAP = 6;
/** Width of a single-category interval bar (v3.18). */
export const BAND_BAR_PX = 12;

/**
 * The hatch pattern a band fills with (v3.18). Diagonal lines, not a tint:
 * texture reads without colour. User-space units, so the spacing is the same
 * pixel distance at every chart width.
 */
export function HatchPattern({ id }: { id: string }) {
  return (
    <pattern id={id} width={HATCH_GAP} height={HATCH_GAP} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1={0} y1={0} x2={0} y2={HATCH_GAP} stroke="var(--color-series-3)" strokeWidth={1} />
    </pattern>
  );
}

export interface Tick {
  value: number;
  text: string;
}

export interface CartesianModel {
  kind: Exclude<ChartKind, "hbar" | "interval">;
  series: Series[];
  plotH: number;
  domain: [number, number];
  ticks: Tick[];
  target?: ChartTarget;
  markers?: ChartMarker[];
  title: string;
  /** Hatched interval bands behind a line (v3.18). */
  bands?: ChartBand[];
  /** The hatch pattern's id, unique per chart on the page (v3.18). */
  hatchId?: string;
}

export interface HBarModel {
  kind: "hbar";
  series: Series[];
  plotH: number;
  domain: [number, number];
  ticks: Tick[];
  /** Formatted figure at each bar end, [series][point]. */
  valueText: string[][];
  target?: { value: number; label?: string };
  title: string;
}

/** Interval rows (v3.16): an estimate and its low to high range per point. */
export interface IntervalModel {
  kind: "interval";
  series: Series[];
  plotH: number;
  domain: [number, number];
  ticks: Tick[];
  /** Formatted estimate per row, [series][point]: "No data" for a gap. */
  valueText: string[][];
  /** The reference line: control rate, benchmark. */
  target?: { value: number; label?: string };
  title: string;
}

export type ChartModel = CartesianModel | HBarModel | IntervalModel;

/** Height of one interval row, and of a group heading row, in px. */
export const INTERVAL_ROW_PX = 24;

/** Rows an interval chart draws: a heading per group when there are several, then its points. */
export function intervalRowCount(series: readonly Series[]): number {
  const points = series.reduce((n, s) => n + s.points.length, 0);
  return points + (series.length > 1 ? series.length : 0);
}

/** The word a chart shows where a value is missing. */
export const NO_DATA = "No data";

/** Width of a mono label in px. */
export function textPx(text: string): number {
  return text.length * MONO_CHAR_PX;
}

/** Shorten to fit `px`, with an ellipsis, never below one character. */
export function fitText(text: string, px: number): string {
  const max = Math.max(1, Math.floor(px / MONO_CHAR_PX));
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text;
}

/**
 * The width to lay out at, from a measured container width. Null keeps the
 * current layout: a container in a hidden tab measures 0, and laying a chart
 * out at 0 would collapse it.
 */
export function layoutWidth(measured: number): number | null {
  if (!Number.isFinite(measured) || measured <= 0) return null;
  return Math.max(MIN_WIDTH, Math.floor(measured));
}

function provisional(p: Point | undefined): boolean {
  return Boolean(p?.partial || p?.projected);
}

/** The svg element both kinds share: 1:1 user units once measured. */
function Frame({ width, height, title, children }: { width: number; height: number; title: string; children: ReactNode }) {
  // Height is fixed in px from the first paint, so the measurement after
  // hydration never moves anything below the chart. Before it (server
  // render), `meet` fits the 640 layout into the box: true size in any panel
  // at least 640 wide, scaled down in a narrower one for that first frame.
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      className="block w-full max-w-full"
      role="img"
      aria-label={title}
      preserveAspectRatio="xMinYMid meet"
    >
      {children}
    </svg>
  );
}

function Label({
  x,
  y,
  anchor,
  tone = "3",
  children,
}: {
  x: number;
  y: number;
  anchor?: "start" | "middle" | "end";
  tone?: "1" | "2" | "3";
  children: ReactNode;
}) {
  const fill = tone === "1" ? "var(--color-text)" : tone === "2" ? "var(--color-text-2)" : "var(--color-text-3)";
  return (
    <text x={x} y={y} textAnchor={anchor} className="font-mono" fontSize={LABEL_PX} fill={fill}>
      {children}
    </text>
  );
}

/** Line, bar, grouped, stacked and stack100, laid out at `width` px. */
export function drawCartesian(model: CartesianModel, width: number) {
  const { kind, series, plotH, domain, ticks, target, markers, title } = model;
  const stacked = kind === "stacked" || kind === "stack100";
  const share = kind === "stack100";
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  const barLike = kind !== "line";

  // Gutters sized to what sits in them, in px, so nothing is clipped at any
  // width: the axis values on the left; the end-of-line series names, the
  // target label and the stack labels on the right. Capped at a share of the
  // width so a long name truncates rather than eating the plot.
  const left = Math.min(Math.max(PAD.left, Math.max(0, ...ticks.map((t) => textPx(t.text))) + 14), Math.floor(width * 0.3));
  const rightTexts = [
    ...(kind === "line" || stacked ? series.map((s) => s.label) : []),
    ...(target ? [target.label ?? "Target"] : []),
    ...(model.bands ?? []).map((b) => b.label),
  ];
  const right = Math.min(Math.max(PAD.right, Math.max(0, ...rightTexts.map(textPx)) + 10), Math.floor(width * 0.35));
  const plotW = Math.max(40, width - left - right);
  const endX = left + plotW + 6;
  const endFit = (t: string) => fitText(t, width - endX - 2);
  const vbH = plotH + PAD.top + PAD.bottom;

  const catX = (j: number) =>
    barLike ? left + ((j + 0.5) * plotW) / Math.max(1, labels.length) : left + xScale(j, labels.length, plotW);
  const y = (v: number) => PAD.top + yScale(v, domain, plotH);

  // X labels thin when crowded (more than 8, or more than fit side by side at
  // this width) so they never collide. v3.20.1: every k-th label, counted back
  // from the last (the latest period always shows), at most 8 and never more
  // than fit. Only when fewer than three fit does it fall back to first and last.
  const widestX = Math.max(0, ...labels.map(textPx));
  const showX = xLabelIndices(labels.length, widestX, plotW);

  return (
    <Frame width={width} height={vbH} title={title}>
      {/* Gridlines at 8%, recessive by design. */}
      {ticks.map((t) => {
        const ty = y(t.value);
        return (
          <g key={`t-${t.value}`}>
            <line x1={left} x2={left + plotW} y1={ty} y2={ty} stroke="var(--color-text)" strokeOpacity={0.08} strokeWidth={1} />
            <Label x={left - 8} y={ty + 3} anchor="end">
              {t.text}
            </Label>
          </g>
        );
      })}

      {/* Reference lines: thin, text-3, labelled at the top. Never a hue. */}
      {markers?.map((m) => {
        const idx = markerIndex(m.at, labels);
        if (idx === null) return null;
        const mx = catX(idx);
        // A marker near the right edge labels to its left rather than off the chart.
        const flip = mx + 4 + textPx(m.label) > width;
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
            <Label x={flip ? mx - 4 : mx + 4} y={PAD.top + 8} anchor={flip ? "end" : undefined}>
              {m.label}
            </Label>
            {/* The annotation, under its label. Truncated to the room on
                that side; Chart lists every note in full under the chart. */}
            {m.note && (
              <g data-marker-note="">
                <Label x={flip ? mx - 4 : mx + 4} y={PAD.top + 20} anchor={flip ? "end" : undefined} tone="2">
                  {fitText(m.note, flip ? mx - left - 4 : width - mx - 6)}
                </Label>
              </g>
            )}
          </g>
        );
      })}

      {/* Hatched bands (v3.18), behind the target and the lines. */}
      {model.bands && model.bands.length > 0 && model.hatchId && (
        <Bands bands={model.bands} hatchId={model.hatchId} x={catX} y={y} width={width} />
      )}

      {/* Target: dashed, in paper, labelled at the end. */}
      {target && !("values" in target) && (
        <g>
          <line
            x1={left}
            x2={left + plotW}
            y1={y(target.value)}
            y2={y(target.value)}
            stroke="var(--color-text)"
            strokeWidth={1}
            strokeDasharray={TARGET_DASH}
          />
          <Label x={endX} y={y(target.value) + 3} tone="2">
            {endFit(target.label ?? "Target")}
          </Label>
        </g>
      )}
      {target && "values" in target && (
        <TargetCurve values={target.values} label={endFit(target.label ?? "Target")} x={catX} y={y} labelX={endX} />
      )}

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
                      x={left + x}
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
            if (kind === "grouped") {
              // Side by side in each category: the category band (with a
              // wider gap between groups than between the bars in one) split
              // evenly, 1px of surface between neighbours.
              const n = Math.max(1, series.length);
              return (
                <g key={s.key} data-series={s.key}>
                  {s.points.map((p, j) => {
                    if (!hasValue(p.value)) return null;
                    const slot = plotW / Math.max(1, labels.length);
                    const group = band(j, labels.length, plotW, Math.max(4, Math.round(slot * 0.25)));
                    const subW = Math.max(1, (group.w - (n - 1)) / n);
                    const bx = left + group.x + i * (subW + 1);
                    const by = y(p.value);
                    return (
                      <Bar
                        key={`${p.label}-${j}`}
                        x={bx}
                        y={by}
                        w={subW}
                        h={PAD.top + plotH - by}
                        colour={pointColour(series, i, p)}
                        hollow={provisional(p)}
                      />
                    );
                  })}
                </g>
              );
            }
            if (kind === "bar") {
              return (
                <g key={s.key}>
                  {s.points.map((p, j) => {
                    // A gap draws no bar. ⛔ Never a zero-height one: a zero
                    // is a measurement.
                    if (!hasValue(p.value)) return null;
                    const { x, w } = band(j, s.points.length, plotW);
                    const by = y(p.value);
                    if (provisional(p) || p.accent) {
                      return (
                        <Bar
                          key={p.label}
                          x={left + x}
                          y={by}
                          w={w}
                          h={PAD.top + plotH - by}
                          colour={pointColour(series, i, p)}
                          hollow={provisional(p)}
                        />
                      );
                    }
                    return <rect key={p.label} x={left + x} y={by} width={w} height={PAD.top + plotH - by} fill={colour} />;
                  })}
                </g>
              );
            }
            // The end label sits at the last point that HAS a value.
            const lastIndex = s.points.map((p) => hasValue(p.value)).lastIndexOf(true);
            const last = lastIndex >= 0 ? s.points[lastIndex] : undefined;
            const gappy = s.points.some((p) => !hasValue(p.value));
            const tail = typeof s.tailFrom === "number" && Number.isFinite(s.tailFrom);
            const flagged = gappy || tail || s.points.some((p) => provisional(p) || p.accent);
            const px = (j: number) => left + xScale(j, s.points.length, plotW);
            return (
              <g key={s.key}>
                {flagged ? (
                  <LineSegments
                    points={s.points}
                    colour={colour}
                    previous={s.previous}
                    tailFrom={tail ? s.tailFrom : undefined}
                    x={px}
                    y={y}
                  />
                ) : (
                  <path
                    d={s.points.map((p, j) => `${j === 0 ? "M" : "L"}${px(j)},${y(p.value ?? 0)}`).join(" ")}
                    fill="none"
                    stroke={colour}
                    strokeWidth={2}
                    strokeDasharray={s.previous ? TARGET_DASH : undefined}
                  />
                )}
                {/* Direct label at the end of the line. Not optional: see Chart.tsx. */}
                {last && hasValue(last.value) && (
                  <Label x={endX} y={y(last.value) + 3} tone="2">
                    {endFit(s.label)}
                  </Label>
                )}
              </g>
            );
          })}

      {/* Stacks label each segment beside the last bar when it has the room;
          the legend under the chart names every series regardless. */}
      {stacked &&
        labels.length > 0 &&
        stackSegments(series, labels.length - 1, share).map((seg) => {
          const mid = (y(seg.y0) + y(seg.y1)) / 2;
          if (y(seg.y0) - y(seg.y1) < 12) return null;
          return (
            <Label key={`sl-${seg.key}`} x={endX} y={mid + 3} tone="2">
              {endFit(series[seg.seriesIndex]?.label ?? "")}
            </Label>
          );
        })}

      {labels.map((l, j) => {
        if (!showX.has(j)) return null;
        const b = band(j, labels.length, plotW);
        const x = barLike ? left + b.x + b.w / 2 : left + xScale(j, labels.length, plotW);
        return (
          <Label key={l} x={x} y={vbH - 8} anchor={j === 0 ? "start" : j === labels.length - 1 ? "end" : "middle"}>
            {l}
          </Label>
        );
      })}
    </Frame>
  );
}

/**
 * Horizontal bars, laid out at `width` px: categories down the side, values
 * along, the figure at the end of each bar.
 */
export function drawHBar(model: HBarModel, width: number) {
  const { series: drawn, plotH, domain, ticks, valueText, target, title } = model;
  const labels = drawn[0]?.points.map((p) => p.label) ?? [];
  const rows = labels.length;

  // The label column is sized to the longest category, within bounds so a
  // long name truncates rather than eating the plot. The right gutter holds
  // the widest figure at a bar end.
  const longest = Math.max(0, ...labels.map(textPx));
  const left = Math.min(200, Math.max(PAD.left, longest + 12), Math.floor(width * 0.4));
  const widestValue = Math.max(0, ...valueText.flat().map(textPx));
  const right = Math.min(Math.max(PAD.right, widestValue + 10), Math.floor(width * 0.3));
  const plotW = Math.max(40, width - left - right);
  const vbH = plotH + PAD.top + PAD.bottom;
  const x = (v: number) => left + xValueScale(v, domain, plotW);
  const labelChars = Math.max(1, Math.floor((left - 8) / MONO_CHAR_PX));
  const targetLabel = target ? (target.label ?? "Target") : "";
  const flipTarget = target ? x(target.value) + 4 + textPx(targetLabel) > width : false;

  return (
    <Frame width={width} height={vbH} title={title}>
      {ticks.map((t) => (
        <g key={`t-${t.value}`}>
          <line x1={x(t.value)} x2={x(t.value)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-text)" strokeOpacity={0.08} strokeWidth={1} />
          <Label x={x(t.value)} y={vbH - 8} anchor="middle">
            {t.text}
          </Label>
        </g>
      ))}

      {labels.map((l, j) => {
        const row = band(j, rows, plotH, 4);
        const sub = row.w / Math.max(1, drawn.length);
        return (
          <g key={`row-${l}-${j}`}>
            <Label x={left - 8} y={PAD.top + row.x + row.w / 2 + 3} anchor="end" tone="2">
              {l.length > labelChars ? `${l.slice(0, Math.max(1, labelChars - 1))}…` : l}
            </Label>
            {drawn.map((s, i) => {
              const p = s.points[j];
              if (!p) return null;
              const by = PAD.top + row.x + i * sub;
              const bh = Math.max(1, sub - (drawn.length > 1 ? 1 : 0));
              if (!hasValue(p.value)) {
                // No bar, and the gap said in a word where the bar would start.
                return (
                  <g key={s.key} data-gap="">
                    <Label x={left + 4} y={by + bh / 2 + 3}>
                      {NO_DATA}
                    </Label>
                  </g>
                );
              }
              const end = x(Math.max(0, p.value));
              return (
                <g key={s.key}>
                  <Bar x={left} y={by} w={Math.max(0, end - left)} h={bh} colour={pointColour(drawn, i, p)} hollow={provisional(p)} />
                  {/* The figure at the bar end: the direct label. */}
                  <Label x={end + 4} y={by + bh / 2 + 3} tone="2">
                    {valueText[i]?.[j] ?? String(p.value)}
                  </Label>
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
          <Label x={flipTarget ? x(target.value) - 4 : x(target.value) + 4} y={PAD.top - 4} anchor={flipTarget ? "end" : undefined} tone="2">
            {targetLabel}
          </Label>
        </g>
      )}
    </Frame>
  );
}

/**
 * Interval rows, laid out at `width` px (v3.16): the row label down the side,
 * the range as a 2px rule from low to high, the estimate as a square on it,
 * the formatted estimate in the right gutter. Several series are several
 * groups (one A/B test each), each under a heading row.
 *
 * ⚖️ THE ACCENTED ROW (the leader) IS NEVER COLOUR ALONE: its square is
 * larger, its rule heavier and its label in full ink, so it reads as the
 * leader without the green.
 */
export function drawInterval(model: IntervalModel, width: number) {
  const { series, plotH, domain, ticks, valueText, target, title } = model;
  const grouped = series.length > 1;
  const indent = grouped ? 12 : 0;
  const rowCount = Math.max(1, intervalRowCount(series));
  const rowH = plotH / rowCount;
  const labels = series.flatMap((s) => s.points.map((p) => p.label));
  const longest = Math.max(0, ...labels.map(textPx)) + indent;
  const left = Math.min(240, Math.max(PAD.left, longest + 12), Math.floor(width * 0.4));
  const widestValue = Math.max(0, ...valueText.flat().map(textPx));
  const right = Math.min(Math.max(PAD.right, widestValue + 10), Math.floor(width * 0.3));
  const plotW = Math.max(40, width - left - right);
  const vbH = plotH + PAD.top + PAD.bottom;
  const x = (v: number) => left + xValueScale(v, domain, plotW);
  const targetLabel = target ? (target.label ?? "Reference") : "";
  const flipTarget = target ? x(target.value) + 4 + textPx(targetLabel) > width : false;
  const grey = "var(--color-series-2)";

  let row = 0;
  const rows: ReactNode[] = [];
  series.forEach((s, i) => {
    if (grouped) {
      const cy = PAD.top + row * rowH + rowH / 2;
      rows.push(
        <Label key={`h-${s.key}`} x={0} y={cy + 3}>
          {fitText(s.label, width)}
        </Label>,
      );
      row += 1;
    }
    s.points.forEach((p, j) => {
      const cy = PAD.top + row * rowH + rowH / 2;
      row += 1;
      const accent = Boolean(p.accent);
      const colour = accent ? "var(--color-accent-mark)" : grey;
      const hollow = provisional(p);
      const m = accent ? 10 : 8;
      rows.push(
        <g key={`r-${s.key}-${j}`} data-row={p.label} data-accent={accent || undefined}>
          <Label x={indent} y={cy + 3} tone={accent ? "1" : "2"}>
            {fitText(p.label, left - indent - 8)}
          </Label>
          {hasValue(p.value) ? (
            <>
              {hasValue(p.low) && hasValue(p.high) && (
                <line
                  x1={x(p.low)}
                  x2={x(p.high)}
                  y1={cy}
                  y2={cy}
                  stroke={colour}
                  strokeWidth={accent ? 3 : 2}
                  strokeDasharray={hollow ? PROVISIONAL_DASH : undefined}
                />
              )}
              <rect
                x={x(p.value) - m / 2}
                y={cy - m / 2}
                width={m}
                height={m}
                fill={hollow ? "var(--color-surface)" : colour}
                stroke={hollow ? colour : undefined}
                strokeWidth={hollow ? 1.5 : undefined}
              />
              <Label x={width - 2} y={cy + 3} anchor="end" tone={accent ? "1" : "2"}>
                {valueText[i]?.[j] ?? String(p.value)}
              </Label>
            </>
          ) : (
            <g data-gap="">
              <Label x={left + 4} y={cy + 3}>
                {NO_DATA}
              </Label>
            </g>
          )}
        </g>,
      );
    });
  });

  return (
    <Frame width={width} height={vbH} title={title}>
      {ticks.map((t) => (
        <g key={`t-${t.value}`}>
          <line x1={x(t.value)} x2={x(t.value)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-text)" strokeOpacity={0.08} strokeWidth={1} />
          <Label x={x(t.value)} y={vbH - 8} anchor="middle">
            {t.text}
          </Label>
        </g>
      ))}

      {target && (
        <g data-reference="">
          <line
            x1={x(target.value)}
            x2={x(target.value)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="var(--color-text)"
            strokeWidth={1}
            strokeDasharray={TARGET_DASH}
          />
          <Label x={flipTarget ? x(target.value) - 4 : x(target.value) + 4} y={PAD.top - 4} anchor={flipTarget ? "end" : undefined} tone="2">
            {targetLabel}
          </Label>
        </g>
      )}

      {rows}
    </Frame>
  );
}

/** The whole chart at `width` px. */
export function drawChart(model: ChartModel, width: number) {
  if (model.kind === "hbar") return drawHBar(model, width);
  if (model.kind === "interval") return drawInterval(model, width);
  return drawCartesian(model, width);
}

/** A square bar. Hollow and dashed when the period is partial or projected. */
function Bar({ x, y, w, h, colour, hollow }: { x: number; y: number; w: number; h: number; colour: string; hollow: boolean }) {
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
  tailFrom,
  x,
  y,
}: {
  points: Point[];
  colour: string;
  previous?: boolean;
  /** v3.18: segments into points from this index are dashed, their markers hollow. */
  tailFrom?: number;
  x: (j: number) => number;
  y: (v: number) => number;
}) {
  const tailed = (j: number) => tailFrom !== undefined && inTail({ tailFrom }, j);
  const runs: { dashed: boolean; from: number; to: number }[] = [];
  for (let j = 1; j < points.length; j++) {
    // 🔴 A GAP LIFTS THE PEN. No segment into or out of a null: the line
    // breaks rather than diving to zero or bridging the missing period.
    if (!hasValue(points[j - 1]?.value) || !hasValue(points[j]?.value)) continue;
    const dashed = Boolean(previous) || provisional(points[j]) || tailed(j);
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
            .map((p, k) => `${k === 0 ? "M" : "L"}${x(r.from + k)},${y(p.value ?? 0)}`)
            .join(" ")}
          fill="none"
          stroke={colour}
          strokeWidth={2}
          strokeDasharray={r.dashed ? (previous ? TARGET_DASH : PROVISIONAL_DASH) : undefined}
          data-provisional={r.dashed && !previous ? "" : undefined}
          data-tail={tailFrom !== undefined && r.dashed && tailed(r.to) ? "" : undefined}
        />
      ))}
      {/* v3.18 tail markers: filled before the tail, hollow in it, so the
          settled and the provisional readings differ in FILL and in the
          line's dash, never in colour. Partial and accented points keep the
          markers drawn below. */}
      {tailFrom !== undefined &&
        points.map((p, j) =>
          hasValue(p.value) && !p.partial && !p.accent ? (
            <rect
              key={`tail-${j}`}
              x={x(j) - m / 2}
              y={y(p.value) - m / 2}
              width={m}
              height={m}
              fill={tailed(j) ? "var(--color-surface)" : colour}
              stroke={colour}
              strokeWidth={1.5}
              data-tail-marker={tailed(j) ? "hollow" : "filled"}
            />
          ) : null,
        )}
      {points.map((p, j) =>
        hasValue(p.value) && tailFrom === undefined && isolated(points, j) && !p.partial && !p.accent ? (
          // A point with a gap on both sides has no segment to draw, so it
          // takes a small square, or the reading would vanish.
          <rect key={`iso-${j}`} x={x(j) - 2} y={y(p.value) - 2} width={4} height={4} fill={colour} data-isolated="" />
        ) : null,
      )}
      {points.map((p, j) =>
        hasValue(p.value) && (p.partial || p.accent) ? (
          <rect
            key={`pt-${j}`}
            x={x(j) - m / 2}
            y={y(p.value ?? 0) - m / 2}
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

/**
 * A point with a value and a GAP beside it on both sides. A neighbour off the
 * end of the series is not a gap, so a one-point series is not isolated: that
 * keeps a pre-3.16 single-point line rendering exactly as it did.
 */
function isolated(points: readonly Point[], j: number): boolean {
  const prev = points[j - 1];
  const next = points[j + 1];
  const prevGap = prev === undefined || !hasValue(prev.value);
  const nextGap = next === undefined || !hasValue(next.value);
  const anyGap = (prev !== undefined && !hasValue(prev.value)) || (next !== undefined && !hasValue(next.value));
  return prevGap && nextGap && anyGap;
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
  label: string;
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
        <Label x={labelX} y={y(lastValue) + 3} tone="2">
          {label}
        </Label>
      )}
    </g>
  );
}

/**
 * Hatched bands (v3.18). A run of two or more categories is an area between
 * the low and high lines, filled with the hatch, its edges dashed in text-3.
 * A run of one is an interval bar BAND_BAR_PX wide at its category, hatched
 * with a dashed outline. Each band is labelled once, beside its last run.
 */
function Bands({
  bands,
  hatchId,
  x,
  y,
  width,
}: {
  bands: ChartBand[];
  hatchId: string;
  x: (j: number) => number;
  y: (v: number) => number;
  width: number;
}) {
  return (
    <g data-bands="">
      <defs>
        <HatchPattern id={hatchId} />
      </defs>
      {bands.map((b, bi) => {
        const runs = bandRuns(b);
        if (runs.length === 0) return null;
        const last = runs[runs.length - 1];
        const lastJ = last[1];
        const single = last[0] === last[1];
        const hi = y(b.high[lastJ] as number);
        const lo = y(b.low[lastJ] as number);
        const lx = x(lastJ) + (single ? BAND_BAR_PX / 2 + 6 : 6);
        return (
          <g key={`band-${bi}-${b.label}`} data-band={b.label}>
            {runs.map(([from, to]) => {
              if (from === to) {
                const top = y(b.high[from] as number);
                const h = Math.max(1, y(b.low[from] as number) - top);
                const bx = x(from) - BAND_BAR_PX / 2;
                return (
                  <g key={`bar-${from}`} data-band-bar="">
                    <rect x={bx} y={top} width={BAND_BAR_PX} height={h} fill={`url(#${hatchId})`} />
                    <rect
                      x={bx}
                      y={top}
                      width={BAND_BAR_PX}
                      height={h}
                      fill="none"
                      stroke="var(--color-text-3)"
                      strokeWidth={1}
                      strokeDasharray={MARKER_DASH}
                    />
                  </g>
                );
              }
              const idx = Array.from({ length: to - from + 1 }, (_, k) => from + k);
              const upper = idx.map((j, k) => `${k === 0 ? "M" : "L"}${x(j)},${y(b.high[j] as number)}`).join(" ");
              const lower = idx.map((j, k) => `${k === 0 ? "M" : "L"}${x(j)},${y(b.low[j] as number)}`).join(" ");
              const area = `${upper} ${[...idx]
                .reverse()
                .map((j) => `L${x(j)},${y(b.low[j] as number)}`)
                .join(" ")} Z`;
              return (
                <g key={`area-${from}`} data-band-area="">
                  <path d={area} fill={`url(#${hatchId})`} stroke="none" />
                  <path d={upper} fill="none" stroke="var(--color-text-3)" strokeWidth={1} strokeDasharray={MARKER_DASH} />
                  <path d={lower} fill="none" stroke="var(--color-text-3)" strokeWidth={1} strokeDasharray={MARKER_DASH} />
                </g>
              );
            })}
            <Label x={lx} y={single ? (hi + lo) / 2 + 3 : hi - 4} tone="2">
              {fitText(b.label, Math.max(MONO_CHAR_PX, width - lx - 2))}
            </Label>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Which x labels to draw (v3.20.1). All of them when they fit (8 or fewer and
 * side by side at this width); otherwise every k-th, counted back from the last
 * so the latest period always shows, capped at 8 and at what fits. When fewer
 * than three fit, first and last only, as before.
 */
export function xLabelIndices(n: number, widestPx: number, plotW: number): Set<number> {
  const all = new Set(Array.from({ length: n }, (_, j) => j));
  if (n <= 2) return all;
  const fit = Math.floor(plotW / (widestPx + 8));
  if (n <= 8 && n <= fit) return all;
  const slots = Math.min(8, fit);
  if (slots < 3) return new Set([0, n - 1]);
  const k = Math.ceil(n / slots);
  const out = new Set<number>();
  for (let j = n - 1; j >= 0; j -= k) out.add(j);
  return out;
}
