/** @jsxRuntime automatic */
import type { ReactNode } from "react";

// Two marks every access screen drew page-local (v3.22): the SENSITIVE marker
// on a key-only permission, and the KEY chip around a permission or role key.
//
// ⚖️ A MARK, NOT A STATUS. Neither is a state of a record, so neither takes a
// tone, a glyph or a hue. A sensitive permission is not an error or a warning:
// it is a fact about the permission, and colour would read as alarm (and the
// owner is colour blind). The SHAPE carries it: a dashed outline around a word.
//
// ⚖️ DASHED FOR SENSITIVE, SOLID FOR A KEY. The two sit side by side on the
// Roles and Person record ledgers ("pay_data.read  [SENSITIVE]"), so they must
// differ by more than their words. Dashed means "take care"; a hairline solid
// box means "this is a literal you could type".
//
// Server-safe: no hooks, no context, no "use client".

export interface SensitiveTagProps {
  /** The word. Defaults to "Sensitive". Keep it one word. */
  children?: ReactNode;
  /**
   * Read by assistive tech after the word, and shown on hover: why the mark
   * is there. Defaults to the access model's meaning.
   */
  title?: string;
  className?: string;
}

const SENSITIVE_TITLE = "Granted only by its approver, never directly";

/** A dashed-outline word for a key-only (sensitive) permission. Never a colour. */
export function SensitiveTag({ children = "Sensitive", title = SENSITIVE_TITLE, className = "" }: SensitiveTagProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap border border-dashed border-border-strong px-[6px] py-[1px] font-mono text-[10px] font-medium uppercase leading-[1.4] tracking-[0.14em] text-text-2 ${className}`.trim()}
      title={title}
      data-sensitive=""
    >
      {children}
      <span className="sr-only">: {title}</span>
    </span>
  );
}

export interface KeyTagProps {
  /** The key as stored: `pay_data.read`, `bursary_reviewer`. Shown verbatim. */
  children: ReactNode;
  className?: string;
}

/**
 * A hairline chip around a literal key. Plex Mono at the data size, NOT
 * uppercased (a key is case-sensitive and a reader may type it), in text-2.
 */
export function KeyTag({ children, className = "" }: KeyTagProps) {
  return (
    <code
      className={`inline-flex items-center whitespace-nowrap border border-border px-[5px] py-[1px] font-mono text-[length:var(--density-data)] leading-[1.4] text-text-2 ${className}`.trim()}
      data-key=""
    >
      {children}
    </code>
  );
}
