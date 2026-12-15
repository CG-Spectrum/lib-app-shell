/** @jsxRuntime automatic */
"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ALL,
  FILTER_LABEL_WIDTH,
  filterSummary,
  formatRange,
  isValidRange,
  matchPreset,
  hasActiveFilters,
  isAllSelected,
  nextSelection,
  shouldCollapse,
  type ActiveDimension,
  type DateRange,
  type FilterOption,
  type RangePreset,
} from "./filters-logic";
import { Button } from "./Button";
import { NONE, nextRailSelection, railAllOn, railMoreSplit, railOptionOn } from "./rail-logic";

// The filter bar, and the segmented control that shares its box.
//
// ⚖️ THREE CONTROLS, THREE JOBS, NEVER SWAPPED.
//   Tabs (SubNav)  switch pages of a view.
//   Segmented      switches the PRESENTATION of one panel (Chart / Table / CSV).
//   Filters        change the DATA.
// A segmented control used to filter, or a filter row used to switch views,
// teaches people that the controls are interchangeable, and from then on they
// have to read every one before touching it.
//
// 🔴 DATE RANGES ARE NOT CHIPS. A range needs a range picker. Seven chips
// reading "Last 7 days / Last 30 / This term / Last term / YTD / ..." is a
// menu of somebody's guesses about which ranges matter. Since v3.14 the bar
// takes a `kind: "range"` row (RangePicker: presets inside, resolved dates on
// the trigger) and a `kind: "search"` row, so neither is hand-built per app.

export interface FilterDimension {
  /** Optional discriminator; a dimension without one is an option row. */
  kind?: "options";
  key: string;
  /** Row label, in the fixed-width left column. */
  label: string;
  options: FilterOption[];
  selected: string[];
  multi?: boolean;
  /**
   * Draw this single-pick row as a select whatever its length (v3.30), in
   * the bar and the rail. For a short row that still costs too much height
   * (a rail above a long list). Ignored on a `multi` row.
   */
  select?: boolean;
  /**
   * Offer "All" (v3.20). Default true. `false` for a required single
   * choice (a term, a grain, a currency): no All chip or option, and
   * clicking the selected option keeps it rather than clearing the row.
   * Ignored on a `multi` row.
   */
  all?: boolean;
}

/**
 * A date-range row (v3.14). Rule 6: a range picker with the presets inside it,
 * never chips. Carries its own `onChange` so the option rows' callback keeps
 * its signature.
 */
export interface FilterRangeDimension {
  kind: "range";
  key: string;
  label: string;
  /** The applied range, or null for every date. */
  value: DateRange | null;
  /** Shown first in the picker. `standardRangePresets(today)` is the usual set. */
  presets: RangePreset[];
  onChange: (range: DateRange | null) => void;
  /** Allow "All dates" (null). Default true. */
  clearable?: boolean;
  /** Bounds for the custom dates, ISO. */
  min?: string;
  max?: string;
}

/**
 * A free-text search row (v3.14), the row every list was hand-building. The
 * caller owns debouncing and matching; the part owns the box.
 */
export interface FilterSearchDimension {
  kind: "search";
  key: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Says what is searched: "Page name or URL". */
  placeholder?: string;
}

export type AnyFilterDimension = FilterDimension | FilterRangeDimension | FilterSearchDimension;

export interface FiltersProps {
  /** Rows in order. A plain option dimension needs no `kind`. */
  dimensions: AnyFilterDimension[];
  onChange: (key: string, selected: string[]) => void;
  onReset?: () => void;
  /**
   * `"bar"` (default): the filter bar, a fixed label column with options to
   * the right. `"rail"` (v3.20): for `PageWithRail`. The label sits above its
   * options, one option per line with its count right-aligned, and the
   * summary and Reset sit at the foot on a rule. In the rail a `multi` row
   * always keeps its chips (never a select, which loses the live toggle):
   * All lights only while every option is on and toggles them all, and a row
   * over eight options shows six with the rest behind "+ n more".
   */
  layout?: "bar" | "rail";
  className?: string;
}

