// Chart scales, ticks and the series budget. Separated from the SVG so the
// arithmetic is testable — a chart whose labels name values it does not reach
// is the most common way one of these lies.
//
// ── THE SERIES BUDGET, AND WHY IT IS THREE ───────────────────────────────────
//
// The 2027 standard says grey is data and green is the one
// series the panel is about. That gives no categorical hue palette at all,
// deliberately. The consequence was measured rather than assumed, with the
// dataviz palette validator against the panel surface #1b2120:
//
//   4 greys  worst adjacent pair ΔE 6.8 (normal vision)  — FAIL
//   3 greys  worst adjacent pair ΔE 9.7 (normal vision)  — FAIL
//   2 greys  ΔE 22.1 protan / 22.1 normal                — PASS
//
// The floor is 15 for normal vision.
//
// ⚖️ RE-MEASURED 22 OCT 2026, because chart-heavy screens read monochromatic
// and the first answer proposed was a six-step ramp walking deep cool to warm
// bone. It was measured before it shipped and failed worse than the four flat
// greys above — worst adjacent ΔE 6.4 dark, 4.8 light. A HUE WALK DOES NOT BUY
// SEPARATION. Beside its own label a six-step ramp looks fine, which is the
// trap: the floor exists for series a reader must tell apart WITHOUT the label.
// The same measurement, run across normal, protan, deutan and tritan, says the
// span carries THREE:
//
//   3 greys  ΔE 20.4 dark / 20.7 light  — PASS  ← the budget
//   4 greys  ΔE 12.8 dark / 13.8 light  — FAIL
//
// So three greys, plus the accent, plus --color-info as the single comparator
// the accent series is measured against. Five series, and five is the ceiling.
// A fourth grey is not a worse chart, it is an unreadable one — and unreadable
// for everybody, not only for colour-blind readers.
//
// 🔴 THE WEAKEST GREY STILL SITS UNDER 3:1 AGAINST THE SURFACE (series-3 at
// 2.03 dark, and on light it is series-3 again at 1.92). The validator calls
// that relief-required, which is why direct labels are not optional on this
// component and why the table view always exists. CGSI already required the
// table; the contrast measurement is the second reason. It is not fixable: a
// third step that cleared 3:1 would compress the ramp back under the ΔE floor.
//
// ⚖️ Over budget, fold the tail into "Other", facet into small multiples, or
// split the panel. ⛔ Never generate a hue — the palette has none to generate.

export const CHART_SERIES_BUDGET = 3;

/**
 * Grey is data. Three steps, as tokens — the values live in brand.css so they
 * follow the theme: light mode uses its own ramp chosen for white rather than
 * a flip of the dark one, and each ramp was validated against its own
 * surface. Hardcoding the hex here would freeze the dark values into a light
 * page, which is the bug the adherence check caught when this file did exactly
 * that.
 *
 * Ordered most-present first, so a caller that takes the first n steps gets
 * the n most visible ones and the largest series lands on series-1.
 */
export const SERIES_GREY = [
  "var(--color-series-1)",
  "var(--color-series-2)",
  "var(--color-series-3)",
] as const;

export interface Point {
  /** Category or time label, as it appears on the axis. */
  label: string;
  /**
   * The measurement, or `null` for a period with no data (v3.16). A line
   * BREAKS at null and is never drawn down to zero; a bar or a stack segment
   * is skipped; the table says "No data". ⛔ Never substitute 0 for a missing
   * value: a zero is a measurement, a gap is the absence of one.
   */
  value: number | null;
  /**
   * Low and high ends of the estimate's range, for `kind="interval"` (v3.16):
   * a 95% interval on an A/B test's conversion rate. Omit both to draw the
   * estimate alone. Ignored by every other kind.
   */
  low?: number | null;
  high?: number | null;
  /**
   * Accent ONE mark inside a grey series: the worst drop-off, the stage the
   * panel is about. Bar kinds fill the bar in the mark; a line takes a square
   * marker. ⚖️ Spends the panel's one accent, so it cannot sit beside an
   * accent series or a second accented point.
   */
  accent?: boolean;
  /**
   * The period is not over (this month to date). Drawn HOLLOW and dashed, so
   * a short bar is not read as a bad month. The table names it in words.
   */
  partial?: boolean;
  /**
   * A forecast, not a measurement. A line reaches it on a dashed segment; a
   * bar is drawn hollow. The table names it in words.
   */
  projected?: boolean;
}

