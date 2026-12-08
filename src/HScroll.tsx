/** @jsxRuntime automatic */
"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

// A horizontal scroller with a second scrollbar mirrored ABOVE it (v3.20;
// owner ask 8 Dec 2026, "wide tables scroll at the top and the bottom"). The
// two bars are kept in step both ways. The top bar shows only while the
// content overflows, and it is re-measured whenever the content changes size
// (rows opening, filters, a drawer). aria-hidden: it is a second handle on
// the same scroll position, not a second region.

export function HScroll({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const top = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const t = top.current;
    const b = box.current;
    if (!t || !b) return;
    let lock = false;
    const fromTop = () => {
      if (lock) {
        lock = false;
        return;
      }
      lock = true;
      b.scrollLeft = t.scrollLeft;
    };
    const fromBox = () => {
      if (lock) {
        lock = false;
        return;
      }
      lock = true;
      t.scrollLeft = b.scrollLeft;
    };
    const fit = () => {
      setOver(b.scrollWidth > b.clientWidth + 1);
      setWidth(b.scrollWidth);
    };
    t.addEventListener("scroll", fromTop, { passive: true });
    b.addEventListener("scroll", fromBox, { passive: true });
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(b);
    if (b.firstElementChild) ro?.observe(b.firstElementChild);
    window.addEventListener("resize", fit);
    return () => {
      t.removeEventListener("scroll", fromTop);
      b.removeEventListener("scroll", fromBox);
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div className={`min-w-0 ${className}`} data-hscroll="">
      <div
        ref={top}
        aria-hidden
        data-hscroll-top=""
        className={`mb-[2px] h-[12px] overflow-x-auto overflow-y-hidden ${over ? "" : "hidden"}`}
      >
        <div style={{ width, height: 1 }} />
      </div>
      <div ref={box} className="min-w-0 overflow-x-auto">
        {children}
      </div>
    </div>
  );
}
