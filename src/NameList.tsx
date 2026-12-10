/** @jsxRuntime automatic */

// A one-line list of names in a ledger cell (v3.22): "Mentor, Pay data
// approver + 3 more". The Person record's roles, a group's leads, the View
// log's routes: every access tab drew this by hand, three different ways.
//
// ⚖️ ONE LINE, ALWAYS. A ledger row is one line (Ledger.tsx), so the list
// shows the first `max` names and counts the rest. The names shown truncate
// with an ellipsis before the count does: the count is the part a reader
// cannot recover from anywhere else on the row.
//
// ⚖️ THE REST ARE NOT LOST. The full list rides in `title`, so a hover shows
// every name with no script, and a screen reader hears all of them (the
// visible "+ 3 more" is aria-hidden and a full sr-only list stands in).
//
// ⚖️ `total` IS FOR A SERVER THAT SENT A FEW. When the page fetched only the
// first names but knows the count, pass `total` and the count is total minus
// the names shown. The title then lists what it has and says how many more.
//
// Server-safe: no hooks, no context, no "use client".

export interface NameListSplit {
  shown: string[];
  /** How many are not shown. 0 when every name fits. */
  rest: number;
}

/** The names to show and how many are left, for `max` shown of `total`. */
export function splitNames(names: readonly string[], max = 2, total?: number): NameListSplit {
  const cap = Math.max(1, Math.floor(max));
  const all = Math.max(names.length, total ?? 0);
  // Never "+ 1 more": one hidden name takes the same room as the count, so show it.
  const take = all === cap + 1 && names.length === all ? all : Math.min(cap, names.length);
  return { shown: names.slice(0, take), rest: all - take };
}

export interface NameListProps {
  names: readonly string[];
  /** Names shown before the count. Default 2. */
  max?: number;
  /** The true count, when `names` is only the first few. */
  total?: number;
  /** Shown when there are no names. Default an en dash in text-3. */
  empty?: string;
  className?: string;
}

export function NameList({ names, max = 2, total, empty = "–", className = "" }: NameListProps) {
  const { shown, rest } = splitNames(names, max, total);
  if (shown.length === 0 && rest === 0) {
    return <span className={`text-text-3 ${className}`.trim()}>{empty}</span>;
  }
  const missing = Math.max(0, (total ?? names.length) - names.length);
  const full = names.join(", ") + (missing > 0 ? ` and ${missing} more` : "");
  return (
    <span className={`flex min-w-0 items-baseline gap-[6px] whitespace-nowrap ${className}`.trim()} title={rest > 0 ? full : undefined}>
      <span className="min-w-0 overflow-hidden text-ellipsis" aria-hidden={rest > 0 || undefined}>
        {shown.join(", ")}
      </span>
      {rest > 0 && (
        <>
          <span aria-hidden className="shrink-0 font-mono text-[11px] text-text-3">
            + {rest} more
          </span>
          <span className="sr-only">{full}</span>
        </>
      )}
    </span>
  );
}
