/** @jsxRuntime automatic */
"use client";
import { createContext, useCallback, useContext, useId, useState } from "react";
import type { ReactNode } from "react";
import { buttonClassName } from "./button-logic";
import { flipOpen, howCountedGlyph } from "./how-counted-logic";

// Show / hide islands (v3.18): a Panel body behind a pressed head toggle
// ("Show archived"), and a Ledger row that opens a detail row in place.
//
// ⚖️ THE SAME SHAPE AS HowCounted.tsx, ON PURPOSE. The parts that use these
// (Panel, Ledger) stay server components; only the toggle, the region and the
// open state they share hydrate. The toggle and the region are separate
// elements joined by a context, because the toggle sits in a head or a cell
// and the region somewhere else entirely.
//
// ⚖️ HIDDEN BY CSS, NOT THE `hidden` ATTRIBUTE, for the reason HowCounted
// gives: print shows the region, and Tailwind v4's preflight makes `[hidden]`
// an !important display:none in @layer base that an override cannot beat.
// The region carries `data-state` and components.css hides the closed state
// on screen only.

interface Scope {
  open: boolean;
  toggle: () => void;
  regionId: string;
}

const DisclosureContext = createContext<Scope | null>(null);

function useScope(given: string | undefined, defaultOpen: boolean): Scope {
  const generated = useId();
  const regionId = given ?? `reveal${generated.replace(/[^\w-]/g, "")}`;
  const [open, setOpen] = useState(defaultOpen);
  const toggle = useCallback(() => setOpen(flipOpen), []);
  return { open, toggle, regionId };
}

/** The open state for one Panel body. Renders no element of its own. */
export function DisclosureScope({
  regionId,
  defaultOpen = false,
  children,
}: {
  regionId?: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}) {
  const scope = useScope(regionId, defaultOpen);
  return <DisclosureContext.Provider value={scope}>{children}</DisclosureContext.Provider>;
}

// ── Panel reveal ────────────────────────────────────────────────────────────

/**
 * The Panel head's toggle: a secondary button in the pressed register when
 * open (accent hairline and tint, the selection register, never the filled
 * primary). The WORD carries the state ("Show archived" / "Hide archived"),
 * so it never rests on the pressed colour.
 */
export function RevealToggle({ label, openLabel }: { label: string; openLabel?: string }) {
  const scope = useContext(DisclosureContext);
  if (!scope) return null;
  return (
    <RevealButton
      label={label}
      openLabel={openLabel}
      open={scope.open}
      onToggle={scope.toggle}
      controls={scope.regionId}
    />
  );
}

/** The reveal toggle's markup, hook-free so it can be tested without a DOM. */
export function RevealButton({
  label,
  openLabel,
  open,
  onToggle,
  controls,
}: {
  label: string;
  openLabel?: string;
  open: boolean;
  onToggle: () => void;
  controls: string;
}) {
  // ⚖️ aria-expanded, NOT aria-pressed. The button shows and hides a region,
  // which is what aria-expanded says; carrying both makes a screen reader
  // announce two states for one press. The pressed LOOK is the visual half.
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      data-reveal-toggle=""
      className={buttonClassName({ variant: "secondary", pressed: open })}
    >
      {open ? (openLabel ?? label) : label}
    </button>
  );
}

/** The Panel body behind the toggle. Closed is hidden on screen only. */
export function RevealRegion({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const scope = useContext(DisclosureContext);
  if (!scope) return null;
  return (
    <div id={scope.regionId} data-state={scope.open ? "open" : "closed"} className={`disclosure-region ${className}`}>
      {children}
    </div>
  );
}

// ── Ledger detail rows ──────────────────────────────────────────────────────

/**
 * One Ledger row and its detail row, as their own `<tbody>` holding the open
 * state. ⚖️ A TABLE MAY HAVE MANY tbody ELEMENTS, and this is what lets a
 * client island own two sibling rows without wrapping a `<tr>` in anything a
 * table cannot hold.
 */
export function LedgerDetailGroup({
  regionId,
  defaultOpen = false,
  children,
}: {
  regionId: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}) {
  const scope = useScope(regionId, defaultOpen);
  return (
    <DisclosureContext.Provider value={scope}>
      <tbody data-ledger-detail-group="" data-state={scope.open ? "open" : "closed"}>
        {children}
      </tbody>
    </DisclosureContext.Provider>
  );
}

/** The row's + / − toggle, in the Ledger's toggle column. */
export function LedgerDetailToggle({ label }: { label: string }) {
  const scope = useContext(DisclosureContext);
  if (!scope) return null;
  return <DetailToggleButton label={label} open={scope.open} onToggle={scope.toggle} controls={scope.regionId} />;
}

/**
 * The detail toggle's markup, hook-free. Mono 11, text-3, accent on hover.
 * The glyph changes SHAPE with the state (+ closed, − open), so the state
 * reads without colour; the sr-only label names the row and does not flip,
 * because aria-expanded already says open or closed.
 */
export function DetailToggleButton({
  label,
  open,
  onToggle,
  controls,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      data-detail-toggle=""
      className="inline-flex h-full w-full cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-mono text-[11px] font-medium text-text-3 hover:text-accent"
    >
      <span aria-hidden className="disclosure-glyph">
        {howCountedGlyph(open)}
      </span>
      <span className="sr-only">{label}</span>
    </button>
  );
}

/** The full-width detail row under its data row. Closed is hidden on screen only. */
export function LedgerDetailRow({
  colSpan,
  beforeGroup = false,
  children,
}: {
  colSpan: number;
  /** The next row is a group heading (v3.19): drop the bottom hairline so its 2px rule stands alone. */
  beforeGroup?: boolean;
  children?: ReactNode;
}) {
  const scope = useContext(DisclosureContext);
  if (!scope) return null;
  return (
    <tr data-ledger-detail="" data-state={scope.open ? "open" : "closed"}>
      <td
        id={scope.regionId}
        colSpan={colSpan}
        style={{ padding: "var(--density-panel-pad)" }}
        className={`${beforeGroup ? "" : "border-b "}border-t border-border bg-surface-2 text-left text-[length:var(--density-body)] text-text-2`}
      >
        {children}
      </td>
    </tr>
  );
}