export interface Series {
  key: string;
  /** Named in the legend and at the end of the line. Never colour alone. */
  label: string;
  points: Point[];
  /**
   * The one series the panel is about, drawn in the accent.
   * ⚖️ At most one. Two accented series means neither is the point.
   */
  accent?: boolean;
  /** Previous period. Dashed, same grey, so it reads as a comparison. */
  previous?: boolean;
  /**
   * The single thing the accent series is compared against, in
   * `--color-info`: this period against last, segment against segment.
   * ⚖️ Info is a comparator, not a palette: at most one, and only beside an
   * accent series. Without the accent there is nothing to compare it TO.
   */
  comparator?: boolean;
  /**
   * `"good"` draws the series in sage, `--color-good`, because the measure is
   * itself a goodness judgement (percent positive, pass rate, on track).
   * ⛔ Never on a count, a volume, a funnel stage or cash: sage tells the
   * reader a bigger number is better, which there is false. At most one.
   */
  tone?: "good";
  /**
   * A dashed TAIL from this point index onward (v3.18), line kind only: the
   * segments into points at or after `tailFrom` are dashed and those points
   * take hollow square markers, while the points before take filled ones.
   * For a series whose latest readings are not final: cohorts still
   * maturing, a forecast run. Line STYLE and marker FILL carry it, never a
   * second colour, and the table names it in a word (`tailLabel`).
   */
  tailFrom?: number;
  /**
   * The word for the tail, in the table and the line legend: "still
   * maturing". Default "provisional".
   */
  tailLabel?: string;
}

/** The tail's word when the series does not name one. */
export const TAIL_LABEL = "provisional";

/** Is point `j` of this series in its dashed tail (v3.18)? */
export function inTail(s: Pick<Series, "tailFrom">, j: number): boolean {
  return typeof s.tailFrom === "number" && Number.isFinite(s.tailFrom) && j >= s.tailFrom;
}

/**
 * A hatched interval band behind a line chart (v3.18): a low and a high per
 * category, `null` where there is none. Consecutive categories with both ends
 * draw as one hatched area with dashed edges; a category on its own (a gap
 * either side, or the only one) draws as a hatched interval BAR at that
 * category, unjoined: the run-rate range for a month to date.
 *
 * ⚖️ HATCHED, NEVER TINTED. The standard allows no wash outside a selected
 * row, and a tinted band is hue alone. Diagonal lines are a texture a
 * colour-blind reader sees as plainly as anyone. Two bands that must not join
 * (a projected range, then a separate run-rate range in the next column) are
 * two bands: `band` takes an array.
 */
export interface ChartBand {
  /** Named at the band's end on the chart, in the line legend and the table. */
  label: string;
  low: (number | null)[];
  high: (number | null)[];
}

/** `band` as a list: one band, several, or none. */
export function bandList(band: ChartBand | readonly ChartBand[] | undefined): ChartBand[] {
  if (!band) return [];
  return Array.isArray(band) ? [...band] : [band as ChartBand];
}

/**
 * Runs of consecutive categories where a band has both ends, as index pairs.
 * `[[4, 7], [8, 8]]`: an area from 4 to 7, a single interval bar at 8.
 */
export function bandRuns(b: ChartBand): [number, number][] {
  const n = Math.max(b.low.length, b.high.length);
  const runs: [number, number][] = [];
  for (let j = 0; j < n; j++) {
    if (!hasValue(b.low[j]) || !hasValue(b.high[j])) continue;
    const last = runs[runs.length - 1];
    if (last && last[1] === j - 1) last[1] = j;
    else runs.push([j, j]);
  }
  return runs;
}

