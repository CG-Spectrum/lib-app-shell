/** @jsxRuntime automatic */
import type { ReactNode } from "react";
import { HowCountedRegion, HowCountedScope, HowCountedToggle } from "./HowCounted";
import { DisclosureScope, RevealRegion, RevealToggle } from "./Disclosure";
import { howCountedRegionId, resolveHowCounted, type HowCountedProp, type ResolvedHowCounted } from "./how-counted-logic";

// The container every data surface sits in. Surface tone, square corners, no
// shadow, and — since v3.0.0 — no outer border: it is separated by AIR on a
// near-black field, not by a hairline.
//
// ⚖️ SPACE, NOT TONE. The gapless hairline grid stood until 22 Oct 2026 and
// this reverses it. It came from a design canvas with a card floating in a
// near-black field: sampled, that pair was #141919 on #0d1110, a separation
// of 1.071:1, against our own 1.088:1. The thing that read better had LESS
// tonal separation than what we had, so the colours were never what was doing
// the work — the margin was. Shifting the tokens without the air was mocked
// and changes almost nothing.
//
// 🔴 NEVER A CARD INSIDE A CARD, still. The panel takes no margin and no
// spacing prop: the parent grid owns the arrangement through --panel-gap, so
// there is still exactly one value and it still cannot drift per app. That
// was the real argument for the gapless grid and it survives intact.
//
// ⚖️ FRESHNESS BELONGS IN THE HEAD, NOT ON EVERY TILE. One "Updated 11:30 ·
// HubSpot" per panel, right-aligned in the head. Repeating it on each KPI
// inside the panel is how a dashboard ends up with eight timestamps saying the
// same thing, and it makes the one that IS stale impossible to spot.
//
// ⚖️ METHODOLOGY GOES BEHIND THE HEAD'S DISCLOSURE. Not paragraphs in the
// panel body, and (from v3.17) not a wall of method panels at the foot of the
// page either. `howCounted={{ content }}` puts a collapsed "How it's counted"
// toggle in the head that opens this panel's method under the head; the body
// is for the numbers. The string form, an href to a foot-of-page panel, still
// renders exactly as before and is deprecated.

export interface PanelProps {
  /** Panel title. Stack Sans Notch 22, sentence case, no full stop. */
  title?: ReactNode;
  /**
   * Freshness, in the head, mono caps: "Updated 11:30 · HubSpot".
   * Name the source. "Updated 11:30" alone cannot be checked by anybody.
   */
  freshness?: ReactNode;
  /**
   * "How it's counted", in the head. Methodology never sits in the body.
   *
   * `{ content, label?, defaultOpen? }` (v3.17, the default pattern): a
   * collapsed toggle in the head that opens the method in a region directly
   * under the head. With an `id` on the panel the region is `<id>-how`, and a
   * URL hash of `#<id>-how` starts it open. Prints expanded.
   *
   * A string is an href for a link to a method panel elsewhere on the page.
   * @deprecated string form since 3.17.0: pass `{ content }` instead.
   */
  howCounted?: HowCountedProp;
  /** Right-hand controls in the head: a segmented control, a filter reset. */
  actions?: ReactNode;
  children?: ReactNode;
  /** Drop the body padding — for a panel whose whole body is a ledger. */
  flush?: boolean;
  /**
   * A panel the reader can fold (v3.14): the head becomes a native disclosure
   * reading "Show" / "Hide", with `count` after the title when given. Server
   * renderable, no client state. `true` starts closed.
   *
   * ⚠️ The head is the disclosure's summary, which must not hold other
   * controls, so `actions` and the "How it's counted" link move to the top of
   * the body on a collapsible panel.
   */
  collapsible?: boolean | { defaultOpen?: boolean; count?: number };
  /**
   * Controlled open state for a collapsible panel (v3.16), so an app can
   * remember it (a cookie, the URL). Setting `open` makes the panel
   * collapsible. The head no longer toggles the disclosure itself: a click or
   * Enter calls `onOpenChange` with the next state and the panel shows
   * whatever `open` says. Omit both for the uncontrolled native disclosure,
   * which is unchanged. Needs a client component at the call site, because
   * `onOpenChange` is a function.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * A body the reader shows on demand (v3.18): "Show archived". A secondary
   * button at the right of the head, after the freshness and the actions,
   * opens and closes the body; open, it takes the pressed register and
   * `openLabel` ("Hide archived"), so the state is in the word as well as the
   * look. Collapsed by default; `aria-expanded` and `aria-controls` on the
   * button; the body is `<id>-body` when the panel has an id. Prints expanded.
   *
   * ⚖️ NOT `collapsible`. That folds the WHOLE panel behind its head (a native
   * disclosure whose summary is the head, so it cannot hold controls). This
   * keeps an ordinary head with its actions and "How it's counted", and hides
   * only the body. Ignored on a collapsible panel.
   *
   * Server-renderable: the panel stays a server component; only the toggle
   * and the body's wrapper are a small client island (src/Disclosure.tsx).
   */
  reveal?: PanelReveal;
  className?: string;
  id?: string;
}

/** `Panel reveal` (v3.18): the head toggle that shows and hides the body. */
export interface PanelReveal {
  /** The toggle's word while closed: "Show archived". */
  label: string;
  /** The word while open: "Hide archived". Default: `label`. */
  openLabel?: string;
  /** Start open. */
  defaultOpen?: boolean;
}