function activeOf(d: AnyFilterDimension): ActiveDimension {
  if ("kind" in d && d.kind === "range") {
    return { label: d.label, selected: d.value ? [formatRange(d.value, d.presets)] : [] };
  }
  if ("kind" in d && d.kind === "search") {
    const q = d.value.trim();
    return { label: d.label, selected: q ? [`"${q}"`] : [] };
  }
  const o = d as FilterDimension;
  // A rail multi row turned all the way off (v3.20) narrows to nothing.
  if (o.selected.includes(NONE)) return { label: o.label, selected: ["None"] };
  return { label: o.label, selected: o.options.filter((x) => o.selected.includes(x.value)).map((x) => x.label) };
}

export function Filters({ dimensions, onChange, onReset, layout = "bar", className = "" }: FiltersProps) {
  const active: ActiveDimension[] = dimensions.map(activeOf);
  const summary = filterSummary(active);

  if (layout === "rail") {
    return (
      <div className={`min-w-0 ${className}`} data-filters-layout="rail">
        <div className="flex flex-col gap-4">
          {dimensions.map((d) =>
            "kind" in d && d.kind === "range" ? (
              <RailRow key={d.key} label={d.label}>
                <RangePicker {...d} block />
              </RailRow>
            ) : "kind" in d && d.kind === "search" ? (
              <RailSearchRow key={d.key} dimension={d} />
            ) : (
              <RailOptionRow key={d.key} dimension={d as FilterDimension} onChange={onChange} />
            ),
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-3 border-t border-border pt-3 text-[13px] leading-[1.5] text-text-3" data-filters-foot="">
          <span className="min-w-0">{summary ?? "Nothing filtered"}</span>
          {onReset && hasActiveFilters(active) && (
            <button type="button" onClick={onReset} className="text-accent hover:underline">
              Reset
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex flex-col gap-2">
        {dimensions.map((d) =>
          "kind" in d && d.kind === "range" ? (
            <RangeRow key={d.key} dimension={d} />
          ) : "kind" in d && d.kind === "search" ? (
            <SearchRow key={d.key} dimension={d} />
          ) : (
            <FilterRow key={d.key} dimension={d as FilterDimension} onChange={onChange} />
          ),
        )}
      </div>

      {summary && (
        <div className="mt-3 flex flex-wrap items-baseline gap-3 text-[13px] text-text-3">
          <span className="min-w-0">{summary}</span>
          {onReset && hasActiveFilters(active) && (
            <button type="button" onClick={onReset} className="text-accent hover:underline">
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FilterRow({
  dimension,
  onChange,
}: {
  dimension: FilterDimension;
  onChange: (key: string, selected: string[]) => void;
}) {
  const { key, label, options, selected, multi = false } = dimension;
  const collapse = (!multi && dimension.select === true) || shouldCollapse(options.length);
  const offerAll = multi || dimension.all !== false;

  return (
    <div className="flex min-w-0 flex-wrap items-start gap-2 sm:flex-nowrap">
      <span
        className="shrink-0 pt-[7px] font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
        style={{ width: FILTER_LABEL_WIDTH }}
      >
        {label}
      </span>

      {collapse ? (
        <select
          aria-label={label}
          multiple={multi}
          value={multi ? selected : (selected[0] ?? (offerAll ? ALL : ""))}
          onChange={(e) => {
            const next = multi
              ? Array.from(e.target.selectedOptions, (o) => o.value).filter((v) => v !== ALL)
              : e.target.value === ALL
                ? []
                : [e.target.value];
            onChange(key, next);
          }}
          className="h-[30px] min-w-0 max-w-full border border-border bg-surface-2 px-2 text-[length:var(--density-body)] text-text"
        >
          {offerAll && <option value={ALL}>All</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.count === 0}>
              {o.label}
              {o.count !== undefined ? ` (${o.count})` : ""}
            </option>
          ))}
        </select>
      ) : (
        <div className="flex min-w-0 flex-wrap gap-1">
          {/* All is always first, and selected when nothing else is. */}
          {offerAll && (
            <FilterChip
              label="All"
              selected={isAllSelected(selected)}
              onClick={() => onChange(key, [])}
            />
          )}
          {options.map((o) => (
            <FilterChip
              key={o.value}
              label={o.label}
              count={o.count}
              selected={selected.includes(o.value)}
              /* Zero-count options stay VISIBLE and disabled, so the option
                 set never reshuffles under the cursor. */
              disabled={o.count === 0}
              onClick={() => onChange(key, offerAll ? nextSelection(selected, o.value, multi) : [o.value])}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Rail rows (v3.20) ───────────────────────────────────────────────────────

const RAIL_LABEL = "font-mono text-[10px] uppercase tracking-[0.14em] text-text-3";

function RailRow({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2" data-rail-row="">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={RAIL_LABEL}>
          {label}
        </label>
      ) : (
        <span className={RAIL_LABEL}>{label}</span>
      )}
      {children}
    </div>
  );
}

function RailSearchRow({ dimension }: { dimension: FilterSearchDimension }) {
  const id = useId();
  return (
    <RailRow label={dimension.label} htmlFor={id}>
      <input
        id={id}
        type="search"
        value={dimension.value}
        placeholder={dimension.placeholder}
        onChange={(e) => dimension.onChange(e.target.value)}
        className={`${FIELD_BOX} w-full placeholder:text-text-3`}
      />
    </RailRow>
  );
}

function RailOptionRow({
  dimension,
  onChange,
}: {
  dimension: FilterDimension;
  onChange: (key: string, selected: string[]) => void;
}) {
  const { key, label, options, selected, multi = false } = dimension;
  const values = options.filter((o) => o.count !== 0).map((o) => o.value);
  const { shown, more } = railMoreSplit(options);
  // A row whose hidden options hold a selection starts expanded, so a live
  // filter is never out of sight.
  const hiddenSelected = more.some((o) => selected.includes(o.value));
  const [expanded, setExpanded] = useState(hiddenSelected);
  const offerAll = multi || dimension.all !== false;

  // A single-pick row over six options keeps the bar's select (a select loses
  // nothing for a single pick); a multi row never does.
  if (!multi && (dimension.select === true || shouldCollapse(options.length))) {
    return (
      <RailRow label={label}>
        <select
          aria-label={label}
          value={selected[0] ?? (offerAll ? ALL : "")}
          onChange={(e) => onChange(key, e.target.value === ALL ? [] : [e.target.value])}
          className={`${FIELD_BOX} w-full`}
        >
          {offerAll && <option value={ALL}>All</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.count === 0}>
              {o.label}
              {o.count !== undefined ? ` (${o.count})` : ""}
            </option>
          ))}
        </select>
      </RailRow>
    );
  }

  const on = (v: string) => (multi ? railOptionOn(selected, v) : selected.includes(v));
  const allOn = multi ? railAllOn(selected, values) : isAllSelected(selected);
  const chip = (o: FilterOption) => (
    <FilterChip
      key={o.value}
      block
      label={o.label}
      count={o.count}
      selected={o.count !== 0 && on(o.value)}
      disabled={o.count === 0}
      onClick={() =>
        onChange(
          key,
          multi ? nextRailSelection(selected, o.value, values) : offerAll ? nextSelection(selected, o.value, false) : [o.value],
        )
      }
    />
  );

  return (
    <RailRow label={label}>
      <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-[2px]">
        {offerAll && (
          <FilterChip
            block
            label="All"
            selected={allOn}
            onClick={() => onChange(key, multi ? nextRailSelection(selected, "all", values) : [])}
          />
        )}
        {shown.map(chip)}
        {expanded && more.map(chip)}
        {more.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((x) => !x)}
            className="self-start py-1 text-left font-mono text-[11px] tracking-[0.06em] text-accent hover:underline"
          >
            {expanded ? "Show fewer" : `+ ${more.length} more`}
          </button>
        )}
      </div>
    </RailRow>
  );
}

/** The fixed 110px label column every row shares, so rows align across apps. */
function RowLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  const cls = "shrink-0 pt-[7px] font-mono text-[10px] uppercase tracking-[0.14em] text-text-3";
  return htmlFor ? (
    <label htmlFor={htmlFor} className={cls} style={{ width: FILTER_LABEL_WIDTH }}>
      {children}
    </label>
  ) : (
    <span className={cls} style={{ width: FILTER_LABEL_WIDTH }}>
      {children}
    </span>
  );
}

// The box a search field and the range trigger share with the chips: square,
// 30px (26 compact), hairline edge, raised surface.
const FIELD_BOX =
  "h-[30px] [html[data-density='compact']_&]:h-[26px] min-w-0 max-w-full border border-border bg-surface-2 px-2 text-[length:var(--density-body)] text-text";

function SearchRow({ dimension }: { dimension: FilterSearchDimension }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-2 sm:flex-nowrap">
      <RowLabel htmlFor={id}>{dimension.label}</RowLabel>
      <input
        id={id}
        type="search"
        value={dimension.value}
        placeholder={dimension.placeholder}
        onChange={(e) => dimension.onChange(e.target.value)}
        className={`${FIELD_BOX} w-full sm:w-[320px] placeholder:text-text-3`}
      />
    </div>
  );
}

function RangeRow({ dimension }: { dimension: FilterRangeDimension }) {
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-2 sm:flex-nowrap">
      <RowLabel>{dimension.label}</RowLabel>
      <RangePicker {...dimension} />
    </div>
  );
}

export interface RangePickerProps {
  label: string;
  value: DateRange | null;
  presets: RangePreset[];
  onChange: (range: DateRange | null) => void;
  clearable?: boolean;
  min?: string;
  max?: string;
  /** Render with the picker open. For a static render or a story. */
  defaultOpen?: boolean;
  /** Fill the width of its container (the filter rail, v3.20). */
  block?: boolean;
}

/**
 * The range picker: a trigger that always shows the resolved dates, opening a
 * list of presets with a custom from/to under them.
 *
 * ⚖️ The trigger reads "Last 90 days · 9 Sep to 7 Dec 2026", never the preset
 * name alone, so the window can be checked without opening anything.
 * Selected preset = the selection register (accent hairline + tint), the same
 * as a selected chip. Square, no shadow: the popover is a raised surface with
 * a hairline, like everything else.
 */
export function RangePicker({
  label,
  value,
  presets,
  onChange,
  clearable = true,
  min,
  max,
  defaultOpen = false,
  block = false,
}: RangePickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [from, setFrom] = useState(value?.from ?? "");
  const [to, setTo] = useState(value?.to ?? "");
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    setFrom(value?.from ?? "");
    setTo(value?.to ?? "");
  }, [value?.from, value?.to]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = matchPreset(value, presets);
  const custom = { from, to };
  const customValid = isValidRange(custom) && (!min || from >= min) && (!max || to <= max);
  const pick = (next: DateRange | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={root} className="relative min-w-0">
      <button
        type="button"
        aria-label={`${label}: ${formatRange(value, presets)}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`${FIELD_BOX} ${block ? "flex w-full justify-between" : "inline-flex"} items-center gap-2 font-mono text-[11px] tabular-nums hover:border-border-strong`}
      >
        <span className="truncate">{formatRange(value, presets)}</span>
        <span aria-hidden className="text-text-3">
          ▾
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-1 flex w-[280px] max-w-[calc(100vw-32px)] flex-col gap-1 border border-border-strong bg-surface-2 p-2"
        >
          {clearable && (
            <PresetButton label="All dates" selected={value === null} onClick={() => pick(null)} />
          )}
          {presets.map((p) => (
            <PresetButton
              key={p.key}
              label={p.label}
              detail={formatRange({ from: p.from, to: p.to })}
              selected={current?.key === p.key}
              onClick={() => pick({ from: p.from, to: p.to })}
            />
          ))}
          <div className="mt-2 border-t border-border pt-2">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
              Custom{value && !current ? " · selected" : ""}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="From"
                value={from}
                min={min}
                max={max}
                onChange={(e) => setFrom(e.target.value)}
                className={`${FIELD_BOX} font-mono text-[11px]`}
              />
              <input
                type="date"
                aria-label="To"
                value={to}
                min={min}
                max={max}
                onChange={(e) => setTo(e.target.value)}
                className={`${FIELD_BOX} font-mono text-[11px]`}
              />
              <Button disabled={!customValid} onClick={() => pick({ from, to })}>
                Apply
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PresetButton({
  label,
  detail,
  selected,
  onClick,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={[
        "flex min-w-0 items-baseline justify-between gap-2 border px-2 py-1 text-left text-[length:var(--density-body)]",
        selected
          // cgsi-adherence-allow: accent-as-paint-class — boundary: the selected preset's 1px edge, the selection register a chip uses
          ? "border-accent bg-[var(--color-accent-tint)] text-text"
          : "border-transparent text-text-2 hover:border-border-strong",
      ].join(" ")}
    >
      <span className="truncate">{label}</span>
      {detail && <span className="shrink-0 font-mono text-[10px] tabular-nums text-text-3">{detail}</span>}
    </button>
  );
}

function FilterChip({
  label,
  count,
  selected,
  disabled = false,
  block = false,
  onClick,
}: {
  label: string;
  count?: number;
  selected: boolean;
  disabled?: boolean;
  /** One chip per line in the rail (v3.20): full width, label left, count right, wraps. */
  block?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={[
        // Square, 30px (26 compact), the same box as the segmented control.
        block
          ? "flex min-h-[30px] w-full items-center justify-between gap-2 border px-2 py-[6px] text-left leading-[1.3] text-[length:var(--density-body)] transition-colors"
          : "inline-flex h-[30px] items-center gap-1 whitespace-nowrap border px-2 text-[length:var(--density-body)] transition-colors",
        block ? "" : "[html[data-density='compact']_&]:h-[26px]",
        selected
          // cgsi-adherence-allow: accent-as-paint-class — boundary: the selected chip's 1px edge; the bright mark is 1.9:1 on white, Ink Green clears 3:1
          ? "border-accent bg-[var(--color-accent-tint)] text-text"
          : "border-border bg-surface-2 text-text-2 hover:border-border-strong",
        disabled ? "cursor-not-allowed opacity-40 hover:border-border" : "",
      ].join(" ")}
    >
      <span>{label}</span>
      {count !== undefined && (
        <span className="font-mono text-[10px] tabular-nums text-text-3">{count}</span>
      )}
    </button>
  );
}

export interface SegmentedProps<T extends string> {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  /** Names what is being switched, for screen readers: "Panel view". */
  label: string;
  className?: string;
}

// Switches how ONE panel presents itself. Selected is a paper fill with ink
// text — distinct from a selected filter chip (accent hairline plus tint) so
// the two cannot be mistaken for each other at a glance.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className = "",
}: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={`inline-flex min-w-0 border border-border ${className}`}>
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={[
              "h-[30px] whitespace-nowrap px-3 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
              "[html[data-density='compact']_&]:h-[26px]",
              i > 0 ? "border-l border-border" : "",
              selected ? "bg-text text-bg" : "bg-surface-2 text-text-3 hover:text-text",
            ].join(" ")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
