/** @jsxRuntime automatic */
// v3.29: StatusIcon, the estate's one set of status icons.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusIcon, STATUS_ICON_MEANING, countText, type StatusIconName } from "./StatusIcon";

const NAMES = Object.keys(STATUS_ICON_MEANING) as StatusIconName[];

describe("StatusIcon", () => {
  it("names itself with the word, as an image, and is focusable for the hover card", () => {
    const html = renderToStaticMarkup(<StatusIcon name="roll" tone="warning" label="Not filed · 2 rolls" count={2} />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Not filed · 2 rolls"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain(">2<");
  });

  it("🔴 error is the only filled tone: severity survives without colour", () => {
    for (const name of NAMES) {
      const err = renderToStaticMarkup(<StatusIcon name={name} tone="error" label="x" />);
      const warn = renderToStaticMarkup(<StatusIcon name={name} tone="warning" label="x" />);
      if (name === "no-data") continue; // a dashed outline by definition: never an error state
      expect(err, name).toContain('fill="currentColor"');
      expect(err).not.toBe(warn);
    }
  });

  it("every name draws a different shape", () => {
    const shapes = NAMES.map((n) => renderToStaticMarkup(<StatusIcon name={n} tone="neutral" label="x" />).replace(/data-tone="[^"]*"/, ""));
    expect(new Set(shapes).size).toBe(NAMES.length);
  });

  it("caps the count at 9+ and draws nothing for zero", () => {
    expect(countText(4)).toBe("4");
    expect(countText(12)).toBe("9+");
    expect(renderToStaticMarkup(<StatusIcon name="roll" tone="warning" label="x" count={0} />)).not.toContain("status-icon-n");
  });

  it("renders no hover card until hovered or focused", () => {
    expect(renderToStaticMarkup(<StatusIcon name="closed" tone="neutral" label="Closed" detail="Ended 3 Dec" />)).not.toContain("tooltip");
  });
});
