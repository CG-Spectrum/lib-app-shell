/** @jsxRuntime automatic */
"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { useChromeOffset } from "./useChromeOffset";
import { CHROME_VAR } from "./rail-logic";
import {
  DRAWER_WIDTH,
  OPEN_PARAM,
  OPEN_PENDING_MS,
  settleOpenKey,
  drawerKeyAction,
  drawerPosition,
  positionLabel,
  readOpenParam,
  stepKey,
  withOpenParam,
  type DrawerPosition,
  type DrawerSize,
} from "./drawer-logic";

// The record drawer (v3.20; owner rulings 7 and 8 Dec 2026): a full record in
// a sheet from the RIGHT, over the list it was opened from.
//
// ⚖️ ONE PER PAGE, AND THE LIST NEVER REFLOWS. The drawer overlays the page;
// nothing under it moves, so the reader's place in the list survives opening
// and closing. It is not modal: another row can be opened with the drawer
// up, and that row replaces the record in it.
//
// ⚖️ LINKABLE. The open record's key is in the URL (`?open=<key>`), so a
// record can be shared and a page can load with it open.
//
// ⚖️ KEYS. Esc closes (the Close button says so). ↑ / ↓ step to the previous
// or next record in the same list, with "n of N" and ↑ ↓ buttons in the head;
// arrows are ignored while typing in a field; stepping scrolls the opened row
// into view. Focus moves into the drawer on open and back to the row's
// opener on close.
//
// ⚖️ TWO WIDTHS. Narrow (560px) is a column: forms 2-up, blocks stacked, wide
// tables scroll inside it. Wide (`size="wide"`, up to 1180px) is a full
// record: the summary on the left, the work on the right, actions across the
// foot, larger body type, and it stacks below 1100px. In the wide drawer the
// body sits at the ground and each block is a surface (owner ask 8 Dec 2026,
// "tough to glance at").
//
// ⛔ NEVER FROM THE LEFT. The left edge belongs to the filter rail.

export interface UseDrawerOptions {
  /**
   * The keys of the list the drawer opens from, in display order: the order
   * ↑ / ↓ step through and the "n of N" counts. Pass the rows as filtered and
   * sorted on screen. Without it there is no stepping.
   */
  keys?: readonly string[];
  /**
   * The URL parameter the open key is kept in. Default "open". `false` keeps
   * it out of the URL (a drawer inside a drawer-less flow, a test).
   */
  param?: string | false;
  /**
   * The key open on first render, before the URL is read on the client. A
   * server page passes `searchParams.open` here so the record renders open
   * with no flash.
   */
  defaultOpen?: string | null;
  /** Called with the new key (null on close) after every change. */
  onChange?: (key: string | null) => void;
  /**
   * How long a `?open=` key the list does not hold yet waits for `keys` to
   * include it, in ms (v3.20). Default 10000. The key opens as soon as it
   * appears; after this it is let go (the URL is left as it is).
   */
  pendingMs?: number;
}

/** What `useDrawer` returns. Pass it to `<Drawer state>`; read `openKey` to render the record. */
export interface DrawerState {
  /** The open record's key, or null. */
  openKey: string | null;
  isOpen: (key: string) => boolean;
  open: (key: string) => void;
  close: () => void;
  /** Open `key`, or close it if it is the one open (a second click on the same opener). */
  toggle: (key: string) => void;
  /** Step to the previous (-1) or next (+1) record in `keys`. No wrap. */
  step: (dir: 1 | -1) => void;
  /** Where the open record sits in `keys`, or null. */
  position: DrawerPosition | null;
}

