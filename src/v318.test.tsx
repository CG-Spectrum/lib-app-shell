/** @jsxRuntime automatic */
// v3.18: the parts the Leadership app's approved 2027 mockup needs (Board and
// Targets). No DOM in this repo: markup through renderToStaticMarkup, the
// toggles' wiring through their hook-free buttons, the rest as pure parts.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { Field, Input, Select, Textarea, fieldIds, joinIds } from "./Field";
import { Ledger, LedgerBar, barPercent, detailPanelId, type LedgerColumn } from "./Ledger";
import { Panel } from "./Panel";
import { Kpi, KpiRow } from "./Kpi";
import { Chart, ChartTable, chartHatchId } from "./Chart";
import { ChartPanel } from "./ChartPanel";
import { DetailToggleButton, RevealButton } from "./Disclosure";
import { bandRuns, bandValues, chartConfigError, inTail, type ChartBand, type Series } from "./chart-logic";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const attr = (markup: string, name: string) => [...markup.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((m) => m[1]);
const count = (markup: string, needle: string) => markup.split(needle).length - 1;
const code = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
const css = readFileSync(new URL("./styles/components.css", import.meta.url), "utf8");

// ── 1. Form fields ──────────────────────────────────────────────────────────

describe("Field wires its control", () => {
  it("label for = control id, and the control gets the id", () => {
    const out = html(
      <Field id="f-metric" label="Metric">
        <Input />
      </Field>,
    );
    expect(out).toContain('<label for="f-metric"');
    expect(out).toContain('id="f-metric"');
    expect(out).toContain(">Metric<");
  });

  it("hint and error join aria-describedby, error first, and an error sets aria-invalid", () => {
    const out = html(
      <Field id="f-v" label="Target value" hint="Sets the unit." error="Enter a number.">
        <Input />
      </Field>,
    );
    expect(attr(out, "aria-describedby")).toEqual(["f-v-error f-v-hint"]);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('id="f-v-hint"');
    expect(out).toContain('id="f-v-error"');
  });

  it("no hint, no error: no describedby and no aria-invalid", () => {
    const out = html(
      <Field id="f-x" label="Note">
        <Textarea />
      </Field>,
    );
    expect(out).not.toContain("aria-describedby");
    expect(out).not.toContain("aria-invalid");
  });

  it("the error is never hue alone: the error glyph and the words", () => {
    const out = html(
      <Field id="f-e" label="Intake" error="Use YYYY-MM.">
        <Input />
      </Field>,
    );
    const err = out.slice(out.indexOf('id="f-e-error"'));
    expect(err).toContain("✕");
    expect(err).toContain("Use YYYY-MM.");
    expect(err).toContain("text-bad");
  });

  it("required is a word after the label and the attribute on the control, never an asterisk", () => {
    const out = html(
      <Field id="f-r" label="Effective from" required>
        <Input type="date" mono />
      </Field>,
    );
    expect(out).toContain(">required</span>");
    expect(out).toContain('required=""');
    expect(out).not.toContain("*");
  });

  it("labels are mono caps 10px text-3; hints body 12px text-3", () => {
    const out = html(
      <Field id="f-l" label="Segment" hint="Blank for every intake.">
        <Select options={[{ value: "a" }]} />
      </Field>,
    );
    const label = out.slice(out.indexOf("<label"), out.indexOf("</label>"));
    expect(label).toContain("font-mono");
    expect(label).toContain("text-[10px]");
    expect(label).toContain("uppercase");
    expect(label).toContain("text-text-3");
    const hint = out.slice(out.indexOf('id="f-l-hint"'));
    expect(hint).toContain("text-[12px]");
  });

  it("keeps a describedby the control already had", () => {
    const out = html(
      <Field id="f-k" label="K" hint="H">
        <Input aria-describedby="elsewhere" />
      </Field>,
    );
    expect(attr(out, "aria-describedby")).toEqual(["elsewhere f-k-hint"]);
  });

  it("fieldIds and joinIds", () => {
    expect(fieldIds("x")).toEqual({ hint: "x-hint", error: "x-error", unit: "x-unit" });
    expect(joinIds("a", undefined, "", false, "b")).toBe("a b");
    expect(joinIds(undefined, null)).toBeUndefined();
  });
});

describe("Input, Select, Textarea", () => {
  it("Input with a unit: the unit box follows, and is read with the input", () => {
    const out = html(
      <Field id="f-value" label="Target value" hint="Rate">
        <Input unit="% of leads" inputMode="decimal" mono />
      </Field>,
    );
    expect(out).toContain('<span id="f-value-unit" class="field-unit">% of leads</span>');
    expect(attr(out, "aria-describedby")).toEqual(["f-value-hint f-value-unit"]);
    expect(out).toContain("data-unit");
    expect(out).toContain("data-mono");
    expect(out.indexOf("<input")).toBeLessThan(out.indexOf("field-unit"));
  });

  it("Input without a unit is a bare input in the control register", () => {
    const out = html(<Input id="q" />);
    expect(out).toBe('<input type="text" id="q" class="field-control"/>');
  });

  it("Select renders options, a native select, and a text glyph in place of the platform arrow", () => {
    const out = html(
      <Select id="s" mono options={[{ value: "stage_target" }, { value: "enrolment", label: "Enrolment" }]} defaultValue="enrolment" />,
    );
    expect(out).toContain("<select");
    expect(out).toContain('<option value="stage_target">stage_target</option>');
    expect(out).toContain(">Enrolment</option>");
    expect(out).toContain("▾");
    expect(out).toMatch(/aria-hidden="true"[^>]*>▾/);
  });

  it("Select takes option children too", () => {
    expect(html(<Select><option>a</option></Select>)).toContain("<option>a</option>");
  });

  it("Textarea wraps, 3 rows by default", () => {
    expect(html(<Textarea id="n" />)).toContain('rows="3"');
  });

  it("server-safe: no hook, no context, no 'use client'", () => {
    const src = code("./Field.tsx");
    expect(src).not.toMatch(/\buse[A-Z]\w*\s*\(/);
    expect(src).not.toMatch(/\bcreateContext\b/);
    expect(src).not.toContain('"use client"');
  });

  it("CSS: the doubled class beats base.css, square, 2px accent-mark focus outline, no glow", () => {
    expect(css).toMatch(/\.field-control\.field-control \{[^}]*border-radius: 0;/);
    expect(css).toMatch(/\.field-control\.field-control:focus[^{]*\{[^}]*outline: 2px solid var\(--color-accent-mark\);[^}]*outline-offset: 3px;[^}]*box-shadow: none;/);
    expect(css).toMatch(/\[aria-invalid="true"\] \{\s*border-color: var\(--color-bad\);/);
    expect(css).toMatch(/html\[data-density="compact"\] \.field-control\.field-control \{\s*height: 26px;/);
  });
});

// ── 2. LedgerBar ────────────────────────────────────────────────────────────

describe("LedgerBar target tick and dashed comparator", () => {
  // v3.19: the track moved from bg-surface-3 to bg-track (it vanished on a Callout); nothing else changed.
  it("an existing call renders exactly as in 3.17, bar the v3.19 track token", () => {
    expect(html(<LedgerBar value={5} max={10} />)).toBe(
      '<span class="inline-block h-1 w-full min-w-8 bg-track align-middle" aria-hidden="true"><span class="block h-full bg-text-3" style="width:50%"></span></span>',
    );
  });

  it("target draws a 2px paper tick at its share of the track", () => {
    const out = html(<LedgerBar value={3.1} max={6} target={4} label="3.1% against a 4.0% target" />);
    const tick = out.slice(out.indexOf("data-target"));
    expect(tick).toContain("w-[2px]");
    expect(tick).toContain("bg-text");
    expect(tick).toContain(`left:calc(${(4 / 6) * 100}% - 1px)`);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="3.1% against a 4.0% target"');
    expect(out).not.toContain("aria-hidden");
  });

  it("comparator is a dashed outline from zero, a line style not a second fill", () => {
    const out = html(<LedgerBar value={3.6} max={6.6} comparator={4.4} target={4.5} label="x" />);
    const cmp = out.slice(out.indexOf("data-comparator"), out.indexOf("data-target"));
    expect(cmp).toContain("border-dashed");
    expect(cmp).toContain("border-l-0");
    expect(cmp).toContain("left-0");
    expect(cmp).not.toMatch(/\bbg-/);
    expect(cmp).toContain(`width:${(4.4 / 6.6) * 100}%`);
  });

  it("without a label the bar stays aria-hidden", () => {
    const out = html(<LedgerBar value={1} max={2} target={1.5} />);
    expect(out).toContain('aria-hidden="true"');
    expect(out).not.toContain("role=");
  });

  it("size hero is an 8px block", () => {
    const out = html(<LedgerBar value={1} max={2} size="hero" label="x" />);
    expect(out).toContain("block h-2 w-full");
    expect(out).toContain('data-size="hero"');
  });

  it("barPercent clamps and survives a zero max", () => {
    expect(barPercent(5, 10)).toBe(50);
    expect(barPercent(20, 10)).toBe(100);
    expect(barPercent(-1, 10)).toBe(0);
    expect(barPercent(1, 0)).toBe(0);
    expect(barPercent(Number.NaN, 10)).toBe(0);
  });
});

// ── 3. Ledger group headings and detail rows ────────────────────────────────

interface Target {
  key: string;
  segment: string;
  value: number;
  note?: string;
  heading?: { title: string; meta?: string };
  closed?: boolean;
}
const cols: LedgerColumn<Target>[] = [
  { key: "segment", header: "Segment", cell: (r) => r.segment, mono: true, rowHeader: true },
  { key: "value", header: "Target", cell: (r) => String(r.value), align: "right" },
];
const targets: Target[] = [
  { key: "t1", segment: "accredited_bachelor_diploma", value: 96, note: "Reseeded in November.", heading: { title: "enrolment", meta: "students · 2 rows" } },
  { key: "t2", segment: "accredited_grad_cert", value: 24 },
  { key: "t3", segment: "connected", value: 42, note: "Lifted two points.", heading: { title: "stage_target", meta: "% of leads · 1 row" } },
];

describe("Ledger group heading rows", () => {
  it("one full-width rowgroup heading before each row that carries one", () => {
    const out = html(<Ledger columns={cols} rows={targets} />);
    expect(count(out, "data-ledger-group")).toBe(2);
    expect(out).toContain('<th scope="rowgroup" colSpan="2"');
    expect(out.indexOf(">enrolment<")).toBeLessThan(out.indexOf("accredited_bachelor_diploma"));
    expect(out.indexOf(">stage_target<")).toBeGreaterThan(out.indexOf("accredited_grad_cert"));
    expect(out).toContain("students · 2 rows");
  });

  // v3.19: the name moved from mono to the display face; see v319.test.tsx.
  it("the name is in full ink, the unit mono caps text-3", () => {
    const out = html(<Ledger columns={cols} rows={targets} />);
    const row = out.slice(out.indexOf("data-ledger-group"), out.indexOf("</tr>", out.indexOf("data-ledger-group")));
    expect(row).toContain("uppercase");
    expect(row).toContain("text-text-3");
    expect(row).toMatch(/normal-case[^"]*text-text"/);
    expect(row).toContain("border-border-strong");
  });

  it("spans the toggle column too when rows open", () => {
    const out = html(<Ledger columns={cols} rows={targets} detail={{ render: (r) => r.note ?? null }} />);
    expect(out).toContain('<th scope="rowgroup" colSpan="3"');
  });

  it("a table with no heading renders no heading row", () => {
    expect(html(<Ledger columns={cols} rows={[targets[1]]} />)).not.toContain("data-ledger-group");
  });
});

describe("Ledger detail rows (uncontrolled)", () => {
  const out = html(<Ledger columns={cols} rows={targets} detail={{ render: (r) => r.note ?? null }} />);

  it("each opening row is its own tbody; a row with nothing to open is a plain tbody", () => {
    expect(count(out, "<tbody")).toBe(3);
    expect(count(out, "data-ledger-detail-group")).toBe(2);
  });

  it("the toggle names the row and controls its detail row, closed by default", () => {
    expect(attr(out, "aria-controls")).toEqual([detailPanelId("t1"), detailPanelId("t3")]);
    expect(attr(out, "aria-expanded")).toEqual(["false", "false"]);
    expect(out).toContain("Show details for accredited_bachelor_diploma");
    expect(out).toContain(`id="${detailPanelId("t1")}"`);
    expect(count(out, 'data-ledger-detail="" data-state="closed"')).toBe(2);
  });

  it("no toggle on the row whose render returns null", () => {
    const row = out.slice(out.indexOf("accredited_grad_cert") - 400, out.indexOf("accredited_grad_cert"));
    expect(row).not.toContain("<button");
  });

  it("defaultOpen starts a row open", () => {
    const open = html(
      <Ledger columns={cols} rows={targets} detail={{ render: (r) => r.note ?? null, defaultOpen: new Set(["t3"]) }} />,
    );
    expect(attr(open, "aria-expanded")).toEqual(["false", "true"]);
    expect(open).toContain('data-ledger-detail="" data-state="open"');
  });

  it("a custom label replaces the default", () => {
    const l = html(<Ledger columns={cols} rows={targets} detail={{ render: (r) => r.note ?? null, label: () => "Show the full note" }} />);
    expect(count(l, "Show the full note")).toBe(2);
  });

  it("no hidden attribute: closed is CSS, so print shows it", () => {
    expect(out).not.toMatch(/\shidden(=|\s|>)/);
    expect(css).toMatch(/tr\[data-ledger-detail\]\[data-state="closed"\] \{\s*display: none;/);
    const print = css.slice(css.indexOf("@media print", css.indexOf("Show / hide (v3.18)")));
    expect(print).toMatch(/tr\[data-ledger-detail\]\[data-state="closed"\] \{\s*display: table-row;/);
  });

  it("controlled expand wins when both are given", () => {
    const both = html(
      <Ledger
        columns={cols}
        rows={targets}
        expand={{ expanded: new Set(), onToggle: () => {}, render: (r) => r.note ?? null }}
        detail={{ render: (r) => r.note ?? null }}
      />,
    );
    expect(both).not.toContain("data-ledger-detail");
    expect(count(both, "<tbody")).toBe(1);
    expect(both).toContain("▸");
  });

  it("the toggle's glyph changes shape and a press calls onToggle", () => {
    const props = { label: "Show the full note", controls: "x" };
    expect(html(<DetailToggleButton {...props} open={false} onToggle={() => {}} />)).toContain(">+</span>");
    expect(html(<DetailToggleButton {...props} open onToggle={() => {}} />)).toContain(">−</span>");
    const onToggle = vi.fn();
    const el = DetailToggleButton({ ...props, open: false, onToggle }) as ReactElement<{ onClick: () => void }>;
    el.props.onClick();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("loading and empty still render in one tbody", () => {
    expect(count(html(<Ledger columns={cols} rows={[]} detail={{ render: () => "x" }} />), "<tbody")).toBe(1);
    expect(count(html(<Ledger columns={cols} rows={targets} loading detail={{ render: () => "x" }} />), "<tbody")).toBe(1);
  });
});

// ── 4. Chart ────────────────────────────────────────────────────────────────

const months = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const headline: Series = {
  key: "h",
  label: "Headline",
  accent: true,
  tailFrom: 4,
  tailLabel: "still maturing",
  points: [3.9, 3.7, 4.1, 3.8, 3.3, 2.9, 2.2, 1.1, null].map((value, i) => ({ label: months[i], value })),
};
const inclDf: Series = {
  key: "df",
  label: "Incl. DF",
  previous: true,
  points: [4.6, 4.5, 4.9, 4.6, 4.1, 3.6, 2.8, 1.5, null].map((value, i) => ({ label: months[i], value })),
};
const projected: ChartBand = {
  label: "Projected range",
  low: [null, null, null, null, 3.6, 3.4, 3.1, 2.8, null],
  high: [null, null, null, null, 4.2, 4.3, 4.4, 4.6, null],
};
const runRate: ChartBand = {
  label: "2.6 to 4.8%",
  low: [null, null, null, null, null, null, null, null, 2.6],
  high: [null, null, null, null, null, null, null, null, 4.8],
};

describe("Chart hatched band and single-point interval bar", () => {
  const out = html(<Chart kind="line" title="Conversion" series={[headline]} band={[projected, runRate]} target={{ value: 4.5 }} />);

  it("the band fills with a hatch pattern, never a tint", () => {
    const id = chartHatchId("Conversion");
    expect(out).toContain(`<pattern id="${id}"`);
    expect(out).toContain('patternTransform="rotate(45)"');
    expect(out).toContain(`fill="url(#${id})"`);
    expect(out).not.toContain("fill-opacity");
  });

  it("a run of categories is an area with dashed edges; a lone category is an unjoined interval bar", () => {
    expect(count(out, "data-band-area")).toBe(1);
    expect(count(out, "data-band-bar")).toBe(1);
    const area = out.slice(out.indexOf("data-band-area"), out.indexOf("data-band-bar"));
    expect(count(area, 'stroke-dasharray="2 3"')).toBe(2);
  });

  it("each band is labelled on the chart", () => {
    expect(out).toContain(">Projected range<");
    expect(out).toContain(">2.6 to 4.8%<");
  });

  it("bandRuns splits at gaps; bandValues feeds the domain", () => {
    expect(bandRuns(projected)).toEqual([[4, 7]]);
    expect(bandRuns(runRate)).toEqual([[8, 8]]);
    expect(bandRuns({ label: "x", low: [1, null, 1], high: [2, 2, 2] })).toEqual([[0, 0], [2, 2]]);
    expect(Math.max(...bandValues([projected, runRate]))).toBe(4.8);
  });

  it("is refused on a bar chart, and when a low sits above its high", () => {
    const bar = html(<Chart kind="bar" title="B" series={[{ ...headline, tailFrom: undefined }]} band={projected} />);
    expect(bar).toContain("Chart not drawn");
    expect(chartConfigError("line", [headline], { band: { label: "Bad", low: [5], high: [4] } })).toContain('"Bad"');
  });

  it("a chart without a band draws no pattern", () => {
    expect(html(<Chart kind="line" title="X" series={[{ ...headline, tailFrom: undefined }]} />)).not.toContain("<pattern");
  });
});

describe("Chart dashed tail", () => {
  const out = html(<Chart kind="line" title="Conversion" series={[headline, inclDf]} />);

  it("segments into the tail are dashed, the settled run solid", () => {
    expect(count(out, "data-tail=")).toBe(1);
    const tail = out.slice(out.lastIndexOf("<path", out.indexOf("data-tail=")), out.indexOf("data-tail="));
    expect(tail).toContain('stroke-dasharray="3 2"');
  });

  it("markers: filled before the tail, hollow in it", () => {
    expect(count(out, 'data-tail-marker="filled"')).toBe(4);
    expect(count(out, 'data-tail-marker="hollow"')).toBe(4);
    const hollow = out.slice(out.lastIndexOf("<rect", out.indexOf('data-tail-marker="hollow"')));
    expect(hollow).toContain('fill="var(--color-surface)"');
  });

  it("inTail, and the table names the tail in the series' word", () => {
    expect(inTail(headline, 3)).toBe(false);
    expect(inTail(headline, 4)).toBe(true);
    expect(inTail({}, 9)).toBe(false);
    const table = html(<ChartTable series={[headline]} title="T" />);
    // Aug to Nov, and Dec: a gap in the tail is still in the tail.
    expect(count(table, ">still maturing<")).toBe(5);
  });

  it("is refused off a line chart", () => {
    expect(chartConfigError("bar", [headline])).toContain("line chart only");
  });
});

describe("Chart line legend", () => {
  const out = html(
    <Chart kind="line" title="Conversion" series={[headline, inclDf]} band={projected} target={{ value: 4.5 }} legend="lines" />,
  );
  const legend = out.slice(out.indexOf('data-chart-legend="lines"'));

  it("draws each style beside its word: solid, the tail dashed, the previous dashed, the hatch, the target", () => {
    expect(legend).toContain(">Headline</li>");
    expect(legend).toContain(">Headline, still maturing</li>");
    expect(legend).toContain(">Incl. DF</li>");
    expect(legend).toContain(">Projected range</li>");
    expect(legend).toContain(">Target</li>");
    expect(attr(legend, "data-dash")).toEqual(["solid", "3 2", "4 3", "4 3"]);
    expect(legend).toContain('data-swatch="hatch"');
    expect(legend).toContain(`url(#${chartHatchId("Conversion")}-legend-0)`);
  });

  it("no legend unless asked: direct labels stay the default", () => {
    expect(html(<Chart kind="line" title="C" series={[headline]} />)).not.toContain("data-chart-legend");
  });
});

describe("ChartPanel table carries the band", () => {
  it("one column per band, the range written low to high", () => {
    const out = html(
      <ChartPanel kind="line" title="Conversion" series={[headline]} band={projected} defaultView="table" format={(v) => `${v}%`} />,
    );
    expect(out).toContain(">Projected range</th>");
    expect(out).toContain(">3.6% to 4.2%<");
  });
});

// ── 5. Panel reveal ─────────────────────────────────────────────────────────

describe("Panel reveal: a body behind a pressed head toggle", () => {
  const reveal = { label: "Show archived", openLabel: "Hide archived" };

  it("collapsed by default: a secondary button in the head, aria-expanded false, controlling <id>-body", () => {
    const out = html(<Panel title="Archived targets" id="archived" freshness="14 rows" reveal={reveal}>BODY</Panel>);
    expect(out).toContain('aria-expanded="false"');
    expect(attr(out, "aria-controls")).toEqual(["archived-body"]);
    expect(out).toContain('id="archived-body"');
    expect(out).toContain('data-state="closed"');
    expect(out).toContain(">Show archived</button>");
    expect(out.indexOf("14 rows")).toBeLessThan(out.indexOf("<button"));
    expect(out.indexOf("<button")).toBeLessThan(out.indexOf("BODY"));
    expect(out).not.toContain("aria-pressed");
  });

  it("defaultOpen: pressed register and the open word", () => {
    const out = html(<Panel title="A" reveal={{ ...reveal, defaultOpen: true }}>BODY</Panel>);
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain(">Hide archived</button>");
    expect(out).toContain("bg-accent-tint");
    expect(out).toContain('data-state="open"');
  });

  it("the word carries the state; a press calls onToggle", () => {
    const closed = html(<RevealButton {...reveal} open={false} onToggle={() => {}} controls="x" />);
    const open = html(<RevealButton {...reveal} open onToggle={() => {}} controls="x" />);
    expect(closed).toContain(">Show archived<");
    expect(open).toContain(">Hide archived<");
    expect(closed).not.toContain("bg-accent-tint");
    const onToggle = vi.fn();
    (RevealButton({ ...reveal, open: false, onToggle, controls: "x" }) as ReactElement<{ onClick: () => void }>).props.onClick();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("works beside howCounted: two toggles, two regions", () => {
    const out = html(
      <Panel title="A" id="a" reveal={reveal} howCounted={{ content: <p>M</p> }}>
        BODY
      </Panel>,
    );
    expect(attr(out, "aria-controls").sort()).toEqual(["a-body", "a-how"]);
  });

  it("prints expanded, and drops the toggle", () => {
    expect(css).toMatch(/\.disclosure-region\[data-state="closed"\],?\s*\n?[^{]*\{\s*display: none;/);
    const print = css.slice(css.indexOf("@media print", css.indexOf("Show / hide (v3.18)")));
    expect(print).toMatch(/\.disclosure-region\[data-state="closed"\] \{\s*display: block;/);
    expect(print).toMatch(/\[data-reveal-toggle\]/);
  });

  it("ignored on a collapsible panel, and absent by default", () => {
    expect(html(<Panel title="A" collapsible reveal={reveal}>B</Panel>)).not.toContain("Show archived");
    expect(html(<Panel title="A">B</Panel>)).not.toContain("disclosure-region");
  });
});

// ── 6. Kpi bare ─────────────────────────────────────────────────────────────

describe("Kpi bare: a figure inside a panel", () => {
  it("drops the tile padding", () => {
    const out = html(<Kpi bare label="CGSI (accredited)" value="412" />);
    expect(out.startsWith('<div class="min-w-0 ">')).toBe(true);
    expect(out).not.toContain("density-panel-pad");
  });

  it("the default keeps it", () => {
    expect(html(<Kpi label="A" value="1" />)).toContain("p-[var(--density-panel-pad)]");
  });

  it("KpiRow bare: no tile surfaces, auto-fit grid, every tile bare; combines with dl", () => {
    const out = html(
      <KpiRow bare as="dl">
        <Kpi label="A" value="1" />
        <Kpi label="B" value="2" />
      </KpiRow>,
    );
    expect(out).toContain('<dl class="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))] "');
    expect(out).not.toContain("bg-surface");
    expect(out).not.toContain("density-panel-pad");
    expect(count(out, "<dt")).toBe(2);
  });
});
