/** @jsxRuntime automatic */
"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Field, joinIds } from "./Field";
import {
  comboboxGroups,
  comboboxHandlesKey,
  comboboxInit,
  comboboxStep,
  comboboxVisible,
} from "./combobox-logic";
import type { ComboboxEvent, ComboboxOption, ComboboxState } from "./combobox-logic";

// A single-pick searchable list (v3.35): one value out of a long list, found by
// typing. Home's bursary form picks a country or region out of about 100
// median-income rows with it. Not PickList: that is a multi-pick for GET
// filter forms; this is one value in a write form.
//
// ⚖️ PLAIN HTML FIRST. The server render is a native <select> under the
// field's label, with an <optgroup> per group and disabled options (their
// reason in brackets), carrying the same name and id. With script off it is a
// working select that posts the same value. Once script runs the select is
// swapped for the combobox: a text box with no name, and a hidden input that
// carries the name and posts the committed value. Only one of the two is ever
// in the form, so the value never posts twice.
//
// ⚖️ IT IS ITS OWN FIELD. Like RadioGroup, it draws its label, hint, error and
// "required" itself (through Field), because the control under the label
// changes element when script runs, so a caller cannot wrap it in Field. Pass
// `id` for a name somebody chose; without one it takes a generated id.
//
// ⚖️ REQUIRED SITS ON THE TEXT BOX. A hidden input is never validated by the
// browser, so `required` goes on the box the reader types in. The box shows a
// label only when a value is committed (blur and Escape put the committed
// label back), so "box empty" and "no value" are the same thing.
//
// ⚖️ ARIA 1.2 COMBOBOX, LIST POPUP. The text box is role=combobox with
// aria-expanded, aria-controls and aria-activedescendant; focus never leaves
// it. The list is role=listbox; each heading is a role=group labelled by its
// heading; each row is role=option with aria-selected (the committed value)
// and aria-disabled.
//
// ⚖️ STATE IS A SHAPE. The committed row carries ✓; the row the keyboard is on
// carries a 3px inside rule at its left edge as well as the tint, the same mark
// as Ledger's open row; a disabled row is text-3 AND says why in words. None
// of the three is colour alone (the owner is colour blind).
//
// ⚖️ THE LIST STAYS BOUNDED. 280px and scrolls inside itself, like PickList,
// and the row the keyboard is on is kept in view.

export interface ComboboxProps {
  /** The form field name. The committed value posts under it (a hidden input). */
  name: string;
  /** The field label: mono caps, as Field. */
  label: ReactNode;
  options: readonly ComboboxOption[];
  /** Controlled: the committed value. Pair with onChange. */
  value?: string | null;
  /** Uncontrolled: the value on first render (a server form). */
  defaultValue?: string | null;
  /** The new value on a pick, or null when the reader clears the box. */
  onChange?: (value: string | null) => void;
  /** In the empty box, and the blank first option of the no-script select. Default "Choose one". */
  placeholder?: string;
  /** The control's id (Field's). Default: a generated id. */
  id?: string;
  /** One line under the control. */
  hint?: ReactNode;
  /** Under the control, behind ✕. Sets aria-invalid. */
  error?: ReactNode;
  /** Adds the word "required" after the label and `required` on the control. */
  required?: boolean;
  disabled?: boolean;
  /** Extra ids to describe the control, read before the error and hint (Field joins them that way). */
  "aria-describedby"?: string;
  className?: string;
}

/** The ids of the parts, from the control's id. */
export function comboboxIds(id: string): { listbox: string; option: (index: number) => string; group: (index: number) => string } {
  return {
    listbox: `${id}-listbox`,
    option: (i) => `${id}-option-${i}`,
    group: (i) => `${id}-group-${i}`,
  };
}

/** A disabled option's text in the no-script select: "Iceland (Waiting for approval)". */
export function nativeOptionLabel(o: ComboboxOption): string {
  return o.disabled && o.reason ? `${o.label} (${o.reason})` : o.label;
}

