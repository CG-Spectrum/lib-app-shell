/** @jsxRuntime automatic */
/**
 * The date-range and search rows (v3.14). Rule 6: a range picker, never chips.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Filters, RangePicker } from "./Filters";
import {
  formatDay,
  formatRange,
  isIsoDate,
  isValidRange,
  matchPreset,
  standardRangePresets,
} from "./filters-logic";

describe("range logic", () => {
  const presets = standardRangePresets("2026-12-07");

  it("standard presets are inclusive of today", () => {
    expect(presets.find((p) => p.key === "7d")).toMatchObject({ from: "2026-12-01", to: "2026-12-07" });
    expect(presets.find((p) => p.key === "90d")).toMatchObject({ from: "2026-09-09", to: "2026-12-07" });
    expect(presets.find((p) => p.key === "mtd")).toMatchObject({ from: "2026-12-01" });
    expect(presets.find((p) => p.key === "ytd")).toMatchObject({ from: "2026-01-01" });
  });

  it("crosses a year boundary without a time-zone slip", () => {
    expect(standardRangePresets("2027-01-03").find((p) => p.key === "7d")?.from).toBe("2026-12-28");
  });

  it("refuses a non-date today rather than computing garbage", () => {
    expect(() => standardRangePresets("07/12/2026")).toThrow();
  });

  it("formats with the preset name AND the resolved dates, year once when shared", () => {
    expect(formatRange({ from: "2026-09-09", to: "2026-12-07" }, presets)).toBe("Last 90 days · 9 Sep to 7 Dec 2026");
    expect(formatRange({ from: "2025-12-20", to: "2026-01-04" })).toBe("20 Dec 2025 to 4 Jan 2026");
    expect(formatRange({ from: "2026-03-01", to: "2026-03-01" })).toBe("1 Mar 2026");
    expect(formatRange(null)).toBe("All dates");
  });

  it("validity: real dates, from not after to", () => {
    expect(isValidRange({ from: "2026-01-01", to: "2026-01-31" })).toBe(true);
    expect(isValidRange({ from: "2026-02-01", to: "2026-01-31" })).toBe(false);
    expect(isValidRange({ from: "2026-02-30", to: "2026-03-01" })).toBe(false);
    expect(isValidRange({ from: "", to: "2026-03-01" })).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
  });

  it("matchPreset finds an exact preset only", () => {
    expect(matchPreset({ from: "2026-12-01", to: "2026-12-07" }, presets)?.key).toBe("7d");
    expect(matchPreset({ from: "2026-12-02", to: "2026-12-07" }, presets)).toBeNull();
    expect(formatDay("2026-12-07", false)).toBe("7 Dec");
  });
});

const html = (el: React.ReactElement) => renderToStaticMarkup(el);
const presets = standardRangePresets("2026-12-07");

describe("Filters with range and search rows", () => {
  const bar = (range: { from: string; to: string } | null, q: string) =>
    html(
      <Filters
        onChange={() => {}}
        onReset={() => {}}
        dimensions={[
          { kind: "search", key: "q", label: "Search", value: q, placeholder: "Page name or URL", onChange: () => {} },
          { kind: "range", key: "w", label: "Window", value: range, presets, onChange: () => {} },
          { key: "type", label: "Page type", options: [{ value: "l", label: "Landing", count: 8 }], selected: [] },
        ]}
      />,
    );

  it("renders rows in declared order, each with the shared 110px label column", () => {
    const out = bar(null, "");
    expect(out.indexOf("Search")).toBeLessThan(out.indexOf("Window"));
    expect(out.indexOf("Window")).toBeLessThan(out.indexOf("Page type"));
    expect(out.match(/width:110px/g)).toHaveLength(3);
  });

  it("🔴 a range is never chips: one trigger showing the resolved dates", () => {
    const out = bar({ from: "2026-09-09", to: "2026-12-07" }, "");
    expect(out).toContain("Last 90 days · 9 Sep to 7 Dec 2026");
    expect(out).toContain('aria-expanded="false"');
    // No chip per preset in the closed bar.
    expect(out).not.toContain("Last 7 days");
  });

  it("the search box is a labelled search input", () => {
    const out = bar(null, "spring");
    expect(out).toMatch(/<label for="[^"]+"[^>]*>Search<\/label>/);
    expect(out).toContain('type="search"');
    expect(out).toContain('value="spring"');
    expect(out).toContain('placeholder="Page name or URL"');
  });

  it("the summary line counts range and search as active dimensions", () => {
    const out = bar({ from: "2026-12-01", to: "2026-12-07" }, "open day");
    expect(out).toContain('2 active · &quot;open day&quot;, Last 7 days · 1 Dec to 7 Dec 2026');
    expect(out).toContain("Reset");
  });

  it("an empty search and an all-dates range are not active", () => {
    expect(bar(null, "  ")).not.toContain("active ·");
  });
});

describe("RangePicker open", () => {
  const open = (value: { from: string; to: string } | null) =>
    html(<RangePicker label="Window" value={value} presets={presets} onChange={() => {}} defaultOpen />);

  it("lists All dates first, then each preset with its dates", () => {
    const out = open(null);
    expect(out.indexOf("All dates")).toBeLessThan(out.indexOf("Last 7 days"));
    expect(out).toContain("1 Dec to 7 Dec 2026");
    expect(out).toContain('role="dialog"');
  });

  it("the selected preset takes aria-pressed; a custom range marks Custom selected", () => {
    expect(open({ from: "2026-12-01", to: "2026-12-07" })).toMatch(/aria-pressed="true"[^>]*><span[^>]*>Last 7 days/);
    expect(open({ from: "2026-12-02", to: "2026-12-05" })).toContain("Custom · selected");
  });

  it("not clearable drops All dates", () => {
    const out = html(<RangePicker label="W" value={null} presets={presets} onChange={() => {}} clearable={false} defaultOpen />);
    const dialog = out.split('role="dialog"')[1];
    expect(dialog).not.toContain("All dates");
  });

  it("square and shadowless: no rounded or shadow utilities", () => {
    expect(open(null)).not.toMatch(/rounded|shadow/);
  });
});
