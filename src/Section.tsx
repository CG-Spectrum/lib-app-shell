/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { renderFreshness } from "./Panel";
import type { PanelFreshness } from "./freshness-logic";
import { HowCountedRegion, HowCountedToggle } from "./HowCounted";
import { resolveHowCounted, type HowCountedProp } from "./how-counted-logic";
import { HowCountedLink, withHowCounted } from "./Panel";

// A heading over a group of panels (v3.16): "Reddit answers · last 28 days",
// "Is it working? · three layers, fastest first". One heading, an optional
// lede, then the panels, with the freshness and "How it's counted" link for
// the whole group on the right of the head.
//
// ⛔ NOT A SECTION OPENER. The standard keeps stepped blocks, section openers
// and glyph texture out of apps (X.01): no fill, no rule, no number, no block.
// The heading is type and air, and the panels below it stay in their grid.
//
// ⚖️ TWO HEADING SIZES, BOTH FROM THE TYPE TABLE. `label` (the default) is the
// standard's Label, mono 500 · 10 · .14em caps in --color-text-3, which sits
// BELOW a panel head in the hierarchy, so a section of panels does not shout
// over the panels' own titles. `title` is the Panel head (Notch 400 · 22/1 ·
// −.02em), for a page whose sections ARE the main structure (Outcomes,
// Industry, Quality). Pick one per page.
//
// ⚖️ METHODOLOGY GOES BEHIND THE HEAD'S DISCLOSURE, once per section: the
// panels inside need not repeat it. With `howCounted={{ content }}` (v3.17)
// the region opens under the head and the lede, above the panels.
//
// ⚖️ THE HEAD ORDER IS THE PANEL'S (v3.19): title alone on the left; on the
// right the status, the freshness, "+ How it's counted", then the actions.
//
// Spacing is the standard's steps: 24px above a section that follows another,
// 12px between the head and what it groups, 12px under a lede.

export interface SectionProps {
  /** The section heading. Sentence case, no full stop. */
  title: ReactNode;
  /** `label` (default): mono caps eyebrow. `title`: the Panel head size. */
  heading?: "label" | "title";
  /** One or two sentences on what the group answers. Body face, --color-text-2. Not methodology. */
  lede?: ReactNode;
  /** The group's state, first on the right of the head (v3.19): a `<Status>`. */
  status?: ReactNode;
  /** Freshness for the whole group, mono label: "Last 28 days", "Updated 11:30 · HubSpot". */
  /** As Panel: a node, or `{ at, staleAfter, source }` for the stamp and Overdue (v3.20). */
  freshness?: ReactNode | PanelFreshness;
  /**
   * "How it's counted", once for the group. `{ content, label?, defaultOpen? }`
   * (v3.17, the default pattern): a collapsed toggle on the right of the head
   * opening the method under the head and lede. With an `id`, the region is
   * `<id>-how` and `#<id>-how` starts it open. Prints expanded.
   * @deprecated string form (an href) since 3.17.0: pass `{ content }` instead.
   */
  howCounted?: HowCountedProp;
  /** Right-hand controls for the group: a segmented control, a filter reset. */
  actions?: ReactNode;
  children?: ReactNode;
  id?: string;
  className?: string;
}

export function Section({
  title,
  heading = "label",
  lede,
  status,
  freshness,
  howCounted,
  actions,
  children,
  id,
  className = "",
}: SectionProps) {
  const how = resolveHowCounted(howCounted);
  const right = Boolean(status || freshness || how || actions);
  const inner = (
    <>
      <div className="mb-3 flex min-w-0 flex-wrap items-baseline gap-3">
        <h2
          className={
            heading === "title"
              ? "m-0 min-w-0 font-[family-name:var(--brand-display)] text-[22px] font-normal normal-case leading-none tracking-[-0.02em] text-text"
              : "m-0 min-w-0 font-mono text-[10px] font-medium uppercase leading-[1.2] tracking-[0.14em] text-text-3"
          }
        >
          {title}
        </h2>
        {right && (
          <div className="ml-auto flex min-w-0 flex-wrap items-baseline justify-end gap-3">
            {status}
            {freshness && (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">{renderFreshness(freshness)}</span>
            )}
            {how?.kind === "link" && <HowCountedLink href={how.href} />}
            {how?.kind === "content" && <HowCountedToggle label={how.label} />}
            {actions}
          </div>
        )}
      </div>
      {lede && (
        <p className="m-0 mb-3 max-w-[72ch] text-[length:var(--density-body)] text-text-2">{lede}</p>
      )}
      {how?.kind === "content" && <HowCountedRegion className="mb-3">{how.content}</HowCountedRegion>}
      {children}
    </>
  );
  return (
    <section id={id} className={`mt-6 min-w-0 first:mt-0 ${className}`} data-section="">
      {withHowCounted(how, id, inner)}
    </section>
  );
}
