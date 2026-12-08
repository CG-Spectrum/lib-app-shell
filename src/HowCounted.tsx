/** @jsxRuntime automatic */
"use client";
import { createContext, useCallback, useContext, useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import { flipOpen, howCountedGlyph, opensFromHash } from "./how-counted-logic";

// The "How it's counted" disclosure (v3.17): a toggle in the panel head and a
// region under the head, sharing one open state.
//
// ⚖️ A CLIENT ISLAND, NOT <details>. The toggle sits IN the head, beside the
// title and the freshness; the region sits UNDER the whole head. A <details>
// shows only its <summary> when closed, so it would have to wrap the head to
// put the summary there, and then the title, freshness and actions would be
// the disclosure's hidden content, or the summary would have to hold them,
// which a summary must not (no interactive content). So the two halves are
// separate elements joined by a context: the panel itself stays a server
// component and only these three small parts hydrate.
//
// ⚖️ HIDDEN BY CSS, NOT THE `hidden` ATTRIBUTE. Print has to show the region,
// and Tailwind v4's preflight sets `[hidden] { display: none !important }` in
// @layer base, where an !important beats any unlayered override. The region
// carries `data-state` instead and components.css hides the closed state on
// screen only.

interface Scope {
  open: boolean;
  toggle: () => void;
  regionId: string;
  toggleId: string;
}

const HowCountedContext = createContext<Scope | null>(null);

export function HowCountedScope({
  regionId: given,
  defaultOpen = false,
  children,
}: {
  /** `<panel id>-how` when the panel has an id; generated otherwise (no deep link). */
  regionId?: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}) {
  const generated = useId();
  const regionId = given ?? `how${generated.replace(/[^\w-]/g, "")}`;
  const [open, setOpen] = useState(defaultOpen);
  const toggle = useCallback(() => setOpen(flipOpen), []);

  // Deep link: `#<panel id>-how` opens the region and brings its panel into
  // view. The browser's own jump found the region while it was still hidden,
  // so the scroll is done here after it opens. Only with a given id: a
  // generated one is not a link anybody can write.
  useEffect(() => {
    if (!given) return;
    const check = () => {
      if (!opensFromHash(window.location.hash, given)) return;
      setOpen(true);
      requestAnimationFrame(() => {
        const region = document.getElementById(given);
        (region?.closest("section") ?? region)?.scrollIntoView({ block: "start" });
      });
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [given]);

  return (
    <HowCountedContext.Provider value={{ open, toggle, regionId, toggleId: `${regionId}-toggle` }}>
      {children}
    </HowCountedContext.Provider>
  );
}

/**
 * The head's toggle, on the right of the head after the status and the
 * freshness (v3.19). "+ How it's counted": the glyph BEFORE the words, a quiet
 * text button in the body face at 13px, text-2 at rest, accent on hover, no
 * underline. Before v3.19 it was an underlined link beside the title, which
 * made the title row read as a sentence with a link in it. Never the filled
 * accent (that is the one green per panel). The "+" / "−" glyph changes shape
 * with the state, so the state is readable without colour.
 */
export function HowCountedToggle({ label }: { label: string }) {
  const scope = useContext(HowCountedContext);
  if (!scope) return null;
  return (
    <HowCountedButton
      label={label}
      open={scope.open}
      onToggle={scope.toggle}
      id={scope.toggleId}
      controls={scope.regionId}
    />
  );
}

/** The toggle's markup, hook-free so it can be tested without a DOM. */
export function HowCountedButton({
  label,
  open,
  onToggle,
  id,
  controls,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  id: string;
  controls: string;
}) {
  return (
    <button
      type="button"
      id={id}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      data-how-counted-toggle=""
      className="m-0 inline-flex cursor-pointer items-baseline gap-[6px] whitespace-nowrap border-0 bg-transparent p-0 font-[family-name:var(--brand-body)] text-[13px] leading-[1.2] text-text-2 hover:text-accent"
    >
      <span aria-hidden="true" className="how-counted-glyph inline-block w-[1ch] text-center font-mono font-medium">
        {howCountedGlyph(open)}
      </span>
      {label}
    </button>
  );
}

/** The region under the head. Prose at 13px in text-2, 72ch, lists allowed. */
export function HowCountedRegion({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const scope = useContext(HowCountedContext);
  if (!scope) return null;
  return (
    <div
      id={scope.regionId}
      role="region"
      aria-labelledby={scope.toggleId}
      data-state={scope.open ? "open" : "closed"}
      className={`how-counted-region ${className}`}
    >
      {children}
    </div>
  );
}
