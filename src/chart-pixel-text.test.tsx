/** @jsxRuntime automatic */
/**
 * v3.15: chart labels are a fixed pixel size at every container width, and
 * the plot stretches instead.
 *
 * ChartCanvas measures its container and lays the chart out at that width
 * with a viewBox exactly as wide, so one user unit is one CSS pixel. These
 * tests pin the layout function across widths: if the viewBox width equals the
 * container width, the on-screen label size is fontSize × (container ÷
 * viewBox) = fontSize, whatever the width.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Chart, ChartMultiples, chartModel, type ChartProps } from "./Chart";
import { drawChart, layoutWidth, LABEL_PX, MIN_WIDTH, MONO_CHAR_PX, SSR_WIDTH, xLabelIndices } from "./chart-draw";
import type { Series } from "./chart-logic";

const s = (key: string, extra: Partial<Series> = {}, values = [4, 9, 6, 12, 15]): Series => ({
  key,
  label: key,
  points: values.map((value, i) => ({ label: `W${i + 1}`, value })),
  ...extra,
});

/** Every kind and path the chart draws text on. */
const cases: Record<string, Omit<ChartProps, "className" | "unit">> = {
  "line, end-of-line labels, value target, markers": {
    kind: "line",
    title: "Leads",
    series: [s("Event registrations", { accent: true }), s("Paid", {}), s("Last year", { previous: true })],
    target: { value: 14, label: "Goal" },
    markers: [
      { at: "W2", label: "Launch" },
      { at: "W5", label: "Today", dashed: true },
    ],
  },
  "line, partial and accented points, target curve (last-value label)": {
    kind: "line",
    title: "Pacing",
    series: [
      {
        ...s("Enrolments", { accent: true }),
        points: [
          { label: "W1", value: 2 },
          { label: "W2", value: 5, accent: true },
          { label: "W3", value: 7, partial: true },
          { label: "W4", value: 9, projected: true },
        ],
      },
    ],
    target: { values: [3, 6, 9, null], label: "Plan" },
  },
  "bar, accent, partial, value target": {
    kind: "bar",
    title: "Spend",
    series: [
      {
        ...s("Spend"),
        points: [
          { label: "Jan", value: 3 },
          { label: "Feb", value: 5, accent: true },
          { label: "Mar", value: 2, partial: true },
        ],
      },
    ],
    target: { value: 4 },
    format: (v) => `$${v.toLocaleString("en-AU")}`,
  },
  "hbar with target and figures at the bar end": {
    kind: "hbar",
    title: "Social sentiment",
    series: [
      {
        key: "pos",
        label: "Positive",
        points: [
          { label: "CG Spectrum Institute", value: 120 },
          { label: "A very long competitor name that will not fit the label column", value: 80 },
          { label: "Other", value: 40, accent: true },
        ],
      },
    ],
    target: { value: 118, label: "Benchmark" },
    format: (v) => `${v} mentions`,
  },
  stacked: { kind: "stacked", title: "Mix", series: [s("Meta"), s("Google", {}, [3, 2, 4, 1, 5])] },
  stack100: { kind: "stack100", title: "Share", series: [s("Positive", { tone: "good" }), s("Negative", {}, [1, 2, 1, 2, 1])] },
};

const WIDTHS = [MIN_WIDTH, 240, SSR_WIDTH, 1200, 1800, 2400];

