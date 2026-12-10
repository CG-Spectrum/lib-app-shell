/** @jsxRuntime automatic */
"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { FilterOption } from "./filters-logic";
import { Checkbox } from "./Choice";

// A searchable multi-pick for a long option list inside a GET form (v3.25):
// "Roles: 2 picked · Mentor, Pay data approver". FilterForm draws a multi row
// with more than six options with it.
//
// ⚖️ PLAIN HTML FIRST. The server render is a native <details> holding real
// checkboxes named for the form, in a box capped at 280px that scrolls. With
// script off it opens, scrolls, ticks and posts like any checkbox list. With
// script on, two things are added and nothing is taken away:
//   - a find box at the top that hides options not matching what is typed
//     (hidden checkboxes still post: `hidden` does not drop a form control);
//   - the closed summary follows the ticks live.
//
// ⚖️ THE FIND BOX HAS NO NAME. It narrows what is drawn; it is not a filter
// value, so it never lands in the address.
//
// ⚖️ THE LIST STAYS BOUNDED. A 68-role list in the rail was 3,000px tall and
// pushed Apply off the page (People, 10 Dec 2026). The box scrolls inside
// itself, so Apply stays a fixed distance below the row whatever the count.
//
// ⚖️ PICKED FIRST WHEN CLOSED IS NOT DONE. Re-ordering options under the
// cursor breaks rule 1 (the option set never reshuffles); the summary names
// the picks instead.

export interface PickListProps {
  name: string;
  label: string;
  options: FilterOption[];
  selected: readonly string[];
  /** The closed summary when nothing is picked. Default "Any". */
  none?: string;
  /** Full width (the rail). */
  block?: boolean;
}

/** The closed summary: "Any role", "Mentor", "2 picked · Mentor, Pay data approver". */
export function pickSummary(labels: readonly string[], none = "Any"): string {
  if (labels.length === 0) return none;
  if (labels.length === 1) return labels[0];
  return `${labels.length} picked · ${labels.join(", ")}`;
}

/** Does an option match the find box? Case- and accent-insensitive, any word order. */
export function pickMatches(label: string, query: string): boolean {
  const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hay = fold(label);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export function PickList({ name, label, options, selected, none = "Any", block = false }: PickListProps) {
  const id = useId();
  const [script, setScript] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>(() => options.filter((o) => selected.includes(o.value)).map((o) => o.value));
  const find = useRef<HTMLInputElement>(null);

  useEffect(() => setScript(true), []);

  const labels = options.filter((o) => picked.includes(o.value)).map((o) => o.label);
  const shown = script && query.trim() ? options.filter((o) => pickMatches(o.label, query)) : options;

  return (
    <details
      className={`group relative min-w-0 ${block ? "w-full" : "w-[280px] max-w-full"}`}
      data-pick-list=""
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open) find.current?.focus();
      }}
    >
      <summary
        className="flex h-[30px] cursor-pointer list-none items-center justify-between gap-2 border border-border bg-surface-2 px-2 text-[length:var(--density-body)] text-text hover:border-border-strong [html[data-density='compact']_&]:h-[26px] [&::-webkit-details-marker]:hidden"
        aria-label={`${label}: ${pickSummary(labels, none)}`}
      >
        <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{pickSummary(labels, none)}</span>
        <span aria-hidden className="shrink-0 font-mono text-[11px] text-text-3">
          <span className="group-open:hidden">▾</span>
          <span className="hidden group-open:inline">▴</span>
        </span>
      </summary>
      <div className="mt-[2px] border border-border bg-surface" role="group" aria-label={label}>
        {script && (
          <div className="border-b border-border p-[6px]">
            <input
              ref={find}
              type="search"
              aria-label={`Find ${label.toLowerCase()}`}
              placeholder={`Find ${label.toLowerCase()}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter in the find box narrows; it must not submit the form.
                if (e.key === "Enter") e.preventDefault();
              }}
              className="field-control"
              autoComplete="off"
            />
          </div>
        )}
        <div className="flex max-h-[280px] flex-col overflow-y-auto overscroll-contain p-[6px]" data-pick-options="">
          {options.map((o) => {
            const hide = !shown.includes(o);
            return (
              <div
                key={o.value}
                hidden={hide || undefined}
                className="flex items-start justify-between gap-2 px-[6px] py-1 hover:bg-surface-2"
              >
                {/* The app's square box with the ✓ glyph (Choice), not the
                    platform's rounded one. */}
                <Checkbox
                  id={`${id}-${o.value}`}
                  name={name}
                  value={o.value}
                  label={o.label}
                  defaultChecked={selected.includes(o.value)}
                  disabled={o.count === 0}
                  onChange={(e) => {
                    const v = o.value;
                    const on = e.target.checked;
                    setPicked((p) => (on ? [...p.filter((x) => x !== v), v] : p.filter((x) => x !== v)));
                  }}
                  className="flex-1"
                />
                {o.count !== undefined && <span className="pt-[2px] font-mono text-[10px] tabular-nums text-text-3">{o.count}</span>}
              </div>
            );
          })}
          {script && shown.length === 0 && <p className="px-[6px] py-1 text-[13px] text-text-3">Nothing matches.</p>}
        </div>
      </div>
    </details>
  );
}
