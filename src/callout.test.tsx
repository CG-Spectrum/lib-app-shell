/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Callout } from "./Callout";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("Callout", () => {
  it("a figure and caption render as one <figure> on the shipped classes", () => {
    const out = html(<Callout figure="41%" caption="of leads came from organic search" />);
    expect(out).toBe(
      '<figure class="callout"><div class="figure">41%</div><figcaption class="caption">of leads came from organic search</figcaption></figure>',
    );
  });

  it("a statement renders in the body face, no figure", () => {
    const out = html(<Callout>Pacing is ahead of last year for the first time since March.</Callout>);
    expect(out).toMatch(/^<div class="callout"><div class="[^"]*text-text[^"]*">Pacing is ahead/);
    expect(out).not.toContain('class="figure"');
  });

  it("⛔ takes no hue and no border: it is not a notice", () => {
    const out = html(<Callout figure="3">x</Callout>);
    expect(out).not.toMatch(/border|text-(good|warn|bad|info)|accent/);
    expect(out).not.toContain('role="note"');
  });

  it("className is appended, not replacing the part's class", () => {
    expect(html(<Callout className="mt-0">x</Callout>)).toMatch(/^<div class="callout mt-0">/);
  });

  it("the CSS it relies on is shipped: recessed surface, hero figure, caption measure", () => {
    const css = readFileSync(new URL("./styles/components.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.callout \{[^}]*background: var\(--color-surface-3\)/);
    expect(css).toMatch(/\.callout \.figure \{[^}]*font-size: 64px/);
    expect(css).toMatch(/\.callout \.caption \{[^}]*max-width: 48ch/);
    expect(css).not.toMatch(/\.callout[^{]*\{[^}]*(border|box-shadow|border-radius)/);
  });
});
