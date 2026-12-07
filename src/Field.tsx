/** @jsxRuntime automatic */
import { cloneElement, isValidElement } from "react";
import type {
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

// Form fields (v3.18): the first write screens in the app layer (Leadership
// Targets, then every "Add …" panel the estate hand-styles today).
//
// ⚖️ SERVER-SAFE. No hooks, no context, no "use client": a server page can
// render a form directly and post it to a server action. Field wires its
// control by CLONING it with the ids, the way KpiRow clones its tiles,
// because a context would be a client-only API (the v3.2.0 break).
//
// ⚖️ THE CALLER GIVES THE id. `useId` is not available in a server component,
// and a field's id is also what a test, a label elsewhere and an error summary
// point at, so it should be a name somebody chose.
//
// 🔴 A LABEL FOR EVERY CONTROL. `<label for>` names the control; the hint and
// the error are joined to it with `aria-describedby`; an error also sets
// `aria-invalid`. The required marker is a WORD ("required"), never an
// asterisk and never colour.
//
// ⛔ THE ERROR IS NEVER HUE ALONE. The control's border turns --color-bad,
// and the field prints the message under it behind the error glyph (✕), the
// same glyph Status uses, so a colour-blind reader reads it from the shape
// and the words.

/** The ids a field's parts carry, from the control's id. */
export function fieldIds(id: string): { hint: string; error: string; unit: string } {
  return { hint: `${id}-hint`, error: `${id}-error`, unit: `${id}-unit` };
}

/** Join id lists for aria-describedby, dropping blanks. Undefined when empty. */
export function joinIds(...ids: (string | undefined | null | false)[]): string | undefined {
  const out = ids.filter((x): x is string => typeof x === "string" && x.trim() !== "").join(" ");
  return out === "" ? undefined : out;
}

export interface FieldProps {
  /** The control's id. Required: see above. */
  id: string;
  /** Mono caps, 10px, text-3. The name of the value, sentence case as written. */
  label: ReactNode;
  /** One line under the control, 12px text-3: what to enter, or what it changes. */
  hint?: ReactNode;
  /** The error, under the control, behind the error glyph. Sets aria-invalid. */
  error?: ReactNode;
  /** Adds the word "required" after the label and `required` on the control. */
  required?: boolean;
  /** One control: Input, Select, Textarea, or a native one. */
  children: ReactElement;
  className?: string;
}

type ControlProps = {
  id?: string;
  required?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function Field({ id, label, hint, error, required = false, children, className = "" }: FieldProps) {
  const ids = fieldIds(id);
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== "";
  const hasError = error !== undefined && error !== null && error !== false && error !== "";
  // The error is read first: it is the thing to fix.
  const describedBy = joinIds(hasError && ids.error, hasHint && ids.hint);
  const control = isValidElement<ControlProps>(children)
    ? cloneElement(children, {
        id,
        required: required || children.props.required || undefined,
        "aria-invalid": hasError ? true : children.props["aria-invalid"],
        "aria-describedby": joinIds(children.props["aria-describedby"], describedBy),
      })
    : children;

  return (
    <div className={`flex min-w-0 flex-col gap-[6px] ${className}`} data-field="">
      <label
        htmlFor={id}
        className="font-mono text-[10px] font-medium uppercase leading-[1.2] tracking-[0.14em] text-text-3"
      >
        {label}
        {required && <span className="ml-[6px] normal-case tracking-[0.06em]">required</span>}
      </label>
      {control}
      {hasHint && (
        <span id={ids.hint} className="text-[12px] leading-[1.4] text-text-3">
          {hint}
        </span>
      )}
      {hasError && (
        <span id={ids.error} className="inline-flex items-baseline gap-1 text-[12px] leading-[1.4] text-bad" data-field-error="">
          <span aria-hidden className="font-bold">
            ✕
          </span>
          <span>{error}</span>
        </span>
      )}
    </div>
  );
}

const CONTROL = "field-control";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /**
   * A unit after the value, in its own box joined to the input: "% of leads",
   * "A$", "students". Mono 11, text-3. Read with the input: its id joins the
   * input's aria-describedby (needs an `id`, which Field supplies).
   */
  unit?: ReactNode;
  /** Plex Mono for a key, a code, a number or a date. ⛔ Not for prose. */
  mono?: boolean;
}

export function Input({ unit, mono = false, className = "", type = "text", ...rest }: InputProps) {
  const hasUnit = unit !== undefined && unit !== null && unit !== false && unit !== "";
  const unitId = hasUnit && rest.id ? fieldIds(rest.id).unit : undefined;
  const input = (
    <input
      type={type}
      {...rest}
      aria-describedby={joinIds(rest["aria-describedby"], unitId)}
      data-mono={mono || undefined}
      data-unit={hasUnit || undefined}
      className={`${CONTROL} ${className}`.trim()}
    />
  );
  if (!hasUnit) return input;
  return (
    <div className="flex min-w-0">
      {input}
      <span id={unitId} className="field-unit">
        {unit}
      </span>
    </div>
  );
}

export interface SelectOption {
  value: string;
  label?: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size" | "multiple"> {
  /** The options, for a fixed vocabulary. Or pass `<option>` children. */
  options?: SelectOption[];
  /** Plex Mono for keys: `stage_target`, `accredited_grad_cert`. */
  mono?: boolean;
  children?: ReactNode;
}

/**
 * A native select in the control box. ⚖️ NATIVE, so the keyboard, the
 * platform picker and a screen reader all work with no script. The platform
 * arrow is removed (it renders differently on every OS and rounds on some)
 * and a text glyph stands in, in text-3: a shape, not a colour.
 */
export function Select({ options, mono = false, className = "", children, ...rest }: SelectProps) {
  return (
    <div className="relative min-w-0">
      <select {...rest} data-mono={mono || undefined} className={`${CONTROL} ${className}`.trim()}>
        {options
          ? options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label ?? o.value}
              </option>
            ))
          : children}
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-text-3"
      >
        ▾
      </span>
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Plex Mono. ⛔ Rarely right: a note is prose and takes the body face. */
  mono?: boolean;
}

/** A wrapping text box: 72px minimum, resizes vertically, body face. */
export function Textarea({ mono = false, className = "", rows = 3, ...rest }: TextareaProps) {
  return <textarea rows={rows} {...rest} data-mono={mono || undefined} className={`${CONTROL} ${className}`.trim()} />;
}