export function useDrawer(options: UseDrawerOptions = {}): DrawerState {
  const { keys, param = OPEN_PARAM, defaultOpen = null, onChange, pendingMs = OPEN_PENDING_MS } = options;
  const [openKey, setOpenKey] = useState<string | null>(defaultOpen);
  // A linked key the list has not loaded yet (v3.20): held, then opened
  // when `keys` include it, instead of being dropped on first read.
  const [pending, setPending] = useState<string | null>(null);
  const latest = useRef({ keys, param, onChange });
  latest.current = { keys, param, onChange };

  const set = useCallback((key: string | null) => {
    setPending(null);
    setOpenKey(key);
    const { param: p, onChange: cb } = latest.current;
    if (p && typeof window !== "undefined") {
      const search = withOpenParam(window.location.search, key, p);
      if (search !== window.location.search && !(search === "" && window.location.search === "")) {
        // The History API, not the router: opening a record must not
        // re-render the server page. Next keeps useSearchParams in step.
        window.history.replaceState(null, "", `${window.location.pathname}${search}${window.location.hash}`);
      }
    }
    cb?.(key);
  }, []);

  // Load open from the URL, and follow Back / Forward.
  useEffect(() => {
    if (!param) return;
    const read = () => {
      const settled = settleOpenKey(readOpenParam(window.location.search, param), latest.current.keys);
      setOpenKey(settled.open);
      setPending(settled.pending);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [param]);

  // Open the held key once the list holds it.
  const keySig = keys ? keys.join("\u0000") : null;
  useEffect(() => {
    if (pending === null) return;
    const settled = settleOpenKey(pending, latest.current.keys);
    if (settled.open !== null) {
      setPending(null);
      setOpenKey(settled.open);
      latest.current.onChange?.(settled.open);
    }
  }, [pending, keySig]);

  // ...or let it go.
  useEffect(() => {
    if (pending === null) return;
    const t = window.setTimeout(() => setPending(null), pendingMs);
    return () => window.clearTimeout(t);
  }, [pending, pendingMs]);

  const position = drawerPosition(keys, openKey);
  return useMemo<DrawerState>(
    () => ({
      openKey,
      isOpen: (key) => key === openKey,
      open: (key) => set(key),
      close: () => set(null),
      toggle: (key) => set(key === openKey ? null : key),
      step: (dir) => {
        const next = stepKey(latest.current.keys, openKey, dir);
        if (next !== null) set(next);
      },
      position,
    }),
    // position is derived from openKey and keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openKey, set, position?.index, position?.total],
  );
}

/** The selector for a row's opener, written by Ledger's `drawer` column. */
export function openerSelector(key: string): string {
  return `[data-drawer-opener="${cssEscape(key)}"]`;
}
/** The selector for a row carrying a key, written by Ledger when a drawer is set. */
export function rowSelector(key: string): string {
  return `[data-row-key="${cssEscape(key)}"]`;
}
function cssEscape(s: string): string {
  return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(s) : s.replace(/["\\]/g, "\\$&");
}

export interface DrawerProps {
  /** The hook's state: `const drawer = useDrawer({ keys })`. */
  state: DrawerState;
  /** Mono caps over the title: the record's kind, "Student", "Mentor". */
  eyebrow?: ReactNode;
  /** The record's name. Display face, 22. */
  title?: ReactNode;
  /** `"narrow"` (default, 560px) or `"wide"` (to 1180px, a full record). */
  size?: DrawerSize;
  /**
   * The summary band across the top: who or what this is, key facts, key
   * figures. Sits on --color-surface-2 in both sizes.
   */
  band?: ReactNode;
  /**
   * Wide: the left column (the summary beside the work). Narrow: rendered
   * above the body, so a narrow drawer stacks it.
   */
  summary?: ReactNode;
  /** The work: the record's blocks (`DrawerBlock`), forms, tables. */
  children?: ReactNode;
  /** Actions across the foot: Save, Archive. Pinned to the bottom of the sheet. */
  foot?: ReactNode;
  /** The dialog's name when `title` is not plain text. */
  label?: string;
  className?: string;
}

export function Drawer({
  state,
  eyebrow,
  title,
  size = "narrow",
  band,
  summary,
  children,
  foot,
  label,
  className = "",
}: DrawerProps) {
  useChromeOffset();
  const { openKey, position } = state;
  const isOpen = openKey !== null;
  const titleId = useId();
  const root = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);
  const lastKey = useRef<string | null>(null);
  const canStep = Boolean(position && position.total > 1);

  // Focus in on open, back out on close. Stepping keeps focus in the drawer
  // and brings the newly opened row into view.
  useEffect(() => {
    const prev = lastKey.current;
    lastKey.current = openKey;
    if (openKey !== null && prev === null) {
      const active = document.activeElement;
      returnTo.current = active && !root.current?.contains(active) ? active : null;
      closeRef.current?.focus({ preventScroll: true });
      document.querySelector(rowSelector(openKey))?.scrollIntoView({ block: "nearest" });
    } else if (openKey !== null && prev !== null && prev !== openKey) {
      document.querySelector(rowSelector(openKey))?.scrollIntoView({ block: "nearest" });
    } else if (openKey === null && prev !== null) {
      const opener = document.querySelector<HTMLElement>(openerSelector(prev));
      const back = opener ?? (returnTo.current instanceof HTMLElement ? returnTo.current : null);
      if (back && document.contains(back)) back.focus({ preventScroll: true });
      returnTo.current = null;
    }
  }, [openKey]);

  // Keys, while open.
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const action = drawerKeyAction(e, Boolean(stateRef.current.position && stateRef.current.position.total > 1));
      if (!action) return;
      e.preventDefault();
      if (action === "close") stateRef.current.close();
      else stateRef.current.step(action === "prev" ? -1 : 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const wide = size === "wide";
  return (
    <aside
      ref={root}
      role="dialog"
      aria-modal="false"
      aria-labelledby={label ? undefined : titleId}
      aria-label={label}
      aria-hidden={isOpen ? undefined : true}
      inert={isOpen ? undefined : true}
      data-drawer=""
      data-drawer-size={size}
      data-state={isOpen ? "open" : "closed"}
      className={[
        "fixed bottom-0 right-0 z-40 flex flex-col border-l-2 border-border-strong bg-surface text-text",
        // Visibility flips at once on open (a hidden element cannot take
        // focus, and focus moves in on open) and only after the slide on close.
        isOpen
          ? "transition-transform duration-150 ease-out motion-reduce:transition-none"
          : "transition-[transform,visibility] duration-150 ease-out [transition-delay:0s,150ms] motion-reduce:transition-none",
        isOpen ? "visible translate-x-0" : "invisible translate-x-full",
        className,
      ].join(" ")}
      style={{ top: `var(${CHROME_VAR}, 0px)`, width: DRAWER_WIDTH[size] }}
    >
      <div className="flex items-start gap-3 border-b border-border px-6 py-4" data-drawer-head="">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div className="mb-2 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.14em] text-text-3">
              {eyebrow}
            </div>
          )}
          <h2
            id={titleId}
            className="m-0 font-[family-name:var(--brand-display)] text-[22px] font-semibold normal-case leading-[1.15] tracking-[-0.01em] text-text"
          >
            {isOpen ? title : null}
          </h2>
        </div>
        {isOpen && canStep && position && (
          <span className="inline-flex shrink-0 items-center gap-1" data-drawer-nav="">
            <span className="mr-[6px] whitespace-nowrap font-mono text-[10px] font-medium tracking-[0.1em] text-text-3" aria-live="polite">
              {positionLabel(position)}
            </span>
            <Button
              size="icon-sm"
              aria-label="Previous record"
              aria-keyshortcuts="ArrowUp"
              disabled={position.index <= 0}
              onClick={() => state.step(-1)}
            >
              ↑
            </Button>
            <Button
              size="icon-sm"
              aria-label="Next record"
              aria-keyshortcuts="ArrowDown"
              disabled={position.index >= position.total - 1}
              onClick={() => state.step(1)}
            >
              ↓
            </Button>
          </span>
        )}
        <button
          ref={closeRef}
          type="button"
          onClick={state.close}
          aria-keyshortcuts="Escape"
          data-drawer-close=""
          className="inline-flex h-[26px] shrink-0 items-center gap-[6px] border border-border bg-transparent px-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-text-2 hover:border-border-strong hover:text-text"
        >
          Close
          <kbd className="border border-border-strong px-1 py-[2px] font-mono text-[9px] font-medium normal-case leading-none tracking-[0.06em] text-text-3">
            Esc
          </kbd>
        </button>
      </div>

      <div
        data-drawer-body=""
        className={[
          "min-h-0 flex-1 overflow-auto",
          wide ? "bg-bg px-8 pb-8 pt-4 text-[15px] leading-[1.55]" : "px-6 pb-8 pt-4 text-[length:var(--density-body)]",
        ].join(" ")}
      >
        {isOpen && (
          <>
            {band && (
              <div className="mb-4 min-w-0 bg-surface-2 p-6" data-drawer-band="">
                {band}
              </div>
            )}
            {wide && summary ? (
              <div className="grid min-w-0 items-start gap-4 min-[1100px]:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]">
                <div className="grid min-w-0 gap-4" data-drawer-summary="">
                  {summary}
                </div>
                <div className="grid min-w-0 gap-4" data-drawer-work="">
                  {children}
                </div>
              </div>
            ) : (
              <div className={wide ? "grid min-w-0 gap-4" : "min-w-0"} data-drawer-work="">
                {summary && (
                  <div className="min-w-0" data-drawer-summary="">
                    {summary}
                  </div>
                )}
                {children}
              </div>
            )}
          </>
        )}
      </div>

      {isOpen && foot && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-6 py-3" data-drawer-foot="">
          {foot}
        </div>
      )}
    </aside>
  );
}

export interface DrawerBlockProps {
  /** The block's heading, display face 16 semibold. */
  title?: ReactNode;
  /**
   * Who may see this block: renders "Restricted · People team" above the
   * heading and an inset 3px edge rule. Never color alone: the word and the
   * rule carry it.
   */
  restricted?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * One block of a record in a drawer. In the wide drawer it is a surface on the
 * ground with padding; in the narrow drawer it is a section with air above it.
 */
export function DrawerBlock({ title, restricted, children, className = "" }: DrawerBlockProps) {
  return (
    <section
      data-drawer-block=""
      data-restricted={restricted ? "" : undefined}
      className={[
        "min-w-0 bg-surface p-6",
        restricted ? "shadow-[inset_3px_0_0_var(--color-text-3)]" : "",
        className,
      ].join(" ")}
    >
      {restricted && (
        <div className="mb-3 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-text-3">
          Restricted · {restricted}
        </div>
      )}
      {title && (
        <h3 className="m-0 mb-3 font-[family-name:var(--brand-display)] text-[16px] font-semibold normal-case leading-[1.2] tracking-normal text-text">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

/** Headline figures in a drawer's band or summary, on --color-surface-2. */
export function DrawerFigures({ items }: { items: { value: ReactNode; label: ReactNode }[] }) {
  return (
    <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3" data-drawer-figures="">
      {items.map((f, i) => (
        <div key={i} className="min-w-0 bg-surface-2 px-4 py-3">
          <b className="block font-[family-name:var(--brand-display)] text-[26px] font-medium leading-[1.1] text-text">{f.value}</b>
          <span className="text-[12px] text-text-3">{f.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Fields two-up in a drawer (a narrow column holds two short fields a line). */
export function DrawerFields({ children }: { children?: ReactNode }) {
  return <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2" data-drawer-fields="">{children}</div>;
}
