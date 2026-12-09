// Which clicks open a Ledger row (v3.20; owner ruling 8 Dec 2026), separated
// from the markup so the rules are testable without a DOM.
//
// ⚖️ A ROW WITH NO EDITABLE CELL OPENS FROM ANYWHERE ON THE ROW: the drawer
// for a `drawer` row, the detail row for a `detail` row. Links and controls in
// the row keep their own click. A row WITH an editable cell opens only from
// its opener (› or +/−), because a click in that row is usually aimed at the
// field and a drawer sliding over it would be a misfire.

import type { ClosestTarget } from "./drawer-logic";

/** Elements that own their click: a row click that lands in one is theirs, not the row's. */
export const OWN_CLICK_SELECTOR =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [contenteditable=""], [contenteditable="true"], [data-row-click="ignore"]';

/** Did this click land on something that handles its own click? */
export function isOwnClickTarget(target: unknown): boolean {
  const t = target as ClosestTarget | null;
  return Boolean(t && typeof t.closest === "function" && t.closest(OWN_CLICK_SELECTOR));
}

/** The column shape these rules read: only `editable`. */
export interface EditableColumn<T> {
  editable?: boolean | ((row: T) => boolean);
}

/** Does this row have an editable cell? */
export function rowHasEditableCell<T>(columns: readonly EditableColumn<T>[], row: T): boolean {
  return columns.some((c) => (typeof c.editable === "function" ? c.editable(row) : c.editable === true));
}

/**
 * Should a click on the row itself (not its opener) open it?
 * Never for an editable row, never for a click on a link or a control, and
 * never while the reader has just selected text (a drag to copy a name is
 * not a request to open the record).
 */
export function rowClickOpens(opts: { editable: boolean; target: unknown; selection?: string }): boolean {
  if (opts.editable) return false;
  if (opts.selection && opts.selection.trim() !== "") return false;
  return !isOwnClickTarget(opts.target);
}
