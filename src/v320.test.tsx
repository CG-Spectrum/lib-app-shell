/** @jsxRuntime automatic */
// v3.20: the layout parts. The filter rail, the drawer, the ledger opener,
// the page head, calendar line styles, Ledger wrap and the truncate fix, and
// the smaller parts: choice controls, the confirm step, subtotals, freshness
// with a stale limit, `?open=` on a page without a drawer, folding panels,
// the top scrollbar and external-link marks. No DOM in this repo: behavior
// is tested through the pure rules the parts call, markup through
// renderToStaticMarkup.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import {
  NONE,
  RAIL_GAP,
  RAIL_MIN_HEIGHT,
  chromeOffset,
  externalKind,
  nextRailSelection,
  railAllOn,
  railMaxHeight,
  railMoreSplit,
  railOptionOn,
} from "./rail-logic";
import {
  drawerKeyAction,
  drawerPosition,
  isTypingTarget,
  positionLabel,
  readOpenParam,
  stepKey,
  withOpenParam,
} from "./drawer-logic";
import { isOwnClickTarget, rowClickOpens, rowHasEditableCell } from "./ledger-open-logic";
import { confirmStep } from "./confirm-logic";
import { durationMs, freshnessText, isFreshnessObject, isStale } from "./freshness-logic";
import { foldCookieName, foldCookieString, initialFoldOpen, parseFoldCookie } from "./fold-logic";
import { Filters } from "./Filters";
import { PageWithRail } from "./PageWithRail";
import { Drawer, DrawerBlock, type DrawerState } from "./Drawer";
import { Ledger, type LedgerColumn, type LedgerRow } from "./Ledger";
import { PageHead, titleWithStop } from "./PageHead";
import { Calendar, CalendarMonth, KindLine } from "./Calendar";
import { calendarLineClass, kindLine } from "./calendar-logic";
import { Checkbox, CheckboxGroup, RadioGroup, nextChecked } from "./Choice";
import { Field } from "./Field";
import { Button } from "./Button";
import { Panel } from "./Panel";
import { ExternalLink } from "./ExternalLink";
import { FoldButton } from "./Fold";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

// A stand-in for an event target: `closest` answers from a list of selectors
// the element (or an ancestor) matches.
const target = (...matches: string[]) => ({
  closest: (sel: string) => (sel.split(",").some((s) => matches.includes(s.trim())) ? {} : null),
});

// ── 1. Filter rail ──────────────────────────────────────────────────────────

describe("rail sticky offset", () => {
  it("is the lowest bottom edge of the pinned chrome: header plus tab bar", () => {
    expect(
      chromeOffset([
        { bottom: 58, height: 58, position: "sticky" },
        { bottom: 103, height: 45, position: "sticky" },
      ]),
    ).toBe(103);
  });
  it("ignores unpinned and hidden chrome, and is 0 with none", () => {
    expect(chromeOffset([{ bottom: 300, height: 40, position: "static" }])).toBe(0);
    expect(chromeOffset([{ bottom: 58, height: 0, position: "sticky" }])).toBe(0);
    expect(chromeOffset([])).toBe(0);
    expect(chromeOffset([{ bottom: 58.4, height: 58, position: "fixed" }])).toBe(58);
  });
  it("is measured from [data-shell-chrome], which the Header and the sticky SubNav carry", () => {
    expect(src("./Header.tsx")).toMatch(/<header data-shell-chrome=""/);
    expect(src("./SubNav.tsx")).toMatch(/data-shell-chrome=""/);
    expect(src("./useChromeOffset.ts")).toContain('querySelectorAll<HTMLElement>("[data-shell-chrome]")');
  });
});

describe("rail shrink near the page end", () => {
  const base = { stickyTop: 120, viewport: 900 };
  it("mid page: the viewport under the sticky top, less the gap", () => {
    expect(railMaxHeight({ ...base, railTop: 120, blockBottom: 5000 })).toBe(900 - 120 - RAIL_GAP);
  });
  it("near the end: the space left above the block's foot, so the head stays put and the foot stays on the page", () => {
    expect(railMaxHeight({ ...base, railTop: 120, blockBottom: 520 })).toBe(400);
  });
  it("never below the minimum", () => {
    expect(railMaxHeight({ ...base, railTop: 120, blockBottom: 150 })).toBe(RAIL_MIN_HEIGHT);
  });
  it("before the rail sticks, measures from where it is", () => {
    expect(railMaxHeight({ ...base, railTop: 300, blockBottom: 700 })).toBe(400);
  });
});

