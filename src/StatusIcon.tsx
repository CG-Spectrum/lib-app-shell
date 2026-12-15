/** @jsxRuntime automatic */
"use client";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { StatusTone } from "./Status";

// StatusIcon (v3.29). A status as a small icon, for a cell or a rail too narrow
// for Status's glyph and word. The estate's ONE set: an app that needs "rolls
// to file" or "below target" as an icon uses the name here, never its own SVG,
// so the same thing looks the same in every app.
//
// 🔴 THE WORD STILL EXISTS, it just moves. Status's rule is glyph AND word,
// colour third, because a distinction carried by hue alone is one a colour-blind
// reader cannot make. An icon keeps that rule by other means:
//   1. SHAPE says what it is. Every name has its own silhouette; no two
//      meanings share a shape and differ by colour.
//   2. FILL says how bad. error is drawn filled, every other tone in outline
//      (Status's "error is the only filled glyph", carried over).
//   3. The WORD is `label`, required: the accessible name, and the head of the
//      hover card. A count rides beside the icon in text, never in colour.
//   4. HUE is the tone's, as reinforcement only.
//
// ⛔ Do not add a name for a meaning that already has one, and do not reuse a
// shape for a second meaning. Add the new name here, with its shape, and say
// what it means in STATUS_ICON_MEANING.

export type StatusIconName =
  | "roll"
  | "availability"
  | "profile"
  | "on-target"
  | "below-target"
  | "closed"
  | "no-data";

/** What each icon means, estate-wide. The README table is generated from the same words. */
export const STATUS_ICON_MEANING: Record<StatusIconName, string> = {
  roll: "Attendance (a roll) not filed for a past lesson",
  availability: "Availability not filed",
  profile: "Profile incomplete",
  "on-target": "On target",
  "below-target": "Below target",
  closed: "Closed or finished",
  "no-data": "Nothing recorded yet",
};

const TONE_TEXT: Record<StatusTone, string> = {
  success: "text-good",
  warning: "text-warn",
  error: "text-bad",
  info: "text-info",
  neutral: "text-text-3",
};

/**
 * The shapes, 16×16, 1.5px strokes. `filled` draws the outer shape solid in
 * the tone and the inner marks knocked out in the surface colour.
 */
function shape(name: StatusIconName, filled: boolean): ReactNode {
  const outer = { fill: filled ? "currentColor" : "none", stroke: "currentColor", strokeWidth: 1.5 };
  const inner = { stroke: filled ? "var(--color-surface)" : "currentColor", strokeWidth: 1.5, fill: "none" };
  const dot = filled ? "var(--color-surface)" : "currentColor";
  switch (name) {
    case "roll": // clipboard with lines
      return (
        <>
          <rect x="3" y="2.5" width="10" height="12" {...outer} />
          <rect x="5.5" y="1" width="5" height="3" fill="currentColor" />
          <path d="M5.5 8h5M5.5 11h3" {...inner} />
        </>
      );
    case "availability": // calendar with an exclamation
      return (
        <>
          <rect x="2" y="3" width="12" height="11" {...outer} />
          <path d="M5 1.5v3M11 1.5v3" stroke="currentColor" strokeWidth={1.5} />
          <path d="M2 6.5h12" {...inner} />
          <path d="M8 8.25v2.5" {...inner} />
          <circle cx="8" cy="12.5" r=".9" fill={dot} />
        </>
      );
    case "profile": // person
      return (
        <>
          <circle cx="8" cy="5" r="3" {...outer} />
          <path d="M2.5 14.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5z" {...outer} />
        </>
      );
    case "on-target": // circle with a tick
      return (
        <>
          <circle cx="8" cy="8" r="6.25" {...outer} />
          <path d="M5 8.25l2 2 4-4.25" {...inner} />
        </>
      );
    case "below-target": // circle with a down arrow
      return (
        <>
          <circle cx="8" cy="8" r="6.25" {...outer} />
          <path d="M8 4.5v6M5.25 8l2.75 2.75L10.75 8" {...inner} />
        </>
      );
    case "closed": // padlock
      return (
        <>
          <rect x="3" y="7" width="10" height="7.5" {...outer} />
          <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" stroke="currentColor" strokeWidth={1.5} fill="none" />
        </>
      );
    case "no-data": // dashed circle
      return <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray="2.5 2" />;
  }
}

export interface StatusIconProps {
  name: StatusIconName;
  tone: StatusTone;
  /**
   * The word, required: the accessible name and the hover card's head
   * ("Overdue · 4 rolls", "On target"). Same rule as Status's children.
   */
  label: string;
  /** A count beside the icon, in text (so it survives greyscale). Numbers above 9 read "9+". */
  count?: number;
  /** More for the hover card, under the label. Omit for a card with the label alone. */
  detail?: ReactNode;
  className?: string;
}

/** "9+" above nine; the rail and the cell are narrow columns. Internal: for tests. */
export function countText(n: number): string {
  return n > 9 ? "9+" : String(n);
}

/** The root's effective zoom (display scale), 1 when none or on the server. Internal: for tests. */
export function rootZoom(): number {
  if (typeof document === "undefined") return 1;
  const z = parseFloat(getComputedStyle(document.documentElement).zoom || "1");
  return Number.isFinite(z) && z > 0 ? z : 1;
}

/**
 * The hover card is drawn position: fixed beside the icon, portalled to
 * <body>, so a scrolling, clipping or transformed parent (a rail, a Ledger
 * cell) can neither cut it off nor move it. It opens on hover
 * AND keyboard focus; the icon is focusable for that reason.
 */
export function StatusIcon({ name, tone, label, count, detail, className = "" }: StatusIconProps) {
  const [tip, setTip] = useState<{ x: number; y: number; flip: boolean } | null>(null);
  const open = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    // 🔴 Display scale (scale.ts) is `zoom` on <html>. The rect is in zoomed
    // pixels and the card's left/top are zoomed again, so the card landed
    // 1.25× off at 125% scale (3.29.2). Divide back to CSS px first.
    const z = rootZoom();
    const right = r.right / z;
    const left = r.left / z;
    const mid = (r.top + r.height / 2) / z;
    // Right of the icon; to its left when there is no room (a cell near the right edge).
    const flip = typeof window !== "undefined" && right + 290 > window.innerWidth / z;
    setTip({ x: flip ? left - 8 : right + 8, y: mid, flip });
  };
  const close = () => setTip(null);
  return (
    <span
      className={`status-icon ${TONE_TEXT[tone]} ${className}`}
      role="img"
      tabIndex={0}
      aria-label={label}
      data-tone={tone}
      onMouseEnter={open}
      onFocus={open}
      onMouseLeave={close}
      onBlur={close}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        {shape(name, tone === "error")}
      </svg>
      {count !== undefined && count > 0 && (
        <span className="status-icon-n" aria-hidden="true">
          {countText(count)}
        </span>
      )}
      {/* 🔴 Portalled to <body> (3.29.1). position: fixed is relative to the
          viewport only when no ancestor has a transform, filter or
          containment; Home's rail slot has one, and the 3.29.0 card drew at
          the bottom of the page instead of beside the icon. The card only
          exists after a hover or focus, so document is always there. */}
      {tip &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            className={`status-tip${tip.flip ? " flip" : ""}`}
            role="tooltip"
            style={{ left: tip.x, top: tip.y }}
          >
            <strong className="status-tip-head">{label}</strong>
            {detail && <span className="status-tip-body">{detail}</span>}
          </span>,
          document.body,
        )}
    </span>
  );
}
