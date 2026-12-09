/** @jsxRuntime automatic */
import type { InputHTMLAttributes, ReactNode } from "react";
import { fieldIds, joinIds } from "./Field";

// Checkboxes and radios (v3.20), the choice controls the form parts lacked.
// A single `Checkbox` or `Radio` sits inside `Field` like any control (Field
// passes the id and the described-by); a set of them is a `CheckboxGroup` or
// a `RadioGroup`, which is its own fieldset with the Field look: the legend
// in mono caps, the hint, the error behind ✕, and "required" as a word.
//
// ⚖️ SQUARE, AND THE STATE IS A SHAPE. Both boxes are square, like everything
// else. Checked fills with the bright mark AND draws a glyph: ✓ in a
// checkbox, a solid square in a radio. The glyph, not the fill, is what says
// "on", so the state reads without color (the owner is color blind).
//
// ⚖️ NATIVE INPUTS. appearance:none on a real <input>, so the keyboard
// (Space, arrows within a radio group), form posting and a screen reader all
// work with no script. Server-safe: no hooks, no context, no "use client".

const BOX =
  "peer m-0 h-4 w-4 shrink-0 cursor-[inherit] appearance-none border border-border-strong bg-surface-2 checked:border-accent-mark checked:bg-accent-mark disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] aria-[invalid=true]:border-bad";
const LABEL_ROW =
  "inline-flex min-w-0 cursor-pointer items-start gap-2 text-[length:var(--density-body)] leading-[1.4] text-text has-[:disabled]:cursor-not-allowed has-[:disabled]:text-text-3";
const LEGEND = "mb-[6px] p-0 font-mono text-[10px] font-medium uppercase leading-[1.2] tracking-[0.14em] text-text-3";

export interface ChoiceProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  /** The words beside the box. */
  label?: ReactNode;
  /** A second line under the label, 12px text-3. */
  hint?: ReactNode;
}

function ChoiceControl({ kind, label, hint, className = "", ...rest }: ChoiceProps & { kind: "checkbox" | "radio" }) {
  const hintId = hint && rest.id ? `${rest.id}-choice-hint` : undefined;
  return (
    <label className={`${LABEL_ROW} ${className}`.trim()} data-choice={kind}>
      <span className="relative mt-[2px] inline-flex h-4 w-4 shrink-0">
        <input type={kind} {...rest} aria-describedby={joinIds(rest["aria-describedby"], hintId)} className={BOX} />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden items-center justify-center font-mono text-[11px] font-bold leading-none text-accent-ink peer-checked:flex"
        >
          {kind === "checkbox" ? "✓" : <span className="block h-2 w-2 bg-accent-ink" />}
        </span>
      </span>
      {(label || hint) && (
        <span className="min-w-0">
          {label}
          {hint && (
            <span id={hintId} className="block text-[12px] leading-[1.4] text-text-3">
              {hint}
            </span>
          )}
        </span>
      )}
    </label>
  );
}

/** One checkbox with its label. Inside a Field, or on its own. */
export function Checkbox(props: ChoiceProps) {
  return <ChoiceControl kind="checkbox" {...props} />;
}

/** One radio with its label. Usually inside a RadioGroup. */
export function Radio(props: ChoiceProps) {
  return <ChoiceControl kind="radio" {...props} />;
}

export interface ChoiceOption {
  value: string;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}

interface ChoiceGroupBase {
  /** The fieldset's id; each option's input is `<id>-<index>`. */
  id: string;
  /** The `name` every input posts under. Default: the id. */
  name?: string;
  /** The legend: mono caps, as a Field label. */
  label: ReactNode;
  hint?: ReactNode;
  /** Behind ✕, under the options. Sets aria-invalid on each input. */
  error?: ReactNode;
  /** Adds the word "required" after the legend (and `required` on each radio). */
  required?: boolean;
  options: ChoiceOption[];
  /** Options on one line, wrapping, instead of one per line. */
  inline?: boolean;
  className?: string;
}