/** Every value a set of bands reaches, for the domain. */
export function bandValues(bands: readonly ChartBand[]): number[] {
  return bands.flatMap((b) => [...b.low, ...b.high].filter(hasValue));
}

/**
 * How many grey (non-accent, non-previous) series a set declares. Previous-period
 * series are excluded: they are dashed against their own solid counterpart and
 * carry no independent identity.
 */
export function greySeriesCount(series: readonly Series[]): number {
  return series.filter((s) => !isChromatic(s) && !s.previous).length;
}

/** A series drawn in a hue rather than on the grey ramp. */
function isChromatic(s: Series): boolean {
  return Boolean(s.accent || s.comparator || s.tone === "good");
}

/**
 * Chromatic series in a set: accent, info comparator, sage goodness series.
 * ⚖️ "Two chromatic series, never three" (standard, Charts 4).
 */
export function chromaticSeriesCount(series: readonly Series[]): number {
  return series.filter(isChromatic).length;
}

/** Points marked `accent` across every series. */
export function accentPointCount(series: readonly Series[]): number {
  return series.reduce((n, s) => n + s.points.filter((p) => p.accent).length, 0);
}

/**
 * The ceiling: three greys, the accent and info. A sixth series asks the
 * reader to hold too much. Previous-period series ride on their solid
 * counterpart and do not count.
 */
export const CHART_SERIES_CEILING = 5;

export function accentSeriesCount(series: readonly Series[]): number {
  return series.filter((s) => s.accent).length;
}

/**
 * Why a series set is unrenderable, or null when it is fine. Returned rather
 * than thrown so a panel can render the table instead of blanking the page —
 * the numbers are still true when the shape is not drawable.
 */
export function seriesBudgetError(series: readonly Series[]): string | null {
  const grey = greySeriesCount(series);
  if (grey > CHART_SERIES_BUDGET) {
    return `${grey} grey series: the single-hue ramp separates only ${CHART_SERIES_BUDGET}. Fold the tail into "Other", facet into small multiples, or split the panel.`;
  }
  if (accentSeriesCount(series) > 1) {
    return "More than one accent series: if two series are the point, neither is.";
  }
  // Everything below concerns parts added in v3.14 and cannot fire on a set
  // that uses none of them, so existing callers see exactly the old messages.
  if (accentSeriesCount(series) + accentPointCount(series) > 1) {
    return "More than one accent mark: an accented point spends the panel's one accent, so it cannot sit beside an accent series or another accented point.";
  }
  const comparators = series.filter((s) => s.comparator).length;
  if (comparators > 1) {
    return "More than one info comparator: info is the single thing the accent series is compared against, not a palette.";
  }
  if (comparators === 1 && accentSeriesCount(series) === 0) {
    return "An info comparator with no accent series: info marks what the accent is compared against, so mark the series it is compared with as the accent.";
  }
  if (series.filter((s) => s.tone === "good").length > 1) {
    return "More than one sage series: sage marks the one goodness measure. Put the others on the grey ramp.";
  }
  if (chromaticSeriesCount(series) > 2) {
    return "Three chromatic series: a chart carries the accent and, at most, one other hue (the info comparator or a sage goodness series). Move the rest to the grey ramp.";
  }
  const identities = series.filter((s) => !s.previous).length;
  if (identities > CHART_SERIES_CEILING) {
    return `${identities} series: five is the ceiling. Fold the tail into "Other", split the panel, or go to small multiples.`;
  }
  return null;
}

