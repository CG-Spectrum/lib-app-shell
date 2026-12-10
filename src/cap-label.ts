// The capped state of a list (v3.22): "100+ people" in the panel title and
// "First 100 shown" in its freshness. The Console's People, Logins, Sign-in
// log and View log each wrote this under the table in a different sentence.
//
// ⚖️ THE CAP SITS IN THE HEAD, NOT UNDER THE TABLE. A note under row 100 is
// read last, after the reader has assumed the list was whole. The count in
// the title says "+" and the freshness slot says how many are shown.
//
// ⚖️ `more` COMES FROM THE QUERY. Fetch cap + 1 rows and pass
// `more: rows.length > cap`: the page then knows there are more without a
// second count query. When the true total is known, pass `total` instead and
// the title prints it exactly.

export interface CapLabelInput {
  /** Rows on the page (already cut to the cap). */
  shown: number;
  /** The cap the query used. */
  cap: number;
  /** There are more rows than the cap (fetched cap + 1). Ignored with `total`. */
  more?: boolean;
  /** The true count, when known. */
  total?: number;
}

export interface CapLabel {
  /** For the title: "100+", "1,284" or "87". Join your own noun. */
  count: string;
  /** For the panel freshness: "First 100 shown" when capped, else undefined. */
  note: string | undefined;
  capped: boolean;
}

const fmt = (n: number) => n.toLocaleString("en-AU");

export function capLabel({ shown, cap, more = false, total }: CapLabelInput): CapLabel {
  const capped = total !== undefined ? total > shown : more && shown >= cap;
  const count = total !== undefined ? fmt(total) : capped ? `${fmt(cap)}+` : fmt(shown);
  return { count, note: capped ? `First ${fmt(shown)} shown` : undefined, capped };
}
