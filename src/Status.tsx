/** @jsxRuntime automatic */
import type { ReactNode } from "react";

// Status and Notice. The two ways the app layer says something is wrong.
//
// 🔴 COLOUR IS THE THIRD SIGNAL, NEVER THE FIRST. Every status carries a glyph
// AND a word. Not a coloured dot, not a filled pill — a mark and a label, with
// the hue as reinforcement for the people who can read it. Jeremy is colour
// blind; a distinction carried by a CSS variable is one he cannot make, and
// several of these screens are his.
//
// ⚖️ ERROR IS THE ONLY FILLED GLYPH, deliberately, so it reads first on a
// monochrome screen or to a monochrome reader without depending on red.
//
// ⛔ GREEN IS NOT A STATUS. The accent marks selection, the current item, the
// one series that matters. Success is sage (--color-good), which is why that
// token is not the accent and must not be "corrected" to it.
//
// The hue set was chosen by protan/deutan/tritan simulation and every value
// clears 4.5:1 as text on both grounds. ⛔ Do not substitute hues.

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral";

// Glyphs, not icons. One character each, so a status costs no layout and
// cannot fail to load. Error is filled; nothing else is.
const GLYPH: Record<StatusTone, string> = {
  success: "●",
  warning: "▲",
  error: "✕",
  info: "ℹ",
  neutral: "–",
};

const TONE_TEXT: Record<StatusTone, string> = {
  success: "text-good",
  warning: "text-warn",
  error: "text-bad",
  info: "text-info",
  neutral: "text-text-3",
};

const TONE_BORDER: Record<StatusTone, string> = {
  success: "border-good",
  warning: "border-warn",
  error: "border-bad",
  info: "border-info",
  neutral: "border-border-strong",
};

// ⚖️ THE CHIP (v3.19). error, warning and info sit in a light tint of their
// own hue, square, small padding, with the glyph INSIDE the chip: those three
// are the states a reader has to act on, and on a dark panel a coloured word
// alone read flat. The tint is the fourth channel, after the glyph, the word
// and the hue, so it is allowed to be faint: 8% of the tone, the alpha that
// keeps every tone at 4.5:1 or better as 11px text on both surfaces in both
// themes (bad on dark surface-2 is the tightest, at 4.6:1). success and
// neutral take no chip: they are the resting states, and a page of tinted
// "On target" words would spend the chip on the states nobody acts on.
// ⛔ Not a pill, not a filled badge: no radius, no border, text stays in the hue.
const TONE_CHIP: Record<StatusTone, string> = {
  success: "",
  warning: "bg-warn-chip px-[6px] py-[2px]",
  error: "bg-bad-chip px-[6px] py-[2px]",
  info: "bg-info-chip px-[6px] py-[2px]",
  neutral: "",
};

/** The chip classes a tone takes (v3.19). Empty for success and neutral. Internal: for tests. */
export function statusChipClass(tone: StatusTone): string {
  return TONE_CHIP[tone];
}

export interface StatusProps {
  tone: StatusTone;
  /**
   * The word. Required, and there is no default: a status whose label the
   * caller could not be bothered to write is a coloured dot with extra steps.
   */
  children: ReactNode;
  /**
   * The reading is not settled: its interval crosses a band edge, so the
   * state named is the likeliest, not a certainty (v3.14). Renders a trailing
   * "?" after the word, says "uncertain" to assistive tech, and keeps the
   * tone's glyph and hue. ⛔ No new hue and no new word: uncertainty is a
   * modifier on a state, not a state of its own, so "Below target?" stays
   * an error-tone reading that may turn out to be On target.
   */
  uncertain?: boolean;
  className?: string;
}

export function Status({ tone, children, uncertain = false, className = "" }: StatusProps) {
  return (
    <span
      className={`inline-flex items-baseline gap-1 whitespace-nowrap ${TONE_TEXT[tone]}${TONE_CHIP[tone] ? ` ${TONE_CHIP[tone]}` : ""} ${className}`}
      data-uncertain={uncertain || undefined}
      title={uncertain ? "Uncertain: the interval crosses a band edge" : undefined}
    >
      <span aria-hidden className={tone === "error" ? "font-bold" : undefined}>
        {GLYPH[tone]}
      </span>
      {/* The word takes the mono label rung so a status sits in the same band
          as the tabs and the filter chips — it is a label, not prose. The
          glyph stays in the surrounding face: it is a mark, not a character. */}
      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
        {children}
        {uncertain && (
          <>
            <span aria-hidden>?</span>
            <span className="sr-only"> (uncertain)</span>
          </>
        )}
      </span>
    </span>
  );
}

