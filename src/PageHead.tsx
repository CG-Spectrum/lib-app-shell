/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { Breadcrumb } from "./Breadcrumb";
import type { BreadcrumbItem } from "./breadcrumb-logic";

// The page head (v3.20): the crumb, the title with its full stop, the notched
// bar, the lede, and a slot on the right for the route tabs. It spans the full
// width above a PageWithRail, so the rail starts under it.
//
// ⚖️ THE TITLE ENDS IN A FULL STOP. "My classes." The 2027 voice writes a page
// title as a statement; a plain-text title without closing punctuation gets
// one added, so forty pages cannot drift into forty spellings.
//
// ⚖️ THE NOTCHED BAR IS THE PAGE'S ONE MARK. 240 × 12 in --color-accent-mark
// with the notch cut from its right end, under the title. Decoration, never a
// status, and aria-hidden.
//
// Server-safe: no hooks, no context, no "use client".

export interface PageHeadProps {
  /** The trail above the title: Breadcrumb items, or a node ("Home / My classes"). */
  crumb?: BreadcrumbItem[] | ReactNode;
  /** The page title. Display face 40. Plain text gets its full stop added. */
  title: ReactNode;
  /** One or two sentences under the title, 72ch, --color-text-2. */
  lede?: ReactNode;
  /**
   * The right-hand slot, aligned to the title's foot: route tabs (a
   * `SubNav inline`), or the page's one primary action.
   */
  aside?: ReactNode;
  /** Draw the notched bar under the title. Default true. */
  bar?: boolean;
  className?: string;
}

/** A title with its full stop: plain text without closing punctuation gets "." added. */
export function titleWithStop(title: ReactNode): ReactNode {
  if (typeof title !== "string") return title;
  const t = title.trimEnd();
  if (t === "" || /[.!?…:;)"'”’]$/.test(t)) return title;
  return `${t}.`;
}

/** The notch cut from the bar's right end, 21px in and 45% down. */
export const NOTCH_CLIP = "polygon(0 0, 100% 0, 100% 55%, calc(100% - 21px) 55%, calc(100% - 21px) 100%, 0 100%)";

export function PageHead({ crumb, title, lede, aside, bar = true, className = "" }: PageHeadProps) {
  return (
    <div className={`mb-6 min-w-0 ${className}`} data-page-head="">
      {crumb !== undefined && crumb !== null && (
        <div className="mb-4 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.14em] text-text-3" data-page-crumb="">
          {Array.isArray(crumb) ? <Breadcrumb items={crumb as BreadcrumbItem[]} /> : crumb}
        </div>
      )}
      <div className="flex min-w-0 flex-wrap items-end gap-6">
        <div className="min-w-0">
          <h1 className="m-0 font-[family-name:var(--brand-display)] text-[40px] font-normal normal-case leading-none tracking-[-0.03em] text-text">
            {titleWithStop(title)}
          </h1>
          {bar && (
            <div
              aria-hidden
              data-notch-bar=""
              className="mt-4 h-3 w-[240px] max-w-full bg-accent-mark"
              style={{ clipPath: NOTCH_CLIP }}
            />
          )}
        </div>
        {aside !== undefined && aside !== null && (
          <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2" data-page-aside="">
            {aside}
          </div>
        )}
      </div>
      {lede !== undefined && lede !== null && (
        <p className="m-0 mt-3 max-w-[72ch] text-text-2" data-page-lede="">
          {lede}
        </p>
      )}
    </div>
  );
}
