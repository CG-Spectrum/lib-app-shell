/** @jsxRuntime automatic */
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { EXTERNAL_MARKS, externalKind } from "./rail-logic";

// A link out of the estate (v3.20; owner ruling 8 Dec 2026): the
// destination's mark before the label, and ↗ after it, so a reader knows
// before clicking that the link leaves the app and where it lands.
//
// ⚖️ THE MARK IS A SHAPE, NOT A COLOUR. The default mark is a two-letter mono
// badge on --color-surface-2 ("Sl" Slack, "Hs" HubSpot, "Mt" Meet), worked out
// from the href's host. An app that holds the real logo passes `mark={{ src }}`.
// The package ships no third-party logos.
//
// Server-safe.

export interface ExternalLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  href: string;
  children: ReactNode;
  /**
   * The destination's mark. Default: worked out from the href. A key
   * ("slack", "hubspot", "meet", "drive", ...), an image `{ src }`, or
   * `false` for none (the ↗ stays).
   */
  mark?: string | { src: string } | false;
  /** Open in a new tab (default true), with rel="noopener noreferrer". */
  newTab?: boolean;
}

/** The two-letter badge for a destination key; the key's first two letters when unknown. */
export function markLetters(kind: string): string {
  return EXTERNAL_MARKS[kind] ?? kind.slice(0, 2);
}

export function ExternalLink({ href, children, mark, newTab = true, className = "", ...rest }: ExternalLinkProps) {
  const kind = mark === undefined ? externalKind(href) : typeof mark === "string" ? mark : null;
  return (
    <a
      {...rest}
      href={href}
      target={newTab ? "_blank" : rest.target}
      rel={newTab ? "noopener noreferrer" : rest.rel}
      data-external=""
      className={`inline-flex items-center gap-[6px] whitespace-nowrap ${className}`.trim()}
    >
      {mark && typeof mark === "object" ? (
        // eslint-disable-next-line @next/next/no-img-element -- the package cannot depend on an app's image loader config.
        <img src={mark.src} alt="" width={14} height={14} className="h-[14px] w-[14px] shrink-0 object-contain" data-external-mark="" />
      ) : kind ? (
        <span
          aria-hidden
          data-external-mark={kind}
          className="inline-grid h-[14px] w-[14px] shrink-0 place-items-center bg-surface-2 font-mono text-[8px] font-semibold leading-none tracking-normal text-text"
        >
          {markLetters(kind)}
        </span>
      ) : null}
      <span className="min-w-0">{children}</span>
      <span aria-hidden>↗</span>
      {newTab && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}
