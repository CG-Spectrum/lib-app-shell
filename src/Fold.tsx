/** @jsxRuntime automatic */
"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { foldCookieName, foldCookieString, initialFoldOpen, parseFoldCookie } from "./fold-logic";
import { isOwnClickTarget } from "./ledger-open-logic";

// `Panel fold` (v3.20): a panel the reader folds down to its head, the same
// shape as the 2027 kit's collapsible panel. A − / + button at the start of
// the head carries aria-expanded; a click anywhere on the head that is not a
// control also toggles. Closed, only the head shows, so the title, status
// and freshness still read. The choice is remembered per page in a cookie
// unless the panel says `foldNoStore`.
//
// ⚖️ NOT `collapsible`. That is a native <details> whose summary IS the head,
// so the head cannot hold controls. A fold keeps the ordinary head with its
// actions and "How it's counted".

interface Fold {
  open: boolean;
  toggle: () => void;
  regionId: string;
}

const FoldContext = createContext<Fold | null>(null);

export function FoldSection({
  id,
  className,
  storeKey,
  defaultOpen,
  noStore,
  open: openProp,
  onOpenChange,
  children,
}: {
  id?: string;
  className: string;
  /** The key the choice is saved under: the panel id, else its title. Undefined: never saved. */
  storeKey?: string;
  defaultOpen: boolean;
  noStore: boolean;
  /** Open or fold the panel from code (v3.20). Followed whenever it changes; wins over the cookie. */
  open?: boolean;
  /** Called with the next state when the reader folds or opens the panel. */
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}) {
  const generated = useId();
  const regionId = `${id ?? `fold${generated.replace(/[^\w-]/g, "")}`}-fold`;
  const [open, setOpen] = useState(openProp ?? defaultOpen);
  const latest = useRef({ open, onOpenChange });
  latest.current = { open, onOpenChange };

  useEffect(() => {
    if (openProp !== undefined) return;
    const saved = parseFoldCookie(document.cookie, foldCookieName(window.location.pathname));
    setOpen(initialFoldOpen(saved, storeKey, defaultOpen, noStore));
    // The cookie is read once; a later `open` from code wins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeKey, defaultOpen, noStore]);

  // Opened or folded from code ("open on Re-solve"): follow the prop.
  useEffect(() => {
    if (openProp !== undefined) setOpen(openProp);
  }, [openProp]);

  const toggle = useCallback(() => {
    const next = !latest.current.open;
    setOpen(next);
    if (!noStore && storeKey) {
      const name = foldCookieName(window.location.pathname);
      const saved = parseFoldCookie(document.cookie, name);
      saved[storeKey] = next;
      document.cookie = foldCookieString(name, saved, window.location.protocol === "https:");
    }
    latest.current.onOpenChange?.(next);
  }, [noStore, storeKey]);

  return (
    <FoldContext.Provider value={{ open, toggle, regionId }}>
      <section id={id} className={className} data-fold={open ? "open" : "closed"}>
        {children}
      </section>
    </FoldContext.Provider>
  );
}

/** The head of a folding panel: the toggle first, then the head as usual. */
export function FoldHead({ className, label, children }: { className: string; label: string; children?: ReactNode }) {
  const fold = useContext(FoldContext);
  if (!fold) return <div className={className}>{children}</div>;
  return (
    <div
      className={`${className} cursor-pointer`}
      data-panel-head=""
      onClick={(e) => {
        if (isOwnClickTarget(e.target)) return;
        fold.toggle();
      }}
    >
      <FoldButton open={fold.open} onToggle={fold.toggle} controls={fold.regionId} label={label} />
      {children}
    </div>
  );
}

/** The − / + button, hook-free so it can be tested without a DOM. */
export function FoldButton({
  open,
  onToggle,
  controls,
  label,
}: {
  open: boolean;
  onToggle: () => void;
  controls: string;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`${open ? "Collapse" : "Expand"} ${label}`.trim()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      data-fold-toggle=""
      className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center self-center border border-border bg-transparent p-0 font-mono text-[13px] font-medium leading-none text-text-2 hover:border-text-3 hover:text-text"
    >
      <span aria-hidden>{open ? "−" : "+"}</span>
    </button>
  );
}

/** Everything under the head. Closed is hidden on screen only; print shows it. */
export function FoldRegion({ children }: { children?: ReactNode }) {
  const fold = useContext(FoldContext);
  if (!fold) return <>{children}</>;
  return (
    <div id={fold.regionId} className="fold-region" data-state={fold.open ? "open" : "closed"}>
      {children}
    </div>
  );
}
