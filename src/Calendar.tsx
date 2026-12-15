/** @jsxRuntime automatic */
import {
  DAY_END_MIN,
  DAY_START_MIN,
  MONTH_CELL_MAX,
  busiestDay,
  isOutOfHours,
  laneGeometry,
  layoutEvents,
  monthGrid,
  weekdayLabels,
  calendarLineClass,
  type CalendarEvent,
  type CalendarLine,
} from "./calendar-logic";
import type { ReactNode } from "react";
import { Status, type StatusTone } from "./Status";

// The week view. Overlaps take lanes, out-of-hours is banded, one day may be
// marked busiest.
//
// ⚠️ A CONTRADICTION IN THE v0.1 STANDARD, RESOLVED HERE AND FLAGGED FOR THE
// BRAND OWNER. `surface-app-layer.md` describes the event block as carrying "a
// 3px inside left rule in the event-type hue", and in the same document retires
// every `cat-*` token and states that discipline and category colours are gone
// because colour is the third signal. Those cannot both hold: an event-type
// hue IS a category colour.
//
// Resolved the way the rest of the document points: the rule is NEUTRAL by
// default and the event type is NAMED IN TEXT on the block. The accent rule is
// kept for SELECTION, which is the device's stated job everywhere else in the
// standard (the selected ledger row, the selected filter chip).
//
// ⚖️ DECIDED, Jeremy, 21 Oct 2026: the brand holds for this first pass. No
// event-type hue. Readability is reviewed in the visual audit of each
// dashboard once the migration is complete, and anything that has to change
// then goes back into cgsi-2027-design FIRST — the skill is the source of
// truth, and a fix made only here would silently diverge from it.
//
// 🔴 BOOKED IS PAPER, SO GREEN STAYS FREE. A booked event is not a success
// state; it is the normal state. Painting it green spends the one colour the
// reader is trained to read as "this one" on the most common thing on screen.

export interface CalendarProps {
  /** Day headers, in order. The length sets the day count. */
  days: string[];
  events: CalendarEvent[];
  /** Hour labels down the left. Defaults to the working day. */
  fromHour?: number;
  toHour?: number;
  /** Px per hour. Rows are not density-driven: a half-hour must stay clickable. */
  hourHeight?: number;
  onSelect?: (key: string) => void;
  className?: string;
}

