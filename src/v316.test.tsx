/** @jsxRuntime automatic */
/**
 * v3.16: the parts the Marketing app's 2027 pass 3 deferred. Every one is
 * opt-in; backcompat.test.tsx pins that existing calls render unchanged.
 */
import { describe, expect, it } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Chart, ChartMultiples, ChartTable, chartModel } from "./Chart";
import { ChartPanel } from "./ChartPanel";
import { drawChart, intervalRowCount, NO_DATA } from "./chart-draw";
import {
  chartConfigError,
  foldRank,
  foldSeries,
  intervalDomain,
  OTHER_KEY,
  seriesBudgetError,
  seriesColour,
  seriesValues,
  stackTotals,
  valueRuns,
  type Point,
  type Series,
} from "./chart-logic";
import { Ledger, LedgerBar } from "./Ledger";
import { Panel } from "./Panel";
import { RecordCard, RecordGrid } from "./RecordCard";
import { Section } from "./Section";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const pts = (vals: (number | null)[]): Point[] => vals.map((value, i) => ({ label: `W${i + 1}`, value }));
const ser = (key: string, vals: (number | null)[], extra: Partial<Series> = {}): Series => ({
  key,
  label: key,
  points: pts(vals),
  ...extra,
});
const draw = (el: Parameters<typeof chartModel>[0], width = 640) => html(drawChart(chartModel(el), width));

// ── 1. Gaps ────────────────────────────────────────────────────────────────