/** Grey for the nth non-accent series, in declaration order. Never cycled. */
export function seriesColour(series: readonly Series[], index: number): string {
  const s = series[index];
  if (s?.accent) return "var(--color-accent-mark)";
  if (s?.comparator) return "var(--color-info)";
  if (s?.tone === "good") return "var(--color-good)";
  // Colour follows the ENTITY, not its rank among the survivors: index within
  // the declared set, so filtering a series out never repaints the others.
  const greyIndex = series.slice(0, index).filter((x) => !isChromatic(x)).length;
  return SERIES_GREY[greyIndex % SERIES_GREY.length];
}

/** The colour of one mark: the accent when the point is accented, else its series'. */
export function pointColour(series: readonly Series[], index: number, point: Point): string {
  return point.accent ? "var(--color-accent-mark)" : seriesColour(series, index);
}

// ── Stacks ───────────────────────────────────────────────────────────────────

/**
 * Per-category totals across the series that stack. Previous-period series
 * never stack: a last-year figure piled on this year's is a sum of nothing.
 */
export function stackTotals(series: readonly Series[]): number[] {
  const stacked = series.filter((s) => !s.previous);
  const n = Math.max(0, ...stacked.map((s) => s.points.length));
  // A null value (no data) adds nothing to the stack: `?? 0` covers it.
  return Array.from({ length: n }, (_, j) =>
    stacked.reduce((sum, s) => sum + Math.max(0, s.points[j]?.value ?? 0), 0),
  );
}

/** A real number, not a gap (null) or a NaN. */
export function hasValue(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Every drawable value in a set: gaps (null) left out, never read as 0. */
export function seriesValues(series: readonly Series[]): number[] {
  return series.flatMap((s) => s.points.map((p) => p.value).filter(hasValue));
}

/**
 * Runs of consecutive drawable points, as index pairs, for a line that BREAKS
 * at a gap. `[[0, 2], [4, 6]]` draws 0 to 2, lifts the pen at the null in 3,
 * and resumes at 4. A run of one is an isolated point with a gap either side.
 */
export function valueRuns(points: readonly Point[]): [number, number][] {
  const runs: [number, number][] = [];
  points.forEach((p, j) => {
    if (!hasValue(p.value)) return;
    const last = runs[runs.length - 1];
    if (last && last[1] === j - 1) last[1] = j;
    else runs.push([j, j]);
  });
  return runs;
}

export interface StackSegment {
  key: string;
  /** Index of the series in the declared set, for its colour. */
  seriesIndex: number;
  /** Bottom and top of the segment, in data units (or percent, for share). */
  y0: number;
  y1: number;
}

/**
 * Segments for category `j`, bottom up in declaration order. `share` scales
 * each category to 100, so a 100% stack reads as part of a whole.
 *
 * 🔴 NEGATIVE VALUES ARE CLAMPED TO ZERO. A stack is parts of a whole and a
 * negative part has no length; a set that needs one is not a stack.
 */
export function stackSegments(series: readonly Series[], j: number, share = false): StackSegment[] {
  const total = stackTotals(series)[j] ?? 0;
  let y = 0;
  const out: StackSegment[] = [];
  series.forEach((s, seriesIndex) => {
    if (s.previous) return;
    const raw = Math.max(0, s.points[j]?.value ?? 0);
    const v = share ? (total === 0 ? 0 : (raw / total) * 100) : raw;
    out.push({ key: s.key, seriesIndex, y0: y, y1: y + v });
    y += v;
  });
  return out;
}

// ── Targets, reference lines and shared ceilings ────────────────────────────

/**
 * A target is one value (a flat dashed line) or a curve, one value per
 * category (the cumulative target a pacing chart is read against). Null in a
 * curve leaves a gap rather than inventing a value.
 */
export type ChartTarget =
  | { value: number; label?: string }
  | { values: (number | null)[]; label?: string };

/** Every value a target reaches, for the domain. */
export function targetValues(target: ChartTarget | undefined): number[] {
  if (!target) return [];
  if ("values" in target) return target.values.filter((v): v is number => typeof v === "number");
  return [target.value];
}

/**
 * A vertical reference line on the category axis: "Today", "Deadline", a
 * change of method. Solid by default; `dashed` for a soft boundary.
 * `at` is a category label, or an index (fractional between two categories).
 */
export interface ChartMarker {
  at: string | number;
  label: string;
  dashed?: boolean;
  /**
   * An annotation (v3.16): a short note on what changed at this line, "Prompt
   * set grew from 10 to 40". Drawn as a second line under the label on the
   * chart, truncated to fit, and listed in full under the chart, so the note
   * is readable at any width and reaches a screen reader.
   */
  note?: string;
}

/** Category position of a marker, or null when its label is not on the axis. */
export function markerIndex(at: string | number, labels: readonly string[]): number | null {
  if (typeof at === "number") return Number.isFinite(at) ? at : null;
  const i = labels.indexOf(at);
  return i === -1 ? null : i;
}

/**
 * One ceiling for a set of small multiples, so the panels compare. Each
 * multiple drawing to its own maximum makes a 40 and a 400 the same height,
 * which is the whole of what small multiples exist to avoid.
 */
export function sharedCeiling(
  sets: readonly (readonly Series[])[],
  stacked = false,
  /** Further values the ceiling must clear: targets. */
  extra: readonly number[] = [],
): number {
  const values = sets.flatMap((set) => (stacked ? stackTotals(set) : seriesValues(set)));
  return yDomain([...values, ...extra])[1];
}

/** Map a value to an x pixel, left to right, for horizontal bars. */
export function xValueScale(value: number, [min, max]: [number, number], width: number): number {
  if (max <= min) return 0;
  const clamped = Math.max(min, Math.min(max, value));
  return ((clamped - min) / (max - min)) * width;
}

/**
 * A y-domain that starts at zero and ends on a round number at or above the
 * data and any target.
 *
 * 🔴 ZERO-BASED, ALWAYS, FOR BARS AND AREAS. A truncated baseline makes a 2%
 * difference look like a doubling, and these panels are read for decisions.
 */
export function yDomain(values: readonly number[], target?: number): [number, number] {
  const all = target === undefined ? values : [...values, target];
  const max = Math.max(0, ...all);
  if (max === 0) return [0, 1];
  return [0, niceCeiling(max)];
}

/** Round up to 1, 2, 2.5 or 5 times a power of ten. */
export function niceCeiling(max: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * pow;
    if (candidate >= max) return candidate;
  }
  return 10 * pow;
}

