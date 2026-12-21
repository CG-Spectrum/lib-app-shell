/** @jsxRuntime automatic */
// v3.19 (first slice): status chips, the panel head's one order, ledger group
// headings read as sections, and the dark-theme separation tokens. No DOM in
// this repo: markup through renderToStaticMarkup, tokens read from brand.css.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { Status, statusChipClass, type StatusTone } from "./Status";
import { Panel } from "./Panel";
import { Section } from "./Section";
import { ChartPanel } from "./ChartPanel";
import { Kpi, KpiRow } from "./Kpi";
import { Ledger, type LedgerColumn } from "./Ledger";
import { HowCountedButton } from "./HowCounted";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const brandCss = readFileSync(new URL("./styles/brand.css", import.meta.url), "utf8");

// ── 1. Status chips ─────────────────────────────────────────────────────────

describe("Status chips", () => {
  const chipped: StatusTone[] = ["error", "warning", "info"];
  const plain: StatusTone[] = ["success", "neutral"];
  const token = { error: "bg-bad-chip", warning: "bg-warn-chip", info: "bg-info-chip" } as const;

  it.each(chipped)("%s sits in a tint of its own tone, with small padding", (tone) => {
    const out = html(<Status tone={tone}>Word</Status>);
    const outer = out.slice(0, out.indexOf(">"));
    expect(outer).toContain(token[tone as keyof typeof token]);
    expect(outer).toContain("px-[6px]");
    expect(outer).toContain("py-[2px]");
    expect(statusChipClass(tone)).toContain(token[tone as keyof typeof token]);
  });

  it.each(plain)("%s takes no chip", (tone) => {
    const out = html(<Status tone={tone}>Word</Status>);
    expect(out).not.toMatch(/-chip\b/);
    expect(out).not.toContain("px-[6px]");
    expect(statusChipClass(tone)).toBe("");
  });

  it.each([...chipped, ...plain])("%s keeps its glyph and its word inside the same box", (tone) => {
    const out = html(<Status tone={tone}>Word</Status>);
    expect(out).toMatch(/^<span[^>]*><span aria-hidden="true"[^>]*>[^<]+<\/span><span[^>]*>Word<\/span><\/span>$/);
  });

  it("no chip is rounded, bordered or filled with a solid hue", () => {
    for (const tone of chipped) {
      const cls = statusChipClass(tone);
      expect(cls).not.toMatch(/rounded|border|bg-(?:bad|warn|info)(?:\s|$)/);
    }
  });

  it("the chip tints are 8% of the tone, mixed through var() so they follow light", () => {
    for (const hue of ["bad", "warn", "info"]) {
      expect(brandCss).toMatch(
        new RegExp(`--color-${hue}-chip:\\s*color-mix\\(in srgb, var\\(--color-${hue}\\) 8%, transparent\\);`),
      );
    }
  });
});

// ── 2. The panel head's one order ───────────────────────────────────────────

const method = { content: <p>Leads are counted once.</p> };

function headOf(out: string) {
  const at = out.indexOf("data-panel-head=");
  return out.slice(at, out.indexOf("</h3>") > -1 ? out.indexOf("data-panel-head-right") + 2000 : at + 2000);
}

