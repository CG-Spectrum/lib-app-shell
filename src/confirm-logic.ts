// The confirm step for a destructive action (v3.20), kept pure so the rule is
// testable. See `Button confirm` and src/ConfirmButton.tsx.
//
// ⚖️ TWO CLICKS, NEVER A BROWSER DIALOG. The first click arms the action and
// shows what it will do; only the second, on the confirm verb, runs it.
// `window.confirm` blocks the page, cannot be styled, reads "OK / Cancel"
// instead of the verb, and some browsers let a reader silence it for good.

export type ConfirmState = "idle" | "armed";
export type ConfirmEvent = "press" | "confirm" | "cancel" | "escape" | "outside";

/**
 * One step. `fire` is true only for a confirm while armed: a confirm that
 * arrives without the first click never runs the action.
 */
export function confirmStep(state: ConfirmState, event: ConfirmEvent): { state: ConfirmState; fire: boolean } {
  if (event === "press") return { state: state === "idle" ? "armed" : "idle", fire: false };
  if (event === "confirm") return { state: "idle", fire: state === "armed" };
  return { state: "idle", fire: false };
}