export function Calendar({
  days,
  events,
  fromHour = 6,
  toHour = 22,
  hourHeight = 44,
  onSelect,
  className = "",
}: CalendarProps) {
  const layout = layoutEvents(events);
  const busiest = busiestDay(events, days.length);
  const hours = Array.from({ length: toHour - fromHour }, (_, i) => fromHour + i);
  const totalMin = (toHour - fromHour) * 60;
  const bodyHeight = hours.length * hourHeight;

  const topPct = (minutes: number) => ((minutes - fromHour * 60) / totalMin) * 100;

  return (
    <div className={`min-w-0 overflow-x-auto ${className}`}>
      <div className="min-w-[640px]">
        {/* Day headers. One may take the accent; never two — see busiestDay. */}
        <div
          className="grid border-b border-border-strong"
          style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}
        >
          <div />
          {days.map((d, i) => (
            <div
              key={d}
              className={`border-l border-border px-2 py-2 font-mono text-[10px] uppercase tracking-[0.14em] ${
                i === busiest ? "text-accent" : "text-text-3"
              }`}
            >
              {d}
              {i === busiest && <span className="ml-1 normal-case tracking-normal">· busiest</span>}
            </div>
          ))}
        </div>

        <div
          className="relative grid"
          style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`, height: bodyHeight }}
        >
          {/* Hour gutter */}
          <div className="relative">
            {hours.map((hr, i) => (
              <div
                key={hr}
                className="absolute right-2 font-mono text-[10px] tabular-nums text-text-3"
                style={{ top: i * hourHeight - 5 }}
              >
                {String(hr).padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {days.map((d, dayIndex) => (
            <div key={d} className="relative border-l border-border">
              {/* Out-of-hours bands, drawn first so events sit above them. */}
              {hours.map((hr, i) =>
                isOutOfHours(hr * 60) ? (
                  <div
                    key={`oh-${hr}`}
                    className="absolute inset-x-0 bg-surface-3"
                    style={{ top: i * hourHeight, height: hourHeight }}
                    aria-hidden
                  />
                ) : null,
              )}

              {/* Hour rules, at the same 8% the chart gridlines use. */}
              {hours.map((hr, i) => (
                <div
                  key={`r-${hr}`}
                  className="absolute inset-x-0 border-t border-text/8"
                  style={{ top: i * hourHeight }}
                  aria-hidden
                />
              ))}

              {events
                .filter((e) => e.day === dayIndex)
                .map((e) => {
                  const a = layout.get(e.key);
                  if (!a) return null;
                  const { left, width } = laneGeometry(a.lane, a.lanes);
                  return (
                    <button
                      key={e.key}
                      type="button"
                      onClick={onSelect ? () => onSelect(e.key) : undefined}
                      aria-pressed={e.selected || undefined}
                      className={[
                        e.line
                          ? `absolute overflow-hidden ${calendarLineClass(e.line)} bg-surface px-2 py-1 text-left text-[length:var(--density-body)]`
                          : "absolute overflow-hidden border-l-[3px] bg-surface px-2 py-1 text-left text-[length:var(--density-body)]",
                        e.selected
                          ? "border-l-[var(--color-accent-mark)]"
                          : e.line
                            ? lineColor(e.line)
                            : "border-l-border-strong",
                        e.cancelled ? "text-text-3 line-through" : "text-text",
                      ].join(" ")}
                      style={{
                        left,
                        width,
                        top: `${topPct(e.start)}%`,
                        height: `${topPct(e.end) - topPct(e.start)}%`,
                      }}
                    >
                      <span className="block truncate">{e.title}</span>
                      {/* The event type is NAMED, not coloured. */}
                      {e.type && (
                        <span className="block truncate font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
                          {e.type}
                        </span>
                      )}
                      {e.status && (
                        <span className="block truncate">
                          <Status tone={e.status.tone}>{e.status.label}</Status>
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export { DAY_START_MIN, DAY_END_MIN };

// A line style is a shape, so it needs more ink than the hairline token to
// read: --color-text-2 for every kind, --color-text-3 for the hairline, which
// is the quiet one by design.
function lineColor(line: CalendarLine): string {
  return line === "hairline" ? "border-l-text-3" : "border-l-text-2";
}

/**
 * The kind word with its line beside it (v3.20), for a kind cell in a Ledger
 * or a legend: the same left rule the calendar block takes, then the word.
 * Never the line alone: the word is the first channel.
 */
export function KindLine({ line, children }: { line: CalendarLine; children: ReactNode }) {
  return (
    <span
      data-kind-line={line}
      className={`inline-block ${calendarLineClass(line)} ${lineColor(line)} pl-2 leading-[1.3]`}
    >
      {children}
    </span>
  );
}

/** An event on a month grid: a date, not a time slot. */
export interface CalendarMonthEvent {
  key: string;
  /** ISO date. */
  date: string;
  title: string;
  /** Named in text, never carried by colour alone. */
  type?: string;
  /** Glyph and word, in the block. */
  status?: { tone: StatusTone; label: string };
  cancelled?: boolean;
  selected?: boolean;
  /** The kind's line style on the left rule (v3.20). See `kindLine`. */
  line?: CalendarLine;
}

export interface CalendarMonthProps {
  /** "2026-12". */
  month: string;
  events: CalendarMonthEvent[];
  /**
   * All-day context lines under the day number: term dates, holidays, promo
   * starts. Muted text, not blocks: they frame the day, they are not events.
   */
  context?: { date: string; label: string }[];
  /** ISO date, marked on its day number. */
  today?: string;
  /** 1 = Monday (default), 0 = Sunday. */
  weekStartsOn?: 0 | 1;
  /** Blocks per day before "+ n more". */
  maxPerDay?: number;
  onSelect?: (key: string) => void;
  className?: string;
}

/**
 * The month view (v3.14), beside the week grid rather than inside it: a month
 * has dates, not time slots, and folding both into one part would make every
 * prop half-relevant.
 *
 * Same block device as the week: surface tone, 3px inside-left rule, neutral
 * unless SELECTED (the accent's job), name in paper, type named in text, and a
 * status slot with glyph and word. ⛔ No event-type hue (Jeremy, 21 Oct 2026).
 * Days of the neighbouring months dim; today takes the accent on its number,
 * the current item and the only standing green on the grid. v3.33: today ALSO
 * says "Today" and carries a 2px rule across its top, so it is found by word
 * and shape, never by the accent alone (colour-blind readers). Saturday and
 * Sunday are narrower columns: they are mostly empty, and the room goes to
 * the weekdays' titles.
 */
export function CalendarMonth({
  month,
  events,
  context = [],
  today,
  weekStartsOn = 1,
  maxPerDay = MONTH_CELL_MAX,
  onSelect,
  className = "",
}: CalendarMonthProps) {
  const weeks = monthGrid(month, weekStartsOn);
  const byDate = new Map<string, CalendarMonthEvent[]>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const ctxByDate = new Map<string, string[]>();
  for (const c of context) ctxByDate.set(c.date, [...(ctxByDate.get(c.date) ?? []), c.label]);

  return (
    <div className={`min-w-0 overflow-x-auto ${className}`}>
      <div
        className="grid min-w-[640px] gap-px bg-border"
        style={{
          gridTemplateColumns:
            weekStartsOn === 1
              ? "repeat(5, minmax(0, 1fr)) repeat(2, minmax(0, 0.6fr))"
              : "minmax(0, 0.6fr) repeat(5, minmax(0, 1fr)) minmax(0, 0.6fr)",
        }}
        role="group"
        aria-label={month}
      >
        {weekdayLabels(weekStartsOn).map((d) => (
          <div
            key={d}
            className="bg-surface px-2 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-3"
          >
            {d}
          </div>
        ))}
        {weeks.flat().map((date) => {
          const inMonth = date.slice(0, 7) === month;
          const dayEvents = byDate.get(date) ?? [];
          const shown = dayEvents.slice(0, maxPerDay);
          const more = dayEvents.length - shown.length;
          const isToday = date === today;
          return (
            <div
              key={date}
              data-date={date}
              className={`min-h-[96px] min-w-0 bg-surface p-2 ${inMonth ? "" : "opacity-45"} ${
                isToday ? "shadow-[inset_0_2px_0_var(--color-accent-mark)]" : ""
              }`}
            >
              <div
                className={`mb-1 font-mono text-[11px] font-medium tabular-nums ${isToday ? "text-accent" : "text-text-3"}`}
                aria-current={isToday ? "date" : undefined}
              >
                {Number(date.slice(8))}
                {isToday && <span className="ml-2 uppercase tracking-[0.14em] text-text-2">Today</span>}
              </div>
              {(ctxByDate.get(date) ?? []).map((c) => (
                <div key={c} className="truncate text-[11px] leading-tight text-text-3">
                  {c}
                </div>
              ))}
              {shown.map((e) => (
                <button
                  key={e.key}
                  type="button"
                  onClick={onSelect ? () => onSelect(e.key) : undefined}
                  aria-pressed={e.selected || undefined}
                  className={[
                    e.line
                      ? `mt-1 block w-full min-w-0 overflow-hidden ${calendarLineClass(e.line)} bg-surface-2 px-2 py-1 text-left text-[12px]`
                      : "mt-1 block w-full min-w-0 overflow-hidden border-l-[3px] bg-surface-2 px-2 py-1 text-left text-[12px]",
                    e.selected
                      ? "border-l-[var(--color-accent-mark)]"
                      : e.line
                        ? lineColor(e.line)
                        : "border-l-border-strong",
                    e.cancelled ? "text-text-3 line-through" : "text-text",
                  ].join(" ")}
                >
                  <span className="block truncate">{e.title}</span>
                  {e.type && (
                    <span className="block truncate font-mono text-[10px] uppercase tracking-[0.14em] text-text-3">
                      {e.type}
                    </span>
                  )}
                  {e.status && (
                    <span className="block truncate">
                      <Status tone={e.status.tone}>{e.status.label}</Status>
                    </span>
                  )}
                </button>
              ))}
              {more > 0 && (
                <div className="mt-1 font-mono text-[10px] text-text-3">+ {more} more</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
