// Filter rail and page chrome behavior (v3.20), separated from the markup so
// the rules are testable without a DOM.
//
// ⚖️ THE STICKY OFFSET IS MEASURED, NOT HARD-CODED. The rail sits under the
// Header PLUS the tab bar, and either can change height (density, a wrapped
// header row, an app with no tab bar). Every element the shell pins to the top
// carries `data-shell-chrome`; the offset is the lowest bottom edge among them.

/** The rail's width in px. One value estate-wide, so rails align across apps. */
export const RAIL_WIDTH = 272;
/** Below this viewport width the rail returns to the top of the page. */
export const RAIL_BREAKPOINT = 1100;
/** Air between the chrome and the rail's top edge, px (the 16px spacing step). */
export const RAIL_GAP = 16;
/** The rail never shrinks below this, px: a head and two rows stay usable. */
export const RAIL_MIN_HEIGHT = 160;
/** A rail option row with more options than this shows the first RAIL_MORE_SHOW. */
export const RAIL_MORE_AFTER = 8;
/** How many options a long rail row shows before "+ n more". */
export const RAIL_MORE_SHOW = 6;

/** The CSS custom property the measured chrome height is written to. */
export const CHROME_VAR = "--shell-chrome-h";

export interface ChromeBox {
  /** Bounding-box bottom, px from the viewport top. */
  bottom: number;
  /** Computed `position`. Only pinned elements count. */
  position: string;
  /** Hidden elements (display none) report a zero-height box and count for nothing. */
  height: number;
}

/**
 * The height the page chrome occupies at the top of the viewport: the lowest
 * bottom edge of every pinned (sticky or fixed) chrome element. 0 when there
 * is none, so an app without the shell's Header still gets a sane offset.
 */
export function chromeOffset(boxes: readonly ChromeBox[]): number {
  let max = 0;
  for (const b of boxes) {
    if (b.height <= 0) continue;
    if (b.position !== "sticky" && b.position !== "fixed") continue;
    if (b.bottom > max) max = b.bottom;
  }
  return Math.max(0, Math.round(max));
}

export interface RailFit {
  /** The rail's own top edge now, px from the viewport top. */
  railTop: number;
  /** The rail's sticky top (chrome + gap), px. */
  stickyTop: number;
  /** The bottom edge of the rail's page block (rail + main), px. */
  blockBottom: number;
  /** Viewport height, px. */
  viewport: number;
}

/**
 * The rail's max height, px. Normally the viewport under the sticky top, less
 * the gap. Near the end of the page the block's bottom edge rises into view
 * and the rail would overhang it, so it shrinks to the space left and scrolls
 * inside itself: the rail head stays where it was (never slides under the
 * header) and its foot stays on the page. Never below RAIL_MIN_HEIGHT.
 */
export function railMaxHeight({ railTop, stickyTop, blockBottom, viewport }: RailFit): number {
  const top = Math.max(railTop, stickyTop);
  const full = viewport - stickyTop - RAIL_GAP;
  const left = blockBottom - top;
  return Math.max(RAIL_MIN_HEIGHT, Math.floor(Math.min(full, left)));
}

// ── Rail option rows ─────────────────────────────────────────────────────────

/**
 * Selection for "nothing on" in a rail `multi` row. The filters part's usual
 * model reads `[]` as "no narrowing" (every option on), so turning every
 * option off needs a value of its own. An app filtering with
 * `selected.length === 0 || selected.includes(x)` reads it as "match nothing"
 * with no change, which is what the reader asked for.
 */
export const NONE = "__none__";

/** Is this option lit in a rail multi row? `[]` lights every option. */
export function railOptionOn(selected: readonly string[], value: string): boolean {
  if (selected.includes(NONE)) return false;
  return selected.length === 0 || selected.includes(value);
}

/**
 * Does the rail's All chip light? Only while EVERY enabled option is on (owner
 * ask 8 Dec 2026, the live funnel rule): one option off and All goes dark, so
 * the chip never claims more than is selected.
 */
export function railAllOn(selected: readonly string[], values: readonly string[]): boolean {
  if (selected.includes(NONE)) return false;
  if (selected.length === 0) return true;
  return values.every((v) => selected.includes(v));
}

/**
 * The next selection after a click in a rail multi row.
 * - All, while every option is on: turns every option off (`[NONE]`).
 * - All, otherwise: turns every option on (`[]`).
 * - An option: toggles it. Every option on collapses back to `[]`, and the
 *   last option off becomes `[NONE]`, so there is one spelling for each state.
 */
export function nextRailSelection(selected: readonly string[], clicked: string | "all", values: readonly string[]): string[] {
  if (clicked === "all") return railAllOn(selected, values) ? [NONE] : [];
  const on = values.filter((v) => railOptionOn(selected, v));
  const next = on.includes(clicked) ? on.filter((v) => v !== clicked) : [...on, clicked];
  if (next.length === 0) return [NONE];
  if (values.every((v) => next.includes(v))) return [];
  // Declared order, so the summary line reads the same however it was built.
  return values.filter((v) => next.includes(v));
}

/**
 * Split a long rail row: over RAIL_MORE_AFTER options, the first
 * RAIL_MORE_SHOW show and the rest sit behind "+ n more". A row of eight or
 * fewer shows everything (a "+ 1 more" that hides one chip saves nothing).
 */
export function railMoreSplit<T>(options: readonly T[]): { shown: T[]; more: T[] } {
  if (options.length <= RAIL_MORE_AFTER) return { shown: [...options], more: [] };
  return { shown: options.slice(0, RAIL_MORE_SHOW), more: options.slice(RAIL_MORE_SHOW) };
}

// ── External links ──────────────────────────────────────────────────────────

/** The destinations the estate links out to, and the two-letter mark each takes. */
export const EXTERNAL_MARKS: Record<string, string> = {
  slack: "Sl",
  hubspot: "Hs",
  drive: "Dr",
  docs: "Dc",
  sheets: "Sh",
  meet: "Mt",
  calendar: "Ca",
  zoom: "Zm",
  cypher: "Cy",
  box: "Bx",
  github: "Gh",
  linkedin: "in",
  artstation: "AS",
  imdb: "IM",
  youtube: "Yt",
  vimeo: "Vm",
  web: "W",
};

const HOSTS: [RegExp, string][] = [
  [/(^|\.)slack\.com$/, "slack"],
  [/(^|\.)hubspot\.com$/, "hubspot"],
  [/^meet\.google\.com$/, "meet"],
  [/^calendar\.google\.com$/, "calendar"],
  [/^docs\.google\.com$/, "docs"],
  [/^(drive|sheets)\.google\.com$/, "drive"],
  [/(^|\.)zoom\.us$/, "zoom"],
  [/(^|\.)box\.com$/, "box"],
  [/(^|\.)github\.com$/, "github"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)artstation\.com$/, "artstation"],
  [/(^|\.)imdb\.com$/, "imdb"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)vimeo\.com$/, "vimeo"],
];

/** The destination key for an href, from its host. "web" for anything else; null for a relative link. */
export function externalKind(href: string): string | null {
  let host: string;
  try {
    host = new URL(href).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [re, kind] of HOSTS) if (re.test(host)) return kind;
  return "web";
}
