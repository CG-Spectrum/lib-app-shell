/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { Button } from "./Button";
import {
  ALL,
  FILTER_COLLAPSE_AFTER,
  FILTER_LABEL_WIDTH,
  filterSummary,
  formatDay,
  hasActiveFilters,
  type ActiveDimension,
  type FilterOption,
} from "./filters-logic";
import { dateParamNames } from "./filter-params";

// The filter bar as a plain GET form (v3.23), for a server page.
//
// ⚖️ WHY A SECOND FILTER PART. `Filters` is a client component that reports
// through onChange, so the page must hold the state and push the URL itself.
// A gated server page (the Console runs its access check before anything
// streams) wants the opposite: the filters ARE the address. This form posts
// with GET to its own path, so the browser builds the query, the server page
// reads it with the `param*` helpers in filter-params.ts, and a filtered view
// can be bookmarked, shared and opened in a new tab. No hooks, no context, no
// "use client": it works with script off.
//
// ⚖️ THE SAME LOOK AS Filters. Same label column, chip box, select box and
// summary line, so a reader cannot tell which part drew a bar. The chips are
// real radios and checkboxes inside their labels; the selected state is drawn
// from :checked, so it shows the moment it is clicked, before Apply.
//
// ⚖️ NOTHING APPLIES UNTIL APPLY. With no script a chip cannot submit on its
// own, so the form has one primary button. Enter in the search box submits
// too (native). A page that wants live filtering uses `Filters`.
//
// 🔴 VALUES ARE IDS. Every option value lands in the address and the server
// logs: keys and ids, never names or emails. See filter-params.ts.

interface RowBase {
  key: string;
  /** Row label, in the fixed-width left column (the rail puts it above). */
  label: string;
}

/** Choices. Single: radio chips with All. Multi: checkbox chips, none = all. */
export interface FormOptionsRow extends RowBase {
  kind?: "options";
  options: FilterOption[];
  selected: readonly string[];
  multi?: boolean;
  /** Offer All on a single row. Default true; false for a required choice. */
  all?: boolean;
}

/** Free text. Posts `key=<text>`; Enter submits. */
export interface FormSearchRow extends RowBase {
  kind: "search";
  value: string;
  placeholder?: string;
}

/** A yes/no chip ("Include people no longer in People"). Posts `key=1` when on. */
export interface FormToggleRow extends RowBase {
  kind: "toggle";
  on: boolean;
  /** The chip's words. */
  text: string;
  count?: number;
}

/** A date span: two native date inputs posting `key_from` and `key_to`. */
export interface FormDatesRow extends RowBase {
  kind: "dates";
  from?: string;
  to?: string;
  min?: string;
  max?: string;
}

export type FilterFormRow = FormOptionsRow | FormSearchRow | FormToggleRow | FormDatesRow;

export interface FilterFormProps {
  rows: FilterFormRow[];
  /** Where to post. Default "" (this page's path, query replaced). */
  action?: string;
  /**
   * Query values to keep that are not rows: the kind tab (`kind=staff`), a
   * sort. Posted as hidden inputs. ⛔ Not a page number: a new filter starts
   * at page one.
   */
  keep?: Record<string, string | undefined>;
  /** `"bar"` (default) or `"rail"`, as `Filters`. */
  layout?: "bar" | "rail";
  /** The submit button's words. Default "Apply". */
  submitLabel?: string;
  /** Where Reset goes. Default `action` with only `keep`. */
  resetHref?: string;
  /** Accessible name of the form. Default "Filters". */
  label?: string;
  className?: string;
}

const LABEL = "font-mono text-[10px] uppercase tracking-[0.14em] text-text-3";

// The chip box, matched to Filters' FilterChip, with the selected state drawn
// from the native input it wraps.
const CHIP = [
  "inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap border px-2 text-[length:var(--density-body)] transition-colors [html[data-density='compact']_&]:h-[26px]",
  "border-border bg-surface-2 text-text-2 hover:border-border-strong",
  // cgsi-adherence-allow: accent-as-paint-class — boundary: the selected chip's 1px edge; the bright mark is 1.9:1 on white, Ink Green clears 3:1
  "has-[:checked]:border-accent has-[:checked]:bg-[var(--color-accent-tint)] has-[:checked]:text-text",
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-accent)]",
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40",
].join(" ");

