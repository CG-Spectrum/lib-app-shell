import type { ReactNode } from "react";

// "How it's counted" (v3.17): the methodology for one panel, behind a
// collapsed disclosure in the panel head. Pure parts only, so they test
// without a DOM; the toggle itself is the client island in HowCounted.tsx.

/**
 * The content form of `howCounted`, the default pattern from v3.17.
 *
 * ⚖️ AN OBJECT, NOT A BARE ReactNode. A string is a ReactNode, and a string
 * `howCounted` has meant an href since v3.0, so `string | ReactNode` could not
 * tell "#how-counted" (a link) from "Leads are counted once…" (prose). The
 * object makes the intent explicit and leaves room for the options below.
 */
export interface HowCounted {
  /** The methodology: prose, paragraphs and lists. Body face, never mono. */
  content: ReactNode;
  /** The toggle's word. Default "How it's counted". */
  label?: string;
  /** Start open. A URL hash naming the region (`#<panel id>-how`) also opens it. */
  defaultOpen?: boolean;
}

/**
 * `string` is the anchor form: an href to a methodology panel elsewhere on the
 * page. @deprecated since 3.17.0: pass `{ content }` so the methodology opens
 * in place, under the panel head.
 */
export type HowCountedProp = string | HowCounted;

export const HOW_COUNTED_LABEL = "How it's counted";

export type ResolvedHowCounted =
  | { kind: "link"; href: string }
  | { kind: "content"; content: ReactNode; label: string; defaultOpen: boolean };

/** Which form a `howCounted` prop is. An empty string is no link, as before. */
export function resolveHowCounted(prop: HowCountedProp | undefined | null): ResolvedHowCounted | null {
  if (!prop) return null;
  if (typeof prop === "string") return { kind: "link", href: prop };
  return {
    kind: "content",
    content: prop.content,
    label: prop.label ?? HOW_COUNTED_LABEL,
    defaultOpen: Boolean(prop.defaultOpen),
  };
}

/** The region's id for a panel id: `leads` → `leads-how`. No panel id, no stable id. */
export function howCountedRegionId(panelId: string | undefined): string | undefined {
  return panelId ? `${panelId}-how` : undefined;
}

/** Does this URL hash (`location.hash`, with or without `#`) name the region? */
export function opensFromHash(hash: string | undefined | null, regionId: string | undefined): boolean {
  if (!hash || !regionId) return false;
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  let name = raw;
  try {
    name = decodeURIComponent(raw);
  } catch {
    /* a malformed escape is compared as written */
  }
  return name === regionId;
}

/**
 * The state marker, as a word-free glyph that changes shape with the state, so
 * the state reads without colour: "+" closed, "−" (minus) open. Screen readers
 * get the state from `aria-expanded`; the glyph is aria-hidden.
 */
export function howCountedGlyph(open: boolean): string {
  return open ? "−" : "+";
}

/** The toggle's state step: one press flips it. */
export function flipOpen(open: boolean): boolean {
  return !open;
}