/** The no-script control: a native select with optgroups. */
function NativeSelect({
  id,
  name,
  options,
  value,
  placeholder,
  required,
  disabled,
  ...aria
}: {
  id: string;
  name: string;
  options: readonly ComboboxOption[];
  value: string | null;
  placeholder: string;
  required?: boolean;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <div className="relative min-w-0" data-combobox-fallback="">
      <select
        id={id}
        name={name}
        defaultValue={value ?? ""}
        required={required || undefined}
        disabled={disabled || undefined}
        aria-invalid={aria["aria-invalid"] || undefined}
        aria-describedby={aria["aria-describedby"]}
        className="field-control"
      >
        <option value="">{placeholder}</option>
        {comboboxGroups(options).map((g) => {
          const rows = g.options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled || undefined}>
              {nativeOptionLabel(o)}
            </option>
          ));
          return g.group === null ? rows : (
            <optgroup key={`g:${g.group}`} label={g.group}>
              {rows}
            </optgroup>
          );
        })}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-text-3">
        ▾
      </span>
    </div>
  );
}

export interface ComboboxListProps {
  id: string;
  label: string;
  options: readonly ComboboxOption[];
  state: ComboboxState;
  onPick?: (value: string) => void;
  onHover?: (value: string) => void;
}

/**
 * The open list, drawn from the state. Exported for the render test (the
 * package has no DOM in its test run); not part of the package API.
 */
export function ComboboxList({ id, label, options, state, onPick, onHover }: ComboboxListProps) {
  const ids = comboboxIds(id);
  const index = new Map(options.map((o, i) => [o.value, i]));
  const groups = comboboxGroups(comboboxVisible(options, state));
  return (
    <div
      hidden={!state.open || undefined}
      className="absolute left-0 right-0 top-full z-30 mt-[2px] border border-border bg-surface"
      data-combobox-popup=""
    >
      <div
        id={ids.listbox}
        role="listbox"
        aria-label={label}
        className="flex max-h-[280px] flex-col overflow-y-auto overscroll-contain py-1"
        data-combobox-options=""
      >
        {groups.map((g, gi) => {
          const rows = g.options.map((o) => {
            const selected = o.value === state.value;
            const active = o.value === state.active;
            const i = index.get(o.value) ?? 0;
            return (
              <div
                key={o.value}
                id={ids.option(i)}
                role="option"
                aria-selected={selected}
                aria-disabled={o.disabled || undefined}
                data-active={active || undefined}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => !o.disabled && !active && onHover?.(o.value)}
                onClick={() => !o.disabled && onPick?.(o.value)}
                className={`flex items-start gap-2 px-2 py-1 text-[length:var(--density-body)] leading-[1.4] ${
                  o.disabled ? "cursor-not-allowed text-text-3" : "cursor-pointer text-text"
                } ${active ? "bg-[var(--color-accent-tint)] shadow-[inset_3px_0_0_var(--color-accent-mark)]" : ""}`}
              >
                <span aria-hidden className="w-3 shrink-0 font-mono text-[11px] font-bold leading-[1.6]">
                  {selected ? "✓" : ""}
                </span>
                <span className="min-w-0 flex-1">
                  {o.label}
                  {o.hint && <span className="block text-[12px] leading-[1.4] text-text-3">{o.hint}</span>}
                </span>
                {o.disabled && o.reason && (
                  <span className="shrink-0 pt-[2px] font-mono text-[10px] uppercase leading-[1.2] tracking-[0.14em] text-text-3">
                    {o.reason}
                  </span>
                )}
              </div>
            );
          });
          if (g.group === null) return rows;
          return (
            <div key={`g:${g.group}`} role="group" aria-labelledby={ids.group(gi)} className="flex flex-col">
              <div
                id={ids.group(gi)}
                role="presentation"
                className="px-2 pb-1 pt-2 font-mono text-[10px] font-medium uppercase leading-[1.2] tracking-[0.14em] text-text-3"
              >
                {g.group}
              </div>
              {rows}
            </div>
          );
        })}
      </div>
      {groups.length === 0 && (
        <p role="status" className="px-2 py-1 text-[13px] text-text-3">
          Nothing matches.
        </p>
      )}
    </div>
  );
}

