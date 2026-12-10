/** @jsxRuntime automatic */
// v3.25: PickList, the searchable multi-pick for long filter rows.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PickList, pickMatches, pickSummary } from "./PickList";
import { FilterForm } from "./FilterForm";

const opts = Array.from({ length: 12 }, (_, i) => ({ value: `k${i}`, label: i === 3 ? "Pay data approver" : `Role ${i}` }));

describe("pickSummary", () => {
  it("names none, one, or counts and names several", () => {
    expect(pickSummary([], "Any role")).toBe("Any role");
    expect(pickSummary(["Mentor"])).toBe("Mentor");
    expect(pickSummary(["Mentor", "Pay data approver"])).toBe("2 picked · Mentor, Pay data approver");
  });
});

describe("pickMatches", () => {
  it("matches every word in any order, ignoring case and accents", () => {
    expect(pickMatches("Pay data approver", "approver pay")).toBe(true);
    expect(pickMatches("Pay data approver", "PAY")).toBe(true);
    expect(pickMatches("Élodie", "elo")).toBe(true);
    expect(pickMatches("Pay data approver", "bursary")).toBe(false);
    expect(pickMatches("Anything", "  ")).toBe(true);
  });
});

describe("PickList server render (no script)", () => {
  const html = renderToStaticMarkup(<PickList name="role" label="Roles" options={opts} selected={["k3"]} none="Any role" />);
  it("is a closed details with the summary", () => {
    expect(html).toMatch(/^<details/);
    expect(html).not.toMatch(/^<details[^>]*open/);
    expect(html).toContain("Pay data approver");
  });
  it("draws every option as a named checkbox, the pick checked", () => {
    expect((html.match(/name="role"/g) ?? []).length).toBe(12);
    expect(html).toMatch(/value="k3"[^>]*checked=""|checked=""[^>]*value="k3"/);
  });
  it("draws no find box until script runs, and the find box would carry no name", () => {
    expect(html).not.toContain('type="search"');
  });
  it("bounds the list so it scrolls", () => {
    expect(html).toContain("max-h-[280px]");
    expect(html).toContain("overflow-y-auto");
  });
});

describe("FilterForm uses PickList only for long multi rows", () => {
  it("keeps chips for six or fewer", () => {
    const short = renderToStaticMarkup(<FilterForm rows={[{ key: "r", label: "R", multi: true, options: opts.slice(0, 6), selected: [] }]} />);
    expect(short).not.toContain("data-pick-list");
  });
  it("passes the none wording", () => {
    const long = renderToStaticMarkup(<FilterForm rows={[{ key: "r", label: "Roles", multi: true, options: opts, selected: [], none: "Any role" }]} />);
    expect(long).toContain("data-pick-list");
    expect(long).toContain("Any role");
  });
});
