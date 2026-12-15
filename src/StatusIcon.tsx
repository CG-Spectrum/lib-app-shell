/** @jsxRuntime automatic */
"use client";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { StatusTone } from "./Status";

// StatusIcon (v3.29; Lucide shapes and the student set v3.31). A status as a small icon, for a cell or a rail too narrow
// for Status's glyph and word. The estate's ONE set: an app that needs "rolls
// to file" or "below target" as an icon uses the name here, never its own SVG,
// so the same thing looks the same in every app.
//
// 🔴 THE WORD STILL EXISTS, it just moves. Status's rule is glyph AND word,
// colour third, because a distinction carried by hue alone is one a colour-blind
// reader cannot make. An icon keeps that rule by other means:
//   1. SHAPE says what it is. Every name has its own silhouette; no two
//      meanings share a shape and differ by colour.
//   2. FILL says how bad. error is a solid square with the shape knocked out,
//      every other tone the outline alone
//      (Status's "error is the only filled glyph", carried over).
//   3. The WORD is `label`, required: the accessible name, and the head of the
//      hover card. A count rides beside the icon in text, never in colour.
//   4. HUE is the tone's, as reinforcement only.
//
// ⛔ Do not add a name for a meaning that already has one, and do not reuse a
// shape for a second meaning. Add the new name here, with its shape, and say
// what it means in STATUS_ICON_MEANING.
//
// 🎨 THE SHAPES ARE LUCIDE'S (ISC licence), inlined so no app takes an icon
// dependency, drawn the Lucide way: 24-unit grid, 2px round strokes (v3.31).
// Academic Ops drew its student flags from Lucide first (FlagBadges, Khirra,
// 10 Nov 2026); u18, lss, rpl, consent and returning here are those exact
// paths, so a flag looks the same in Academic Ops and in Home. A new name
// takes a Lucide icon too, never a hand-drawn one.

export type StatusIconName =
  | "roll"
  | "availability"
  | "profile"
  | "on-target"
  | "below-target"
  | "closed"
  | "no-data"
  | "academic"
  | "withdrawal"
  | "past-due"
  | "absence"
  | "extension"
  | "last-opened"
  | "risk"
  | "register"
  | "grade"
  | "u18"
  | "lss"
  | "rpl"
  | "consent"
  | "returning";

/** What each icon means, estate-wide. The README table is generated from the same words. */
export const STATUS_ICON_MEANING: Record<StatusIconName, string> = {
  roll: "Attendance (a roll) not filed for a past lesson",
  availability: "Availability not filed",
  profile: "Profile incomplete",
  "on-target": "On target or on track",
  "below-target": "Below target",
  closed: "Closed or finished",
  "no-data": "Nothing recorded yet, or not read",
  academic: "Academic risk level (from marks)",
  withdrawal: "Withdrawal risk level (from attendance)",
  "past-due": "Assessments past due or deadlines missed",
  absence: "Absences from class",
  extension: "On extension, or an extension pending",
  "last-opened": "When the student last opened a class (Cypher)",
  risk: "A derived risk level",
  register: "Recorded on the At-Risk Register",
  grade: "Grade alert, from the lowest running grade",
  u18: "Under 18",
  lss: "Learning support",
  rpl: "RPL (recognition of prior learning)",
  consent: "Parental consent",
  returning: "Returning student",
};

const TONE_TEXT: Record<StatusTone, string> = {
  success: "text-good",
  warning: "text-warn",
  error: "text-bad",
  info: "text-info",
  neutral: "text-text-3",
};

type IconNode = [tag: "path" | "circle" | "rect" | "line", attrs: Record<string, string>][];

