/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { LedgerDetailGroup, LedgerDetailRow, LedgerDetailToggle } from "./Disclosure";
import { HScroll } from "./HScroll";
import { rowClickOpens, rowHasEditableCell } from "./ledger-open-logic";

// The estate's table. Replaces 22 hand-built ones.
//
// 🔴 TWO RULE WEIGHTS, AND NO MORE. A strong hairline under the header and
// above the total; a subtle one between rows. ⛔ No zebra striping and no
// vertical lines: both add ink that carries no information, and on a dense
// board they compete with the one row a panel is actually about.
//
// 🔴 NUMBERS NEVER WRAP. Fixed height from the density setting. A long value
// truncates with its full text in the title attribute. A wrapping row breaks
// the scan down the number column, which is the only reason the table is a
// table.
//
// ⚖️ A PROSE COLUMN MAY OPT IN TO WRAP (v3.10), CAPPED AT THREE LINES. Until
// then every row was one line, and most of the tables the v3.9 pass left
// hand-built stayed that way rather than truncate a note, a quote or a
// before/after value the reader is there to read — so they missed every
// change to this part. `wrap`
// is refused on a numeric or mono column (see `isWrapColumn`), so the number
// scan the rule protects is untouched; a table that declares no `wrap` column
// renders exactly as before.
//
// ⚖️ UNITS LIVE IN THE HEADER. "Revenue (AUD)", not "$1,200" in forty cells.
//
// ⚖️ GREEN IS NOT DATA. Inline bars are grey, and so is heat (v3.13). The
// accent marks the one row a rule singles out, and which row that is must be
// written in the panel's spec rather than decided per render — see `marked`
// below.
//
// ⚖️ HEAT IS THE ONE FILL A DATA CELL TAKES. "No ink that carries no
// information" was written against zebra striping; a sequential fill keyed to
// the cell's own value is the opposite case. Four heatmaps stayed hand-built
// until v3.13 for want of it. See `LedgerColumn.heat`.
//
// 🔴 NO "use client", NO HOOK, NO createContext IN THIS FILE, EVER.
//
// `Ledger` is one of the seven parts a server page renders directly. v3.2.0
// put a `createContext` in `Kpi` and every server component importing it died
// at page-data collection with "(0 , f.createContext) is not a function" — and
// it passed this package's CI, because a library never runs a Next build.
// `ledger.test.ts` reads this file's source and asserts all three, the way
// `kpi-definition-list.test.tsx` does, because no behavioural test can catch it.
//
// ⚖️ AN onClick IS NOT A CLIENT BOUNDARY, and it does not need its own file.
// `sort`'s header button has had an inline `onClick={() => onSort(c.key)}` in
// this server-safe file since the part shipped, and it is correct: a function
// prop can only arrive here from a CLIENT caller, which means the module is
// already in the client bundle by the time the handler exists. A server-rendered
// `Ledger` with an `onSort` is impossible to construct in the first place — the
// RSC serialisation boundary refuses the prop. `expand.onToggle` is the same
// prop with a different name, so the toggle button follows the same pattern
// rather than being split into a `"use client"` component of its own. Splitting
// it would have put the package's two interactive affordances in two different
// shapes for no gain, and a reader would have to learn both.

/**
 * A column.
 *
 * `K` is the column-key union. ⚖️ It DEFAULTS TO `string`, so a caller who
 * writes `LedgerColumn<Row>[]` gets exactly what they had before. A caller
 * whose keys are a union — a model built `as const`, or a key type the app
 * already owns — gets `K` inferred from the array and then `sort.key`,
 * `onSort` and `total.cells` are checked against it instead of being three
 * more places to mistype a column name.
 */
export interface LedgerColumn<T, K extends string = string> {
  key: K;
  /** Mono caps, 10px. Put units here: "Revenue (AUD)". */
  header: ReactNode;
  /**
   * Grouped header above this column: "Count" / "Rate from lead".
   * Columns sharing a group must be adjacent, and the group spans them.
   * Use this instead of arrow-prefixed column names ("→ Rate").
   */
  group?: string;
  cell: (row: T) => ReactNode;
  /** Numbers right, text left. Defaults to left. Right ALSO means mono. */
  align?: "left" | "right";
  /**
   * Force the mono data treatment on a LEFT-aligned column: a code, an id, a
   * reference — `2026-T3` is data, not a word. Right-aligned columns get it
   * already, so this is only for the ones that read left.
   * ⛔ Not for a name or a title. Those are prose and stay in the body face.
   */
  mono?: boolean;
  /** Fixed px width, or omit to let the column size to content. */
  width?: number;
  sortable?: boolean;
  /** Plain text for the title attribute when the cell may truncate. */
  titleOf?: (row: T) => string | undefined;
  /**
   * Let this column's text wrap, up to three lines, instead of truncating to
   * one. For prose the reader is there to read: a note, a quote, a brief, a
   * before/after value under review. Past three lines it clamps, so give it a
   * `titleOf` for the rest.
   *
   * ⛔ NOT ON A NUMBER. Ignored on a right-aligned or `mono` column: those are
   * the columns read by scanning down, and the scan is why rows were one line.
   *
   * ⚖️ ONE WRAP COLUMN TURNS THE WHOLE TABLE TO TOP ALIGNMENT, so a row's
   * figures sit on its first line rather than floating in a tall row. A
   * one-line row still reads as before: the padding centres a single line in
   * the density rung.
   */
  wrap?: boolean;
  /**
   * Render this column's cell as `<th scope="row">` rather than `<td>`.
   *
   * ⚖️ AT MOST ONE COLUMN, and it is the one that NAMES the row — the prompt,
   * the campaign, the page. A screen reader then announces that name with
   * every figure in the row, so "72%" is heard as "Mention us, 72%, Does
   * Unreal have a good animation pipeline" instead of "72%" alone. Without it
   * a dense numeric row is unreadable without counting columns.
   *
   * ⛔ Not a style. It changes nothing visually; the header treatment stays
   * with `<thead>`. Setting it on a numeric column is wrong — a quantity does
   * not identify a row.
   *
   * ⚠️ IT IS ALSO WHAT `wide` PINS. This column does not have to be first, and
   * when it is not, the columns BEFORE it scroll underneath it. That is
   * correct and it is the caller's own declaration: a column that is not the
   * one naming the row is, by definition, less identifying than the one that
   * is. If a column to its left must stay visible too, move it to the right of
   * the row header rather than reaching for a second pin.
   */
  rowHeader?: boolean;
  /**
   * Shade this cell by its value: return the value's SHARE OF THE SCALE,
   * 0 to 1, and the cell takes one of four grey fills (`--color-heat-*`).
   * `null` or `0` leaves it unshaded. For a heatmap — a cohort triangle, an
   * owner-by-week matrix — where the shading is why the table exists.
   *
   * ⚖️ THE CALLER OWNS THE SCALE, the part owns the colour. What "the top" is
   * differs per table (the busiest cell, a row's own min and max, the grid's
   * best rate) and only the caller knows it; which grey that becomes is the
   * same everywhere, so four apps cannot drift into four ramps again.
   *
   * 🔴 THE CELL MUST PRINT ITS VALUE. The fill is a scan aid over figures
   * already there, never the only carrier — four greys are not four
   * distinguishable values on their own (see the heat tokens in brand.css).
   *
   * ⛔ Ignored on the row-header column, and never applied to the total row:
   * a name has no magnitude, and a total is not on the cells' scale.
   */
  heat?: (row: T) => number | null | undefined;
  /**
   * A short secondary line under the cell's value (v3.16): "of 4,960", "vs
   * 3.1 last month", the URL under a page name. Body face, --color-text-3,
   * 12px, one line, truncated. Return null for a row with nothing to say.
   *
   * ⚠️ A ROW WITH A NOTE GROWS PAST THE DENSITY RUNG to fit the second line.
   * Use it where the extra line is the point, not to stack every fact into
   * one cell: a figure the reader compares down the column belongs in its
   * own column.
   */
  note?: (row: T) => ReactNode;
  /**
   * This column's cell is an editable field (v3.20): an input, a select, a
   * toggle the reader changes in place. A row with an editable cell opens its
   * drawer or detail only from the opener (› or + / −), never from a click
   * elsewhere on the row, because that click is usually aimed at the field.
   * A function decides per row. The table does not draw the field: the
   * column's `cell` does.
   */
  editable?: boolean | ((row: T) => boolean);
}