describe("rail multi rows", () => {
  const values = ["a", "b", "c"];
  it("[] lights every option and All", () => {
    expect(values.every((v) => railOptionOn([], v))).toBe(true);
    expect(railAllOn([], values)).toBe(true);
  });
  it("All lights only while every option is on", () => {
    expect(railAllOn(["a", "b"], values)).toBe(false);
    expect(railAllOn(["a", "b", "c"], values)).toBe(true);
  });
  it("All toggles every option: off from all-on, on from anything else", () => {
    expect(nextRailSelection([], "all", values)).toEqual([NONE]);
    expect(nextRailSelection(["a"], "all", values)).toEqual([]);
    expect(nextRailSelection([NONE], "all", values)).toEqual([]);
  });
  it("an option toggles; all on collapses to [] and the last off to [NONE]", () => {
    expect(nextRailSelection([], "b", values)).toEqual(["a", "c"]);
    expect(nextRailSelection(["a", "c"], "b", values)).toEqual([]);
    expect(nextRailSelection(["a"], "a", values)).toEqual([NONE]);
    expect(nextRailSelection([NONE], "c", values)).toEqual(["c"]);
    expect(nextRailSelection(["c"], "a", values)).toEqual(["a", "c"]);
  });
  it("over eight options shows six and puts the rest behind more; eight or fewer shows all", () => {
    const nine = Array.from({ length: 9 }, (_, i) => i);
    expect(railMoreSplit(nine)).toEqual({ shown: [0, 1, 2, 3, 4, 5], more: [6, 7, 8] });
    expect(railMoreSplit(nine.slice(0, 8)).more).toEqual([]);
  });
});

