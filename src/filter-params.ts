// Reading a FilterForm's values back out of the address (v3.23).
//
// The form posts with GET, so every filter lands in the query string and a
// filtered view can be bookmarked, shared and opened in a new tab. These
// helpers turn the query back into the values the page queries with and the
// `selected` it hands the form, so the two cannot drift.
//
// ⚖️ ONE SHAPE IN. Next's page `searchParams` (a record whose values are a
// string, a string array or undefined) and a URLSearchParams both work.
//
// ⚖️ EMPTY IS ABSENT. A single-choice row's "All" posts `key=` (a radio must
// carry a value), and a cleared search posts `q=`. Both read as nothing.
//
// 🔴 VALUES ARE IDS. An option's value is what lands in the address and in
// server logs, so it is a key or an id (`pay_data_approver`, `grp_0142`),
// never a person's name or email. A free-text search row is the one place a
// name can enter the address: keep it to fields where that is acceptable.

import { isIsoDate, type DateRange } from "./filters-logic";

export type FilterParamSource =
  | URLSearchParams
  | Record<string, string | string[] | undefined>
  | null
  | undefined;

function raw(source: FilterParamSource, key: string): string[] {
  if (!source) return [];
  if (source instanceof URLSearchParams) return source.getAll(key);
  const v = source[key];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
}

/** Every non-empty value of `key`, trimmed and de-duplicated, in order. */
export function paramList(source: FilterParamSource, key: string, allowed?: readonly string[]): string[] {
  const out: string[] = [];
  for (const v of raw(source, key)) {
    const t = v.trim();
    if (t === "" || out.includes(t)) continue;
    if (allowed && !allowed.includes(t)) continue;
    out.push(t);
  }
  return out;
}

/** The first non-empty value of `key`, trimmed, or "" when absent. */
export function paramText(source: FilterParamSource, key: string): string {
  return paramList(source, key)[0] ?? "";
}

/** A toggle row: on when `key` is present with any value other than "0" or "". */
export function paramOn(source: FilterParamSource, key: string): boolean {
  const v = paramText(source, key);
  return v !== "" && v !== "0";
}

/** The query names a dates row posts: `${key}_from` and `${key}_to`. */
export function dateParamNames(key: string): { from: string; to: string } {
  return { from: `${key}_from`, to: `${key}_to` };
}

/**
 * A dates row. Each end is kept only if it is an ISO day; when both are given
 * and reversed they are swapped, so a typo never empties the list. Null when
 * neither end is set.
 */
export function paramDates(source: FilterParamSource, key: string): Partial<DateRange> | null {
  const names = dateParamNames(key);
  let from = paramText(source, names.from);
  let to = paramText(source, names.to);
  if (!isIsoDate(from)) from = "";
  if (!isIsoDate(to)) to = "";
  if (from && to && from > to) [from, to] = [to, from];
  if (!from && !to) return null;
  return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
}
