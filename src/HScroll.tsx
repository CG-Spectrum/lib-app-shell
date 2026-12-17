/** @jsxRuntime automatic */
"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

// A horizontal scroller with a scrollbar mirrored ABOVE it (v3.20; owner ask
// 8 Dec 2026, "wide tables scroll at the top and the bottom") and, since
// v3.34, the bottom bar FLOATING: it sticks to the foot of the window while
// any of the table is on screen, and comes to rest under the table at its end
// (Kelly Robinson, 16 Dec 2026: "make the slide bar scroll down as i move down
// the list"). The table's own bar is hidden so there is never a third.
//
// All bars are kept in step. The mirrors show only while the content
// overflows, and are re-measured whenever the content changes size (rows
// opening, filters, a drawer). aria-hidden: they are extra handles on the same
// scroll position, not extra regions; the table box keeps keyboard scrolling.

export function HScroll({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const b = box.current;
    const bars = [top.current, bottom.current].filter((el): el is HTMLDivElement => el !== null);
    if (!b) return;
    const all = [b, ...bars];
    // Setting scrollLeft fires scroll on the target; the guard stops the echo.
    let syncing = false;
    const from = (src: HTMLDivElement) => () => {
      if (syncing) return;
      syncing = true;
      for (const el of all) if (el !== src && el.scrollLeft !== src.scrollLeft) el.scrollLeft = src.scrollLeft;
      requestAnimationFrame(() => {
        syncing = false;
      });
    };
    const handlers = all.map((el) => [el, from(el)] as const);
    for (const [el, h] of handlers) el.addEventListener("scroll", h, { passive: true });
    const fit = () => {
      setOver(b.scrollWidth > b.clientWidth + 1);
      setWidth(b.scrollWidth);
    };
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(b);
    if (b.firstElementChild) ro?.observe(b.firstElementChild);
    window.addEventListener("resize", fit);
    return () => {
      for (const [el, h] of handlers) el.removeEventListener("scroll", h);
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  const bar = "h-[12px] overflow-x-auto overflow-y-hidden";
  return (
    <div className={`min-w-0 ${className}`} data-hscroll="">
      <div ref={top} aria-hidden data-hscroll-top="" className={`mb-[2px] ${bar} ${over ? "" : "hidden"}`}>
        <div style={{ width, height: 1 }} />
      </div>
      <div
        ref={box}
        className={`min-w-0 overflow-x-auto ${over ? "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : ""}`}
      >
        {children}
      </div>
      <div
        ref={bottom}
        aria-hidden
        data-hscroll-bottom=""
        className={`sticky bottom-0 z-20 bg-surface ${bar} ${over ? "" : "hidden"}`}
      >
        <div style={{ width, height: 1 }} />
      </div>
    </div>
  );
}