/**
 * Tick values across a domain, inclusive of both ends.
 *
 * 🔴 EVERY TICK NAMES A VALUE THE CHART ACTUALLY REACHES, which is the point
 * of deriving them from the domain rather than writing them beside it.
 */
export function yTicks([min, max]: [number, number], count = 4): number[] {
  if (max <= min) return [min];
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, i) => min + step * i);
}

/** Map a value to a y pixel, top-down, within a plot of `height`. */
export function yScale(value: number, [min, max]: [number, number], height: number): number {
  if (max <= min) return height;
  const clamped = Math.max(min, Math.min(max, value));
  return height - ((clamped - min) / (max - min)) * height;
}

/** Map a point index to an x pixel, evenly spaced across `width`. */
export function xScale(index: number, count: number, width: number): number {
  if (count <= 1) return width / 2;
  return (index / (count - 1)) * width;
}

/** Band centre and width for bars, with a 2px gap between adjacent fills. */
export function band(index: number, count: number, width: number, gap = 2) {
  if (count <= 0) return { x: 0, w: 0 };
  const slot = width / count;
  const w = Math.max(1, slot - gap);
  return { x: index * slot + gap / 2, w };
}

/**
 * `grouped` (v3.16): several series side by side in each category.
 * `interval` (v3.16): one row per point, the estimate as a square on a
 * low to high range, for A/B tests; each series is a group of rows.
 */
export type ChartKind = "line" | "bar" | "hbar" | "stacked" | "stack100" | "grouped" | "interval";