const CHIP_BLOCK = CHIP.replace("inline-flex h-[30px]", "flex min-h-[30px] w-full justify-between text-left").replace(
  "whitespace-nowrap",
  "py-[6px] leading-[1.3]",
);

function Count({ n }: { n?: number }) {
  return n === undefined ? null : <span className="font-mono text-[10px] tabular-nums text-text-3">{n}</span>;
}

function Chip({
  type,
  name,
  value,
  checked,
  disabled,
  block,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  block?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={block ? CHIP_BLOCK : CHIP}>
      <input type={type} name={name} value={value} defaultChecked={checked} disabled={disabled} className="sr-only" />
      {children}
    </label>
  );
}

/** What a row contributes to the summary line. Exported for tests. */
export function formRowActive(row: FilterFormRow): ActiveDimension {
  switch (row.kind) {
    case "search": {
      const q = row.value.trim();
      return { label: row.label, selected: q ? [`"${q}"`] : [] };
    }
    case "toggle":
      return { label: row.label, selected: row.on ? [row.text] : [] };
    case "dates": {
      const { from, to } = row;
      const text = from && to ? `${formatDay(from)} to ${formatDay(to)}` : from ? `From ${formatDay(from)}` : to ? `To ${formatDay(to)}` : "";
      return { label: row.label, selected: text ? [text] : [] };
    }
    default:
      return { label: row.label, selected: row.options.filter((o) => row.selected.includes(o.value)).map((o) => o.label) };
  }
}

/** The reset address: the action with only the kept values. Exported for tests. */
export function resetAddress(action: string, keep: Record<string, string | undefined> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(keep)) if (v !== undefined && v !== "") q.set(k, v);
  const s = q.toString();
  return `${action}${s ? `?${s}` : ""}` || "?";
}

function OptionsControl({ row, rail }: { row: FormOptionsRow; rail: boolean }) {
  const { key, label, options, selected, multi = false } = row;
  const offerAll = !multi && row.all !== false;
  const many = options.length > FILTER_COLLAPSE_AFTER;

  // A single row with many options is a native select (All posts empty).
  if (many && !multi) {
    return (
      <select
        name={key}
        aria-label={label}
        defaultValue={selected[0] ?? ""}
        className={`h-[30px] min-w-0 max-w-full border border-border bg-surface-2 px-2 text-[length:var(--density-body)] text-text [html[data-density='compact']_&]:h-[26px] ${rail ? "w-full" : ""}`}
      >
        {offerAll && <option value="">All</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.count === 0}>
            {o.label}
            {o.count !== undefined ? ` (${o.count})` : ""}
          </option>
        ))}
      </select>
    );
  }

  const chip = (o: FilterOption) => (
    <Chip
      key={o.value}
      type={multi ? "checkbox" : "radio"}
      name={key}
      value={o.value}
      checked={selected.includes(o.value)}
      disabled={o.count === 0}
      block={rail}
    >
      <span>{o.label}</span>
      <Count n={o.count} />
    </Chip>
  );

  // A multi row with many options shows the first six; the rest sit behind a
  // native disclosure, open when one of them is picked so a choice is never hidden.
  const head = many ? options.slice(0, FILTER_COLLAPSE_AFTER) : options;
  const tail = many ? options.slice(FILTER_COLLAPSE_AFTER) : [];
  const tailPicked = tail.some((o) => selected.includes(o.value));

  return (
    <div className={rail ? "flex min-w-0 flex-col gap-1" : "flex min-w-0 flex-wrap gap-1"} role="group" aria-label={label}>
      {offerAll && (
        <Chip type="radio" name={key} value="" checked={selected.length === 0 || selected.includes(ALL)} block={rail}>
          <span>All</span>
        </Chip>
      )}
      {head.map(chip)}
      {tail.length > 0 && (
        <details open={tailPicked || undefined} className={rail ? "flex flex-col gap-1" : "contents"} data-filter-more="">
          <summary className="inline-flex h-[30px] cursor-pointer list-none items-center px-2 font-mono text-[11px] text-text-3 hover:text-text [&::-webkit-details-marker]:hidden">
            + {tail.length} more
          </summary>
          <div className={rail ? "flex flex-col gap-1" : "flex flex-wrap gap-1"}>{tail.map(chip)}</div>
        </details>
      )}
    </div>
  );
}