export function Panel({
  title,
  freshness,
  howCounted,
  actions,
  children,
  flush = false,
  collapsible,
  open,
  onOpenChange,
  reveal,
  className = "",
  id,
}: PanelProps) {
  const how = resolveHowCounted(howCounted);
  if (collapsible || open !== undefined) {
    const opts = collapsible === true || !collapsible ? {} : collapsible;
    const controlled = open !== undefined;
    return (
      <section id={id} className={`min-w-0 bg-surface ${className}`}>
        <details open={controlled ? open : opts.defaultOpen || undefined} className="group">
          <summary
            onClick={
              controlled
                ? (e) => {
                    // The browser would toggle the disclosure itself; the
                    // prop decides instead, so the two never disagree.
                    e.preventDefault();
                    onOpenChange?.(!open);
                  }
                : undefined
            }
            className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-2 border-b border-border-strong px-[var(--density-panel-pad)] py-4 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 flex-wrap items-baseline gap-3">
              {title && (
                <h3 className="m-0 min-w-0 font-[family-name:var(--brand-display)] text-[22px] font-normal normal-case leading-none tracking-[-0.02em] text-text">
                  {title}
                </h3>
              )}
              {opts.count !== undefined && (
                <span className="font-mono text-[length:var(--density-data)] font-medium tabular-nums text-text-3">
                  {opts.count}
                </span>
              )}
            </span>
            <span className="flex min-w-0 flex-wrap items-baseline gap-3">
              {freshness && (
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">{freshness}</span>
              )}
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-2 group-hover:text-accent">
                <span className="group-open:hidden">Show</span>
                <span className="hidden group-open:inline">Hide</span>
              </span>
            </span>
          </summary>
          {withHowCounted(
            how,
            id,
            <>
              {(how || actions) && (
                <div className="flex flex-wrap items-baseline justify-between gap-3 px-[var(--density-panel-pad)] pt-4">
                  {how?.kind === "link" ? (
                    <a
                      href={how.href}
                      className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3 underline underline-offset-2 hover:text-accent"
                    >
                      How it&apos;s counted
                    </a>
                  ) : how?.kind === "content" ? (
                    <HowCountedToggle label={how.label} />
                  ) : (
                    <span />
                  )}
                  {actions}
                </div>
              )}
              {how?.kind === "content" && <HowCountedRegion className={REGION}>{how.content}</HowCountedRegion>}
              <div className={flush ? "min-w-0" : "min-w-0 p-[var(--density-panel-pad)]"}>{children}</div>
            </>,
          )}
        </details>
      </section>
    );
  }

  const hasHead = Boolean(title || freshness || how || actions || reveal);

  const inner = (
    <>
      {hasHead && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-strong px-[var(--density-panel-pad)] py-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-3">
            {title && (
              <h3 className="m-0 min-w-0 font-[family-name:var(--brand-display)] text-[22px] font-normal normal-case leading-none tracking-[-0.02em] text-text">
                {title}
              </h3>
            )}
            {how?.kind === "link" && (
              <a
                href={how.href}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3 underline underline-offset-2 hover:text-accent"
              >
                How it&apos;s counted
              </a>
            )}
            {how?.kind === "content" && <HowCountedToggle label={how.label} />}
          </div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-3">
            {freshness && (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
                {freshness}
              </span>
            )}
            {actions}
            {reveal && <RevealToggle label={reveal.label} openLabel={reveal.openLabel} />}
          </div>
        </div>
      )}
      {how?.kind === "content" && <HowCountedRegion className={REGION}>{how.content}</HowCountedRegion>}
      {reveal ? (
        <RevealRegion>
          <div className={flush ? "min-w-0" : "min-w-0 p-[var(--density-panel-pad)]"}>{children}</div>
        </RevealRegion>
      ) : (
        <div className={flush ? "min-w-0" : "min-w-0 p-[var(--density-panel-pad)]"}>{children}</div>
      )}
    </>
  );

  return (
    <section
      id={id}
      className={`min-w-0 bg-surface ${className}`}
    >
      {withHowCounted(how, id, reveal ? withReveal(reveal, id, inner) : inner)}
    </section>
  );
}

/** The body region's id for a panel id: `archived` → `archived-body`. */
export function revealRegionId(panelId: string | undefined): string | undefined {
  return panelId ? `${panelId}-body` : undefined;
}

function withReveal(reveal: PanelReveal, panelId: string | undefined, children: ReactNode) {
  return (
    <DisclosureScope regionId={revealRegionId(panelId)} defaultOpen={Boolean(reveal.defaultOpen)}>
      {children}
    </DisclosureScope>
  );
}

// The region sits under the head, above the body, on the panel's own padding,
// with a hairline between the method and the numbers.
const REGION = "border-b border-border px-[var(--density-panel-pad)] py-4";

/** Wrap a panel's head and body in the disclosure's scope, for the content form only. */
export function withHowCounted(how: ResolvedHowCounted | null, panelId: string | undefined, children: ReactNode) {
  if (how?.kind !== "content") return children;
  return (
    <HowCountedScope regionId={howCountedRegionId(panelId)} defaultOpen={how.defaultOpen}>
      {children}
    </HowCountedScope>
  );
}

// A grid of panels separated by --panel-gap of the near-black field. The AIR
// is the separator. Before v3.0.0 this collapsed the doubled 1px border with
// negative margins so two adjacent panels read as one rule; there is no border
// to collapse now, so the negative margins are gone with it.
export function PanelGrid({
  columns = 2,
  children,
  className = "",
}: {
  columns?: 1 | 2 | 3 | 4;
  children?: ReactNode;
  className?: string;
}) {
  // Written out rather than interpolated: Tailwind scans source text, and
  // `grid-cols-${columns}` is invisible to it.
  const cols = {
    1: "grid-cols-1",
    2: "grid-cols-1 md:grid-cols-2",
    3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
  }[columns];

  return (
    <div className={`grid gap-[var(--panel-gap)] ${cols} ${className}`}>
      {children}
    </div>
  );
}
