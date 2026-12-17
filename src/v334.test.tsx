/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup as html } from "react-dom/server";
import { HScroll } from "./HScroll";

// v3.34: the bottom scrollbar of a wide table floats at the foot of the window
// while the table is on screen (Kelly Robinson, 16 Dec 2026).
describe("HScroll floating bottom bar", () => {
  const out = html(
    <HScroll>
      <table />
    </HScroll>,
  );
  it("keeps the top mirror and adds a bottom mirror after the table", () => {
    expect(out.indexOf('data-hscroll-top=""')).toBeLessThan(out.indexOf("<table"));
    expect(out.indexOf('data-hscroll-bottom=""')).toBeGreaterThan(out.indexOf("<table"));
  });
  it("the bottom mirror sticks to the foot of the window on the surface colour", () => {
    const bottom = out.slice(out.lastIndexOf("<div", out.indexOf('data-hscroll-bottom=""')));
    expect(bottom).toMatch(/class="[^"]*sticky bottom-0[^"]*bg-surface/);
    expect(bottom).toContain('aria-hidden="true"');
  });
  it("before measuring, both mirrors are hidden and the table keeps its own bar", () => {
    expect(out.match(/hidden"/g)?.length).toBe(2);
    expect(out).not.toContain("scrollbar-width:none");
  });
});