describe("gaps in series (null values)", () => {
  it("never reach the domain as zero", () => {
    expect(seriesValues([ser("a", [3, null, 5])])).toEqual([3, 5]);
    expect(stackTotals([ser("a", [3, null]), ser("b", [1, 2])])).toEqual([4, 2]);
  });

  it("valueRuns splits a series at each gap", () => {
    expect(valueRuns(pts([1, 2, null, 4, 5, null, 7]))).toEqual([
      [0, 1],
      [3, 4],
      [6, 6],
    ]);
  });

  it("a line breaks at null: two paths, no segment through the gap, never down to the axis", () => {
    const out = draw({ kind: "line", title: "T", series: [ser("a", [10, 20, null, 30, 40])] });
    const paths = out.match(/<path d="[^"]+"/g) ?? [];
    expect(paths).toHaveLength(2);
    // Each path has exactly two vertices: W1-W2 and W4-W5.
    for (const p of paths) expect((p.match(/[ML]/g) ?? []).length).toBe(2);
    // The plot floor (y of 0: top pad 16 + plot 180) is never visited by the line.
    for (const p of paths) expect(p).not.toMatch(/,196(\s|")/);
  });

  it("an isolated point between two gaps takes a small square", () => {
    const out = draw({ kind: "line", title: "T", series: [ser("a", [10, null, 20, null, 30])] });
    expect(out.match(/data-isolated/g)).toHaveLength(3);
  });

  it("a one-point series is not isolated (pre-3.16 markup kept)", () => {
    const out = draw({ kind: "line", title: "T", series: [ser("a", [10])] });
    expect(out).not.toContain("data-isolated");
  });

  it("the end label sits on the last point with a value", () => {
    const out = draw({ kind: "line", title: "T", series: [ser("Leads", [10, 20, null])] });
    expect(out).toContain(">Leads</text>");
  });

  it("bars and grouped bars skip a gap; stacks skip the segment", () => {
    const bar = draw({ kind: "bar", title: "T", series: [ser("a", [1, null, 3])] });
    expect(bar.match(/<rect /g)).toHaveLength(2);
    const grouped = draw({ kind: "grouped", title: "T", series: [ser("a", [1, null]), ser("b", [2, 2])] });
    expect(grouped.match(/<rect /g)).toHaveLength(3);
    const stack = draw({ kind: "stacked", title: "T", series: [ser("a", [1, null]), ser("b", [2, 2])] });
    expect(stack.match(/<rect /g)).toHaveLength(3);
  });

  it("hbar says No data where the bar would be", () => {
    const out = draw({ kind: "hbar", title: "T", series: [ser("a", [4, null, 2])] });
    expect(out).toContain(`>${NO_DATA}</text>`);
    expect(out.match(/<rect /g)).toHaveLength(2);
  });

  it("the table says No data for a gap", () => {
    const out = html(<ChartTable title="T" series={[ser("a", [1, null])]} />);
    expect(out).toContain(">No data</td>");
  });

  it("all gaps renders the empty line, not an empty plot", () => {
    expect(html(<Chart kind="line" title="T" series={[ser("a", [null, null])]} />)).toContain("Nothing to plot");
  });

  it("works with markers and in ChartMultiples on a shared ceiling", () => {
    const out = html(
      <ChartMultiples
        kind="line"
        title="Regions"
        markers={[{ at: "W2", label: "Today" }]}
        panels={[
          { key: "au", title: "AU", series: [ser("a", [1, null, 3])] },
          { key: "uk", title: "UK", series: [ser("a", [null, 8, 2])] },
        ]}
      />,
    );
    expect(out).toContain('data-marker="Today"');
    expect(out).not.toContain("NaN");
  });
});

// ── 2. Other fold ──────────────────────────────────────────────────────────

describe("Other fold", () => {
  const six = [
    ser("accent", [9, 9], { accent: true }),
    ser("small", [1, 1]),
    ser("big", [5, 5]),
    ser("mid", [3, 3]),
    ser("tiny", [1, null]),
    ser("gap", [null, null]),
  ];

  it("keeps the largest greys, in descending order, and sums the rest into Other (n)", () => {
    const out = foldSeries(six, { keep: 2 });
    expect(out.map((s) => s.key)).toEqual(["accent", "big", "mid", OTHER_KEY]);
    const other = out[3];
    expect(other.label).toBe("Other (3)");
    expect(other.points.map((p) => p.value)).toEqual([2, 1]);
    expect(seriesBudgetError(out)).toBeNull();
    // Other lands on the weakest grey step.
    expect(seriesColour(out, 3)).toBe("var(--color-series-3)");
  });

  it("is null where every folded value is a gap", () => {
    const out = foldSeries([ser("a", [5, 5]), ser("b", [1, null]), ser("c", [null, null])], { keep: 0 });
    expect(out[0].points.map((p) => p.value)).toEqual([6, 5]);
    const allGap = foldSeries([ser("a", [5, 5]), ser("b", [null, 1]), ser("c", [null, 2])], { keep: 1 });
    expect(allGap[1].points[0].value).toBeNull();
  });

  it("leaves a set within one of keep unchanged (no Other (1))", () => {
    const set = [ser("a", [1]), ser("b", [2]), ser("c", [3])];
    expect(foldSeries(set, { keep: 2 })).toEqual(set);
  });

  it("carries partial and projected, drops accent on folded points, takes a custom label", () => {
    const set = [
      ser("a", [9]),
      { key: "b", label: "b", points: [{ label: "W1", value: 1, partial: true, accent: true }] },
      ser("c", [1]),
    ];
    const other = foldSeries(set, { keep: 1, label: "Smaller regions" })[1];
    expect(other.label).toBe("Smaller regions (2)");
    expect(other.points[0].partial).toBe(true);
    expect(other.points[0].accent).toBeUndefined();
  });

  it("Chart draws an over-budget set once folded, and the panel's table shows the folded set", () => {
    const over = [ser("a", [5, 6]), ser("b", [4, 3]), ser("c", [2, 2]), ser("d", [1, 1]), ser("e", [1, 2])];
    expect(html(<Chart kind="line" title="T" series={over} />)).toContain("Chart not drawn");
    const folded = html(<Chart kind="line" title="T" series={over} fold={{ keep: 2 }} />);
    expect(folded).not.toContain("Chart not drawn");
    expect(folded).toContain("Other (3)");
    const table = html(<ChartPanel kind="line" title="T" series={over} fold={{ keep: 2 }} defaultView="table" />);
    expect(table).toContain("Other (3)");
    expect(table).not.toContain(">d</th>");
  });

  it("ChartMultiples folds every panel on one ranking, so the panels keep the same series", () => {
    const panels = [
      { key: "x", title: "X", series: [ser("a", [9]), ser("b", [1]), ser("c", [1]), ser("d", [1])] },
      { key: "y", title: "Y", series: [ser("a", [0]), ser("b", [8]), ser("c", [1]), ser("d", [1])] },
    ];
    const rank = foldRank(panels.map((p) => p.series));
    const keys = panels.map((p) => foldSeries(p.series, { keep: 1 }, rank).map((s) => s.key));
    expect(keys[0]).toEqual(keys[1]);
    const out = html(<ChartMultiples kind="line" title="T" panels={panels} fold={{ keep: 1 }} />);
    expect(out.match(/Other \(3\)/g)?.length).toBe(2);
  });
});

// ── 3. Interval ────────────────────────────────────────────────────────────

describe("interval chart", () => {
  const tests: Series[] = [
    {
      key: "41207",
      label: "Test 41207 · Course landing page",
      points: [
        { label: "A · Hero video", value: 3.4, low: 2.9, high: 3.9 },
        { label: "B · Student reel", value: 4.6, low: 4.1, high: 5.2, accent: true },
      ],
    },
    {
      key: "41388",
      label: "Test 41388 · Low-ask page",
      points: [
        { label: "A · Long form", value: 5.6, low: 4.2, high: 7.1 },
        { label: "B · Short form", value: null },
      ],
    },
  ];

  it("domain is not zero-based and covers every low and high", () => {
    expect(intervalDomain([2.9, 7.1])).toEqual([2, 8]);
    expect(intervalDomain([0.2, 0.4])[0]).toBeGreaterThanOrEqual(0);
  });

  it("draws a heading per group, a range and a square per row, the leader heavier and larger", () => {
    const out = draw({ kind: "interval", title: "A/B", series: tests, format: (v) => `${v}%` });
    expect(intervalRowCount(tests)).toBe(6);
    expect(out).toContain("Test 41207");
    expect(out.match(/<line [^>]*stroke-width="2"/g)).toHaveLength(2);
    expect(out).toMatch(/data-accent="true"[\s\S]*?stroke-width="3"[\s\S]*?width="10"/);
    expect(out).toContain(">4.6%</text>");
    expect(out).toContain(`>${NO_DATA}</text>`);
  });

  it("takes target as a labelled reference line", () => {
    const out = draw({ kind: "interval", title: "A/B", series: tests, target: { value: 4, label: "Control" } });
    expect(out).toContain("data-reference");
    expect(out).toContain(">Control</text>");
  });

  it("refuses series colours, markers and a target curve", () => {
    expect(chartConfigError("interval", [{ ...tests[0], accent: true }])).toMatch(/Point.accent/);
    expect(chartConfigError("interval", tests, { markers: [{ at: 1, label: "x" }] })).toMatch(/rows down the side/);
    expect(chartConfigError("interval", tests, { target: { values: [1] } })).toMatch(/not a curve/);
    expect(
      chartConfigError("interval", [{ key: "a", label: "a", points: [{ label: "x", value: 2, low: 3, high: 1 }] }]),
    ).toMatch(/low above its high/);
  });

  it("its table lists row, group, estimate and range", () => {
    const out = html(<ChartPanel kind="interval" title="A/B" series={tests} defaultView="table" />);
    expect(out).toContain(">Range</th>");
    expect(out).toContain("4.1 to 5.2");
    expect(out).toContain("Test 41388");
  });
});

// ── 4. Grouped bars and annotation lines ──────────────────────────────────

describe("grouped bars and annotations", () => {
  const set = [ser("Posted", [10, 12]), ser("Answered", [4, 6], { accent: true }), ser("Expired", [2, 1])];

  it("places each series side by side, inside its category band", () => {
    const out = draw({ kind: "grouped", title: "T", series: set }, 640);
    const xs = [...out.matchAll(/data-series="(\w+)"><rect x="([\d.]+)"/g)].map((m) => Number(m[2]));
    expect(xs).toHaveLength(3);
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
  });

  it("shows a legend, and refuses a previous-period series", () => {
    expect(html(<Chart kind="grouped" title="T" series={set} />)).toContain("Answered</li>");
    expect(chartConfigError("grouped", [...set, ser("ly", [1, 1], { previous: true })])).toMatch(/previous-period/);
  });

  it("draws an annotation under its marker label and lists it in full", () => {
    const markers = [{ at: "W2", label: "Prompt set", note: "Grew from 10 to 40 prompts", dashed: true }];
    const out = html(<Chart kind="line" title="T" series={[ser("a", [1, 2, 3])]} markers={markers} />);
    expect(out).toContain("data-marker-note");
    expect(out).toContain("data-chart-notes");
    expect(out).toContain("Grew from 10 to 40 prompts</span>");
  });

  it("a marker without a note renders as before", () => {
    const out = html(<Chart kind="line" title="T" series={[ser("a", [1, 2, 3])]} markers={[{ at: "W2", label: "Today" }]} />);
    expect(out).not.toContain("data-marker-note");
    expect(out).not.toContain("data-chart-notes");
  });
});

// ── 5. ChartPanel custom table ────────────────────────────────────────────

describe("ChartPanel table", () => {
  it("replaces the generated table when given", () => {
    const out = html(
      <ChartPanel kind="bar" title="T" series={[ser("a", [1, 2])]} defaultView="table" table={<p>Custom ledger</p>} />,
    );
    expect(out).toContain("Custom ledger");
    expect(out).not.toContain("<caption");
  });
  it("is not shown in the chart view", () => {
    const out = html(<ChartPanel kind="bar" title="T" series={[ser("a", [1, 2])]} table={<p>Custom ledger</p>} />);
    expect(out).not.toContain("Custom ledger");
  });
});

// ── 6, 7. Card grid and person image ──────────────────────────────────────

describe("RecordGrid columns", () => {
  it("6 columns", () => {
    expect(html(<RecordGrid columns={6}>x</RecordGrid>)).toContain("xl:grid-cols-6");
  });
  it("auto fills minmax columns", () => {
    expect(html(<RecordGrid columns="auto">x</RecordGrid>)).toContain("repeat(auto-fill,minmax(220px,1fr))");
  });
});

describe("RecordCard person image", () => {
  it("square, cover, ungraded, with its alt text", () => {
    const out = html(<RecordCard name="Ana" image="/a.jpg" imageKind="person" imageAlt="Ana at her desk" />);
    expect(out).toContain('data-image-kind="person"');
    expect(out).toContain("aspect-square");
    expect(out).toContain("object-cover");
    expect(out).toContain('alt="Ana at her desk"');
    expect(out).not.toContain("grayscale");
    expect(out).not.toContain("EV unmeasured");
    expect(out).not.toContain("Art ·");
  });
  it("flags missing alt text with a status word", () => {
    const out = html(<RecordCard name="Ana" image="/a.jpg" imageKind="person" />);
    expect(out).toContain("Alt text missing");
  });
});

// ── 8, 9. Ledger bar accent and cell note ─────────────────────────────────

describe("LedgerBar accent", () => {
  it("fills in the accent when asked, grey otherwise", () => {
    expect(html(<LedgerBar value={5} max={10} accent />)).toContain("bg-accent-mark");
    expect(html(<LedgerBar value={5} max={10} />)).not.toContain("bg-accent-mark");
  });
});

describe("Ledger cell note", () => {
  type R = { key: string; name: string; rate: number; base?: number };
  const rows: R[] = [
    { key: "a", name: "A", rate: 3.4, base: 5030 },
    { key: "b", name: "B", rate: 4.6 },
  ];
  it("renders a second line in text-3 at 12px only where the note has something", () => {
    const out = html(
      <Ledger<R>
        rows={rows}
        columns={[
          { key: "name", header: "Variant", cell: (r) => r.name },
          {
            key: "rate",
            header: "Rate (%)",
            align: "right",
            cell: (r) => r.rate,
            note: (r) => (r.base ? `of ${r.base}` : null),
          },
        ]}
      />,
    );
    expect(out.match(/data-cell-note/g)).toHaveLength(1);
    expect(out).toMatch(/text-\[12px\][^"]*text-text-3" data-cell-note="">of 5030/);
  });
});

// ── 10. Controlled collapsible Panel ──────────────────────────────────────

/** Find the first element of `type` in an element tree, without a DOM. */
function find(node: ReactNode, type: string): ReactElement<Record<string, unknown>> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n, type);
      if (hit) return hit;
    }
    return null;
  }
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (el.type === type) return el as ReactElement<Record<string, unknown>>;
  return find(el.props?.children, type);
}

