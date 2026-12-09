// v3.20: fixes from the first app builds against the draft.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { Ledger, type LedgerColumn, type LedgerRow } from "./Ledger";
import { Filters } from "./Filters";
import { Panel } from "./Panel";
import { RecordCard } from "./RecordCard";
import { SubNav } from "./SubNav";
import { settleOpenKey } from "./drawer-logic";
import { carryParams } from "./url-state";

const html = (el: ReactElement) => renderToStaticMarkup(el);

describe("wide Ledger with an opener column", () => {
  type Row = LedgerRow & { name: string; type: string };
  const cols: LedgerColumn<Row>[] = [
    { key: "name", header: "Name", cell: (r) => r.name },
    { key: "type", header: "Type", cell: (r) => r.type },
  ];
  const rows: Row[] = [{ key: "a", name: "Ada", type: "Annual" }];
  it("holds the opener column at the 32px the pinned cell's offset assumes", () => {
    const out = html(<Ledger wide drawer={{ label: () => "Open", onOpen: () => {}, openKey: null }} columns={cols} rows={rows} />);
    expect(out).toContain('data-toggle-strut=""');
    expect(out).toMatch(/data-toggle-strut=""/);
    expect(out).toMatch(/class="block h-0" style="width:32px"/);
    expect(out).toContain("left:32px");
  });
  it("a table that is not wide is unchanged", () => {
    const out = html(<Ledger drawer={{ label: () => "Open", onOpen: () => {}, openKey: null }} columns={cols} rows={rows} />);
    expect(out).not.toContain("data-toggle-strut");
  });
});

describe("required single choice (all: false)", () => {
  const opts = [
    { value: "t1", label: "T1" },
    { value: "t2", label: "T2" },
  ];
  const many = Array.from({ length: 8 }, (_, i) => ({ value: `o${i}`, label: `Opt ${i}` }));
  for (const layout of ["bar", "rail"] as const) {
    it(`${layout}: no All chip, and the default still offers one`, () => {
      const off = html(<Filters layout={layout} dimensions={[{ key: "term", label: "Term", options: opts, selected: ["t1"], all: false }]} onChange={() => {}} onReset={() => {}} />);
      expect(off).not.toContain(">All<");
      const on = html(<Filters layout={layout} dimensions={[{ key: "term", label: "Term", options: opts, selected: ["t1"] }]} onChange={() => {}} onReset={() => {}} />);
      expect(on).toContain(">All<");
    });
    it(`${layout}: a long required row's select has no All option`, () => {
      const off = html(<Filters layout={layout} dimensions={[{ key: "c", label: "Currency", options: many, selected: ["o2"], all: false }]} onChange={() => {}} onReset={() => {}} />);
      expect(off).toContain("<select");
      expect(off).not.toContain(">All</option>");
    });
  }
  it("is ignored on a multi row", () => {
    const out = html(<Filters layout="rail" dimensions={[{ key: "d", label: "D", options: opts, selected: [], multi: true, all: false }]} onChange={() => {}} onReset={() => {}} />);
    expect(out).toContain(">All<");
  });
});

describe("Panel fold opened from code", () => {
  const panel = (foldOpen?: boolean) =>
    html(
      <Panel title="Results" id="results" fold="closed" foldOpen={foldOpen}>
        body
      </Panel>,
    );
  it("foldOpen wins over fold=closed", () => {
    expect(panel(true)).toContain('data-fold="open"');
  });
  it("foldOpen=false folds an open panel; unset keeps the default", () => {
    expect(panel(false)).toContain('data-fold="closed"');
    expect(panel(undefined)).toContain('data-fold="closed"');
  });
});

describe("RecordCard selected", () => {
  it("marks the open record with a frame and aria-current", () => {
    const out = html(<RecordCard name="A" selected />);
    expect(out).toContain('aria-current="true"');
    expect(out).toContain('data-selected="true"');
    expect(out).toContain("outline-accent");
  });
  it("unselected markup is unchanged", () => {
    const out = html(<RecordCard name="A" />);
    expect(out).not.toContain("aria-current");
    expect(out).toContain('class="flex min-w-0 flex-col border border-border bg-surface "');
  });
});

describe("SubNav inline count", () => {
  it("a plain mono number, with the count read out", () => {
    const out = html(<SubNav inline currentPath="/b" tabs={[{ href: "/a", label: "Mentors", count: 12, countLabel: "mentors" }]} />);
    expect(out).toContain('data-tab-count=""');
    expect(out).toContain('<span aria-hidden="true">12</span>');
    expect(out).toContain("(12 mentors)");
    expect(out).not.toContain("awaiting action");
  });
  it("a tab without count is unchanged", () => {
    const out = html(<SubNav inline currentPath="/b" tabs={[{ href: "/a", label: "Mentors" }]} />);
    expect(out).not.toContain("data-tab-count");
  });
});

describe("a ?open= key that arrives before its list", () => {
  it("is held while the list is empty or lacks it", () => {
    expect(settleOpenKey("m7", [])).toEqual({ open: null, pending: "m7" });
    expect(settleOpenKey("m7", ["m1"])).toEqual({ open: null, pending: "m7" });
  });
  it("opens once the list holds it, or at once with no list", () => {
    expect(settleOpenKey("m7", ["m1", "m7"])).toEqual({ open: "m7", pending: null });
    expect(settleOpenKey("m7", undefined)).toEqual({ open: "m7", pending: null });
    expect(settleOpenKey(null, ["m1"])).toEqual({ open: null, pending: null });
  });
});

describe("filter URL writes keep unrelated params", () => {
  it("keeps the drawer's open key by default", () => {
    const out = carryParams("?open=m7&term=t1", new URLSearchParams("term=t2"));
    expect(out.toString()).toBe("term=t2&open=m7");
  });
  it("drops other params without owns (old behaviour for the codec's own keys)", () => {
    expect(carryParams("?stale=1&term=t1", new URLSearchParams("")).toString()).toBe("");
  });
  it("with owns, keeps everything outside it", () => {
    const out = carryParams("?open=m7&tab=b&term=t1&term=t3", new URLSearchParams("term=t2"), { owns: ["term"] });
    expect(out.getAll("term")).toEqual(["t2"]);
    expect(out.get("open")).toBe("m7");
    expect(out.get("tab")).toBe("b");
  });
  it("the codec's own value wins; carry [] restores the exact serialize output", () => {
    expect(carryParams("?open=m1", new URLSearchParams("open=m2")).get("open")).toBe("m2");
    expect(carryParams("?open=m7", new URLSearchParams("term=t2"), { carry: [] }).toString()).toBe("term=t2");
  });
});
