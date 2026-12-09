"use client";
import { useEffect, useState } from "react";
import { CHROME_VAR, chromeOffset } from "./rail-logic";

/**
 * Measure the pinned page chrome (every `[data-shell-chrome]` element: the
 * Header and the sticky SubNav) and write its height to `--shell-chrome-h` on
 * the root, so the rail and the drawer sit under it in CSS with no hard-coded
 * offset. Re-measured on resize and whenever a chrome element changes size.
 * Returns the height in px (0 before the first measure and on the server).
 */
export function useChromeOffset(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    const els = () => Array.from(document.querySelectorAll<HTMLElement>("[data-shell-chrome]"));
    const measure = () => {
      const next = chromeOffset(
        els().map((el) => {
          const r = el.getBoundingClientRect();
          return { bottom: r.bottom, height: r.height, position: getComputedStyle(el).position };
        }),
      );
      document.documentElement.style.setProperty(CHROME_VAR, `${next}px`);
      setH(next);
    };
    measure();
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    for (const el of els()) ro?.observe(el);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, []);
  return h;
}