describe("Panel head order", () => {
  const full = html(
    <Panel
      id="leads"
      title="Leads"
      status={<Status tone="error">Below target</Status>}
      freshness="Updated 11:30 · HubSpot"
      howCounted={method}
      actions={<button type="button">ACTION</button>}
      reveal={{ label: "Show archived" }}
    >
      Body
    </Panel>,
  );

  it("the title sits alone on the left", () => {
    const head = headOf(full);
    const left = head.slice(0, head.indexOf("data-panel-head-right"));
    expect(left).toContain(">Leads</h3>");
    expect(left).not.toContain("How it");
    expect(left).not.toContain("Below target");
    expect(left).not.toContain("Updated 11:30");
  });

  it("right: status, freshness, How it's counted, actions, reveal, in that order", () => {
    const right = full.slice(full.indexOf("data-panel-head-right"));
    const at = ["Below target", "Updated 11:30", "How it&#x27;s counted", "ACTION", "Show archived"].map((s) =>
      right.indexOf(s),
    );
    for (const i of at) expect(i).toBeGreaterThan(-1);
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
  });

  it("the expanded method still opens directly under the head, before the body", () => {
    const headEnd = full.indexOf("data-panel-head-right");
    const region = full.indexOf('id="leads-how"');
    expect(region).toBeGreaterThan(headEnd);
    expect(region).toBeLessThan(full.indexOf("Body"));
  });

  it("an existing call (no status prop) gets the new placement with no change", () => {
    const out = html(
      <Panel title="Leads" freshness="Updated 11:30 · HubSpot" howCounted={method}>
        Body
      </Panel>,
    );
    const right = out.slice(out.indexOf("data-panel-head-right"));
    expect(right.indexOf("Updated 11:30")).toBeGreaterThan(-1);
    expect(right.indexOf("How it&#x27;s counted")).toBeGreaterThan(right.indexOf("Updated 11:30"));
  });

  it("the deprecated href form moves to the right as well", () => {
    const out = html(
      <Panel title="Leads" freshness="Updated" howCounted="#how">
        Body
      </Panel>,
    );
    const right = out.slice(out.indexOf("data-panel-head-right"));
    expect(right).toContain('href="#how"');
    expect(right.indexOf('href="#how"')).toBeGreaterThan(right.indexOf("Updated"));
  });

  it("a status alone draws the head", () => {
    const out = html(<Panel status={<Status tone="warning">Stale</Status>}>Body</Panel>);
    expect(out).toContain("data-panel-head-right");
    expect(out).toContain("Stale");
  });

  it("a collapsible panel puts the status before the freshness in its summary", () => {
    const out = html(
      <Panel title="Leads" collapsible status={<Status tone="info">Projected</Status>} freshness="Updated">
        Body
      </Panel>,
    );
    const summary = out.slice(out.indexOf("<summary"), out.indexOf("</summary>"));
    expect(summary.indexOf("Projected")).toBeGreaterThan(summary.indexOf(">Leads</h3>"));
    expect(summary.indexOf("Projected")).toBeLessThan(summary.indexOf("Updated"));
  });

  it("ChartPanel passes the status through to the head", () => {
    const out = html(
      <ChartPanel
        title="Leads by week"
        status={<Status tone="error">Below target</Status>}
        freshness="Updated"
        kind="line"
        series={[{ key: "leads", label: "Leads", points: [{ label: "W1", value: 1 }, { label: "W2", value: 2 }] }]}
      />,
    );
    const right = out.slice(out.indexOf("data-panel-head-right"));
    expect(right.indexOf("Below target")).toBeGreaterThan(-1);
    expect(right.indexOf("Below target")).toBeLessThan(right.indexOf("Updated"));
  });

  it("Section uses the same order: status, freshness, How it's counted, actions", () => {
    const out = html(
      <Section
        title="Is it working?"
        status={<Status tone="warning">Partial</Status>}
        freshness="Last 28 days"
        howCounted={method}
        actions={<button type="button">ACTION</button>}
      >
        Body
      </Section>,
    );
    const at = ["Partial", "Last 28 days", "How it&#x27;s counted", "ACTION"].map((s) => out.indexOf(s));
    for (const i of at) expect(i).toBeGreaterThan(-1);
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
  });
});

describe("the How it's counted toggle", () => {
  const props = { label: "How it's counted", id: "x-how-toggle", controls: "x-how", onToggle: () => {} };

  it("reads '+ How it's counted': glyph before the words", () => {
    const out = html(<HowCountedButton {...props} open={false} />);
    expect(out.indexOf("+")).toBeLessThan(out.indexOf("How it"));
    expect(out).toMatch(/aria-hidden="true"[^>]*>\+<\/span>How it/);
  });

  it("open, the glyph is a minus and still leads", () => {
    const out = html(<HowCountedButton {...props} open />);
    expect(out).toMatch(/>−<\/span>How it/);
  });

  it("is a quiet text button, not an underlined link", () => {
    const out = html(<HowCountedButton {...props} open={false} />);
    const button = out.slice(0, out.indexOf(">"));
    expect(button).toContain("<button");
    expect(button).not.toMatch(/(?<![\w-])underline(?![\w-])/);
    expect(button).toContain("bg-transparent");
  });
});

// ── 3. Ledger group headings read as sections ───────────────────────────────

type Row = { key: string; name: string; heading?: { title: string; meta?: string } };
const cols: LedgerColumn<Row>[] = [{ key: "name", header: "Name", cell: (r) => r.name }];
const rows: Row[] = [
  { key: "a", name: "Alpha", heading: { title: "Enrolment", meta: "students · 2 rows" } },
  { key: "b", name: "Beta" },
  { key: "c", name: "Gamma", heading: { title: "Stage targets", meta: "% of leads · 1 row" } },
];

