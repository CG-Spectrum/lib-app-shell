// Filter-bar behaviour, separated from the markup so the rules are testable.
//
// 🔴 THE OPTION SET NEVER RESHUFFLES. A zero-count option stays visible and
// disabled rather than disappearing. Options that vanish as you filter make
// the bar move under the cursor, and the thing you were about to click is no
// longer where you are looking. It also hides the useful fact that a category
// exists and currently has nothing in it.
//
// ⚖️ ROWS ALIGN ACROSS PANELS AND APPS. One row per dimension, a fixed 110px
// label column, options to the right. That is why the label width is a shared
// constant here rather than a per-app choice.

export const FILTER_LABEL_WIDTH = 110;

/** Above this, a row becomes a select. Never wrap a row to three lines. */
export const FILTER_COLLAPSE_AFTER = 6;

export interface FilterOption {
  value: string;
  label: string;
  /** Shown in mono after the label. Zero stays visible, disabled. */
  count?: number;
}

/**
 * "All" is the absence of a selection, not a value. Representing it as a
 * member of the set means two ways to say the same thing ([] and ["all"]) and
 * a bug the first time somebody checks the wrong one.
 */
export const ALL = "__all__";

export function isAllSelected(selection: readonly string[]): boolean {
  return selection.length === 0;
}

/**
 * Next selection after clicking `value`.
 * Single-select replaces; multi-select toggles. Clicking "All" clears.
 * Clicking the only selected value in a single-select row clears it too —
 * otherwise a row can be entered but never left without finding "All".
 */
export function nextSelection(
  current: readonly string[],
  value: string,
  multi: boolean,
): string[] {
  if (value === ALL) return [];
  if (!multi) return current.length === 1 && current[0] === value ? [] : [value];
  return current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
}

/** More than six options and the row collapses to a select with the same label. */
export function shouldCollapse(optionCount: number): boolean {
  return optionCount > FILTER_COLLAPSE_AFTER;
}

export interface ActiveDimension {
  /** The dimension's label, for counting. */
  label: string;
  /** Labels of the selected options, in the order the options were declared. */
  selected: string[];
}

/**
 * The summary line under the bar: "2 active · Australia, Career changer".
 *
 * Counts DIMENSIONS, not values, because that is what the reader is checking:
 * how many ways this view is narrowed. Three regions in one row is still one
 * narrowing. Returns null when nothing is active, so the caller renders no
 * line at all rather than "0 active".
 */
export function filterSummary(dimensions: readonly ActiveDimension[]): string | null {
  const active = dimensions.filter((d) => d.selected.length > 0);
  if (active.length === 0) return null;
  const values = active.flatMap((d) => d.selected);
  return `${active.length} active · ${values.join(", ")}`;
}

/**
 * Whether a reset control should show at all. Same condition as the summary
 * line, kept as its own function so the two cannot drift apart and leave a
 * Reset button next to no summary.
 */
export function hasActiveFilters(dimensions: readonly ActiveDimension[]): boolean {
  return dimensions.some((d) => d.selected.length > 0);
}

// ── Date ranges ──────────────────────────────────────────────────────────────
//
// 🔴 RULE 6: DATE RANGES USE A RANGE PICKER, NEVER CHIPS. The presets live
// INSIDE the picker, and the trigger always shows the dates the preset
// resolved to, so "Last 90 days" can be checked against the calendar.
//
// Dates are ISO calendar dates (YYYY-MM-DD), compared as strings. No Date
// objects cross this boundary: a Date carries a time zone, and a range picked
// in Melbourne must not arrive a day early in a UTC server render.

/** An inclusive range of calendar dates, ISO `YYYY-MM-DD`. */
export interface DateRange {
  from: string;
  to: string;
}

export interface RangePreset extends DateRange {
  key: string;
  /** "Last 90 days". Sentence case. */
  label: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** A range is usable when both ends are real dates and `from` is not after `to`. */
export function isValidRange(range: Partial<DateRange> | null | undefined): range is DateRange {
  return Boolean(range?.from && range?.to && isIsoDate(range.from) && isIsoDate(range.to) && range.from <= range.to);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * The standard presets, resolved against `today` (ISO). Inclusive of today:
 * "Last 7 days" is today and the six before it.
 */
export function standardRangePresets(today: string): RangePreset[] {
  if (!isIsoDate(today)) throw new Error(`standardRangePresets: "${today}" is not an ISO date`);
  const [y, m] = today.split("-");
  return [
    { key: "7d", label: "Last 7 days", from: addDays(today, -6), to: today },
    { key: "30d", label: "Last 30 days", from: addDays(today, -29), to: today },
    { key: "90d", label: "Last 90 days", from: addDays(today, -89), to: today },
    { key: "mtd", label: "Month to date", from: `${y}-${m}-01`, to: today },
    { key: "ytd", label: "Year to date", from: `${y}-01-01`, to: today },
  ];
}

/** The preset a range is exactly equal to, if any. */
export function matchPreset(range: DateRange | null, presets: readonly RangePreset[]): RangePreset | null {
  if (!range) return null;
  return presets.find((p) => p.from === range.from && p.to === range.to) ?? null;
}

/** "9 Sep 2026". */
export function formatDay(iso: string, withYear = true): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/**
 * The trigger text: "Last 90 days · 9 Sep to 7 Dec 2026". The year is written
 * once when both ends share it. `null` is every date.
 */
export function formatRange(
  range: DateRange | null,
  presets: readonly RangePreset[] = [],
  allLabel = "All dates",
): string {
  if (!range) return allLabel;
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  const dates =
    range.from === range.to
      ? formatDay(range.to)
      : `${formatDay(range.from, !sameYear)} to ${formatDay(range.to)}`;
  const preset = matchPreset(range, presets);
  return preset ? `${preset.label} · ${dates}` : dates;
}
