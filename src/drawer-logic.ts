// Drawer behavior (v3.20), separated from the markup so the rules are
// testable without a DOM. See Drawer.tsx for the part.

/** The URL parameter a drawer (or an opening row) reads and writes. */
export const OPEN_PARAM = "open";

/** The drawer's widths. Narrow is a column; wide is a full record (owner ruling 8 Dec 2026). */
export const DRAWER_WIDTH = { narrow: "min(560px, 92vw)", wide: "min(1180px, 94vw)" } as const;
export type DrawerSize = keyof typeof DRAWER_WIDTH;

/** Where the open record sits in its list: 0-based index and the list's length. */
export interface DrawerPosition {
  index: number;
  total: number;
}

/** The open record's place in `keys`, or null when there is no list or it is not in it. */
export function drawerPosition(keys: readonly string[] | undefined, openKey: string | null): DrawerPosition | null {
  if (!keys || openKey === null) return null;
  const index = keys.indexOf(openKey);
  return index === -1 ? null : { index, total: keys.length };
}

/** "3 of 12": the head's position line. */
export function positionLabel(p: DrawerPosition): string {
  return `${p.index + 1} of ${p.total}`;
}

/**
 * The record one step up (-1) or down (+1) in the same list, or null at
 * either end. ⚖️ No wrap-around: stepping past the last record silently
 * jumping to the first is how a reader loses their place in a long list.
 */
export function stepKey(keys: readonly string[] | undefined, openKey: string | null, dir: 1 | -1): string | null {
  const p = drawerPosition(keys, openKey);
  if (!p || !keys) return null;
  return keys[p.index + dir] ?? null;
}

/** Something with `closest`, the only part of an event target these rules read. */
export interface ClosestTarget {
  closest?: (selector: string) => unknown;
}

/** Fields that take arrow keys and Esc for themselves. */
export const TYPING_SELECTOR = 'input, select, textarea, [contenteditable=""], [contenteditable="true"], [role="combobox"], [role="listbox"]';

/** Is the key event aimed at a field the reader is typing in? */
export function isTypingTarget(target: unknown): boolean {
  const t = target as ClosestTarget | null;
  return Boolean(t && typeof t.closest === "function" && t.closest(TYPING_SELECTOR));
}

export interface DrawerKeyEvent {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  defaultPrevented?: boolean;
  target?: unknown;
}

/**
 * What a key does while a drawer is open (owner ruling 8 Dec 2026).
 * - Esc closes, from anywhere, unless something inside already handled it.
 * - ↑ / ↓ step to the previous / next record in the same list, but never
 *   while the reader is typing in a field, and never with a modifier held
 *   (those are the platform's own shortcuts).
 */
export function drawerKeyAction(e: DrawerKeyEvent, canStep: boolean): "close" | "prev" | "next" | null {
  if (e.defaultPrevented) return null;
  if (e.key === "Escape") return "close";
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return null;
  if (!canStep || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  if (isTypingTarget(e.target)) return null;
  return e.key === "ArrowUp" ? "prev" : "next";
}

/** The open key a URL's query names, or null. */
export function readOpenParam(search: string, param: string = OPEN_PARAM): string | null {
  const v = new URLSearchParams(search).get(param);
  return v === null || v === "" ? null : v;
}

/**
 * The query string with `param` set to `key` (or removed for null), every
 * other parameter kept in place. Returns "" or "?a=b".
 */
export function withOpenParam(search: string, key: string | null, param: string = OPEN_PARAM): string {
  const q = new URLSearchParams(search);
  if (key === null) q.delete(param);
  else q.set(param, key);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** How long a requested `?open=` key waits for its list to load (v3.20). */
export const OPEN_PENDING_MS = 10_000;

/**
 * Settle a requested open key against the keys loaded so far (v3.20).
 * A key the list does not hold YET stays pending rather than being dropped:
 * a page whose rows arrive after first render (fetched, or behind a filter
 * that resolves on the client) still opens the linked record once they do.
 * Without `keys` there is nothing to check, so the key opens at once.
 */
export function settleOpenKey(
  requested: string | null,
  keys: readonly string[] | undefined,
): { open: string | null; pending: string | null } {
  if (requested === null) return { open: null, pending: null };
  if (!keys || keys.includes(requested)) return { open: requested, pending: null };
  return { open: null, pending: requested };
}