function svgOf(markup: string) {
  const open = markup.match(/<svg[^>]*>/)?.[0] ?? "";
  const viewBox = open.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  return {
    open,
    vbW: Number(viewBox?.[1]),
    vbH: Number(viewBox?.[2]),
    height: Number(open.match(/ height="([\d.]+)"/)?.[1]),
    fontSizes: [...markup.matchAll(/<text[^>]*font-size="([^"]+)"/g)].map((m) => Number(m[1])),
    texts: [...markup.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map((m) => ({
      x: Number(m[1].match(/\bx="([-\d.]+)"/)?.[1]),
      anchor: m[1].match(/text-anchor="(\w+)"/)?.[1] ?? "start",
      text: m[2].replace(/&#x27;/g, "'").replace(/&amp;/g, "&"),
    })),
  };
}

describe("🔴 label size does not depend on container width", () => {
  for (const [name, props] of Object.entries(cases)) {
    it(`${name}: on-screen label px is ${LABEL_PX} at every width`, () => {
      const model = chartModel(props);
      const seen: number[] = [];
      for (const w of WIDTHS) {
        const svg = svgOf(renderToStaticMarkup(drawChart(model, w)));
        expect(svg.vbW).toBe(w);
        expect(svg.open).toContain('width="100%"');
        expect(svg.fontSizes.length).toBeGreaterThan(0);
        // On-screen px = font-size × container width ÷ viewBox width.
        for (const f of svg.fontSizes) seen.push((f * w) / svg.vbW);
      }
      expect(new Set(seen)).toEqual(new Set([LABEL_PX]));
    });

    it(`${name}: height is fixed in px, so measuring never moves the page`, () => {
      const model = chartModel(props);
      const heights = WIDTHS.map((w) => svgOf(renderToStaticMarkup(drawChart(model, w))));
      for (const h of heights) {
        expect(h.height).toBe(h.vbH);
        expect(h.height).toBe(heights[0].height);
      }
    });

    it(`${name}: no label runs off either edge`, () => {
      const model = chartModel(props);
      for (const w of [240, SSR_WIDTH, 1800]) {
        const { texts } = svgOf(renderToStaticMarkup(drawChart(model, w)));
        expect(texts.length).toBeGreaterThan(3);
        expect(texts.some((t) => t.anchor === "end")).toBe(true);
        for (const t of texts) {
          const px = t.text.length * MONO_CHAR_PX;
          const [from, to] = t.anchor === "end" ? [t.x - px, t.x] : t.anchor === "middle" ? [t.x - px / 2, t.x + px / 2] : [t.x, t.x + px];
          expect(from, `${t.text} at ${w}px`).toBeGreaterThanOrEqual(0);
          expect(to, `${t.text} at ${w}px`).toBeLessThanOrEqual(w);
        }
      }
    });
  }

  it("the plot stretches with the container", () => {
    const model = chartModel(cases.stacked);
    const gridEnd = (w: number) =>
      Number(renderToStaticMarkup(drawChart(model, w)).match(/<line x1="[\d.]+" x2="([\d.]+)"/)?.[1]);
    expect(gridEnd(1800) - gridEnd(640)).toBe(1160);
  });

  it("the Leads legend is not clipped to 'Event re' at 1,800px", () => {
    const out = renderToStaticMarkup(drawChart(chartModel(cases["line, end-of-line labels, value target, markers"]), 1800));
    expect(out).toContain(">Event registrations<");
  });

  it("a long hbar category truncates to its column with an ellipsis rather than overflowing", () => {
    const out = renderToStaticMarkup(drawChart(chartModel(cases["hbar with target and figures at the bar end"]), 240));
    expect(out).toMatch(/>A very long[^<]*…</);
  });

  it("crowded x labels thin to first and last when they would not fit side by side", () => {
    const many = { kind: "bar" as const, title: "x", series: [s("a", {}, [1, 2, 3, 4, 5, 6, 7, 8])] };
    const narrow = renderToStaticMarkup(drawChart(chartModel(many), MIN_WIDTH));
    const wide = renderToStaticMarkup(drawChart(chartModel(many), 1800));
    expect(narrow).not.toContain(">W4<");
    expect(wide).toContain(">W4<");
  });

  it("thins a long axis to every k-th label from the last, not to first and last (v3.20.1)", () => {
    // 13 months, room for 8: every second label, counted back from the last.
    const idx = [...xLabelIndices(13, 30, 640)].sort((a, b) => a - b);
    expect(idx).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(xLabelIndices(13, 30, 640).has(12)).toBe(true);
    // 12 months: the latest shows, the first may not.
    expect([...xLabelIndices(12, 30, 640)].sort((a, b) => a - b)).toEqual([1, 3, 5, 7, 9, 11]);
    // Too narrow for three: first and last, as before.
    expect([...xLabelIndices(13, 30, 80)].sort((a, b) => a - b)).toEqual([0, 12]);
    // Fits: every label.
    expect(xLabelIndices(6, 30, 640).size).toBe(6);
  });
});

describe("server render and small multiples", () => {
  it("SSR lays out at the 640 fallback, labels at 10, height fixed", () => {
    const svg = svgOf(renderToStaticMarkup(<Chart {...cases.stacked} />));
    expect(svg.vbW).toBe(SSR_WIDTH);
    expect(svg.height).toBe(svg.vbH);
    expect(new Set(svg.fontSizes)).toEqual(new Set([LABEL_PX]));
  });

  it("ChartMultiples draws every multiple with 10px labels", () => {
    const out = renderToStaticMarkup(
      <ChartMultiples
        kind="line"
        title="Followers"
        panels={[
          { key: "ig", title: "Instagram", series: [s("f")] },
          { key: "tt", title: "TikTok", series: [s("f", {}, [10, 40, 20, 60, 80])] },
        ]}
      />,
    );
    const sizes = [...out.matchAll(/font-size="([^"]+)"/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(new Set(sizes)).toEqual(new Set([LABEL_PX]));
    expect(out.match(/<svg/g)).toHaveLength(2);
  });
});

describe("layoutWidth: what ChartCanvas does with a ResizeObserver measurement", () => {
  it("lays out at the measured width, in whole px", () => {
    expect(layoutWidth(1800.6)).toBe(1800);
    expect(layoutWidth(640)).toBe(640);
  });
  it("keeps the current layout for a hidden container (0) or a bad reading", () => {
    expect(layoutWidth(0)).toBeNull();
    expect(layoutWidth(Number.NaN)).toBeNull();
    expect(layoutWidth(-5)).toBeNull();
  });
  it("never lays out narrower than MIN_WIDTH", () => {
    expect(layoutWidth(40)).toBe(MIN_WIDTH);
  });
});