/**
 * Why a kind cannot draw this configuration, or null. Like the budget, a
 * reason the panel can act on rather than a chart that quietly lies.
 */
export function chartConfigError(
  kind: ChartKind,
  series: readonly Series[],
  options: { markers?: readonly ChartMarker[]; target?: ChartTarget; band?: ChartBand | readonly ChartBand[] } = {},
): string | null {
  // v3.18 parts first: no existing call sets either.
  const bands = bandList(options.band);
  if (bands.length && kind !== "line") {
    return "A hatched band sits behind a line: it needs categories along the x axis and one line through them. Use kind=\"line\", or kind=\"interval\" for estimates with ranges.";
  }
  const inverted = bands.find((b) => b.low.some((lo, j) => hasValue(lo) && hasValue(b.high[j]) && lo > (b.high[j] as number)));
  if (inverted) return `The band "${inverted.label}" has a low above its high. Check the order of low and high.`;
  if (kind !== "line" && series.some((s) => s.tailFrom !== undefined)) {
    return "A dashed tail is a line style: tailFrom draws on a line chart only. For bars, mark the points partial or projected.";
  }
  // v3.16 kinds first: neither can be reached by an existing call.
  if (kind === "grouped" && series.some((s) => s.previous)) {
    return "A previous-period series cannot sit in grouped bars: a dashed bar reads as a partial period. Make last year its own grey series, or the info comparator.";
  }
  if (kind === "interval") {
    if (options.markers?.length) {
      return "Reference lines mark a category, and an interval chart runs its rows down the side. Use target for a reference value.";
    }
    if (options.target && "values" in options.target) {
      return "An interval chart takes one reference value, not a curve.";
    }
    if (series.some((s) => s.accent || s.comparator || s.tone || s.previous)) {
      return "An interval chart colours a row, not a group: accent the leading row with Point.accent and leave every series grey.";
    }
    const bad = series.flatMap((s) => s.points).find((p) => hasValue(p.low) && hasValue(p.high) && p.low > p.high);
    if (bad) return `The interval for "${bad.label}" runs from a low above its high. Check the order of low and high.`;
    return null;
  }
  const stacked = kind === "stacked" || kind === "stack100";
  if (stacked && series.some((s) => s.previous)) {
    return "A previous-period series cannot stack: last year piled on this year is a sum of nothing. Draw it as a line, or as its own chart beside this one.";
  }
  if (kind === "hbar" && options.markers?.length) {
    return "Reference lines mark a position on the category axis, and a horizontal bar chart runs its categories down the side. Use target for a value line.";
  }
  if ((kind === "hbar" || kind === "stack100") && options.target && "values" in options.target) {
    return "A target curve needs categories along the x axis and values up the y. Use a single target value here.";
  }
  if (kind === "stack100" && options.target) {
    return "A 100% stack has no target: every bar reaches 100 by construction.";
  }
  return null;
}

// ── The "Other" fold (v3.16) ───────────────────────────────────────────────

/**
 * Fold the grey tail into one "Other" series so an unbounded set (theme
 * trends, regions, assistants) stays inside the budget. `keep` is how many
 * grey series survive on their own; the label reads "Other (n)".
 */
export interface ChartFold {
  /** Grey series kept on their own. The rest fold. At most 2 leaves room for Other in the 3-grey budget. */
  keep: number;
  /** Name of the folded series. Default "Other". Rendered with the count: "Other (3)". */
  label?: string;
}

/** Key of the folded series. */
export const OTHER_KEY = "__other";

function seriesTotal(s: Series): number {
  return s.points.reduce((sum, p) => sum + (hasValue(p.value) ? p.value : 0), 0);
}