// A delta is a number with a sign, so it takes the mono data rung — the same
// face and size as the numeric cells it almost always sits beside.
const DELTA_FACE = "font-mono text-[length:var(--density-data)] font-medium";

/**
 * Which direction is good (v3.14). "up" is the default and the pre-3.14
 * behaviour. "down" is for a measure where a rise is bad (cost per lead,
 * negative sentiment, AI anxiety). "neutral" is for a shift that is neither
 * (a change in share of leads): the sign stays, the hue goes.
 */
export type DeltaGoodWhen = "up" | "down" | "neutral";

export function deltaTone(value: number, goodWhen: DeltaGoodWhen = "up"): "good" | "bad" | "neutral" {
  if (value === 0 || goodWhen === "neutral") return "neutral";
  const up = value > 0;
  return up === (goodWhen === "up") ? "good" : "bad";
}

const DELTA_TEXT = { good: "text-good", bad: "text-bad", neutral: "text-text-2" } as const;

// A delta, with its sign. Deltas always carry + or −, so the direction survives
// without the colour. A zero delta is an em-dash in muted text, not a green 0.
export function Delta({
  value,
  suffix = "",
  goodWhen = "up",
  className = "",
}: {
  value: number | null | undefined;
  /** "pp" for percentage points, "%" for a percentage. Units, not decoration. */
  suffix?: string;
  /** Which direction is good. Default "up". */
  goodWhen?: DeltaGoodWhen;
  className?: string;
}) {
  if (value === null || value === undefined || value === 0) {
    return <span className={`${DELTA_FACE} text-text-3 ${className}`}>—</span>;
  }
  const up = value > 0;
  // 🔴 U+2212 MINUS, not a hyphen. At 10-14px tabular a hyphen is half the
  // width of the plus and the column stops lining up.
  const sign = up ? "+" : "−";
  return (
    <span className={`${DELTA_FACE} ${DELTA_TEXT[deltaTone(value, goodWhen)]} ${className}`}>
      {sign}
      {Math.abs(value)}
      {suffix}
    </span>
  );
}

export interface NoticeProps {
  tone?: StatusTone;
  /** Mono caps label above the text. Says what KIND of notice this is. */
  label?: ReactNode;
  /** The notice body. Optional when `items` carries the content. */
  children?: ReactNode;
  /**
   * A list of flags, one sentence each (v3.14). The first `max` run inline
   * after the body; the rest sit behind "+ n more". One notice holding the
   * list, never a notice per flag.
   */
  items?: ReactNode[];
  /** How many items show before "+ n more". Default 2, the standard's cap. */
  max?: number;
  className?: string;
}

// A hairline in the status hue with the text in paper. Not a tinted block:
// the -soft fills are retired, and a wash behind body text costs contrast for
// a signal the hairline already carries.
//
// 🔴 ONE NOTICE PER PANEL. A list of flags goes INSIDE one notice, capped at
// two lines with "+ n more". Four stacked notices is how a panel stops being
// read at all.
export function Notice({ tone = "error", label, children, items, max = 2, className = "" }: NoticeProps) {
  const cap = Math.max(1, Math.floor(max));
  const shown = items?.slice(0, cap) ?? [];
  const rest = items?.slice(cap) ?? [];
  return (
    <div className={`border p-4 text-text ${TONE_BORDER[tone]} ${className}`} role="note">
      {label && (
        <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
          {label}
        </span>
      )}
      {children}
      {items && items.length > 0 && (
        <NoticeItems shown={shown} rest={rest} lead={children !== undefined && children !== null} />
      )}
    </div>
  );
}

// The capped list. "+ n more" is a native disclosure, so the part stays
// server-renderable and needs no client state: the overflow opens in place.
function NoticeItems({ shown, rest, lead }: { shown: ReactNode[]; rest: ReactNode[]; lead: boolean }) {
  return (
    <>
      {lead && " "}
      {shown.map((item, i) => (
        <span key={i} data-notice-item="">
          {item}{" "}
        </span>
      ))}
      {rest.length > 0 && (
        <details className="inline [&[open]]:block">
          <summary className="inline cursor-pointer list-none text-accent hover:underline [&::-webkit-details-marker]:hidden">
            + {rest.length} more
          </summary>
          <span className="mt-2 block">
            {rest.map((item, i) => (
              <span key={i} data-notice-item="">
                {item}{" "}
              </span>
            ))}
          </span>
        </details>
      )}
    </>
  );
}
