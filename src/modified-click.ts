/**
 * True for a click the browser should handle itself: a new tab or window
 * (cmd/ctrl/shift/alt) or a middle click. SubNav and Breadcrumb only take over
 * a plain left click, so "open in new tab" always keeps working.
 */
export function isModifiedClick(e: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  button: number;
}): boolean {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1;
}
