/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import {
  band,
  markerIndex,
  pointColour,
  seriesColour,
  stackSegments,
  xScale,
  xValueScale,
  yScale,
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
/** Dash for a soft reference line. */
const MARKER_DASH = "2 3";

export interface Tick {
  value: number;
  text: string;
}

export interface CartesianModel {
  kind: Exclude<ChartKind, "hbar">;
  series: Series[];
  plotH: number;
  domain: [number, number];
  ticks: Tick[];
  target?: ChartTarget;
  markers?: ChartMarker[];
  title: string;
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

export type ChartModel = CartesianModel | HBarModel;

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
  tone?: "2" | "3";
  children: ReactNode;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} className="font-mono" fontSize={LABEL_PX} fill={tone === "2" ? "var(--color-text-2)" : "var(--color-text-3)"}>
      {children}
    </text>
  );
}

/** Line, bar, stacked and stack100, laid out at `width` px. */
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
  ];
  const right = Math.min(Math.max(PAD.right, Math.max(0, ...rightTexts.map(textPx)) + 10), Math.floor(width * 0.35));
  const plotW = Math.max(40, width - left - right);
  const endX = left + plotW + 6;
  const endFit = (t: string) => fitText(t, width - endX - 2);
  const vbH = plotH + PAD.top + PAD.bottom;

  const catX = (j: number) =>
    barLike ? left + ((j + 0.5) * plotW) / Math.max(1, labels.length) : left + xScale(j, labels.length, plotW);
  const y = (v: number) => PAD.top + yScale(v, domain, plotH);

  // X labels: first and last only when crowded — more than 8, or more than
  // fit side by side at this width — so they never collide.
  const widestX = Math.max(0, ...labels.map(textPx));
  const crowded = labels.length > 8 || labels.length * (widestX + 8) > plotW;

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
          </g>
        );
      })}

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
            if (kind === "bar") {
              return (
                <g key={s.key}>
                  {s.points.map((p, j) => {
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
            const last = s.points[s.points.length - 1];
            const flagged = s.points.some((p) => provisional(p) || p.accent);
            const px = (j: number) => left + xScale(j, s.points.length, plotW);
            return (
              <g key={s.key}>
                {flagged ? (
                  <LineSegments points={s.points} colour={colour} previous={s.previous} x={px} y={y} />
                ) : (
                  <path
                    d={s.points.map((p, j) => `${j === 0 ? "M" : "L"}${px(j)},${y(p.value)}`).join(" ")}
                    fill="none"
                    stroke={colour}
                    strokeWidth={2}
                    strokeDasharray={s.previous ? TARGET_DASH : undefined}
                  />
                )}
                {/* Direct label at the end of the line. Not optional: see Chart.tsx. */}
                {last && (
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
        if (crowded && j !== 0 && j !== labels.length - 1) return null;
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

/** The whole chart at `width` px. */
export function drawChart(model: ChartModel, width: number) {
  return model.kind === "hbar" ? drawHBar(model, width) : drawCartesian(model, width);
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
