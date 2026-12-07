/** @jsxRuntime automatic */
/**
 * Ledger child rows and thumbnail cell, Panel collapsible (v3.14).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Ledger, LedgerThumb } from "./Ledger";
import { Panel } from "./Panel";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

type R = { key: string; name: string; spend: number; child?: boolean };
const columns = [
  { key: "name", header: "Campaign", cell: (r: R) => r.name },
  { key: "spend", header: "Spend", align: "right" as const, cell: (r: R) => r.spend },
];

describe("Ledger child rows", () => {
  const out = html(
    <Ledger<R>
      columns={columns}
      rows={[
        { key: "c1", name: "Spring", spend: 300 },
        { key: "c1a", name: "Ad set A", spend: 200, child: true },
        { key: "c1b", name: "Ad set B", spend: 100, child: true },
      ]}
    />,
  );
  const rows = out.match(/<tr[^>]*>.*?<\/tr>/g)?.filter((r) => r.includes("<td")) ?? [];

  it("indents only the first cell of a child row", () => {
    expect(rows).toHaveLength(3);
    expect(rows[0]).not.toContain("padding-left");
    expect(rows[1]).toMatch(/^<tr[^>]*data-child="true"[^>]*><td style="padding-left:40px"/);
    expect((rows[1].match(/padding-left/g) ?? []).length).toBe(1);
  });

  it("children share the parent's columns: the figure sits in the same mono right-aligned cell", () => {
    const cellClass = (row: string) => row.match(/<td[^>]*class="([^"]*)"[^>]*>(?:200|300)<\/td>/)?.[1];
    expect(cellClass(rows[1])).toBe(cellClass(rows[0]));
  });

  it("a non-child row is untouched", () => {
    expect(rows[0]).not.toContain("data-child");
  });
});

describe("LedgerThumb", () => {
  it("is contained, ungraded, sized to the row rung", () => {
    const out = html(<LedgerThumb src="/t.jpg" />);
    expect(out).toContain("object-contain");
    expect(out).not.toMatch(/grayscale|filter:|object-cover|absolute/);
    expect(out).toContain("calc(var(--density-row) - 8px)");
  });

  it("student work carries Art · Name, not in caps", () => {
    const out = html(<LedgerThumb src="/t.jpg" credit="Ada Lovelace" />);
    expect(out).toContain("Art · Ada Lovelace");
    expect(out).toContain('alt="Art by Ada Lovelace"');
    expect(out).not.toContain("uppercase");
  });
});

describe("Panel collapsible", () => {
  it("starts closed, with Show / Hide and the count in the head", () => {
    const out = html(
      <Panel title="Archived" collapsible={{ count: 12 }}>
        Body
      </Panel>,
    );
    expect(out).toMatch(/<details class="group"><summary/);
    expect(out).not.toContain("open=");
    expect(out).toContain(">12<");
    expect(out).toContain(">Show<");
    expect(out).toContain(">Hide<");
  });

  it("defaultOpen opens it", () => {
    expect(html(<Panel title="A" collapsible={{ defaultOpen: true }}>B</Panel>)).toContain('<details open="" class="group">');
  });

  it("keeps controls out of the summary: actions and How it's counted move to the body", () => {
    const out = html(
      <Panel title="A" collapsible howCounted="#m" actions={<button type="button">Export</button>}>
        B
      </Panel>,
    );
    const summary = out.match(/<summary[^>]*>.*?<\/summary>/)?.[0] ?? "";
    expect(summary).not.toContain("<a");
    expect(summary).not.toContain("<button");
    expect(out).toContain("How it&#x27;s counted");
    expect(out).toContain("Export");
  });

  it("collapsible false is the ordinary panel", () => {
    expect(html(<Panel title="A" collapsible={false}>B</Panel>)).toBe(html(<Panel title="A">B</Panel>));
  });
});
