import { pickMatches } from "./pick-logic";

// The pure half of Combobox (v3.35): which options show, under which group
// heading, which one the keyboard is on, and what a key, a click, a focus or a
// blur does to the box. No React, so every rule below is unit-tested in
// combobox-logic.test.ts without a DOM.
//
// ⚖️ THE TEXT IS NOT THE VALUE. The box holds two things: the committed value
// (what posts) and the text the reader sees. They agree except while the
// reader is typing. Only a pick (Enter on an option, a click) moves the value;
// Escape and blur put the committed label back in the box and change nothing.
//
// ⚖️ AN EMPTY FIND SHOWS EVERYTHING. Opening the box (focus, ↓) lists every
// option even though the box still shows the committed label, so the reader
// can browse from where they are. Filtering starts with the first keystroke.
//
// ⚖️ CLEARING IS DELIBERATE. Empty the box and press Enter to clear the value
// (onChange(null)). Emptying it and leaving does nothing, by the blur rule.

export interface ComboboxOption {
  /** What posts. Unique within the list. */
  value: string;
  /** What the reader sees and types against. */
  label: string;
  /** A group heading. Groups draw in the order they first appear. */
  group?: string;
  /** Shown, never pickable, never landed on by the arrow keys. */
  disabled?: boolean;
  /** Why it is disabled, drawn beside it: "Waiting for approval". */
  reason?: string;
  /** A second line under the label, 12px text-3. */
  hint?: string;
}

export interface ComboboxGroup {
  /** The heading, or null for options with no group. */
  group: string | null;
  options: ComboboxOption[];
}

export interface ComboboxState {
  open: boolean;
  /** What the box shows. */
  text: string;
  /** True once the reader has typed since the box last opened or committed. */
  typed: boolean;
  /** The option the keyboard is on (aria-activedescendant), by value. */
  active: string | null;
  /** The committed value: what posts. */
  value: string | null;
}

export type ComboboxKey = "ArrowDown" | "ArrowUp" | "Home" | "End" | "Enter" | "Escape";

export type ComboboxEvent =
  | { type: "focus" }
  | { type: "type"; text: string }
  | { type: "key"; key: ComboboxKey }
  | { type: "pick"; value: string }
  | { type: "blur" }
  /** The controlled value changed from outside. */
  | { type: "sync"; value: string | null };

/** The label for a value, or "" when there is none or it is not in the list. */
export function comboboxLabel(options: readonly ComboboxOption[], value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  return options.find((o) => o.value === value)?.label ?? "";
}

/** The options matching the find text, in list order. An empty find keeps all. */
export function comboboxFilter(options: readonly ComboboxOption[], query: string): ComboboxOption[] {
  return query.trim() ? options.filter((o) => pickMatches(o.label, query)) : [...options];
}

/**
 * Options under their group headings, groups in the order they first appear,
 * options in list order inside each. A group with nothing in it is not drawn.
 */
export function comboboxGroups(options: readonly ComboboxOption[]): ComboboxGroup[] {
  const out: ComboboxGroup[] = [];
  const byName = new Map<string | null, ComboboxGroup>();
  for (const o of options) {
    const key = o.group ?? null;
    let g = byName.get(key);
    if (!g) {
      g = { group: key, options: [] };
      byName.set(key, g);
      out.push(g);
    }
    g.options.push(o);
  }
  return out;
}

/** The options as drawn, flattened: the order ↑ / ↓ walk. */
export function comboboxVisible(options: readonly ComboboxOption[], state: Pick<ComboboxState, "text" | "typed">): ComboboxOption[] {
  return comboboxGroups(comboboxFilter(options, state.typed ? state.text : "")).flatMap((g) => g.options);
}

/**
 * The next active option for a movement key, over ENABLED options only.
 * ↓ / ↑ stop at the ends (no wrap: the list is long and a wrap hides that the
 * reader has reached the end). With nothing active, ↓ takes the first and ↑
 * the last.
 */
export function comboboxMove(
  visible: readonly ComboboxOption[],
  active: string | null,
  key: "ArrowDown" | "ArrowUp" | "Home" | "End",
): string | null {
  const enabled = visible.filter((o) => !o.disabled);
  if (enabled.length === 0) return null;
  const first = enabled[0].value;
  const last = enabled[enabled.length - 1].value;
  if (key === "Home") return first;
  if (key === "End") return last;
  const at = active === null ? -1 : visible.findIndex((o) => o.value === active);
  if (at === -1) return key === "ArrowDown" ? first : last;
  if (key === "ArrowDown") {
    for (let i = at + 1; i < visible.length; i++) if (!visible[i].disabled) return visible[i].value;
  } else {
    for (let i = at - 1; i >= 0; i--) if (!visible[i].disabled) return visible[i].value;
  }
  return active;
}

/** Where the keyboard lands on opening: the committed value if it is showing and enabled, else the first enabled. */
function landing(visible: readonly ComboboxOption[], value: string | null): string | null {
  const here = visible.find((o) => o.value === value && !o.disabled);
  return here ? here.value : comboboxMove(visible, null, "ArrowDown");
}

/** The state a box starts in, closed, showing the committed label. */
export function comboboxInit(options: readonly ComboboxOption[], value: string | null): ComboboxState {
  return { open: false, text: comboboxLabel(options, value), typed: false, active: null, value };
}

/** Closed again with the committed label back in the box. */
function settle(options: readonly ComboboxOption[], value: string | null): ComboboxState {
  return comboboxInit(options, value);
}

/** One event's effect on the box. Pure: the component calls onChange when `value` moves. */
export function comboboxStep(options: readonly ComboboxOption[], state: ComboboxState, event: ComboboxEvent): ComboboxState {
  switch (event.type) {
    case "focus": {
      if (state.open) return state;
      const next = { ...state, open: true, typed: false };
      return { ...next, active: landing(comboboxVisible(options, next), state.value) };
    }
    case "type": {
      const next = { ...state, open: true, text: event.text, typed: true };
      return { ...next, active: comboboxMove(comboboxVisible(options, next), null, "ArrowDown") };
    }
    case "pick": {
      const o = options.find((x) => x.value === event.value);
      if (!o || o.disabled) return state;
      return settle(options, o.value);
    }
    case "blur":
      return settle(options, state.value);
    case "sync":
      // A controlled value from outside. Typing in progress is left alone;
      // the new label shows when the box settles.
      return state.typed && state.open ? { ...state, value: event.value } : settle(options, event.value);
    case "key": {
      const { key } = event;
      if (key === "Escape") return settle(options, state.value);
      if (key === "Enter") {
        if (state.typed && state.text.trim() === "") return settle(options, null);
        if (!state.open || state.active === null) return state;
        return comboboxStep(options, state, { type: "pick", value: state.active });
      }
      if (!state.open) {
        // ↓ / ↑ on a closed box opens it, landing as focus does.
        if (key === "ArrowDown" || key === "ArrowUp") return comboboxStep(options, state, { type: "focus" });
        return state;
      }
      return { ...state, active: comboboxMove(comboboxVisible(options, state), state.active, key) };
    }
  }
}

/**
 * Does the component swallow this key (preventDefault)? Only when the box is
 * open, so Enter on a closed box still submits the form, and Home / End on a
 * closed box still move the caret.
 */
export function comboboxHandlesKey(state: ComboboxState, key: string): key is ComboboxKey {
  if (key === "ArrowDown" || key === "ArrowUp") return true;
  if (!state.open) return key === "Enter" && state.typed;
  return key === "Home" || key === "End" || key === "Enter" || key === "Escape";
}
