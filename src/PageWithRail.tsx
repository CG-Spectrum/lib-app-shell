/** @jsxRuntime automatic */
"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useChromeOffset } from "./useChromeOffset";
import { CHROME_VAR, RAIL_BREAKPOINT, RAIL_GAP, railMaxHeight } from "./rail-logic";

// The filter rail page layout (v3.20; owner direction 7 Dec 2026): page-level
// filters in a sticky LEFT rail, so they stay in reach while the page scrolls.
// The page head (crumb, title, route tabs) spans the full width above it.
//
// ⚖️ THE LEFT EDGE BELONGS TO THE RAIL, THE RIGHT TO THE DRAWER. A record
// opens in a Drawer from the right, never from the left, so the two never
// cover each other.
//
// ⚖️ STICKY UNDER THE CHROME, MEASURED. The rail pins under the Header plus
// the tab bar (`useChromeOffset`), never a hard-coded 104px. Near the end of
// the page it shrinks and scrolls inside itself, so its head never slides
// under the header and its foot never overhangs the page (`railMaxHeight`).
// Below 1100px it returns to the top of the page and stops being sticky.
//
// ⚖️ ONE RAIL PER PAGE. Filters that narrow a single panel stay in that
// panel's head (`Panel actions`); the rail is for the filters that narrow
// the page.

export interface PageWithRailProps {
  /** The rail's filters: usually `<Filters layout="rail" ... />`. */
  rail: ReactNode;
  /** The page's main column. */
  children?: ReactNode;
  /** The rail head's title, mono caps. Default "Filters". */
  railTitle?: ReactNode;
  /** What the filters currently select, right of the title: "184 students". */
  count?: ReactNode;
  /**
   * Sections under the filters, each on its own rule: a master list that
   * drives the page (a department's mentors, owner ruling 8 Dec 2026), a
   * legend, a saved-view list. Pass an array for several sections.
   */
  railExtra?: ReactNode | ReactNode[];
  /** The rail landmark's name. Default "Filters". */
  railLabel?: string;
  className?: string;
}

export function PageWithRail({
  rail,
  children,
  railTitle = "Filters",
  count,
  railExtra,
  railLabel = "Filters",
  className = "",
}: PageWithRailProps) {
  const chrome = useChromeOffset();
  const block = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const fit = () => {
      const b = block.current;
      const r = aside.current;
      if (!b || !r) return;
      if (window.innerWidth < RAIL_BREAKPOINT) {
        setMaxHeight(undefined);
        return;
      }
      setMaxHeight(
        railMaxHeight({
          railTop: r.getBoundingClientRect().top,
          stickyTop: chrome + RAIL_GAP,
          blockBottom: b.getBoundingClientRect().bottom,
          viewport: window.innerHeight,
        }),
      );
    };
    fit();
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [chrome]);

  const extras = Array.isArray(railExtra) ? railExtra : railExtra ? [railExtra] : [];

  return (
    <div
      ref={block}
      data-page-with-rail=""
      className={`grid min-w-0 items-start gap-6 min-[1100px]:grid-cols-[272px_minmax(0,1fr)] ${className}`}
    >
      <aside
        ref={aside}
        aria-label={railLabel}
        data-rail=""
        className="min-w-0 bg-surface p-4 outline -outline-offset-1 outline-edge min-[1100px]:sticky min-[1100px]:overflow-y-auto min-[1100px]:overscroll-contain"
        style={{ top: `calc(var(${CHROME_VAR}, 0px) + ${RAIL_GAP}px)`, maxHeight }}
      >
        <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-3">
          <span className="font-mono text-[11px] font-medium uppercase leading-none tracking-[0.14em] text-text">
            {railTitle}
          </span>
          {count !== undefined && count !== null && (
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3" data-rail-count="">
              {count}
            </span>
          )}
        </div>
        {rail}
        {extras.map((x, i) => (
          <div key={i} className="mt-6 border-t border-border pt-4" data-rail-section="">
            {x}
          </div>
        ))}
      </aside>
      <div className="flex min-w-0 flex-col gap-[var(--panel-gap)]" data-rail-main="">
        {children}
      </div>
    </div>
  );
}