/**
 * The set with its grey tail folded into "Other".
 *
 * ⚖️ WHICH GREYS SURVIVE: the `keep` LARGEST by total (gaps count as nothing),
 * in descending order, so the biggest takes series-1 as the standard's ramp
 * asks, and "Other" lands last on the weakest step. Chromatic series (accent,
 * comparator, sage) and previous-period series are never folded and keep
 * their place. `rank` overrides the totals, for small multiples, where every
 * panel must keep the SAME series or the panels stop comparing.
 *
 * Folds only when it removes at least two series: "Other (1)" is one series
 * renamed, so a set within one of `keep` comes back unchanged.
 *
 * Per category, Other is the sum of the folded values that exist, and null
 * (no data) only when none of them do. It is partial or projected when any
 * folded point is. An accent on a folded point is dropped: the tail is not
 * the point.
 */
export function foldSeries(
  series: readonly Series[],
  fold: ChartFold,
  rank?: ReadonlyMap<string, number>,
): Series[] {
  const keep = Math.max(0, Math.floor(fold.keep));
  const greys = series.filter((s) => !isChromatic(s) && !s.previous);
  if (greys.length <= keep + 1) return [...series];
  const total = (s: Series) => rank?.get(s.key) ?? seriesTotal(s);
  const ordered = greys
    .map((s, i) => ({ s, i }))
    .sort((a, b) => total(b.s) - total(a.s) || a.i - b.i)
    .map((x) => x.s);
  const kept = ordered.slice(0, keep);
  const folded = ordered.slice(keep);
  const n = Math.max(0, ...folded.map((s) => s.points.length));
  const labelSource = folded.reduce((a, b) => (b.points.length > a.points.length ? b : a), folded[0]);
  const points: Point[] = Array.from({ length: n }, (_, j) => {
    const at = folded.map((s) => s.points[j]).filter((p): p is Point => Boolean(p));
    const values = at.map((p) => p.value).filter(hasValue);
    const point: Point = {
      label: labelSource.points[j]?.label ?? at[0]?.label ?? "",
      value: values.length ? values.reduce((a, b) => a + b, 0) : null,
    };
    if (at.some((p) => p.partial)) point.partial = true;
    if (at.some((p) => p.projected)) point.projected = true;
    return point;
  });
  const other: Series = { key: OTHER_KEY, label: `${fold.label ?? "Other"} (${folded.length})`, points };
  // Chromatic and previous series keep their declared positions; the greys
  // are re-laid in kept order, then Other.
  const greyQueue = [...kept, other];
  const out: Series[] = [];
  for (const s of series) {
    if (isChromatic(s) || s.previous) out.push(s);
    else if (greyQueue.length) {
      const next = greyQueue.shift();
      if (next) out.push(next);
    }
  }
  return out;
}

/** Totals by key across many sets, for folding small multiples on one ranking. */
export function foldRank(sets: readonly (readonly Series[])[]): Map<string, number> {
  const rank = new Map<string, number>();
  for (const set of sets) for (const s of set) rank.set(s.key, (rank.get(s.key) ?? 0) + seriesTotal(s));
  return rank;
}

// ── Interval domain (v3.16) ────────────────────────────────────────────────

/** A round step that puts about `count` ticks across `span`. */
export function niceStep(span: number, count = 4): number {
  if (!(span > 0)) return 1;
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * pow >= raw) return step * pow;
  }
  return 10 * pow;
}

/**
 * The value axis of an interval chart: from a round number at or below the
 * lowest low to one at or above the highest high.
 *
 * ⚖️ NOT ZERO-BASED, unlike bars. An interval chart compares positions of
 * estimates and the overlap of their ranges, not lengths, so a 2% to 10%
 * axis tells the truth where a bar starting at 2% would not. Rates below zero
 * are clamped to a zero floor only when every value is at or above zero.
 */
export function intervalDomain(values: readonly number[]): [number, number] {
  const finite = values.filter(hasValue);
  if (finite.length === 0) return [0, 1];
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1;
    lo -= pad;
    hi += pad;
  }
  const step = niceStep(hi - lo);
  let min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  if (min < 0 && Math.min(...finite) >= 0) min = 0;
  return [min, max];
}