function groupRows(out: string) {
  return [...out.matchAll(/<tr data-ledger-group="">[\s\S]*?<\/tr>/g)].map(([m]) => m);
}

describe("Ledger group headings", () => {
  const out = html(<Ledger columns={cols} rows={rows} />);
  const [first, second] = groupRows(out);

  it("the first heading keeps ordinary padding; every later one takes 40px above", () => {
    expect(first).toContain("pt-4");
    expect(first).not.toContain("pt-10");
    expect(second).toContain("pt-10");
  });

  it("the heading is the display face at 16px semibold; the count stays small mono", () => {
    expect(second).toMatch(/font-\[family-name:var\(--brand-display\)\] text-\[16px\] font-semibold[^"]*text-text"/);
    expect(second).toContain("font-mono text-[10px]");
    expect(second).toContain("% of leads · 1 row");
  });

  it("a 2px rule under it", () => {
    expect(second).toContain("border-b-2 border-border-strong");
  });

  it("the row above a heading carries no rule; other rows keep theirs", () => {
    const beta = out.slice(out.lastIndexOf("<tr", out.indexOf(">Beta<")), out.indexOf(">Beta<"));
    expect(beta).not.toMatch(/border-b(?![\w-])/);
    const gamma = out.slice(out.lastIndexOf("<tr", out.indexOf(">Gamma<")), out.indexOf(">Gamma<"));
    expect(gamma).toMatch(/border-b border-border/);
  });

  it("an open detail row above a heading drops its bottom rule too", () => {
    const withDetail = html(
      <Ledger
        columns={cols}
        rows={rows}
        expand={{ expanded: new Set(["b"]), onToggle: () => {}, render: () => <p>More</p> }}
      />,
    );
    const td = withDetail.slice(withDetail.lastIndexOf("<td", withDetail.indexOf("<p>More")), withDetail.indexOf("<p>More"));
    expect(td).toContain("border-t");
    expect(td).not.toMatch(/border-b(?![\w-])/);
  });
});

// ── 4. Dark-theme separation, by token ──────────────────────────────────────

describe("dark-theme contrast tokens", () => {
  const lightAt = brandCss.search(/^html\[data-theme="light"\]\s*\{/m);
  const dark = brandCss.slice(brandCss.indexOf("@theme static"), lightAt);
  // Bounded at the portal themes (v3.36): hc-light restates the light values
  // below them, and an unbounded slice would count it as a third light block.
  const light = brandCss.slice(lightAt, brandCss.indexOf("── Portal themes (v3.36)"));

  it("--color-text-3 lifts to #a19f98 in dark and stays #5b6160 in light", () => {
    expect(dark).toMatch(/--color-text-3:\s*#a19f98;/);
    expect(light).toMatch(/--color-text-3:\s*#5b6160;/);
  });

  it("dark: an edge, tiles and ledger heads on surface-2", () => {
    expect(dark).toMatch(/--color-edge:\s*#263030;/);
    expect(dark).toMatch(/--color-tile:\s*var\(--color-surface-2\);/);
    expect(dark).toMatch(/--color-ledger-head:\s*var\(--color-surface-2\);/);
    expect(dark).toMatch(/--color-ledger-head-pinned:\s*var\(--color-surface-2\);/);
  });

  it("light switches every one of them back to what it painted before", () => {
    // Both light blocks; brand-tokens.test pins that they are identical.
    expect(light.match(/--color-edge:\s*transparent;/g)).toHaveLength(2);
    expect(light.match(/--color-tile:\s*var\(--color-surface\);/g)).toHaveLength(2);
    expect(light.match(/--color-ledger-head:\s*transparent;/g)).toHaveLength(2);
    expect(light.match(/--color-ledger-head-pinned:\s*var\(--color-surface\);/g)).toHaveLength(2);
  });

  it("a Panel carries the edge as an inset outline, which takes no layout", () => {
    const out = html(<Panel title="Leads">Body</Panel>);
    const section = out.slice(0, out.indexOf(">"));
    expect(section).toContain("bg-surface");
    expect(section).toMatch(/\boutline\b/);
    expect(section).toContain("-outline-offset-1");
    expect(section).toContain("outline-edge");
    expect(section).not.toMatch(/(?<![\w-])border(?![\w-])/);
  });

  it("a collapsible Panel carries the same edge", () => {
    const out = html(<Panel title="Leads" collapsible>Body</Panel>);
    expect(out.slice(0, out.indexOf(">"))).toContain("outline-edge");
  });

  it("KPI tiles sit on --color-tile with the same edge; a bare row has neither", () => {
    const row = html(
      <KpiRow>
        <Kpi label="Leads" value="1,204" />
      </KpiRow>,
    );
    const grid = row.slice(0, row.indexOf(">")).replaceAll("&amp;", "&").replaceAll("&gt;", ">");
    expect(grid).toContain("[&>*]:bg-tile");
    expect(grid).toContain("[&>*]:outline-edge");
    expect(grid).not.toContain("[&>*]:bg-surface");
    const bare = html(
      <KpiRow bare>
        <Kpi label="Leads" value="1,204" />
      </KpiRow>,
    );
    expect(bare).not.toContain("bg-tile");
    expect(bare).not.toContain("outline-edge");
  });

  it("ledger header cells sit on the ledger-head band; a pinned one on the opaque variant", () => {
    const out = html(<Ledger columns={cols} rows={rows} />);
    const thead = out.slice(out.indexOf("<thead"), out.indexOf("</thead>"));
    expect(thead).toContain("bg-ledger-head");
    const wide = html(<Ledger columns={cols} rows={rows} wide />);
    const wideHead = wide.slice(wide.indexOf("<thead"), wide.indexOf("</thead>"));
    expect(wideHead).toContain("sticky z-10 bg-ledger-head-pinned");
    expect(wideHead).not.toContain("bg-surface ");
  });

  it("no new hue: every new token is a ramp step, a neutral or a tint of an existing tone", () => {
    for (const name of ["edge", "tile", "ledger-head", "ledger-head-pinned", "bad-chip", "warn-chip", "info-chip"]) {
      const value = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(dark)?.[1] ?? "";
      expect(value, name).toMatch(/^(?:#263030|var\(--color-surface(?:-2)?\)|color-mix\(in srgb, var\(--color-(?:bad|warn|info)\) 8%, transparent\))$/);
    }
  });
});

// ── 5. Bars: no hue-only below-target, a track that reads on any ground ────

describe("Kpi target bar", () => {
  const fillOf = (out: string) => {
    const bar = out.slice(out.indexOf('role="presentation"'));
    return bar.slice(bar.indexOf("<div"), bar.indexOf(">", bar.indexOf("<div")));
  };

  it("fills grey in every state: below target is not said by hue", () => {
    const on = html(<Kpi label="Leads" value="90" actual={90} target={100} state={{ kind: "on-target" }} />);
    const below = html(
      <Kpi label="Leads" value="60" actual={60} target={100} state={{ kind: "below-target", delta: 40 }} />,
    );
    expect(fillOf(on)).toContain("bg-text-3");
    expect(fillOf(below)).toContain("bg-text-3");
    expect(fillOf(below)).not.toContain("bg-bad");
  });

  it("keeps the target tick, and the signed words still say below target", () => {
    const below = html(
      <Kpi label="Leads" value="60" actual={60} target={100} state={{ kind: "below-target", delta: 40 }} />,
    );
    expect(below).toContain("w-px bg-text");
    expect(below).toContain("−40 to target");
  });

  it("sits on the track token", () => {
    const out = html(<Kpi label="Leads" value="90" actual={90} target={100} />);
    expect(out).toContain('class="relative h-1 w-full bg-track" role="presentation"');
  });
});

describe("bar track", () => {
  it("LedgerBar's track is --color-track in every form, never the Callout's surface-3", async () => {
    const { LedgerBar } = await import("./Ledger");
    for (const el of [
      <LedgerBar value={5} max={10} />,
      <LedgerBar value={5} max={10} target={6} />,
      <LedgerBar value={5} max={10} target={6} size="hero" label="5 of 10" />,
    ]) {
      const out = html(el);
      expect(out.slice(0, out.indexOf(">"))).toContain("bg-track");
      expect(out).not.toContain("bg-surface-3");
    }
  });

  it("the track is the text ink at an alpha, so it steps off any ground in both themes", () => {
    expect(brandCss).toMatch(/--color-track:\s*color-mix\(in srgb, var\(--color-text\) 12%, transparent\);/);
    // Declared once: it follows the light --color-text through var().
    expect(brandCss.match(/^\s*--color-track\s*:/gm)).toHaveLength(1);
  });
});