describe("Filters layout=rail", () => {
  const opts = Array.from({ length: 10 }, (_, i) => ({ value: `o${i}`, label: `Opt ${i}`, count: i }));
  const out = html(
    <Filters
      layout="rail"
      dimensions={[
        { key: "d", label: "Discipline", options: opts, selected: [], multi: true },
        { key: "s", label: "Segment", options: opts.slice(0, 3), selected: ["o1"] },
        { kind: "search", key: "q", label: "Name", value: "", onChange: () => {} },
      ]}
      onChange={() => {}}
      onReset={() => {}}
    />,
  );
  it("a multi row keeps chips, never a select, even with ten options", () => {
    const d = out.slice(0, out.indexOf("Segment"));
    expect(d).not.toContain("<select");
    expect(d).toContain(">All<");
    expect(d).toContain("+ 4 more");
  });
  it("labels sit above options, one chip per line with the count", () => {
    expect(out).toContain('data-rail-row=""');
    expect(out).toMatch(/w-full items-center justify-between/);
  });
  it("the summary sits at the foot on a rule", () => {
    expect(out).toMatch(/data-filters-foot=""[^>]*>|border-t border-border pt-3[^"]*" data-filters-foot/);
    expect(out).toContain("1 active · Opt 1");
  });
  it("NONE reads as None in the summary", () => {
    const none = html(
      <Filters layout="rail" dimensions={[{ key: "d", label: "D", options: opts.slice(1, 3), selected: [NONE], multi: true }]} onChange={() => {}} />,
    );
    expect(none).toContain("1 active · None");
  });
  it("the bar layout is unchanged by default", () => {
    const bar = html(<Filters dimensions={[{ key: "d", label: "D", options: opts, selected: [] }]} onChange={() => {}} />);
    expect(bar).toContain("<select");
    expect(bar).not.toContain("data-filters-layout");
  });
});

describe("PageWithRail", () => {
  const out = html(
    <PageWithRail rail={<p>FILTERS</p>} count="184 students" railExtra={[<p key="a">MENTORS</p>, <p key="b">LEGEND</p>]}>
      <p>MAIN</p>
    </PageWithRail>,
  );
  it("a 272px sticky left rail from 1100px, under the measured chrome", () => {
    expect(out).toContain("min-[1100px]:grid-cols-[272px_minmax(0,1fr)]");
    expect(out).toContain("min-[1100px]:sticky");
    expect(out).toContain("top:calc(var(--shell-chrome-h, 0px) + 16px)");
  });
  it("the rail head names the count, then the filters, then each extra section on its rule", () => {
    const order = ["Filters", "184 students", "FILTERS", "MENTORS", "LEGEND", "MAIN"].map((s) => out.indexOf(s));
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
    expect(out.match(/data-rail-section=""/g)).toHaveLength(2);
    expect(out).toContain('aria-label="Filters"');
  });
});

describe("external links", () => {
  it("the destination comes from the host", () => {
    expect(externalKind("https://cgsi.slack.com/archives/x")).toBe("slack");
    expect(externalKind("https://meet.google.com/abc")).toBe("meet");
    expect(externalKind("https://example.org")).toBe("web");
    expect(externalKind("/relative")).toBeNull();
  });
  it("the mark sits before the label and the ↗ stays after it", () => {
    const out = html(<ExternalLink href="https://app.hubspot.com/x">HubSpot record</ExternalLink>);
    expect(out.indexOf('data-external-mark="hubspot"')).toBeLessThan(out.indexOf("HubSpot record"));
    expect(out.indexOf("HubSpot record")).toBeLessThan(out.indexOf("↗"));
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain("(opens in a new tab)");
  });
  it("an image mark and no mark", () => {
    expect(html(<ExternalLink href="https://x.org" mark={{ src: "/s.png" }}>X</ExternalLink>)).toContain('src="/s.png"');
    const none = html(<ExternalLink href="https://x.org" mark={false}>X</ExternalLink>);
    expect(none).not.toContain("data-external-mark");
    expect(none).toContain("↗");
  });
});

// ── 2. Drawer ───────────────────────────────────────────────────────────────

describe("drawer stepping", () => {
  const keys = ["a", "b", "c"];
  it("n of N", () => {
    expect(positionLabel(drawerPosition(keys, "b")!)).toBe("2 of 3");
    expect(drawerPosition(keys, "z")).toBeNull();
    expect(drawerPosition(undefined, "a")).toBeNull();
  });
  it("steps within the list and stops at either end", () => {
    expect(stepKey(keys, "b", 1)).toBe("c");
    expect(stepKey(keys, "b", -1)).toBe("a");
    expect(stepKey(keys, "c", 1)).toBeNull();
    expect(stepKey(keys, "a", -1)).toBeNull();
  });
});

describe("drawer keys", () => {
  const body = target();
  it("Esc closes, from anywhere, even in a field", () => {
    expect(drawerKeyAction({ key: "Escape", target: body }, false)).toBe("close");
    expect(drawerKeyAction({ key: "Escape", target: target("input") }, true)).toBe("close");
  });
  it("Esc already handled inside (a picker) does not close", () => {
    expect(drawerKeyAction({ key: "Escape", defaultPrevented: true }, true)).toBeNull();
  });
  it("↑ / ↓ step", () => {
    expect(drawerKeyAction({ key: "ArrowUp", target: body }, true)).toBe("prev");
    expect(drawerKeyAction({ key: "ArrowDown", target: body }, true)).toBe("next");
  });
  it("arrows are ignored while typing, with a modifier, or with nothing to step to", () => {
    for (const t of ["input", "textarea", "select", '[contenteditable="true"]']) {
      expect(drawerKeyAction({ key: "ArrowDown", target: target(t) }, true)).toBeNull();
    }
    expect(isTypingTarget(target("textarea"))).toBe(true);
    expect(drawerKeyAction({ key: "ArrowDown", altKey: true, target: body }, true)).toBeNull();
    expect(drawerKeyAction({ key: "ArrowDown", metaKey: true, target: body }, true)).toBeNull();
    expect(drawerKeyAction({ key: "ArrowDown", target: body }, false)).toBeNull();
    expect(drawerKeyAction({ key: "Enter", target: body }, true)).toBeNull();
  });
});

describe("drawer URL", () => {
  it("reads ?open=", () => {
    expect(readOpenParam("?open=s12&tab=x")).toBe("s12");
    expect(readOpenParam("?tab=x")).toBeNull();
    expect(readOpenParam("?open=")).toBeNull();
    expect(readOpenParam("?record=7", "record")).toBe("7");
  });
  it("writes ?open= and keeps every other parameter", () => {
    expect(withOpenParam("?tab=x", "s1")).toBe("?tab=x&open=s1");
    expect(withOpenParam("?tab=x&open=s1", "s2")).toBe("?tab=x&open=s2");
    expect(withOpenParam("?tab=x&open=s1", null)).toBe("?tab=x");
    expect(withOpenParam("?open=s1", null)).toBe("");
  });
});

describe("Drawer markup", () => {
  const state = (openKey: string | null, index = 1, total = 3): DrawerState => ({
    openKey,
    isOpen: (k) => k === openKey,
    open: () => {},
    close: () => {},
    toggle: () => {},
    step: () => {},
    position: openKey ? { index, total } : null,
  });
  it("open: a non-modal dialog from the right, under the chrome, Close says Esc, n of N with ↑ ↓", () => {
    const out = html(
      <Drawer state={state("b")} eyebrow="Student" title="Aria Kowalski">
        BODY
      </Drawer>,
    );
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="false"');
    expect(out).toContain("right-0");
    expect(out).not.toMatch(/\bleft-0\b/);
    expect(out).toContain("top:var(--shell-chrome-h, 0px)");
    expect(out).toContain('aria-keyshortcuts="Escape"');
    expect(out).toContain(">Esc</kbd>");
    expect(out).toContain("2 of 3");
    expect(out).toContain('aria-label="Previous record"');
    expect(out).toContain('aria-label="Next record"');
    expect(out).toContain("BODY");
    expect(out).toContain('data-state="open"');
  });
  it("closed: inert, hidden, and no record in it", () => {
    const out = html(
      <Drawer state={state(null)} title="Aria">
        BODY
      </Drawer>,
    );
    expect(out).toContain("inert");
    expect(out).toContain('aria-hidden="true"');
    expect(out).not.toContain("BODY");
    expect(out).not.toContain("Aria");
  });
  it("one record in the list draws no stepping", () => {
    expect(html(<Drawer state={state("a", 0, 1)} title="A" />)).not.toContain("data-drawer-nav");
  });
  it("wide: up to 1180px, the body at the ground, summary beside the work, foot across", () => {
    const out = html(
      <Drawer state={state("b")} size="wide" title="A" band="BAND" summary="SUMMARY" foot="FOOT">
        WORK
      </Drawer>,
    );
    expect(out).toContain("min(1180px, 94vw)");
    expect(out).toContain("bg-bg");
    expect(out).toContain("text-[15px]");
    expect(out).toContain("min-[1100px]:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]");
    const at = ["BAND", "SUMMARY", "WORK", "FOOT"].map((s) => out.indexOf(s));
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
    expect(out).toMatch(/bg-surface-2 p-6" data-drawer-band/);
  });
  it("a restricted block says who, in a word, with an inset edge", () => {
    const out = html(<DrawerBlock title="Pay" restricted="People team">x</DrawerBlock>);
    expect(out).toContain("Restricted · People team");
    expect(out).toContain("shadow-[inset_3px_0_0_var(--color-text-3)]");
  });
  it("focus moves in on open and back to the row's opener on close (source contract)", () => {
    const d = src("./Drawer.tsx");
    expect(d).toContain("closeRef.current?.focus(");
    expect(d).toContain("openerSelector(prev)");
    expect(d).toContain('scrollIntoView({ block: "nearest" })');
    expect(d).toContain("window.history.replaceState");
  });
});

// ── 3. Ledger opener ────────────────────────────────────────────────────────

type Row = LedgerRow & { name: string; n: number; edit?: boolean };
const cols: LedgerColumn<Row>[] = [
  { key: "name", header: "Name", cell: (r) => r.name, rowHeader: true },
  { key: "mark", header: "Mark", cell: (r) => (r.edit ? "FIELD" : "–"), editable: (r) => Boolean(r.edit) },
  { key: "n", header: "Count", align: "right", cell: (r) => r.n },
];
const rows: Row[] = [
  { key: "a", name: "Aria", n: 1 },
  { key: "b", name: "Ben", n: 2, edit: true },
  { key: "s", name: "Subtotal", n: 3, subtotal: true },
];

describe("row click rules", () => {
  it("a row with an editable cell is known", () => {
    expect(rowHasEditableCell(cols, rows[0])).toBe(false);
    expect(rowHasEditableCell(cols, rows[1])).toBe(true);
    expect(rowHasEditableCell([{ editable: true }], {})).toBe(true);
  });
  it("a plain cell click opens; a link or a control keeps its own click", () => {
    expect(rowClickOpens({ editable: false, target: target() })).toBe(true);
    for (const t of ["a[href]", "button", "input", "select", "label", '[role="button"]']) {
      expect(rowClickOpens({ editable: false, target: target(t) })).toBe(false);
    }
    expect(isOwnClickTarget(target("textarea"))).toBe(true);
  });
  it("an editable row never opens from the row, and a text selection is not a click", () => {
    expect(rowClickOpens({ editable: true, target: target() })).toBe(false);
    expect(rowClickOpens({ editable: false, target: target(), selection: "Aria" })).toBe(false);
  });
});

describe("Ledger drawer", () => {
  const out = html(
    <Ledger columns={cols} rows={rows} drawer={{ label: (r) => `Open ${r.name}`, onOpen: () => {}, openKey: "a" }} />,
  );
  const tr = (key: string) => out.slice(out.indexOf(`data-row-key="${key}"`) - 200, out.indexOf("</tr>", out.indexOf(`data-row-key="${key}"`)));
  it("a › opener per row, named, with aria-expanded and the row key", () => {
    expect(out).toContain('data-drawer-opener="a"');
    expect(out).toContain(">›</span>");
    expect(out).toContain("Open Aria");
    expect(tr("a")).toContain('aria-expanded="true"');
    expect(tr("b")).toContain('aria-expanded="false"');
  });
  it("the open row is marked: tint and a 2px rule, data-open", () => {
    expect(tr("a")).toContain("data-open");
    expect(tr("a")).toContain("shadow-[inset_2px_0_0_var(--color-accent-mark)]");
    expect(tr("b")).not.toContain("data-open");
  });
  it("a row with no editable cell opens from anywhere; one with an editable cell only from ›", () => {
    expect(tr("a")).toContain("data-row-opens");
    expect(tr("a")).toContain("cursor-pointer");
    expect(tr("b")).not.toContain("data-row-opens");
    expect(tr("b")).toContain('data-drawer-opener="b"');
  });
  it("a subtotal has no opener and takes no row click", () => {
    expect(out).not.toContain('data-drawer-opener="s"');
    expect(tr("s")).not.toContain("data-row-opens");
  });
  it("drawer replaces expand and detail on the same table", () => {
    const both = html(
      <Ledger columns={cols} rows={rows} detail={{ render: () => "D" }} drawer={{ label: () => "o", onOpen: () => {} }} />,
    );
    expect(both).not.toContain("data-detail-toggle");
    expect(both).not.toContain("data-ledger-detail");
  });
  it("LedgerRow.open marks a row with no openKey", () => {
    const o = html(<Ledger columns={cols} rows={[{ ...rows[0], open: true }]} drawer={{ label: () => "o", onOpen: () => {} }} />);
    expect(o).toContain("data-open");
  });
});

describe("detail rows open from the row", () => {
  it("a detail row with no editable cell is clickable; with one, only its + / −", () => {
    const out = html(<Ledger columns={cols} rows={rows.slice(0, 2)} detail={{ render: () => "D" }} />);
    const a = out.slice(out.indexOf("Aria") - 600, out.indexOf("Aria"));
    expect(a).toContain("data-row-opens");
    const b = out.slice(out.lastIndexOf("<tr", out.indexOf("Ben")), out.indexOf("Ben"));
    expect(b).not.toContain("data-row-opens");
  });
  it("?open= opens and scrolls the named row on a page with no drawer (source contract)", () => {
    const d = src("./Disclosure.tsx");
    expect(d).toContain("readOpenParam(window.location.search, OPEN_PARAM) !== openKey");
    expect(d).toContain("scrollIntoView");
    expect(src("./Ledger.tsx")).toContain("openKey={g.key}");
  });
});

// ── 4. PageHead ─────────────────────────────────────────────────────────────

describe("PageHead", () => {
  it("the title takes its full stop", () => {
    expect(titleWithStop("My classes")).toBe("My classes.");
    expect(titleWithStop("My classes.")).toBe("My classes.");
    expect(titleWithStop("Who's next?")).toBe("Who's next?");
  });
  it("crumb, title, notched bar, aside, lede, in order", () => {
    const out = html(<PageHead crumb="Home / My classes" title="My classes" lede="LEDE" aside={<nav>TABS</nav>} />);
    const at = ["Home / My classes", "My classes.</h1>", "data-notch-bar", "TABS", "LEDE"].map((s) => out.indexOf(s));
    for (const i of at) expect(i).toBeGreaterThan(-1);
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
    expect(out).toContain("text-[40px]");
    expect(out).toContain("clip-path:polygon(");
    expect(out).toMatch(/aria-hidden="true" data-notch-bar/);
  });
  it("breadcrumb items render the Breadcrumb part; bar can be dropped", () => {
    const out = html(<PageHead crumb={[{ label: "Home", href: "/" }, { label: "Classes" }]} title="Classes" bar={false} />);
    expect(out).toContain('aria-label="Breadcrumb"');
    expect(out).not.toContain("data-notch-bar");
  });
});

// ── 4c. Calendar line styles, Ledger wrap ───────────────────────────────────

describe("calendar kind lines", () => {
  it("the estate's kinds map to their lines", () => {
    expect(kindLine("Yours")).toBe("solid");
    expect(kindLine("School")).toBe("double");
    expect(kindLine("CGSI event")).toBe("double");
    expect(kindLine("Term date")).toBe("double");
    expect(kindLine("Marking due")).toBe("dashed");
    expect(kindLine("Marker")).toBe("dotted");
    expect(kindLine("community")).toBe("hairline");
    expect(kindLine("Anything")).toBe("solid");
  });
  it("blocks take the line; no line is the neutral rule as before", () => {
    const m = html(
      <CalendarMonth
        month="2026-12"
        events={[
          { key: "1", date: "2026-12-09", title: "Due", type: "Marking due", line: "dashed" },
          { key: "2", date: "2026-12-10", title: "Plain" },
        ]}
      />,
    );
    expect(m).toContain("border-dashed");
    expect(m).toContain("border-l-text-2");
    const w = html(<Calendar days={["Mon"]} events={[{ key: "1", day: 0, start: 600, end: 660, title: "T", line: "double" }]} />);
    expect(w).toContain("border-double");
    expect(calendarLineClass("hairline")).toBe("border-l border-solid");
  });
  it("KindLine draws the word beside its line", () => {
    const out = html(<KindLine line="dotted">Marker</KindLine>);
    expect(out).toContain('data-kind-line="dotted"');
    expect(out).toContain("border-dotted");
    expect(out).toContain(">Marker<");
  });
});

describe("Ledger wrap and truncate", () => {
  const wcols: LedgerColumn<Row>[] = [
    { key: "name", header: "Name", cell: (r) => r.name },
    { key: "t", header: "Time", mono: true, cell: () => "09:00" },
    { key: "n", header: "Count", align: "right", cell: (r) => r.n },
  ];
  const cells = (out: string) => [...out.matchAll(/<td[^>]*class="([^"]*)"[^>]*>(Aria|09:00|1)</g)].map((m) => m[1]);
  it("wrap: prose cells wrap, mono and numeric cells stay on one line", () => {
    const [name, time, n] = cells(html(<Ledger wrap columns={wcols} rows={[rows[0]]} />));
    expect(name).toContain("whitespace-normal");
    expect(time).toContain("whitespace-nowrap");
    expect(n).toContain("whitespace-nowrap");
  });
  it("truncate: a one-line cell has a max width so the ellipsis fires; a fixed-width column keeps its width", () => {
    const [name] = cells(html(<Ledger columns={wcols} rows={[rows[0]]} />));
    expect(name).toContain("max-w-[var(--ledger-cell-max)]");
    const fixed = html(<Ledger columns={[{ ...wcols[0], width: 400 }]} rows={[rows[0]]} />);
    expect(fixed).not.toContain("--ledger-cell-max");
    expect(src("./styles/brand.css")).toMatch(/--ledger-cell-max:\s*320px;/);
  });
  it("topScrollbar puts the wide table in the mirrored scroller; without it the box is unchanged", () => {
    expect(html(<Ledger wide topScrollbar columns={wcols} rows={[rows[0]]} />)).toContain('data-hscroll-top=""');
    const plain = html(<Ledger wide columns={wcols} rows={[rows[0]]} />);
    expect(plain.startsWith('<div class="min-w-0 overflow-x-auto"><table')).toBe(true);
  });
});

// ── 7. Choice controls ──────────────────────────────────────────────────────

describe("Checkbox, CheckboxGroup, RadioGroup", () => {
  it("a Checkbox inside Field takes the id and the described-by", () => {
    const out = html(
      <Field id="consent" label="Consent" hint="Before the first class.">
        <Checkbox label="Received" />
      </Field>,
    );
    expect(out).toContain('for="consent"');
    expect(out).toMatch(/<input type="checkbox" id="consent"[^>]*aria-describedby="consent-hint"/);
  });
  it("square boxes, and checked is a glyph, not a fill alone", () => {
    const out = html(<Checkbox label="x" defaultChecked />);
    expect(out).not.toMatch(/rounded/);
    expect(out).toContain("✓");
    expect(out).toContain("peer-checked:flex");
    const r = html(<RadioGroup id="r" label="R" options={[{ value: "a", label: "A" }]} />);
    expect(r).toContain('role="radiogroup"');
    expect(r).toContain("h-2 w-2 bg-accent-ink");
  });
  it("a group is a fieldset with a legend, required as a word, the error behind ✕ and aria-invalid", () => {
    const out = html(
      <CheckboxGroup id="d" label="Delivery" required error="Pick one" options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} value={[]} />,
    );
    expect(out).toContain("<fieldset");
    expect(out).toMatch(/<legend[^>]*>Delivery<span[^>]*>required<\/span><\/legend>/);
    expect(out).toContain('aria-describedby="d-error"');
    expect(out).toContain("✕");
    expect(out.match(/aria-invalid="true"/g)).toHaveLength(2);
    expect(out).toContain('id="d-0"');
    expect(out).toContain('name="d"');
  });
  it("checked values come back in option order", () => {
    const o = [{ value: "a", label: "A" }, { value: "b", label: "B" }, { value: "c", label: "C" }];
    expect(nextChecked(o, ["c"], "a", true)).toEqual(["a", "c"]);
    expect(nextChecked(o, ["a", "c"], "c", false)).toEqual(["a"]);
  });
});

// ── 8. Confirm step ─────────────────────────────────────────────────────────

describe("Button confirm", () => {
  it("two steps: the first click arms, only the verb fires", () => {
    let s = confirmStep("idle", "press");
    expect(s).toEqual({ state: "armed", fire: false });
    s = confirmStep(s.state, "confirm");
    expect(s).toEqual({ state: "idle", fire: true });
  });
  it("a confirm without arming never fires; cancel, Esc and outside back out", () => {
    expect(confirmStep("idle", "confirm").fire).toBe(false);
    for (const e of ["cancel", "escape", "outside"] as const) expect(confirmStep("armed", e)).toEqual({ state: "idle", fire: false });
    expect(confirmStep("armed", "press").state).toBe("idle");
  });
  it("renders the trigger only, as a dialog opener; no browser dialog", () => {
    const out = html(
      <Button variant="danger" confirm={{ title: "Archive?", verb: "Archive" }} onClick={() => {}}>
        Archive class
      </Button>,
    );
    expect(out).toContain('aria-haspopup="dialog"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain("border-bad");
    expect(out).not.toContain("Archive?");
    expect(src("./ConfirmButton.tsx")).not.toMatch(/window\.confirm|[^.\w]confirm\(/);
  });
  it("without confirm the button is unchanged", () => {
    expect(html(<Button>Go</Button>)).toBe(html(<Button>Go</Button>));
    expect(html(<Button>Go</Button>)).not.toContain("data-confirm");
  });
});

// ── 9. Subtotals ────────────────────────────────────────────────────────────

describe("LedgerRow.subtotal", () => {
  const out = html(<Ledger columns={cols} rows={[rows[0], rows[2], { ...rows[2], key: "s2" }]} total={{ cells: { n: 9 } }} />);
  it("several per table: full ink, medium, a strong rule above, no hover", () => {
    const subs = [...out.matchAll(/<tr[^>]*data-subtotal="true"[^>]*class="([^"]*)"/g)].map((m) => m[1]);
    expect(subs).toHaveLength(2);
    for (const c of subs) {
      expect(c).toContain("border-t border-border-strong");
      expect(c).not.toContain("hover:");
    }
    expect(out).toMatch(/font-medium[^"]*"[^>]*>Subtotal</);
  });
  it("total stays the one grand total in the foot", () => {
    expect(out.match(/<tfoot>/g)).toHaveLength(1);
    expect(out).toContain(">Total<");
  });
});

// ── 10. Freshness with a stale limit ────────────────────────────────────────

describe("Panel freshness stale limit", () => {
  const now = Date.parse("2026-12-08T01:00:00Z");
  it("durations", () => {
    expect(durationMs("90m")).toBe(5_400_000);
    expect(durationMs("26h")).toBe(93_600_000);
    expect(durationMs("2d")).toBe(172_800_000);
    expect(durationMs(1000)).toBe(1000);
    expect(Number.isNaN(durationMs("soon" as never))).toBe(true);
  });
  it("stale only past the limit; unreadable is never stale", () => {
    expect(isStale({ at: "2026-12-07T00:00:00Z", staleAfter: "26h", now })).toBe(false);
    expect(isStale({ at: "2026-12-06T22:00:00Z", staleAfter: "26h", now })).toBe(true);
    expect(isStale({ at: "garbage", staleAfter: "1h", now })).toBe(false);
  });
  it("the stamp: time today, date and time otherwise, the source named", () => {
    expect(freshnessText({ at: "2026-12-08T00:30:00Z", staleAfter: "1h", source: "HubSpot", now })).toBe("Updated 11:30 · HubSpot");
    expect(freshnessText({ at: "2026-12-06T00:30:00Z", staleAfter: "1h", now })).toBe("Updated 6 Dec 11:30");
  });
  it("Panel renders Overdue as a status word when stale, nothing extra when fresh", () => {
    const stale = html(<Panel title="Leads" freshness={{ at: "2026-12-01T00:00:00Z", staleAfter: "26h", source: "HubSpot", now }} />);
    expect(stale).toContain("data-stale");
    expect(stale).toContain(">Overdue<");
    expect(stale).toContain("Updated 1 Dec 11:00 · HubSpot");
    const fresh = html(<Panel title="Leads" freshness={{ at: now - 60_000, staleAfter: "1h", now }} />);
    expect(fresh).not.toContain("Overdue");
  });
  it("a node freshness is unchanged", () => {
    expect(isFreshnessObject("Updated 11:30")).toBe(false);
    expect(isFreshnessObject(<span />)).toBe(false);
    expect(html(<Panel title="L" freshness="Updated 11:30 · HubSpot" />)).toContain(">Updated 11:30 · HubSpot</span>");
  });
});

// ── Folding panels ──────────────────────────────────────────────────────────

describe("Panel fold", () => {
  it("one cookie per page, a year, SameSite=Lax", () => {
    expect(foldCookieName("/classes/my-classes")).toBe("cgsi_fold_classes_my_classes");
    expect(foldCookieName("/")).toBe("cgsi_fold_root");
    const c = foldCookieString("cgsi_fold_x", { leads: false }, true);
    expect(c).toContain("max-age=31536000");
    expect(c).toContain("SameSite=Lax");
    expect(c).toContain("Secure");
    expect(parseFoldCookie(`a=1; ${c.split(";")[0]}`, "cgsi_fold_x")).toEqual({ leads: false });
    expect(parseFoldCookie("cgsi_fold_x=%7Bbad", "cgsi_fold_x")).toEqual({});
  });
  it("the saved choice wins unless foldNoStore", () => {
    expect(initialFoldOpen({ leads: false }, "leads", true, false)).toBe(false);
    expect(initialFoldOpen({ leads: false }, "leads", true, true)).toBe(true);
    expect(initialFoldOpen({}, "leads", false, false)).toBe(false);
    expect(initialFoldOpen({ x: true }, undefined, false, false)).toBe(false);
  });
  it("the head carries a − / + button with aria-expanded, before the title", () => {
    const out = html(
      <Panel title="Leads" id="leads" fold="closed" freshness="Updated 11:30">
        BODY
      </Panel>,
    );
    expect(out).toContain('data-fold-toggle=""');
    expect(out.indexOf("data-fold-toggle")).toBeLessThan(out.indexOf(">Leads</h3>"));
    expect(out).toContain('data-fold="closed"');
    expect(out).toContain('class="fold-region" data-state="closed"');
    expect(out).toContain("Updated 11:30");
    expect(html(<FoldButton open label="Leads" controls="x" onToggle={() => {}} />)).toContain('aria-label="Collapse Leads"');
  });
  it("a panel without fold renders as before", () => {
    expect(html(<Panel title="L">B</Panel>)).not.toContain("fold");
  });
});

// ── Server safety ───────────────────────────────────────────────────────────

describe("server-safe parts stay server-safe", () => {
  it.each(["./Ledger.tsx", "./Panel.tsx", "./PageHead.tsx", "./Choice.tsx", "./ExternalLink.tsx", "./Button.tsx", "./Calendar.tsx"])(
    "%s has no use client, hook or createContext",
    (f) => {
      const s = src(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(s).not.toMatch(/^"use client"/m);
      expect(s).not.toMatch(/\buse(State|Effect|Ref|Context|Memo|Callback|Id)\(/);
      expect(s).not.toContain("createContext");
    },
  );
});
