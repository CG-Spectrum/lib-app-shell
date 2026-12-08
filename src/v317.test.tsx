/** @jsxRuntime automatic */
// v3.17: "How it's counted" as a collapsed disclosure in the panel head.
// No DOM in this repo: markup through renderToStaticMarkup, the toggle's
// wiring through its hook-free button, the hash and state steps as pure parts.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { Panel } from "./Panel";
import { ChartPanel } from "./ChartPanel";
import { Section } from "./Section";
import { HowCountedButton } from "./HowCounted";
import {
  HOW_COUNTED_LABEL,
  flipOpen,
  howCountedGlyph,
  howCountedRegionId,
  opensFromHash,
  resolveHowCounted,
} from "./how-counted-logic";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const method = { content: <p>Leads are counted once, on the day the form lands.</p> };
const attr = (markup: string, name: string) => [...markup.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((m) => m[1]);

describe("content form: collapsed by default", () => {
  it("Panel head shows a button with aria-expanded=false and a closed region", () => {
    const out = html(<Panel title="Leads" id="leads" howCounted={method}>Body</Panel>);
    expect(out).toContain('<button type="button"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('data-state="closed"');
    expect(out).toContain("How it&#x27;s counted");
    expect(out).not.toContain("<a ");
    expect(out).toContain("Leads are counted once");
  });

  it("defaultOpen starts it open", () => {
    const out = html(<Panel title="Leads" id="leads" howCounted={{ ...method, defaultOpen: true }}>Body</Panel>);
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain('data-state="open"');
  });

  it("the region sits after the head and before the body", () => {
    const out = html(<Panel title="Leads" id="leads" howCounted={method}>BODYMARK</Panel>);
    const head = out.indexOf("border-b border-border-strong");
    const region = out.indexOf('id="leads-how"');
    const body = out.indexOf("BODYMARK");
    expect(head).toBeGreaterThan(-1);
    expect(region).toBeGreaterThan(head);
    expect(body).toBeGreaterThan(region);
    // The toggle is IN the head, before the region.
    expect(out.indexOf("<button")).toBeLessThan(region);
  });

  it("a custom label replaces the word", () => {
    const out = html(<Panel title="Leads" howCounted={{ ...method, label: "Method" }}>Body</Panel>);
    expect(out).toContain(">Method<");
  });

  // v3.19: no underline; it is a quiet text button on the right of the head.
  it("the toggle is body face 13px text-2, not underlined, accent only on hover, never filled", () => {
    const out = html(<Panel title="Leads" howCounted={method}>Body</Panel>);
    const button = out.slice(out.indexOf("<button"), out.indexOf("</button>"));
    expect(button).toContain("font-[family-name:var(--brand-body)]");
    expect(button).toContain("text-[13px]");
    expect(button).toContain("text-text-2");
    expect(button).not.toMatch(/(?<![\w-])underline(?![\w-])/);
    expect(button).toContain("hover:text-accent");
    expect(button).not.toMatch(/\bbg-accent/);
    // The button itself is body face; only the +/− glyph inside it is mono.
    expect(button.slice(0, button.indexOf(">"))).not.toContain("font-mono");
  });
});

describe("the toggle flips aria-expanded", () => {
  const props = { label: HOW_COUNTED_LABEL, id: "x-how-toggle", controls: "x-how" };
  it("renders the state it is given, with a glyph that changes shape", () => {
    const closed = html(<HowCountedButton {...props} open={false} onToggle={() => {}} />);
    const open = html(<HowCountedButton {...props} open onToggle={() => {}} />);
    expect(closed).toContain('aria-expanded="false"');
    expect(open).toContain('aria-expanded="true"');
    expect(closed).toContain(`>${howCountedGlyph(false)}</span>`);
    expect(open).toContain(`>${howCountedGlyph(true)}</span>`);
    expect(howCountedGlyph(false)).not.toBe(howCountedGlyph(true));
  });
  it("a press calls onToggle, and the step flips the state", () => {
    const onToggle = vi.fn();
    const el = HowCountedButton({ ...props, open: false, onToggle }) as ReactElement<{ onClick: () => void }>;
    el.props.onClick();
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(flipOpen(false)).toBe(true);
    expect(flipOpen(true)).toBe(false);
  });
});

describe("the region is id-linked", () => {
  it("aria-controls names the region, and the region is labelled by the toggle", () => {
    const out = html(<Panel title="Leads" id="leads" howCounted={method}>Body</Panel>);
    expect(attr(out, "aria-controls")).toEqual(["leads-how"]);
    expect(out).toContain('id="leads-how"');
    expect(out).toContain('id="leads-how-toggle"');
    expect(attr(out, "aria-labelledby")).toEqual(["leads-how-toggle"]);
    expect(out).toContain('role="region"');
  });
  it("without a panel id the ids are generated and still match", () => {
    const out = html(<Panel title="Leads" howCounted={method}>Body</Panel>);
    const [controls] = attr(out, "aria-controls");
    expect(controls).toBeTruthy();
    expect(out).toContain(`id="${controls}"`);
    expect(attr(out, "aria-labelledby")).toEqual([`${controls}-toggle`]);
  });
  it("two panels without ids get different regions", () => {
    const out = html(
      <>
        <Panel title="A" howCounted={method}>A</Panel>
        <Panel title="B" howCounted={method}>B</Panel>
      </>,
    );
    const ids = attr(out, "aria-controls");
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });
});

describe("every head with howCounted", () => {
  it("collapsible Panel: the toggle sits at the top of the body (a summary holds no controls)", () => {
    const out = html(<Panel title="Leads" id="c" collapsible howCounted={method} actions={<span>ACT</span>}>Body</Panel>);
    const summaryEnd = out.indexOf("</summary>");
    expect(out.indexOf("<button")).toBeGreaterThan(summaryEnd);
    expect(out.indexOf('id="c-how"')).toBeGreaterThan(out.indexOf("ACT"));
    expect(out).toContain('aria-expanded="false"');
  });
  it("ChartPanel passes it to its Panel, with its id", () => {
    const out = html(
      <ChartPanel
        kind="bar"
        title="Leads"
        id="cp"
        howCounted={method}
        series={[{ key: "a", label: "A", points: [{ label: "Jan", value: 1 }] }]}
      />,
    );
    expect(out).toContain('aria-controls="cp-how"');
    expect(out).toContain('<section id="cp"');
  });
  it("Section: toggle on the right of the head, region under the lede, above the panels", () => {
    const out = html(
      <Section title="Reddit answers" id="s" lede="LEDEMARK" howCounted={method}>
        <Panel title="Inner">PANELMARK</Panel>
      </Section>,
    );
    expect(out.indexOf("<button")).toBeLessThan(out.indexOf("LEDEMARK"));
    expect(out.indexOf('id="s-how"')).toBeGreaterThan(out.indexOf("LEDEMARK"));
    expect(out.indexOf('id="s-how"')).toBeLessThan(out.indexOf("PANELMARK"));
  });
});

describe("the string form is unchanged (and deprecated)", () => {
  it("renders the anchor, no button, no region", () => {
    const out = html(<Panel title="Leads" howCounted="#m">Body</Panel>);
    expect(out).toContain('<a href="#m"');
    expect(out).not.toContain("<button");
    expect(out).not.toContain("how-counted-region");
  });
  it("resolveHowCounted tells the forms apart", () => {
    expect(resolveHowCounted("#m")).toEqual({ kind: "link", href: "#m" });
    expect(resolveHowCounted("")).toBeNull();
    expect(resolveHowCounted(undefined)).toBeNull();
    expect(resolveHowCounted({ content: "x" })).toMatchObject({ kind: "content", label: HOW_COUNTED_LABEL, defaultOpen: false });
  });
  it("JSDoc marks the string form deprecated on every part", () => {
    for (const f of ["./Panel.tsx", "./ChartPanel.tsx", "./Section.tsx"]) {
      expect(readFileSync(new URL(f, import.meta.url), "utf8")).toMatch(/@deprecated string form/);
    }
  });
});

describe("print", () => {
  const css = readFileSync(new URL("./styles/components.css", import.meta.url), "utf8");
  it("hides the closed region on screen", () => {
    expect(css).toMatch(/\.how-counted-region\[data-state="closed"\]\s*\{\s*display:\s*none;/);
  });
  it("shows it in print and drops the state glyph", () => {
    const print = css.slice(css.lastIndexOf("@media print"));
    expect(print).toMatch(/\.how-counted-region\[data-state="closed"\]\s*\{\s*display:\s*block;/);
    expect(print).toMatch(/\.how-counted-glyph\s*\{\s*display:\s*none;/);
  });
  it("does not rely on the hidden attribute (Tailwind preflight's !important would beat print)", () => {
    const out = html(<Panel title="Leads" howCounted={method}>Body</Panel>);
    expect(out).not.toMatch(/\shidden(=|\s|>)/);
  });
});

describe("the hash opens it", () => {
  it("region id is the panel id plus -how", () => {
    expect(howCountedRegionId("leads")).toBe("leads-how");
    expect(howCountedRegionId(undefined)).toBeUndefined();
  });
  it("matches with or without #, and decodes", () => {
    expect(opensFromHash("#leads-how", "leads-how")).toBe(true);
    expect(opensFromHash("leads-how", "leads-how")).toBe(true);
    expect(opensFromHash("#caf%C3%A9-how", "café-how")).toBe(true);
  });
  it("does not match another panel, the panel itself, or nothing", () => {
    expect(opensFromHash("#leads", "leads-how")).toBe(false);
    expect(opensFromHash("#spend-how", "leads-how")).toBe(false);
    expect(opensFromHash("", "leads-how")).toBe(false);
    expect(opensFromHash("#leads-how", undefined)).toBe(false);
    expect(opensFromHash("#%E0%A4%A", "x")).toBe(false);
  });
});