const NODES: Record<StatusIconName, IconNode> = {
  "roll": [["rect",{"width":"8","height":"4","x":"8","y":"2","rx":"1","ry":"1"}],["path",{"d":"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"}],["path",{"d":"M12 11h4"}],["path",{"d":"M12 16h4"}],["path",{"d":"M8 11h.01"}],["path",{"d":"M8 16h.01"}]], // lucide clipboard-list
  "availability": [["path",{"d":"M8 2v4"}],["path",{"d":"M16 2v4"}],["rect",{"width":"18","height":"18","x":"3","y":"4","rx":"2"}],["path",{"d":"M3 10h18"}],["path",{"d":"m14 14-4 4"}],["path",{"d":"m10 14 4 4"}]], // lucide calendar-x
  "profile": [["path",{"d":"M11.5 15H7a4 4 0 0 0-4 4v2"}],["path",{"d":"M21.378 16.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"}],["circle",{"cx":"10","cy":"7","r":"4"}]], // lucide user-pen
  "on-target": [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"m9 12 2 2 4-4"}]], // lucide circle-check
  "below-target": [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 8v8"}],["path",{"d":"m8 12 4 4 4-4"}]], // lucide circle-arrow-down
  "closed": [["rect",{"width":"18","height":"11","x":"3","y":"11","rx":"2","ry":"2"}],["path",{"d":"M7 11V7a5 5 0 0 1 10 0v4"}]], // lucide lock
  "no-data": [["path",{"d":"M10.1 2.182a10 10 0 0 1 3.8 0"}],["path",{"d":"M13.9 21.818a10 10 0 0 1-3.8 0"}],["path",{"d":"M17.609 3.721a10 10 0 0 1 2.69 2.7"}],["path",{"d":"M2.182 13.9a10 10 0 0 1 0-3.8"}],["path",{"d":"M20.279 17.609a10 10 0 0 1-2.7 2.69"}],["path",{"d":"M21.818 10.1a10 10 0 0 1 0 3.8"}],["path",{"d":"M3.721 6.391a10 10 0 0 1 2.7-2.69"}],["path",{"d":"M6.391 20.279a10 10 0 0 1-2.69-2.7"}]], // lucide circle-dashed
  "academic": [["path",{"d":"M12 7v14"}],["path",{"d":"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"}]], // lucide book-open
  "withdrawal": [["path",{"d":"M11 20H2"}],["path",{"d":"M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"}],["path",{"d":"M11 4H8a2 2 0 0 0-2 2v14"}],["path",{"d":"M14 12h.01"}],["path",{"d":"M22 20h-3"}]], // lucide door-open
  "past-due": [["path",{"d":"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"}],["path",{"d":"M12 9v4"}],["path",{"d":"M12 17h.01"}]], // lucide file-warning
  "absence": [["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["line",{"x1":"17","x2":"22","y1":"8","y2":"13"}],["line",{"x1":"22","x2":"17","y1":"8","y2":"13"}]], // lucide user-x
  "extension": [["path",{"d":"M12 6v6l3.644 1.822"}],["path",{"d":"M16 19h6"}],["path",{"d":"M19 16v6"}],["path",{"d":"M21.92 13.267a10 10 0 1 0-8.653 8.653"}]], // lucide clock-plus
  "last-opened": [["rect",{"width":"20","height":"14","x":"2","y":"3","rx":"2"}],["line",{"x1":"8","x2":"16","y1":"21","y2":"21"}],["line",{"x1":"12","x2":"12","y1":"17","y2":"21"}]], // lucide monitor
  "risk": [["path",{"d":"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"}],["path",{"d":"M12 9v4"}],["path",{"d":"M12 17h.01"}]], // lucide triangle-alert
  "register": [["path",{"d":"M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"}],["line",{"x1":"4","x2":"4","y1":"22","y2":"15"}]], // lucide flag
  "grade": [["line",{"x1":"18","x2":"18","y1":"20","y2":"10"}],["line",{"x1":"12","x2":"12","y1":"20","y2":"4"}],["line",{"x1":"6","x2":"6","y1":"20","y2":"14"}]], // lucide chart-no-axes-column
  "u18": [["path",{"d":"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"}],["path",{"d":"M12 8v4"}],["path",{"d":"M12 16h.01"}]], // lucide shield-alert
  "lss": [["path",{"d":"M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16"}],["path",{"d":"m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"}],["path",{"d":"m2 15 6 6"}],["path",{"d":"M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.73 2.73 0 0 0 16 4a2.78 2.78 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z"}]], // lucide hand-heart
  "rpl": [["path",{"d":"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"}],["circle",{"cx":"12","cy":"8","r":"6"}]], // lucide award
  "returning": [["path",{"d":"M9 14 4 9l5-5"}],["path",{"d":"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"}]], // lucide undo-2
  "consent": [["path",{"d":"M20 19.5v.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8.5L18 5.5"}],["path",{"d":"M8 18h1"}],["path",{"d":"M18.42 9.61a2.1 2.1 0 1 1 2.97 2.97L16.95 17 13 18l.99-3.95 4.43-4.44Z"}]], // lucide file-signature
};

/** The shape, Lucide's nodes as SVG children. */
function shape(name: StatusIconName): ReactNode {
  return NODES[name].map(([Tag, attrs], i) => <Tag key={i} {...attrs} />);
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
      {/* 🔴 error is the only FILLED tone (Status's rule, carried over): a
          solid square in the tone with the shape knocked out, so severity
          survives greyscale. Every other tone is the outline alone. */}
      <span className={`status-icon-glyph${tone === "error" ? " filled" : ""}`}>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          {shape(name)}
        </svg>
      </span>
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