export interface CheckboxGroupProps extends ChoiceGroupBase {
  /** Controlled: the checked values. Pair with onChange. */
  value?: readonly string[];
  /** Uncontrolled: the values checked on first render (a server form). */
  defaultValue?: readonly string[];
  /** The next checked values, in option order. Needs a client caller. */
  onChange?: (next: string[]) => void;
}

export interface RadioGroupProps extends ChoiceGroupBase {
  value?: string;
  defaultValue?: string;
  onChange?: (next: string) => void;
}

const has = (v: unknown) => v !== undefined && v !== null && v !== false && v !== "";

function GroupShell({
  id,
  label,
  hint,
  error,
  required,
  inline,
  className = "",
  role,
  children,
}: ChoiceGroupBase & { role?: string; children: ReactNode }) {
  const ids = fieldIds(id);
  return (
    <fieldset
      id={id}
      role={role}
      aria-describedby={joinIds(has(error) && ids.error, has(hint) && ids.hint)}
      className={`m-0 flex min-w-0 flex-col border-0 p-0 ${className}`.trim()}
      data-field=""
    >
      <legend className={LEGEND}>
        {label}
        {required && <span className="ml-[6px] normal-case tracking-[0.06em]">required</span>}
      </legend>
      <div className={inline ? "flex flex-wrap gap-x-6 gap-y-2" : "flex flex-col gap-2"}>{children}</div>
      {has(hint) && (
        <span id={ids.hint} className="mt-[6px] text-[12px] leading-[1.4] text-text-3">
          {hint}
        </span>
      )}
      {has(error) && (
        <span id={ids.error} className="mt-[6px] inline-flex items-baseline gap-1 text-[12px] leading-[1.4] text-bad" data-field-error="">
          <span aria-hidden className="font-bold">
            ✕
          </span>
          <span>{error}</span>
        </span>
      )}
    </fieldset>
  );
}

/** The next checked values after one box changes, in option order. */
export function nextChecked(options: readonly ChoiceOption[], current: readonly string[], value: string, checked: boolean): string[] {
  const set = new Set(current);
  if (checked) set.add(value);
  else set.delete(value);
  return options.map((o) => o.value).filter((v) => set.has(v));
}

export function CheckboxGroup(props: CheckboxGroupProps) {
  const { id, name = props.id, options, value, defaultValue, onChange, error } = props;
  return (
    <GroupShell {...props}>
      {options.map((o, i) => (
        <Checkbox
          key={o.value}
          id={`${id}-${i}`}
          name={name}
          value={o.value}
          label={o.label}
          hint={o.hint}
          disabled={o.disabled}
          aria-invalid={has(error) || undefined}
          {...(value !== undefined
            ? {
                checked: value.includes(o.value),
                onChange: (e: { target: { checked: boolean } }) => onChange?.(nextChecked(options, value, o.value, e.target.checked)),
                readOnly: onChange ? undefined : true,
              }
            : { defaultChecked: defaultValue?.includes(o.value) })}
        />
      ))}
    </GroupShell>
  );
}

export function RadioGroup(props: RadioGroupProps) {
  const { id, name = props.id, options, value, defaultValue, onChange, error, required } = props;
  return (
    <GroupShell {...props} role="radiogroup">
      {options.map((o, i) => (
        <Radio
          key={o.value}
          id={`${id}-${i}`}
          name={name}
          value={o.value}
          label={o.label}
          hint={o.hint}
          disabled={o.disabled}
          required={required || undefined}
          aria-invalid={has(error) || undefined}
          {...(value !== undefined
            ? {
                checked: value === o.value,
                onChange: () => onChange?.(o.value),
                readOnly: onChange ? undefined : true,
              }
            : { defaultChecked: defaultValue === o.value })}
        />
      ))}
    </GroupShell>
  );
}
