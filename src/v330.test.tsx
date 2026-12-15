/** @jsxRuntime automatic */
// v3.30: FilterDimension.select forces a select on a short single-pick row.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Filters } from "./Filters";

const row = (extra: object = {}) => ({
  key: "roll",
  label: "Roll to file",
  options: [
    { value: "2w", label: "Last 2 weeks" },
    { value: "4w", label: "Last 4 weeks" },
  ],
  selected: [],
  ...extra,
});

describe("FilterDimension.select", () => {
  for (const layout of ["bar", "rail"] as const) {
    it(`draws a short row as a select when asked (${layout})`, () => {
      const html = renderToStaticMarkup(<Filters layout={layout} dimensions={[row({ select: true })]} onChange={() => {}} />);
      expect(html).toContain("<select");
    });
    it(`leaves a short row as options by default (${layout})`, () => {
      const html = renderToStaticMarkup(<Filters layout={layout} dimensions={[row()]} onChange={() => {}} />);
      expect(html).not.toContain("<select");
    });
  }
  it("ignores select on a multi row in the rail", () => {
    const html = renderToStaticMarkup(<Filters layout="rail" dimensions={[row({ select: true, multi: true })]} onChange={() => {}} />);
    expect(html).not.toContain("<select");
  });
});