export interface LedgerRow {
  /** Stable identity. Index is not identity once the table can sort. */
  key: string;
  /** Selected: accent tint plus a 3px rule inside the left edge. */
  selected?: boolean;
  /**
   * The one row the panel's written rule singles out. ⚖️ This is a rule, not
   * a judgement call per render — "the current period", "the region we are
   * reporting on". If two rows are marked the accent has stopped meaning
   * anything.
   */
  marked?: boolean;
  /** Closed records dim as a whole, rather than striking through every field. */
  closed?: boolean;
  /**
   * A child of the row above it, sharing the parent's columns (v3.14): the
   * first cell indents one spacing step (24px) and every figure stays in its
   * column, so a campaign and its ad sets read down the same Spend column.
   * The caller orders rows (children straight after their parent) and keeps
   * them together through a sort; the table does not reorder.
   */
  child?: boolean;
  /**
   * A group heading row ABOVE this row (v3.18): one full-width row naming the
   * group the rows below it belong to, with the group's key and its unit:
   * `enrolment` · "students · 4 rows". Set it on the first row of each group;
   * the caller orders the rows, as for `child`.
   *
   * ⚖️ A HEADING, NOT A RECORD. It has no cells, no toggle, no hover and no
   * sort: a `<th scope="rowgroup">` spanning the table. ⚖️ THE UNIT GOES HERE
   * when the groups differ in unit, so a Target column holding 96 students,
   * A$5.2m and 42% says which is which once per group rather than in every
   * cell. ⛔ Not for a parent record whose children share its columns: that
   * is `child`.
   */
  heading?: LedgerGroupHeading;
  /**
   * The row whose record is open in the page's Drawer (v3.20): an accent tint
   * and a 2px rule inside the left edge, and `aria-expanded` on its opener.
   * Set it from `useDrawer().isOpen(key)`, or pass `drawer.openKey` to the
   * Ledger and it is set for you.
   */
  open?: boolean;
  /**
   * A subtotal row (v3.20): full ink, medium weight, a strong rule above. Its
   * cells come from the columns like any row, so the caller shapes the row
   * (the label in the naming column, figures in theirs). Several per table;
   * `total` stays the one grand total in the foot. A subtotal is not a record:
   * no opener, no detail, no row click, no hover.
   */
  subtotal?: boolean;
}

/**
 * `Ledger drawer` (v3.20): a › opener column for rows that open a full record
 * in the page's Drawer. Replaces `expand` and `detail` on the same table
 * (they are ignored when this is set); `detail` stays for one-line
 * expansions in place.
 */
export interface LedgerDrawer<T> {
  /** The opener's accessible name: "Open the record for Aria Kowalski". */
  label: (row: T) => string;
  /**
   * Called with the row from the opener, and from a click anywhere on a row
   * that has no editable cell. Usually `(r) => drawer.toggle(r.key)`.
   */
  onOpen: (row: T) => void;
  /** The open key (`useDrawer().openKey`): marks that row open with no `LedgerRow.open`. */
  openKey?: string | null;
  /**
   * A row with nothing to open draws no opener and takes no row click.
   * Default: every row except subtotals opens.
   */
  canOpen?: (row: T) => boolean;
}

/** `LedgerRow.heading` (v3.18). */
export interface LedgerGroupHeading {
  /**
   * The group's name, in the display face at 16px semibold in full ink
   * (v3.19; mono at the data size before). A heading reads as a section, so
   * prefer the name a reader uses ("Stage targets") over a column key.
   */
  title: ReactNode;
  /** The unit and the count, mono caps 10px text-3: "% of leads · 5 rows". */
  meta?: ReactNode;
}

export type SortDirection = "asc" | "desc";

/**
 * Row expansion: a row OPENS INTO a detail panel spanning the table.
 *
 * ⚖️ WHAT IT IS FOR. One record whose detail does not fit on a line and does
 * not belong in a column — a trend chart for the row, the diff behind an audit
 * entry, the payload of a request. The panel is CONTENT, so it sits outside the
 * density rung: data rows stay one line (the whole reason the table is a
 * table), and the panel takes the panel padding from the density pair.
 *
 * ⛔ WHAT IT IS NOT FOR.
 * - **Child rows sharing the columns.** A parent with children that line up in
 *   the same number columns is `LedgerRow.child` (v3.14), not a panel; the
 *   panel is free-form content, not a nested `<tbody>`.
 * - **In-cell disclosure.** A `<details>` inside ONE cell is a separate gap.
 * - **A per-row action menu.** A popover is not a panel; every body cell is
 *   `overflow-hidden`, and a menu that pushes the table open is not a menu.
 *
 * ⚖️ CONTROLLED ONLY, and there is no uncontrolled variant coming. Internal
 * open state would need a hook, and `Ledger` is one of the seven parts a server
 * page renders directly — v3.2.0 shipped a `createContext` into one of them and
 * broke every server component that imported it. It is also the honest shape:
 * which rows are open is a property of the screen, not of the table. The caller
 * already owns it — it survives a sort, it belongs in the URL, and "expand all"
 * is a line of the caller's code rather than an imperative handle on a ref.
 */
