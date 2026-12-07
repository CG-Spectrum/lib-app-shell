/** @jsxRuntime automatic */
import type { ReactNode } from "react";

// The callout part, wrapping the `.callout` class components.css has shipped
// since the 2027 flip (v3.14: the class existed, the component did not, so
// every app hand-styled its hero figure).
//
// A recessed block on --color-surface-3, square, no border, no hue. It carries
// ONE of: a hero figure with its caption, a short pulled statement, or a
// worked example.
//
// ⛔ NOT A NOTICE. A notice carries a status hue and says something is true
// about the record; a callout says nothing about status. So there is no
// `tone` prop, deliberately — asking for one is asking for a Notice.
//
// 🔴 ONE PER SCREENFUL, NEVER TWO IN A ROW. The part cannot count its
// siblings; the review can. Content is a figure or a statement, never an aside
// the reader can skip — skippable text belongs behind "Details".

export interface CalloutProps {
  /**
   * The hero figure: Notch 300 · 64/.94, tabular. Pass the formatted value
   * ("41%", "$182"), with its unit, never a sentence.
   */
  figure?: ReactNode;
  /** The figure's caption: --color-text-3, 13px, on a 48ch measure. */
  caption?: ReactNode;
  /** A pulled statement or worked example, in the body face. */
  children?: ReactNode;
  className?: string;
}

export function Callout({ figure, caption, children, className = "" }: CalloutProps) {
  const hasBody = children !== undefined && children !== null && children !== false;
  const cls = `callout${className ? ` ${className}` : ""}`;

  if (figure !== undefined && figure !== null) {
    // A figure and its caption are a <figure>: the caption names what the
    // number counts, and assistive tech reads them as one.
    return (
      <figure className={cls}>
        <div className="figure">{figure}</div>
        {caption && <figcaption className="caption">{caption}</figcaption>}
        {hasBody && <div className="mt-3 text-[length:var(--density-body)] text-text">{children}</div>}
      </figure>
    );
  }

  return (
    <div className={cls}>
      {hasBody && <div className="text-[length:var(--density-body)] text-text">{children}</div>}
      {caption && <p className="caption">{caption}</p>}
    </div>
  );
}
