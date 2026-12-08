// Freshness with a stale limit (v3.20), separated from the markup so the rule
// is testable. See `Panel freshness`.
//
// ⚖️ A STAMP SAYS WHEN; A LIMIT SAYS WHETHER THAT IS A PROBLEM. "Updated
// 11:30" on a feed that runs hourly and on one that runs weekly reads the
// same, and the one that stopped three days ago looks no different from the
// one that ran this morning. With `staleAfter` the head says Overdue, in a
// word, the moment the data is older than its own schedule allows.

import { isValidElement } from "react";

/** `Panel freshness={{ at, staleAfter }}` (v3.20). */
export interface PanelFreshness {
  /** When the data was last updated: an ISO string, epoch ms or a Date. */
  at: string | number | Date;
  /**
   * How old the data may get before it is overdue: ms as a number, or a
   * duration string, "90m", "26h", "8d". Give the feed's schedule plus a
   * margin: an hourly sync is "2h", a nightly one "26h".
   */
  staleAfter: number | `${number}${"m" | "h" | "d"}`;
  /** The source, named: "HubSpot". Rendered "Updated 7 Dec 11:30 · HubSpot". */
  source?: string;
  /** IANA time zone for the stamp. Default "Australia/Melbourne", CGSI's operating zone. */
  timeZone?: string;
  /** "Now" for the comparison. Defaults to the render time; pass it in tests. */
  now?: string | number | Date;
}

const UNIT_MS = { m: 60_000, h: 3_600_000, d: 86_400_000 } as const;

/** A `staleAfter` value in ms. NaN for anything unreadable (which then never reads as stale). */
export function durationMs(v: PanelFreshness["staleAfter"]): number {
  if (typeof v === "number") return v;
  const m = /^(\d+(?:\.\d+)?)(m|h|d)$/.exec(String(v).trim());
  return m ? Number(m[1]) * UNIT_MS[m[2] as keyof typeof UNIT_MS] : Number.NaN;
}

function toMs(v: string | number | Date): number {
  return v instanceof Date ? v.getTime() : typeof v === "number" ? v : Date.parse(v);
}

/** Is the data older than its limit? An unreadable stamp or limit is never stale (it is not evidence). */
export function isStale(f: Pick<PanelFreshness, "at" | "staleAfter" | "now">, nowDefault: number = Date.now()): boolean {
  const at = toMs(f.at);
  const limit = durationMs(f.staleAfter);
  const now = f.now === undefined ? nowDefault : toMs(f.now);
  if (!Number.isFinite(at) || !Number.isFinite(limit) || !Number.isFinite(now)) return false;
  return now - at > limit;
}

/**
 * The stamp: "Updated 11:30" today, "Updated 7 Dec 11:30" on another day,
 * with " · Source" when a source is named. 24-hour time, day before month.
 */
export function freshnessText(f: PanelFreshness, nowDefault: number = Date.now()): string {
  const at = toMs(f.at);
  const tail = f.source ? ` · ${f.source}` : "";
  if (!Number.isFinite(at)) return `Updated unknown${tail}`;
  const timeZone = f.timeZone ?? "Australia/Melbourne";
  const now = f.now === undefined ? nowDefault : toMs(f.now);
  const day = (ms: number) =>
    new Intl.DateTimeFormat("en-AU", { timeZone, day: "numeric", month: "short", year: "numeric" }).format(ms);
  const time = new Intl.DateTimeFormat("en-AU", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  const sameDay = Number.isFinite(now) && day(now) === day(at);
  const date = new Intl.DateTimeFormat("en-AU", { timeZone, day: "numeric", month: "short" }).format(at).replace(".", "");
  return `Updated ${sameDay ? "" : `${date} `}${time}${tail}`;
}

/** Is a `freshness` prop the object form rather than a node? */
export function isFreshnessObject(v: unknown): v is PanelFreshness {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    !isValidElement(v) &&
    "at" in (v as object) &&
    "staleAfter" in (v as object)
  );
}