export interface LedgerExpand<T> {
  /** The row keys currently open. The caller owns this. */
  expanded: ReadonlySet<string>;
  /**
   * ⚖️ THIS KEY IS THE ROW'S, NOT A COLUMN'S, so it is `string` and stays
   * `string` while `onSort` is generic. `LedgerRow.key` is declared `string`
   * and rows are not generic in this part; narrowing the callback without
   * narrowing `expanded` and `LedgerRow.key` with it would be a type that
   * promises something the set beside it cannot keep.
   */
  onToggle: (key: string) => void;
  /**
   * The panel's contents. ⚖️ Returning `null` means THIS ROW HAS NOTHING TO
   * OPEN: no toggle is drawn for it, rather than a button that opens an empty
   * panel. Called once per row per render to decide that, so keep it cheap —
   * build the data in the caller and read it here.
   */
  render: (row: T) => ReactNode;
  /**
   * The button's sr-only text. Defaults to "Show details for <the row's name>",
   * taken from the row-header column's `titleOf`, else its cell when that cell
   * is plain text, else the row key. ⚖️ It does not change when the row opens:
   * `aria-expanded` carries the state, and a label that flips between "Show"
   * and "Hide" says it twice.
   */
  label?: (row: T) => string;
}

/**
 * `T` is the row. `K` is the column-key union, inferred from `columns` and
 * defaulting to `string` — see `LedgerColumn`.
 */
/**
 * Detail rows, uncontrolled (v3.18): a + / − toggle on each row that opens a
 * full-width detail row in place: a note too long for its cell, the reason
 * behind a figure.
 *
 * ⚖️ WHY A SECOND FORM BESIDE `expand`. `expand` is controlled, so it needs
 * an `onToggle` function, which only a client component can pass: a server
 * page could not use it at all. `detail` keeps its open state in a small
 * client island per row (src/Disclosure.tsx), so a server page renders a
 * Ledger with detail rows directly, the way it renders "How it's counted".
 * Use `expand` when the app must own the state (the URL, "expand all").
 *
 * Each row with a detail is its own `<tbody>` (a table may hold many), which
 * is what lets the island own the row and its detail row together. Closed
 * detail rows are hidden on screen and print expanded. Ignored when `expand`
 * is set.
 */
export interface LedgerDetail<T> {
  /**
   * The detail row's contents. Returning `null` means this row has nothing to
   * open: no toggle is drawn, as for `expand`.
   */
  render: (row: T) => ReactNode;
  /**
   * The toggle's sr-only text. Default "Show details for <the row's name>",
   * as for `expand`. It does not flip when open: aria-expanded carries that.
   */
  label?: (row: T) => string;
  /** Row keys that start open. */
  defaultOpen?: ReadonlySet<string>;
}

export interface LedgerProps<T extends LedgerRow, K extends string = string> {
  columns: LedgerColumn<T, K>[];
  rows: T[];
  caption?: string;
  sort?: { key: K; direction: SortDirection };
  onSort?: (key: K) => void;
  /**
   * Strong rule above, label "Total". Cells keyed by column.
   *
   * ⚖️ `Partial`, because most tables total some columns and not others — a
   * name column has no total and a rate rarely has an honest one. It is the
   * KEYS that are checked: a cell keyed to a column this table does not have
   * is a figure that renders nowhere, which is the quiet version of a wrong
   * total.
   */
  total?: { label?: ReactNode; cells: Partial<Record<K, ReactNode>> };
  /** Skeleton bars in the row slots, at the same row height. */
  loading?: boolean;
  /** Rows to draw while loading. Match the usual page size, not 3. */
  loadingRows?: number;
  /**
   * Empty state. Two lines: what is empty, and what to change. "No results"
   * alone leaves the reader with nowhere to go.
   */
  empty?: { what: string; fix: string };
  /**
   * Horizontal scroll INSIDE the panel, with the row's NAME pinned.
   * 🔴 Never let the page scroll sideways — the side gutter is the one thing
   * holding a dense board together at phone width.
   *
   * ⚖️ WHAT GETS PINNED is the `rowHeader` column, wherever it sits — plus the
   * toggle column at `left: 0` when `expand` is set, with the row header
   * immediately after it. With no `rowHeader` column declared, the first
   * column is pinned, as before.
   *
   * ⚠️ Columns to the LEFT of the row header scroll underneath it. See
   * `LedgerColumn.rowHeader`.
   */
  wide?: boolean;
  /** Row expansion. See LedgerExpand. Controlled only. */
  expand?: LedgerExpand<T>;
  /** Detail rows behind a + / − toggle, uncontrolled and server-renderable (v3.18). See LedgerDetail. */
  detail?: LedgerDetail<T>;
  /** A › opener per row for the page's Drawer (v3.20). See LedgerDrawer. Needs a client caller. */
  drawer?: LedgerDrawer<T>;
  /**
   * Cells wrap instead of truncating (v3.20), for a ledger in a narrow panel.
   * Numeric and mono columns (times, ids, codes) stay on one line, so the
   * number scan holds.
   */
  wrap?: boolean;
  /**
   * With `wide`: a second horizontal scrollbar ABOVE the table, kept in step
   * with the one below (v3.20), so a long table can be scrolled sideways
   * without first scrolling to its foot. Shown only while the table overflows.
   */
  topScrollbar?: boolean;
  className?: string;
}

const SORT_GLYPH: Record<SortDirection | "none", string> = {
  none: "↕",
  asc: "↑",
  desc: "↓",
};

// The disclosure pair, in the same vocabulary as the sort arrows: text glyphs
// in the surrounding face. ⛔ No icon library, no rounded chevron in a circle.
// The mark rotates between the two states and the two states are the only
// states there are.
const EXPAND_GLYPH = { closed: "▸", open: "▾" } as const;

