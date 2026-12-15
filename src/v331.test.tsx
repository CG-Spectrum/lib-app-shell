/** @jsxRuntime automatic */
// v3.31: StatusIcon on Lucide shapes; student signals, risk and Academic Ops' flags.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusIcon, STATUS_ICON_MEANING, type StatusIconName } from "./StatusIcon";

const NAMES = Object.keys(STATUS_ICON_MEANING) as StatusIconName[];
const draw = (name: StatusIconName) =>
  renderToStaticMarkup(<StatusIcon name={name} tone="neutral" label="x" />).match(/<svg[\s\S]*<\/svg>/)![0];

describe("StatusIcon 3.31", () => {
  it("carries the student signals, risk and the Academic Ops flags", () => {
    for (const n of ["academic", "withdrawal", "past-due", "absence", "extension", "last-opened", "risk", "register", "grade", "u18", "lss", "rpl", "consent", "returning"] as const) {
      expect(NAMES).toContain(n);
    }
  });

  it("draws on Lucide's grid: 24 units, 2px round strokes, no fill", () => {
    const svg = draw("risk");
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('stroke-width="2"');
    expect(svg).toContain('stroke-linecap="round"');
    expect(svg).toContain('fill="none"');
  });

  it("🔴 Under 18 and Learning Support are Academic Ops' exact paths (scheduling FlagBadges)", () => {
    expect(draw("u18")).toContain('d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"');
    expect(draw("lss")).toContain('d="m2 15 6 6"');
    expect(draw("consent")).toContain('d="M18.42 9.61a2.1 2.1 0 1 1 2.97 2.97L16.95 17 13 18l.99-3.95 4.43-4.44Z"');
    expect(draw("returning")).toContain('d="M9 14 4 9l5-5"');
  });

  it("every name has its own shape, whatever the tone", () => {
    expect(new Set(NAMES.map(draw)).size).toBe(NAMES.length);
  });
});