describe("Panel controlled collapsible", () => {
  it("open drives the disclosure and the head reports the next state instead of toggling", () => {
    const calls: boolean[] = [];
    const tree = Panel({ title: "A", open: false, onOpenChange: (o) => calls.push(o), children: "B" });
    const details = find(tree, "details");
    expect(details?.props.open).toBe(false);
    const summary = find(tree, "summary");
    let prevented = false;
    (summary?.props.onClick as (e: { preventDefault: () => void }) => void)({ preventDefault: () => (prevented = true) });
    expect(prevented).toBe(true);
    expect(calls).toEqual([true]);
    expect(html(<Panel title="A" open onOpenChange={() => {}}>B</Panel>)).toContain('<details open="" class="group">');
  });

  it("uncontrolled stays native: no click handler", () => {
    const tree = Panel({ title: "A", collapsible: true, children: "B" });
    expect(find(tree, "summary")?.props.onClick).toBeUndefined();
  });
});

// ── 11. Section ────────────────────────────────────────────────────────────

describe("Section", () => {
  it("label heading by default, lede, freshness and one How it's counted link", () => {
    const out = html(
      <Section title="Reddit answers" lede="Whether the answering is reaching people." freshness="Last 28 days" howCounted="#m">
        <div>panels</div>
      </Section>,
    );
    expect(out).toMatch(/<h2 class="[^"]*font-mono[^"]*text-\[10px\][^"]*uppercase/);
    expect(out).toContain("max-w-[72ch]");
    expect(out).toContain("Last 28 days");
    expect(out.match(/How it&#x27;s counted/g)).toHaveLength(1);
    expect(out).toContain("<div>panels</div>");
  });
  it("title heading uses the panel head type", () => {
    expect(html(<Section title="Outcomes" heading="title" />)).toContain("text-[22px]");
  });
  it("is no section opener: no fill, no border", () => {
    const out = html(<Section title="X" />);
    expect(out).not.toMatch(/\bbg-|\bborder/);
  });
});
