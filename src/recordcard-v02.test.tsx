/** @jsxRuntime automatic */
/**
 * RecordCard image kinds, body, actions and closed (v3.14).
 *
 * 🔴 The mono grade is for mentor headshots ONLY (MP.07). Student work is
 * shown whole, in full colour, contained, with "Art · Name" (W.01, W.04).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RecordCard } from "./RecordCard";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("imageKind", () => {
  it("portrait is the default and keeps the grade, cover and the EV flag", () => {
    const out = html(<RecordCard image="/p.jpg" name="Mentor" />);
    expect(out).toContain("grayscale(1)");
    expect(out).toContain("object-cover");
    expect(out).toContain("EV unmeasured");
    expect(html(<RecordCard image="/p.jpg" imageKind="portrait" name="Mentor" />)).toBe(out);
  });

  it("🔴 work is full colour: no grade filter, contain, no crop, no EV flag", () => {
    const out = html(<RecordCard image="/w.jpg" imageKind="work" credit="Ada Lovelace" name="Fortress" />);
    expect(out).not.toContain("grayscale");
    expect(out).not.toContain("filter:");
    expect(out).toContain("object-contain");
    expect(out).not.toContain("object-cover");
    expect(out).not.toContain("EV unmeasured");
  });

  it("work carries Art · Name, in sentence case not caps, and uses it for alt", () => {
    const out = html(<RecordCard image="/w.jpg" imageKind="work" credit="Ada Lovelace" name="Fortress" />);
    expect(out).toMatch(/<figcaption[^>]*>Art · Ada Lovelace<\/figcaption>/);
    expect(out).not.toMatch(/<figcaption[^>]*uppercase/);
    expect(out).toContain('alt="Art by Ada Lovelace"');
  });

  it("work with no credit is flagged on the card, glyph and word", () => {
    const out = html(<RecordCard image="/w.jpg" imageKind="work" name="Untitled" />);
    expect(out).toContain("Credit missing");
    expect(out).toContain("▲");
  });

  it("document is A4, contained, ungraded, with no credit line", () => {
    const out = html(<RecordCard image="/d.png" imageKind="document" name="Career pathways" />);
    expect(out).toContain("aspect-[1/1.414]");
    expect(out).toContain("object-contain");
    expect(out).not.toContain("grayscale");
    expect(out).not.toContain("<figcaption");
  });

  it("imageAlt overrides the default", () => {
    expect(html(<RecordCard image="/d.png" imageKind="document" imageAlt="Brochure cover" name="x" />)).toContain(
      'alt="Brochure cover"',
    );
  });

  it("no scrim or overlay over work: nothing absolutely positioned in the well", () => {
    const out = html(<RecordCard image="/w.jpg" imageKind="work" credit="A" name="x" />);
    expect(out).not.toContain("absolute");
  });
});

describe("body, actions and closed", () => {
  it("children render after the fixed slots, in order", () => {
    const out = html(
      <RecordCard name="N" role="R" status={{ tone: "success", label: "Live" }} notice="Note">
        <dl>
          <dt>Value</dt>
          <dd>$5,000</dd>
        </dl>
      </RecordCard>,
    );
    expect(out.indexOf("Live")).toBeLessThan(out.indexOf("Note"));
    expect(out.indexOf("Note")).toBeLessThan(out.indexOf("<dl>"));
  });

  it("actions sit in a foot pinned to the bottom", () => {
    const out = html(<RecordCard name="N" actions={<a href="/x">Open</a>} />);
    expect(out).toMatch(/<div class="mt-auto[^"]*"><a href="\/x">Open<\/a><\/div><\/article>/);
  });

  it("closed dims the whole card at .55, and only when closed", () => {
    expect(html(<RecordCard name="N" closed />)).toMatch(/<article class="[^"]*opacity-55/);
    expect(html(<RecordCard name="N" closed />)).toContain('data-closed="true"');
    expect(html(<RecordCard name="N" />)).not.toContain("opacity-55");
  });

  it("closed never strikes through", () => {
    expect(html(<RecordCard name="N" role="R" closed />)).not.toContain("line-through");
  });
});
