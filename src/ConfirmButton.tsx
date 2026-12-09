/** @jsxRuntime automatic */
"use client";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { buttonClassName, type ButtonVariant } from "./button-logic";
import { confirmStep, type ConfirmState } from "./confirm-logic";

/** `Button confirm` (v3.20): what the second step says. */
export interface ButtonConfirm {
  /** The question, one line: "Archive this record?" */
  title: ReactNode;
  /** What happens, and whether it can be undone. */
  body?: ReactNode;
  /** The confirming button's verb: "Archive". Never "OK" or "Yes". */
  verb: string;
  /** The way out. Default "Cancel". */
  cancel?: string;
}

/**
 * The two-step button: the first click opens a small confirm panel under the
 * button (the question, what happens, the verb and Cancel); the verb runs the
 * action. Focus moves to Cancel, the safe choice; Esc or a click elsewhere
 * backs out and returns focus to the button. Rendered by `Button` when
 * `confirm` is set; not exported on its own.
 */
export function ConfirmButton({
  confirm,
  variant = "secondary",
  className,
  children,
  onClick,
  type = "button",
  name,
  value,
  form,
  formAction,
  disabled,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
  confirm: ButtonConfirm;
  variant?: ButtonVariant;
  className: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<ConfirmState>("idle");
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const armed = state === "armed";

  useEffect(() => {
    if (!armed) return;
    cancelRef.current?.focus();
    const onDown = (e: globalThis.MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setState((s) => confirmStep(s, "outside").state);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setState((s) => confirmStep(s, "escape").state);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [armed]);

  // The verb keeps the trigger's register (a danger trigger confirms in
  // danger); a ghost trigger confirms as a secondary, so the verb has an edge.
  const verbVariant: ButtonVariant = variant === "ghost" ? "secondary" : variant;

  return (
    <span ref={wrap} className="relative inline-flex" data-confirm={state}>
      <button
        {...rest}
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={armed}
        aria-controls={armed ? id : undefined}
        onClick={() => setState((s) => confirmStep(s, "press").state)}
        className={className}
      >
        {children}
      </button>
      {armed && (
        <span
          id={id}
          role="alertdialog"
          aria-labelledby={`${id}-t`}
          aria-describedby={confirm.body ? `${id}-b` : undefined}
          data-confirm-panel=""
          className="absolute right-0 top-full z-30 mt-1 flex w-[320px] max-w-[calc(100vw-32px)] flex-col gap-2 border border-border-strong bg-surface-2 p-4 text-left normal-case tracking-normal"
        >
          <span id={`${id}-t`} className="text-[14px] font-medium leading-[1.3] text-text">
            {confirm.title}
          </span>
          {confirm.body && (
            <span id={`${id}-b`} className="text-[13px] leading-[1.45] text-text-2">
              {confirm.body}
            </span>
          )}
          <span className="mt-2 flex flex-wrap justify-end gap-2">
            <button
              ref={cancelRef}
              type="button"
              onClick={() => {
                setState((s) => confirmStep(s, "cancel").state);
                trigger.current?.focus();
              }}
              className={buttonClassName({ variant: "ghost" })}
            >
              {confirm.cancel ?? "Cancel"}
            </button>
            <button
              type={type}
              name={name}
              value={value}
              form={form}
              formAction={formAction}
              data-confirm-verb=""
              onClick={(e: MouseEvent<HTMLButtonElement>) => {
                const step = confirmStep(state, "confirm");
                setState(step.state);
                if (step.fire) onClick?.(e);
              }}
              className={buttonClassName({ variant: verbVariant })}
            >
              {confirm.verb}
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
