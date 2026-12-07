/** @jsxRuntime automatic */
/**
 * The v0.2 chart parts: the full five-series budget (three greys, accent,
 * info comparator, sage goodness), and the new kinds and marks.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Chart, ChartMultiples, ChartTable } from "./Chart";
import {
  CHART_SERIES_CEILING,
  SERIES_GREY,
  chartConfigError,
  chromaticSeriesCount,
  markerIndex,
  pointColour,
  seriesBudgetError,
  seriesColour,
  sharedCeiling,
  stackSegments,
  stackTotals,
  targetValues,
  xValueScale,
  type Series,
} from "./chart-logic";

const s = (key: string, extra: Partial<Series> = {}, values = [1, 2, 3]): Series => ({
  key,
  label: key,
  points: values.map((value, i) => ({ label: `P${i}`, value })),
  ...extra,
});

describe("the chromatic budget", () => {
  it("three greys, an accent and an info comparator is five, and fine", () => {
    const set = [s("a"), s("b"), s("c"), s("hero", { accent: true }), s("vs", { comparator: true })];
    expect(seriesBudgetError(set)).toBeNull();
    expect(chromaticSeriesCount(set)).toBe(2);
    expect(CHART_SERIES_CEILING).toBe(5);
  });

  it("the comparator takes --color-info and the good series takes sage", () => {
    const set = [s("hero", { accent: true }), s("vs", { comparator: true }), s("pos", { tone: "good" })];
    expect(seriesColour(set, 1)).toBe("var(--color-info)");
    expect(seriesColour(set, 2)).toBe("var(--color-good)");
  });

  it("⛔ an info comparator with no accent is refused: info is what the accent is compared against", () => {
    expect(seriesBudgetError([s("a"), s("vs", { comparator: true })])).toMatch(/no accent/);
  });

  it("⛔ two comparators is refused: info is a comparator, not a palette", () => {
    const err = seriesBudgetError([s("h", { accent: true }), s("x", { comparator: true }), s("y", { comparator: true })]);
    expect(err).toMatch(/comparator/);
  });

  it("⛔ three chromatic series is refused (accent + info + sage)", () => {
    const err = seriesBudgetError([s("h", { accent: true }), s("x", { comparator: true }), s("g", { tone: "good" })]);
    expect(err).toMatch(/Three chromatic/);
  });

  it("⛔ two sage series is refused", () => {
    expect(seriesBudgetError([s("g", { tone: "good" }), s("h", { tone: "good" })])).toMatch(/sage/);
  });

  it("a single sage series on its own is fine: the hard single-series case the standard names", () => {
    expect(seriesBudgetError([s("pass", { tone: "good" })])).toBeNull();
  });

  it("chromatic series do not spend the grey budget, and the greys after them keep their step", () => {
    const set = [s("a"), s("vs", { comparator: true }), s("b"), s("hero", { accent: true }), s("c")];
    expect(seriesBudgetError(set)).toBeNull();
    expect(seriesColour(set, 0)).toBe(SERIES_GREY[0]);
    expect(seriesColour(set, 2)).toBe(SERIES_GREY[1]);
    expect(seriesColour(set, 4)).toBe(SERIES_GREY[2]);
  });

  it("⛔ never generates a colour: every colour is a token reference", () => {
    const set = [s("a"), s("b"), s("c"), s("h", { accent: true }), s("v", { comparator: true })];
    for (let i = 0; i < set.length; i++) {
      expect(seriesColour(set, i)).toMatch(/^var\(--color-[a-z0-9-]+\)$/);
    }
  });
});

describe("accented points", () => {
  it("an accented point takes the mark; its siblings keep the series grey", () => {
    const set = [s("a", {}, [1, 2, 3])];
    set[0].points[1].accent = true;
    expect(pointColour(set, 0, set[0].points[1])).toBe("var(--color-accent-mark)");
    expect(pointColour(set, 0, set[0].points[0])).toBe(SERIES_GREY[0]);
    expect(seriesBudgetError(set)).toBeNull();
  });

  it("⛔ an accented point beside an accent series is two greens", () => {
    const set = [s("a"), s("h", { accent: true })];
    set[0].points[0].accent = true;
    expect(seriesBudgetError(set)).toMatch(/accent mark/);
  });

  it("⛔ two accented points is two greens", () => {
    const set = [s("a")];
    set[0].points[0].accent = true;
    set[0].points[2].accent = true;
    expect(seriesBudgetError(set)).toMatch(/accent mark/);
  });
});

describe("stacks", () => {
  const set = [s("a", {}, [2, 0, 5]), s("b", {}, [2, 4, 5])];

  it("totals per category", () => {
    expect(stackTotals(set)).toEqual([4, 4, 10]);
  });

  it("segments sit bottom up in declaration order", () => {
    expect(stackSegments(set, 0)).toEqual([
      { key: "a", seriesIndex: 0, y0: 0, y1: 2 },
      { key: "b", seriesIndex: 1, y0: 2, y1: 4 },
    ]);
  });

  it("share scales every category to 100", () => {
    const segs = stackSegments(set, 2, true);
    expect(segs[segs.length - 1].y1).toBeCloseTo(100);
    expect(segs[0].y1).toBeCloseTo(50);
  });

  it("an all-zero category is zero-height, not NaN", () => {
    const z = [s("a", {}, [0]), s("b", {}, [0])];
    for (const seg of stackSegments(z, 0, true)) {
      expect(Number.isFinite(seg.y1)).toBe(true);
    }
  });

  it("🔴 negatives clamp to zero: a stack is parts of a whole", () => {
    expect(stackTotals([s("a", {}, [-5]), s("b", {}, [3])])).toEqual([3]);
  });

  it("⛔ a previous-period series cannot stack", () => {
    expect(chartConfigError("stacked", [s("a"), s("b", { previous: true })])).toMatch(/cannot stack/);
    expect(chartConfigError("line", [s("a"), s("b", { previous: true })])).toBeNull();
  });
});

describe("targets, markers, ceilings", () => {
  it("a target curve contributes every non-null value", () => {
    expect(targetValues({ values: [1, null, 7] })).toEqual([1, 7]);
    expect(targetValues({ value: 4 })).toEqual([4]);
    expect(targetValues(undefined)).toEqual([]);
  });

  it("a marker resolves by label or by (fractional) index, and an unknown label is null", () => {
    expect(markerIndex("Mar", ["Jan", "Feb", "Mar"])).toBe(2);
    expect(markerIndex(1.5, ["Jan", "Feb", "Mar"])).toBe(1.5);
    expect(markerIndex("Dec", ["Jan"])).toBeNull();
  });

  it("the shared ceiling clears the largest multiple and any target", () => {
    expect(sharedCeiling([[s("a", {}, [40])], [s("b", {}, [400])]])).toBe(500);
    expect(sharedCeiling([[s("a", {}, [40])]], false, [90])).toBe(100);
    expect(sharedCeiling([[s("a", {}, [30]), s("b", {}, [30])]], true)).toBe(100);
  });

  it("xValueScale runs left to right and clamps", () => {
    expect(xValueScale(50, [0, 100], 200)).toBe(100);
    expect(xValueScale(150, [0, 100], 200)).toBe(200);
  });

  it("refuses configurations a kind cannot draw honestly", () => {
    expect(chartConfigError("hbar", [s("a")], { markers: [{ at: 0, label: "Today" }] })).toMatch(/Reference lines/);
    expect(chartConfigError("hbar", [s("a")], { target: { values: [1, 2] } })).toMatch(/curve/);
    expect(chartConfigError("stack100", [s("a")], { target: { value: 50 } })).toMatch(/100% stack/);
    expect(chartConfigError("bar", [s("a")], { target: { values: [1, 2, 3] }, markers: [{ at: "P1", label: "Today" }] })).toBeNull();
  });
});

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("Chart renders the new kinds", () => {
  it("hbar: one bar per category, the figure at the end, category labels down the side", () => {
    const out = html(
      <Chart
        kind="hbar"
        title="Cost per lead by audience"
        format={(v) => `$${v}`}
        series={[
          {
            key: "c",
            label: "Cost",
            points: [
              { label: "Lookalike", value: 40 },
              { label: "Interest", value: 25, accent: true },
              { label: "Retarget", value: 12 },
            ],
          },
        ]}
      />,
    );
    expect(out.match(/<rect/g)).toHaveLength(3);
    expect(out).toContain("Lookalike");
    expect(out).toContain("$25");
    expect(out).toContain('fill="var(--color-accent-mark)"');
    expect(out.match(/var\(--color-accent-mark\)/g)).toHaveLength(1);
  });

  it("stacked: one rect per non-zero segment, a legend naming every series", () => {
    const out = html(
      <Chart
        kind="stacked"
        title="Spend by month"
        series={[s("Meta", {}, [2, 3]), s("Google", {}, [1, 0])]}
      />,
    );
    expect(out.match(/<rect/g)).toHaveLength(3);
    expect(out).toContain("<ul");
    expect(out).toContain("Meta");
    expect(out).toContain("Google");
  });

  it("stack100: the axis is in percent and ends at 100", () => {
    const out = html(<Chart kind="stack100" title="Mix" series={[s("Pos", { tone: "good" }, [3]), s("Neg", {}, [1])]} />);
    expect(out).toContain(">100%<");
    expect(out).toContain('fill="var(--color-good)"');
  });

  it("a partial bar is hollow and dashed, and the table names it in a word", () => {
    const series = [s("a", {}, [5, 6, 2])];
    series[0].points[2].partial = true;
    const out = html(<Chart kind="bar" title="Month" series={series} />);
    expect(out).toMatch(/fill="none"[^>]*stroke-dasharray="3 2"/);
    expect(html(<ChartTable series={series} title="Month" />)).toContain("Partial");
  });

  it("a projected tail is a dashed segment after a solid one", () => {
    const series = [s("a", { accent: true }, [1, 2, 3, 4])];
    series[0].points[3].projected = true;
    const out = html(<Chart kind="line" title="Pacing" series={series} />);
    const paths = out.match(/<path[^>]*>/g) ?? [];
    expect(paths).toHaveLength(2);
    expect(paths[0]).not.toContain("stroke-dasharray");
    expect(paths[1]).toContain('stroke-dasharray="3 2"');
    expect(html(<ChartTable series={series} title="Pacing" />)).toContain("Projected");
  });

  it("reference lines draw labelled, in text-3, never a hue", () => {
    const out = html(
      <Chart
        kind="line"
        title="Pacing"
        series={[s("a", { accent: true })]}
        markers={[
          { at: "P1", label: "Today" },
          { at: 2, label: "Deadline", dashed: true },
        ]}
      />,
    );
    expect(out).toContain('data-marker="Today"');
    expect(out).toContain('data-marker="Deadline"');
    expect(out).toMatch(/data-marker="Deadline"><line[^>]*stroke="var\(--color-text-3\)"[^>]*stroke-dasharray="2 3"/);
  });

  it("a marker whose label is not on the axis is not drawn rather than drawn in the wrong place", () => {
    const out = html(<Chart kind="line" title="x" series={[s("a")]} markers={[{ at: "Nope", label: "Today" }]} />);
    expect(out).not.toContain("data-marker");
  });

  it("a target curve is a dashed paper path with its label", () => {
    const out = html(
      <Chart kind="line" title="x" series={[s("a", { accent: true })]} target={{ values: [1, 3, 6], label: "Plan" }} />,
    );
    expect(out).toMatch(/data-target="curve"><path[^>]*stroke="var\(--color-text\)"[^>]*stroke-dasharray="4 3"/);
    expect(out).toContain(">Plan<");
  });

  it("a ceiling raises the axis but never clips the data", () => {
    const raised = html(<Chart kind="bar" title="x" series={[s("a", {}, [5])]} ceiling={50} />);
    expect(raised).toContain(">50<");
    const ignored = html(<Chart kind="bar" title="x" series={[s("a", {}, [80])]} ceiling={10} />);
    expect(ignored).toContain(">100<");
  });

  it("an over-budget set renders the reason, not a chart", () => {
    const out = html(<Chart kind="line" title="x" series={[s("a"), s("v", { comparator: true })]} />);
    expect(out).toContain("Chart not drawn");
    expect(out).not.toContain("<svg");
  });
});

describe("ChartMultiples", () => {
  const panels = [
    { key: "ig", title: "Instagram", series: [s("f", {}, [10, 20])] },
    { key: "tt", title: "TikTok", series: [s("f", {}, [100, 400])] },
  ];

  it("🔴 every multiple draws to ONE shared ceiling", () => {
    const out = html(<ChartMultiples kind="line" title="Followers" panels={panels} />);
    // Both axes top out at 500 — the larger panel's ceiling — not 20 and 500.
    expect(out.match(/>500</g)).toHaveLength(2);
    expect(out).not.toContain(">20<");
  });

  it("titles each multiple and names the set as a group", () => {
    const out = html(<ChartMultiples kind="bar" title="Followers" panels={panels} />);
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Followers"');
    expect(out).toContain("Instagram");
  });

  it("the table view renders a table per multiple: every chart has a table", () => {
    const out = html(<ChartMultiples kind="bar" title="Followers" panels={panels} view="table" />);
    expect(out.match(/<table/g)).toHaveLength(2);
  });
});