/** Field clones its one child with these; the control forwards them to the text box. */
interface ControlWiring {
  id?: string;
  required?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

export interface ComboboxControlProps extends ControlWiring {
  name: string;
  listLabel: string;
  options: readonly ComboboxOption[];
  value: string | null | undefined;
  defaultValue: string | null;
  onChange?: (value: string | null) => void;
  placeholder: string;
  disabled: boolean;
}

/**
 * The scripted control: the text box, the hidden input that posts, and the
 * list. Exported for the render test; not part of the package API.
 */
export function ComboboxControl({
  id = "",
  required,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  name,
  listLabel,
  options,
  value,
  defaultValue,
  onChange,
  placeholder,
  disabled,
}: ComboboxControlProps) {
  const ids = comboboxIds(id);
  const controlled = value !== undefined;
  const [state, setState] = useState<ComboboxState>(() => comboboxInit(options, controlled ? value : defaultValue));
  const listRef = useRef<HTMLDivElement>(null);

  // A controlled value moved from outside.
  useEffect(() => {
    if (controlled) setState((s) => (s.value === value ? s : comboboxStep(options, s, { type: "sync", value })));
  }, [controlled, value, options]);

  const activeIndex = state.open && state.active !== null ? options.findIndex((o) => o.value === state.active) : -1;

  // Keep the row the keyboard is on in view inside the 280px box.
  useEffect(() => {
    if (activeIndex === -1) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[id="${ids.option(activeIndex)}"]`);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, id]);

  const send = (event: ComboboxEvent) => {
    const next = comboboxStep(options, state, event);
    if (next === state) return;
    setState(next);
    if (next.value !== state.value) onChange?.(next.value);
  };

  return (
    <div ref={listRef} className="relative min-w-0" data-combobox="">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={state.open}
        aria-controls={ids.listbox}
        aria-activedescendant={activeIndex === -1 ? undefined : ids.option(activeIndex)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        required={required || undefined}
        disabled={disabled || undefined}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={state.text}
        onFocus={() => send({ type: "focus" })}
        onClick={() => !state.open && send({ type: "focus" })}
        onBlur={() => send({ type: "blur" })}
        onChange={(e) => send({ type: "type", text: e.target.value })}
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          if (!comboboxHandlesKey(state, e.key)) return;
          e.preventDefault();
          // Escape on an open list closes the list only, not a Drawer round it.
          if (e.key === "Escape") e.stopPropagation();
          send({ type: "key", key: e.key });
        }}
        className="field-control pr-8"
      />
      <span aria-hidden className="pointer-events-none absolute right-3 top-[15px] -translate-y-1/2 font-mono text-[11px] text-text-3">
        {state.open ? "▴" : "▾"}
      </span>
      <input type="hidden" name={name} value={(controlled ? value : state.value) ?? ""} />
      <ComboboxList
        id={id}
        label={listLabel}
        options={options}
        state={state}
        onPick={(v) => send({ type: "pick", value: v })}
        onHover={(v) => setState((s) => ({ ...s, active: v }))}
      />
    </div>
  );
}

/** A plain-text name for the list from the label, when the label is text. */
function textOf(node: ReactNode): string {
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}

export function Combobox({
  name,
  label,
  options,
  value,
  defaultValue = null,
  onChange,
  placeholder = "Choose one",
  id: givenId,
  hint,
  error,
  required = false,
  disabled = false,
  "aria-describedby": describedBy,
  className = "",
}: ComboboxProps) {
  const autoId = useId();
  const id = givenId ?? autoId;
  const [script, setScript] = useState(false);
  useEffect(() => setScript(true), []);

  const committed = value !== undefined ? value : defaultValue;
  // Field wires the id, "required", aria-invalid and the hint and error ids
  // into its one child; the caller's own described-by is joined after them.
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required} className={className}>
      {script ? (
        <ComboboxControl
          aria-describedby={joinIds(describedBy)}
          name={name}
          listLabel={textOf(label) || name}
          options={options}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
        />
      ) : (
        <NativeSelect
          id={id}
          name={name}
          options={options}
          value={committed}
          placeholder={placeholder}
          disabled={disabled}
          aria-describedby={joinIds(describedBy)}
        />
      )}
    </Field>
  );
}