function RowControl({ row, rail, id }: { row: FilterFormRow; rail: boolean; id: string }) {
  switch (row.kind) {
    case "search":
      return (
        <input
          id={id}
          type="search"
          name={row.key}
          defaultValue={row.value}
          placeholder={row.placeholder}
          className={`field-control ${rail ? "" : "max-w-[320px]"}`.trim()}
        />
      );
    case "toggle":
      return (
        <div className="flex min-w-0 flex-wrap gap-1">
          <Chip type="checkbox" name={row.key} value="1" checked={row.on} block={rail}>
            <span>{row.text}</span>
            <Count n={row.count} />
          </Chip>
        </div>
      );
    case "dates": {
      const names = dateParamNames(row.key);
      return (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            id={id}
            type="date"
            name={names.from}
            defaultValue={row.from}
            min={row.min}
            max={row.max}
            aria-label={`${row.label} from`}
            className="field-control max-w-[160px]"
            data-mono=""
          />
          <span className="text-[13px] text-text-3">to</span>
          <input
            type="date"
            name={names.to}
            defaultValue={row.to}
            min={row.min}
            max={row.max}
            aria-label={`${row.label} to`}
            className="field-control max-w-[160px]"
            data-mono=""
          />
        </div>
      );
    }
    default:
      return <OptionsControl row={row} rail={rail} />;
  }
}

export function FilterForm({
  rows,
  action = "",
  keep = {},
  layout = "bar",
  submitLabel = "Apply",
  resetHref,
  label = "Filters",
  className = "",
}: FilterFormProps) {
  const rail = layout === "rail";
  const active = rows.map(formRowActive);
  const summary = filterSummary(active);
  const reset = resetHref ?? resetAddress(action, keep);
  const idOf = (key: string) => `ff-${key}`;
  const labelFor = (row: FilterFormRow) => row.kind === "search" || row.kind === "dates";

  return (
    <form method="get" action={action} aria-label={label} className={`min-w-0 ${className}`.trim()} data-filter-form={layout}>
      {Object.entries(keep).map(([k, v]) => (v === undefined || v === "" ? null : <input key={k} type="hidden" name={k} value={v} />))}

      <div className={rail ? "flex flex-col gap-4" : "flex flex-col gap-2"}>
        {rows.map((row) => {
          const id = idOf(row.key);
          const lbl = labelFor(row) ? (
            <label htmlFor={id} className={`${LABEL} ${rail ? "" : "shrink-0 pt-[7px]"}`.trim()} style={rail ? undefined : { width: FILTER_LABEL_WIDTH }}>
              {row.label}
            </label>
          ) : (
            <span className={`${LABEL} ${rail ? "" : "shrink-0 pt-[7px]"}`.trim()} style={rail ? undefined : { width: FILTER_LABEL_WIDTH }}>
              {row.label}
            </span>
          );
          return (
            <div
              key={row.key}
              className={rail ? "flex min-w-0 flex-col gap-2" : "flex min-w-0 flex-wrap items-start gap-2 sm:flex-nowrap"}
              data-filter-row={row.kind ?? "options"}
            >
              {lbl}
              <RowControl row={row} rail={rail} id={id} />
            </div>
          );
        })}
      </div>

      <div
        className={`flex flex-wrap items-center gap-3 text-[13px] leading-[1.5] text-text-3 ${rail ? "mt-4 border-t border-border pt-3" : "mt-3"}`}
        data-filter-form-foot=""
      >
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
        <span className="min-w-0">{summary ?? "Nothing filtered"}</span>
        {hasActiveFilters(active) && (
          <a href={reset} className="text-accent hover:underline">
            Reset
          </a>
        )}
      </div>
    </form>
  );
}