/**
 * The toggle column's width. 32px from the spacing scale — wide enough for the
 * glyph and its pointer target, narrow enough that it does not read as a
 * column of data. It is NOT part of `columns`: not sortable, not in `total`,
 * never the row header.
 */
export const EXPAND_COLUMN_WIDTH = 32;

/**
 * The id the panel row carries and the button points at with `aria-controls`.
 * ⚠️ Derived from the row key, so two Ledgers on one page whose rows share keys
 * would share ids. Give one of them distinct keys; this is the same constraint
 * `key` already carries.
 */
export function detailPanelId(rowKey: string): string {
  return `ledger-detail-${rowKey.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

/**
 * The toggle's sr-only text when the caller supplies no `label`.
 *
 * ⚖️ A bare "Show details" repeated down a column of forty rows is forty
 * identical buttons to anyone listing the controls on the page. The row's NAME
 * is the thing that tells them apart, and the row-header column is where that
 * name already lives.
 */
export function expandLabel<T extends LedgerRow, K extends string = string>(
  columns: LedgerColumn<T, K>[],
  row: T,
): string {
  const named = columns.find(isRowHeader);
  const fromTitle = named?.titleOf?.(row);
  if (fromTitle) return `Show details for ${fromTitle}`;
  const cell = named?.cell(row);
  if (typeof cell === "string" && cell) return `Show details for ${cell}`;
  return `Show details for ${row.key}`;
}

export function Ledger<T extends LedgerRow, K extends string = string>({
  columns,
  rows,
  caption,
  sort,
  onSort,
  total,
  loading = false,
  loadingRows = 8,
  empty,
  wide = false,
  expand: expandProp,
  detail: uncontrolled,
  drawer,
  wrap: wrapAll = false,
  topScrollbar = false,
  className = "",
}: LedgerProps<T, K>) {
  const groups = headerGroups(columns);
  const showEmpty = !loading && rows.length === 0;
  // `drawer` (v3.20) takes the toggle column for its › opener; `expand` and
  // `detail` are ignored beside it.
  const controlled = drawer ? undefined : expandProp;
  // `detail` (v3.18) draws the same toggle column as `expand`, so the column
  // code below reads one flag. `expand` wins when both are set.
  const detail = drawer || controlled ? undefined : uncontrolled;
  const expand: { render: (row: T) => ReactNode } | undefined = controlled ?? detail;
  // The toggle column is not in `columns`, so every colSpan and every skeleton
  // row has to count it separately. One name for it, used everywhere.
  const toggleCol = Boolean(expand || drawer);
  const allColumns = columns.length + (toggleCol ? 1 : 0);

  // 🔴 WHICH COLUMN `wide` PINS.
  //
  // `wide` exists so the row's NAME stays beside the figures while the figures
  // scroll. So it pins the column that NAMES the row — the one the caller
  // declared `rowHeader` — wherever that column sits in the model.
  //
  // ⛔ It is NOT index 0. Until v3.4.1 it was, and the two defects that came of
  // it are the same defect: governance's registers pinned a 56px ordinal, and
  // scheduling's FindingsTable would have pinned a column of repeated category
  // words with its naming column fifth (worked around by reordering the model —
  // a layout decision forced by a pinning bug). A pinned column that identifies
  // nothing costs the reader the width AND the name at once.
  //
  // ⚖️ COLUMNS BEFORE THE ROW HEADER SCROLL UNDERNEATH IT. That is the caller's
  // own declaration read back to them: they named one column as the one that
  // identifies the row, so every other column — left or right of it — is less
  // identifying than that one. Pinning the run from 0 to the row header would
  // pin an arbitrary number of columns decided by model order rather than by
  // anybody's intent.
  //
  // With no `rowHeader` column, index 0 is pinned, exactly as before — a test
  // pins that, so no existing caller changes.
  //
  // The toggle column, when there is one, pins at 0 and the row header follows
  // at 32: pinning only the toggle would pin a strip of chevrons, and pinning
  // only the name would scroll the control out from under its own row, so a
  // reader scrolled right could not close the panel they opened.
  const namedIndex = columns.findIndex(isRowHeader);
  const pinnedIndex = namedIndex === -1 ? 0 : namedIndex;
  const stickyLeft = (dataColumn: boolean) =>
    dataColumn && toggleCol ? EXPAND_COLUMN_WIDTH : 0;

  // A table with a wrap column top-aligns every body cell, padded so a single
  // line still sits centred in the rung. Without one, nothing here applies.
  const wraps = columns.some(isWrapColumn);

  // Each record's rows, in order: a group heading when it carries one, the
  // data row, and its detail row when it has one. One tbody holds them all,
  // as before, unless `detail` gives each opening row a tbody of its own.
  // Group headings (v3.19): the first one sits on the head's own rule with
  // ordinary padding; every later one takes 40px of air above it, and the row
  // above it drops its hairline so the heading's 2px rule is the only line.
  const firstHeading = rows.findIndex((r) => Boolean(r.heading));
  const bodyRows: { key: string; hasPanel: boolean; editable?: boolean; rows: ReactNode[] }[] = loading
    ? []
    : rows.map((row, index) => {
              const beforeHeading = Boolean(rows[index + 1]?.heading);
              // `render` decides whether this row has anything to open, so it
              // is called once and the result is reused by the panel. A row
              // that returns null gets an empty cell, not a dead button.
              // A subtotal (v3.20) is not a record: nothing opens from it.
              const panel = expand && !row.subtotal ? expand.render(row) : null;
              const hasPanel = panel !== null && panel !== undefined && panel !== false;
              const open = Boolean(controlled && controlled.expanded.has(row.key));
              const panelId = detailPanelId(row.key);
              const editable = rowHasEditableCell(columns, row);
              // The drawer opener (v3.20): which rows open, which is open, and
              // whether a click anywhere on the row opens it.
              const opens = Boolean(drawer && !row.subtotal && (drawer.canOpen ? drawer.canOpen(row) : true));
              const drawerOpen = Boolean(row.open || (drawer && drawer.openKey != null && drawer.openKey === row.key));
              const rowOpens = opens && !editable;

              // ⛔ THE DATA ROW IS NOT RESTYLED WHEN IT OPENS. `selected`,
              // `marked` and `closed` are claims about the RECORD; "open" is a
              // claim about the reader's screen. Dressing the row would spend
              // the accent — or the one remaining weight — on the one thing
              // `aria-expanded` and the glyph already say twice.
              const dataRow = (
              <tr
                key={row.key}
                aria-selected={row.selected || undefined}
                data-child={row.child || undefined}
                data-row-key={drawer ? row.key : undefined}
                data-open={drawerOpen || undefined}
                data-subtotal={row.subtotal || undefined}
                data-row-opens={rowOpens || (detail && hasPanel && !editable) || undefined}
                onClick={
                  rowOpens && drawer
                    ? (e) => {
                        const sel = typeof window !== "undefined" ? String(window.getSelection?.() ?? "") : "";
                        if (rowClickOpens({ editable, target: e.target, selection: sel })) drawer.onOpen(row);
                      }
                    : undefined
                }
                style={{ height: "var(--density-row)" }}
                className={[
                  beforeHeading ? "" : "border-b border-border",
                  // v3.20 additions only add a class when they apply, so an
                  // earlier call's markup is unchanged.
                  ...[
                    row.subtotal ? "border-t border-border-strong" : "",
                    rowOpens || (detail && hasPanel && !editable) ? "cursor-pointer" : "",
                  ].filter(Boolean),
                  row.closed ? "opacity-55" : "",
                  // 🔴 THE HOVER WASH DREW NOTHING IN LIGHT MODE. It was
                  // `rgba(233,230,223,0.04)` — #e9e6df is --color-text's DARK
                  // value, so the wash was the dark theme's ink at 4%, frozen
                  // as a literal. On light it painted near-white at 4% over
                  // the #ffffff panel: the estate's table had no row hover at
                  // all for anyone in light, in every app. Same defect as
                  // people's globals.css:54, and the reason raw-rgb exists.
                  //
                  // The row sits on --color-surface (the sticky first column
                  // under `wide` repaints it, below), so the hover is the next
                  // step of the ramp: --color-surface-2, which is a step UP in
                  // dark and a step DOWN in light and visible in both. A token
                  // with the meaning, not a mix with the value.
                  row.selected
                    ? "bg-[var(--color-accent-tint)] shadow-[inset_3px_0_0_var(--color-accent-mark)]"
                    : drawerOpen
                      ? "bg-[var(--color-accent-tint)] shadow-[inset_2px_0_0_var(--color-accent-mark)]"
                      : row.subtotal
                        ? ""
                        : "hover:bg-surface-2",
                ].join(" ")}
              >
                {toggleCol && (
                  <td
                    style={{
                      width: EXPAND_COLUMN_WIDTH,
                      ...(wide ? { left: stickyLeft(false) } : null),
                    }}
                    className={[
                      "border-b border-border p-0 text-center",
                      wide ? "sticky z-10 bg-surface" : "",
                    ].join(" ")}
                  >
                    {hasPanel && controlled && (
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => controlled.onToggle(row.key)}
                        className="inline-flex h-full w-full items-center justify-center text-text-3 hover:text-accent"
                      >
                        <span aria-hidden>
                          {open ? EXPAND_GLYPH.open : EXPAND_GLYPH.closed}
                        </span>
                        <span className="sr-only">
                          {controlled.label ? controlled.label(row) : expandLabel(columns, row)}
                        </span>
                      </button>
                    )}
                    {hasPanel && detail && (
                      <LedgerDetailToggle label={detail.label ? detail.label(row) : expandLabel(columns, row)} />
                    )}
                    {opens && drawer && (
                      <button
                        type="button"
                        aria-expanded={drawerOpen}
                        aria-haspopup="dialog"
                        data-drawer-opener={row.key}
                        onClick={() => drawer.onOpen(row)}
                        className={`inline-flex h-full w-full cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-mono text-[13px] font-medium hover:text-accent ${drawerOpen ? "text-text" : "text-text-3"}`}
                      >
                        <span aria-hidden>›</span>
                        <span className="sr-only">{drawer.label(row)}</span>
                      </button>
                    )}
                  </td>
                )}
                {columns.map((c, i) => {
                  const sticky = wide && i === pinnedIndex;
                  // A row header is a <th>, not a styled <td>: same classes,
                  // different element, so the name travels with every figure
                  // in the row for anyone not reading by eye.
                  const asHeader = isRowHeader(c);
                  const Cell = asHeader ? "th" : "td";
                  const wrapCell = isWrapColumn(c);
                  // `wrap` (v3.20): every prose cell wraps, uncapped; codes and numbers stay on one line.
                  const wrapFree = wrapAll && !wrapCell && !isMonoColumn(c);
                  const step = asHeader || !c.heat ? 0 : heatStep(c.heat(row));
                  // A child row indents its first cell by one step past the
                  // cell's own 16px. Inline, so it beats px-4 without a
                  // utility-order race.
                  const indent = Boolean(row.child) && i === 0;
                  const style = {
                    ...(sticky ? { left: stickyLeft(true) } : null),
                    ...(wraps ? WRAP_ROW_PADDING : null),
                    ...(step ? { backgroundColor: HEAT_FILL[step] } : null),
                    ...(indent ? { paddingLeft: CHILD_INDENT } : null),
                  };
                  return (
                    <Cell
                      key={c.key}
                      scope={asHeader ? "row" : undefined}
                      title={c.titleOf?.(row)}
                      data-heat={step || undefined}
                      style={sticky || wraps || step || indent ? style : undefined}
                      className={[
                        wrapCell || wrapFree
                          ? "whitespace-normal break-words px-4 font-normal"
                          : // v3.20: a max width, so the ellipsis fires in an
                            // auto-layout table instead of the cell growing to
                            // fit (a fixed-width column keeps its width).
                            `overflow-hidden text-ellipsis whitespace-nowrap px-4 font-normal${c.width ? "" : " max-w-[var(--ledger-cell-max)]"}`,
                        wraps ? "align-top" : "",
                        isMonoColumn(c)
                          ? "font-mono text-[length:var(--density-data)] font-medium"
                          : "text-[length:var(--density-body)]",
                        c.align === "right" ? "text-right" : "text-left",
                        // A heated figure sets in full ink: --color-text-2 is
                        // under 4.5:1 on the darkest step in dark.
                        row.marked || step || row.subtotal ? "text-text" : "text-text-2",
                        ...(row.subtotal ? ["font-medium"] : []),
                        sticky ? "sticky z-10 bg-surface" : "",
                      ].join(" ")}
                    >
                      {(() => {
                        const value = wrapCell ? <div className="line-clamp-3">{c.cell(row)}</div> : c.cell(row);
                        const note = c.note?.(row);
                        if (note === undefined || note === null || note === false || note === "") return value;
                        return (
                          <>
                            {value}
                            <span
                              className="block overflow-hidden text-ellipsis whitespace-nowrap font-[family-name:var(--brand-body)] text-[12px] font-normal leading-[1.3] text-text-3"
                              data-cell-note=""
                            >
                              {note}
                            </span>
                          </>
                        );
                      })()}
                    </Cell>
                  );
                })}
              </tr>
              );

              // A group heading (v3.18) is a row of its own ABOVE the row that
              // carries it: a th spanning the table, never a record.
              const lead = row.heading
                ? [groupHeadingRow(row.key, row.heading, allColumns, index === firstHeading)]
                : [];

              if (detail) {
                return {
                  key: row.key,
                  hasPanel,
                  editable,
                  rows: hasPanel
                    ? [
                        ...lead,
                        dataRow,
                        <LedgerDetailRow key={`${row.key}-detail`} colSpan={allColumns} beforeGroup={beforeHeading}>
                          {panel}
                        </LedgerDetailRow>,
                      ]
                    : [...lead, dataRow],
                };
              }

              if (!open || !hasPanel) return { key: row.key, hasPanel: false, rows: [...lead, dataRow] };

              // The panel is its own row, immediately after the row it belongs
              // to, and rendered only when open — never hidden in the DOM,
              // because a screen reader walking the table would otherwise read
              // every closed panel in it.
              //
              // ⚖️ IT SITS OUTSIDE THE DENSITY RUNG. No --density-row height:
              // the rung is the promise that DATA rows are one line, and this
              // is not a data row. It takes the panel padding from the same
              // density pair instead, which is what every other block of
              // content in the app layer takes.
              //
              // --color-surface-2 as ground and a hairline each side, so it
              // reads as inset under its row rather than as another record.
              // ⛔ No zebra below it and no tint that says anything: the fill
              // IS the information here — "this block belongs to the row above
              // it" — which is the one thing a fill is allowed to carry.
              return { key: row.key, hasPanel: false, rows: [
                ...lead,
                dataRow,
                <tr key={`${row.key}-detail`}>
                  <td
                    id={panelId}
                    colSpan={allColumns}
                    style={{ padding: "var(--density-panel-pad)" }}
                    className={`${beforeHeading ? "" : "border-b "}border-t border-border bg-surface-2 text-left text-[length:var(--density-body)] text-text-2`}
                  >
                    {panel}
                  </td>
                </tr>,
              ]};
            });

  return (
    <LedgerScroll wide={wide} topScrollbar={topScrollbar}>
      <table className={`w-full border-collapse tabular-nums ${className}`}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          {groups && (
            <tr>
              {toggleCol && (
                <th
                  aria-hidden
                  style={{ width: EXPAND_COLUMN_WIDTH }}
                  className="border-b border-border bg-ledger-head"
                />
              )}
              {groups.map((g, i) =>
                g.label ? (
                  <th
                    key={`${g.label}-${i}`}
                    colSpan={g.span}
                    scope="colgroup"
                    className="border-b border-border bg-ledger-head px-4 pb-1 pt-3 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
                  >
                    {g.label}
                  </th>
                ) : (
                  <th key={`spacer-${i}`} colSpan={g.span} className="border-b border-border bg-ledger-head" />
                ),
              )}
            </tr>
          )}
          <tr>
            {toggleCol && (
              <th
                scope="col"
                style={{
                  width: EXPAND_COLUMN_WIDTH,
                  ...(wide ? { left: stickyLeft(false) } : null),
                }}
                className={[
                  "border-b border-border-strong py-3",
                  wide ? "sticky z-10 bg-ledger-head-pinned" : "bg-ledger-head",
                ].join(" ")}
              >
                {/* An unnamed column full of buttons is announced as an
                    unnamed column full of buttons. The cell stays in flow so
                    the header hairline runs unbroken; only its text is
                    sr-only. */}
                <span className="sr-only">Details</span>
                {/* v3.20: in a wide table the auto layout could squeeze this
                    column under 32px, while the pinned name cell sticks at
                    left: 32px, so the name slid ~10px over the next column. A
                    32px strut (pixels, not rem: the root size varies) holds the
                    column at the width the offset assumes. */}
                {wide && <span aria-hidden className="block h-0" style={{ width: EXPAND_COLUMN_WIDTH }} data-toggle-strut="" />}
              </th>
            )}
            {columns.map((c, i) => {
              const active = sort?.key === c.key;
              const glyph = active ? SORT_GLYPH[sort.direction] : SORT_GLYPH.none;
              const sticky = wide && i === pinnedIndex;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
                  style={{
                    ...(c.width ? { width: c.width } : null),
                    ...(sticky ? { left: stickyLeft(true) } : null),
                  }}
                  className={[
                    "whitespace-nowrap border-b border-border-strong px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em]",
                    c.align === "right" ? "text-right" : "text-left",
                    active ? "text-text" : "text-text-3",
                    // The header band (v3.19): surface-2 in dark, nothing in
                    // light. The pinned cell needs an opaque ground in both,
                    // because the columns scroll beneath it.
                    sticky ? "sticky z-10 bg-ledger-head-pinned" : "bg-ledger-head",
                  ].join(" ")}
                >
                  {c.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(c.key)}
                      className="inline-flex items-baseline gap-1 uppercase tracking-[0.14em] hover:text-accent"
                    >
                      {c.header}
                      <span aria-hidden>{glyph}</span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>

        {(!detail || loading || showEmpty) && (
        <tbody>
          {loading &&
            Array.from({ length: loadingRows }, (_, r) => (
              <tr key={`skeleton-${r}`} style={{ height: "var(--density-row)" }}>
                {/* No skeleton bar in the toggle cell: a 32px chrome column is
                    not data arriving, and a bar there would promise a control
                    that may never be drawn (a row whose panel is null has no
                    toggle). */}
                {toggleCol && (
                  <td
                    className="border-b border-border"
                    style={{ width: EXPAND_COLUMN_WIDTH }}
                  />
                )}
                {columns.map((c) => (
                  <td key={c.key} className="border-b border-border px-4">
                    {/* Same row height as a real row, so nothing jumps when
                        the data lands. */}
                    <span className="block h-2 w-full max-w-[8rem] bg-surface-3" aria-hidden />
                  </td>
                ))}
              </tr>
            ))}

          {showEmpty && (
            <tr>
              <td colSpan={allColumns} className="px-4 py-6 text-left">
                <span className="block text-text-2">{empty?.what ?? "Nothing to show."}</span>
                <span className="block text-[13px] text-text-3">
                  {empty?.fix ?? "Change the filters above."}
                </span>
              </td>
            </tr>
          )}

          {!detail && !loading && bodyRows.flatMap((g) => g.rows)}
        </tbody>
        )}

        {/* Detail rows (v3.18): each row that opens is its own tbody holding
            its open state, so the client island owns the row and its detail
            row together. A row with nothing to open is a plain tbody. */}
        {detail &&
          !loading &&
          bodyRows.map((g) =>
            g.hasPanel ? (
              <LedgerDetailGroup
                key={g.key}
                regionId={detailPanelId(g.key)}
                defaultOpen={Boolean(detail.defaultOpen?.has(g.key))}
                openKey={g.key}
                rowClick={!g.editable}
              >
                {g.rows}
              </LedgerDetailGroup>
            ) : (
              <tbody key={g.key}>{g.rows}</tbody>
            ),
          )}


        {total && !loading && rows.length > 0 && (
          <tfoot>
            <tr style={{ height: "var(--density-row)" }}>
              {/* The total is not a record, so it has no toggle — but it still
                  needs the cell, or every figure in the foot shifts one column
                  left of the column it totals. */}
              {toggleCol && (
                <td
                  style={{
                    width: EXPAND_COLUMN_WIDTH,
                    ...(wide ? { left: stickyLeft(false) } : null),
                  }}
                  className={[
                    "border-t border-border-strong",
                    wide ? "sticky z-10 bg-surface" : "",
                  ].join(" ")}
                />
              )}
              {columns.map((c, i) => (
                <td
                  key={c.key}
                  style={wide && i === pinnedIndex ? { left: stickyLeft(true) } : undefined}
                  className={[
                    "whitespace-nowrap border-t border-border-strong px-4 font-medium text-text",
                    // The total row is the same data as the column above it,
                    // so it takes the same face. The label cell is a word.
                    //
                    // ⚖️ The label stays in column 0 while the PIN follows the
                    // row header. The two are different questions: "Total" is a
                    // word and belongs where the eye starts, and the pin is
                    // about which column must survive a scroll.
                    isMonoColumn(c) && i !== 0
                      ? "font-mono text-[length:var(--density-data)]"
                      : "text-[length:var(--density-body)]",
                    c.align === "right" ? "text-right" : "text-left",
                    wide && i === pinnedIndex ? "sticky z-10 bg-surface" : "",
                  ].join(" ")}
                >
                  {i === 0 ? (total.label ?? "Total") : total.cells[c.key]}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </LedgerScroll>
  );
}

// The table's box. `wide` scrolls inside the panel; `topScrollbar` (v3.20)
// adds the mirrored bar above it, a small client island. Without either the
// markup is the one every earlier version rendered.
function LedgerScroll({ wide, topScrollbar, children }: { wide: boolean; topScrollbar: boolean; children: ReactNode }) {
  if (wide && topScrollbar) return <HScroll>{children}</HScroll>;
  return <div className={wide ? "min-w-0 overflow-x-auto" : "min-w-0"}>{children}</div>;
}

/**
 * A group heading row (v3.18), read as a section since v3.19 (owner ask 8 Dec
 * 2026, "tough to read the sections"): the group's name in the display face
 * at 16px semibold in full ink, then its unit and count kept small in mono
 * caps 10px text-3, on a 2px strong rule. Every heading but the first takes
 * 40px of air above it, and the row above it carries no rule of its own, so
 * the air and the 2px rule are the only separation and nothing reads as a
 * double line.
 */
function groupHeadingRow(rowKey: string, heading: LedgerGroupHeading, span: number, first: boolean): ReactNode {
  return (
    <tr key={`${rowKey}-group`} data-ledger-group="">
      <th
        scope="rowgroup"
        colSpan={span}
        className={[
          "border-b-2 border-border-strong px-4 pb-2 text-left font-mono text-[10px] font-medium uppercase leading-none tracking-[0.14em] text-text-3",
          first ? "pt-4" : "pt-10",
        ].join(" ")}
      >
        <span className="mr-3 font-[family-name:var(--brand-display)] text-[16px] font-semibold normal-case leading-[1.2] tracking-normal text-text">
          {heading.title}
        </span>
        {heading.meta}
      </th>
    </tr>
  );
}

/** First-cell padding of a child row: the cell's 16px plus one 24px step. */
const CHILD_INDENT = "40px";

/**
 * A thumbnail in a cell, sized to the row rung so the row height never moves
 * (v3.14). Contained on the recessed well, in full colour: never graded,
 * cropped or overlaid, because a thumbnail is as likely to be student work as
 * a post image. Student work carries `credit`, rendered "Art · Name" beside
 * it (W.04), in mono but not caps — a name in caps is the imported-text
 * mistake.
 */
export function LedgerThumb({ src, alt = "", credit }: { src: string; alt?: string; credit?: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-2 align-middle">
      <span
        className="inline-grid shrink-0 place-items-center overflow-hidden bg-surface-3"
        style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the package
            cannot depend on an app's image loader config. */}
        <img src={src} alt={alt || (credit ? `Art by ${credit}` : "")} className="h-full w-full object-contain" />
      </span>
      {credit && (
        <span className="min-w-0 truncate font-mono text-[10px] tracking-[0.06em] text-text-3">Art · {credit}</span>
      )}
    </span>
  );
}

/** The row rung less 8px, so a thumbnail clears the row's hairlines. */
const THUMB_SIZE = "calc(var(--density-row) - 8px)";

// An inline bar in a cell. Grey, because a bar in a table is data and the
// accent is spoken for. Width is a share of the column's own maximum, so bars
// in one column compare with each other and not across columns.
//
// `accent` (v3.16) fills ONE bar in the accent: the row the panel's written
// rule singles out (Table 6: "Green only on the row a rule singles out").
// ⛔ ONE ACCENTED BAR PER PANEL, and it spends the panel's one accent, so it
// cannot sit beside an accent series or a selected row. The part cannot see
// its siblings, so this is the caller's rule. Pair it with `marked` on the
// row, which sets the row in full ink, so the bar is never the only signal.
//
// v3.18 adds a TARGET TICK and a DASHED COMPARATOR, both opt-in; a call that
// uses neither renders exactly as before.
//
// - `target`: a 2px paper tick at the target, standing 4px proud of the
//   track above and below, so it reads as a mark ON the bar and not as part
//   of the fill. Paper, never a hue: a target is not a warning.
// - `comparator`: a dashed outline from zero to a second value, drawn over
//   the track: the hero's "incl. Drawing Foundations", the figure on a wider
//   basis. A LINE STYLE, not a tint and not a second fill colour, so the two
//   bars are told apart by the dash (the owner is colour blind).
// - `label`: the bar's accessible text. With it the bar is `role="img"` and
//   says what it shows ("3.6% against a 4.5% target; 4.4% including Drawing
//   Foundations"); without it the bar stays aria-hidden and the row's cells
//   must carry the figures. Give one whenever the bar carries a target or a
//   comparator the cells do not.
// - `size="hero"`: 8px high and a block, for the hero figure on a callout.
export interface LedgerBarProps {
  value: number;
  max: number;
  accent?: boolean;
  /** A paper tick at this value, on the same scale as `value` (v3.18). */
  target?: number;
  /** A dashed outline from zero to this value, on the same scale (v3.18). */
  comparator?: number;
  /** Accessible text. Makes the bar role="img" (v3.18). */
  label?: string;
  /** `"hero"`: 8px, a block, for a hero figure (v3.18). Default `"row"`, 4px. */
  size?: "row" | "hero";
}

/** A value's share of the track, 0 to 100, clamped. */
export function barPercent(value: number, max: number): number {
  return max > 0 && Number.isFinite(value) ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
}

export function LedgerBar({ value, max, accent, target, comparator, label, size = "row" }: LedgerBarProps) {
  const pct = barPercent(value, max);
  const fill = <span className={accent ? "block h-full bg-accent-mark" : "block h-full bg-text-3"} style={{ width: `${pct}%` }} />;
  const hasTarget = typeof target === "number" && Number.isFinite(target);
  const hasComparator = typeof comparator === "number" && Number.isFinite(comparator);
  if (!hasTarget && !hasComparator && !label && size === "row") {
    return (
      <span className="inline-block h-1 w-full min-w-8 bg-track align-middle" aria-hidden data-accent={accent || undefined}>
        {fill}
      </span>
    );
  }
  // The track is --color-track (v3.19), a translucent step that reads on any
  // ground. It was surface-3, the Callout's own ground, so a bar in a Callout
  // lost its track and the target tick floated.
  const box = size === "hero" ? "relative block h-2 w-full bg-track" : "relative inline-block h-1 w-full min-w-8 bg-track align-middle";
  return (
    <span
      className={box}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      data-accent={accent || undefined}
      data-size={size === "hero" ? "hero" : undefined}
    >
      {fill}
      {hasComparator && (
        <span
          data-comparator=""
          className="absolute bottom-[-3px] left-0 top-[-3px] border border-l-0 border-dashed border-series-2"
          style={{ width: `${barPercent(comparator, max)}%` }}
        />
      )}
      {hasTarget && (
        <span
          data-target=""
          className="absolute bottom-[-4px] top-[-4px] w-[2px] bg-text"
          style={{ left: `calc(${barPercent(target, max)}% - 1px)` }}
        />
      )}
    </span>
  );
}

/**
 * Does this column's data set in mono?
 *
 * ⚖️ Numbers and codes in a table are DATA, and data takes Plex Mono — the
 * same line the website draws, written into the app layer on 22 Oct 2026.
 * Right-alignment already means "this column holds numbers", so it is the
 * trigger and no caller had to change. `mono` opts in a left-reading code
 * column. The text columns beside them stay in the body face: the rule is
 * data versus prose, not short versus long.
 */
/**
 * Whether this column renders as `<th scope="row">`.
 *
 * ⛔ A RIGHT-ALIGNED COLUMN IS NEVER A ROW HEADER, whatever it asks for. Right
 * means numbers (see isMonoColumn), and a quantity does not identify a row —
 * "72%" announced as the header of its own row tells a screen-reader user
 * nothing and displaces the name that would have. The guard lives here rather
 * than in a doc comment because the doc comment is what was already there.
 */
export function isRowHeader<T, K extends string = string>(c: LedgerColumn<T, K>): boolean {
  return c.rowHeader === true && c.align !== "right";
}

export function isMonoColumn<T, K extends string = string>(column: LedgerColumn<T, K>): boolean {
  return column.align === "right" || column.mono === true;
}

// A wrap request is honoured only on a prose column. A number or a code is
// read by scanning down, so it stays one line even when it asks.
export function isWrapColumn<T, K extends string = string>(column: LedgerColumn<T, K>): boolean {
  return column.wrap === true && !isMonoColumn(column);
}

/**
 * The heat step, 0 to 4, for a share of the scale. 0 is unshaded: null, NaN,
 * zero or below. Quartiles above that, the top one closed so a share of
 * exactly 1 is the darkest step and anything past it clamps there.
 */
export function heatStep(share: number | null | undefined): 0 | 1 | 2 | 3 | 4 {
  if (share == null || !(share > 0)) return 0;
  if (share > 0.75) return 4;
  if (share > 0.5) return 3;
  if (share > 0.25) return 2;
  return 1;
}

// Spelled out, not built from the step: a token assembled from a string is
// invisible to the adherence rules and to a grep for its name.
const HEAT_FILL = {
  1: "var(--color-heat-1)",
  2: "var(--color-heat-2)",
  3: "var(--color-heat-3)",
  4: "var(--color-heat-4)",
} as const;

// Half the rung less half a line, above and below: a single line lands where
// it would in a fixed-height row, and a second line grows the row downward.
const WRAP_ROW_PADDING = {
  paddingBlock: "calc((var(--density-row) - 1lh) / 2)",
} as const;

// Collapse adjacent columns sharing a `group` into header spans. Returns null
// when no column declares one, so the grouped header row is not rendered at
// all rather than rendered empty.
export function headerGroups<T, K extends string = string>(
  columns: LedgerColumn<T, K>[],
): { label: string | undefined; span: number }[] | null {
  if (!columns.some((c) => c.group)) return null;
  const out: { label: string | undefined; span: number }[] = [];
  for (const c of columns) {
    const last = out[out.length - 1];
    if (last && last.label === c.group) last.span += 1;
    else out.push({ label: c.group, span: 1 });
  }
  return out;
}
