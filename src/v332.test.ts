// v3.32: base.css's button and code rules are layered.
//
// 🔴 Unlayered CSS beats a layered Tailwind utility whatever the specificity.
// `button { font: inherit }` sat outside any layer, so every <button> Button
// lost its mono 11px caps to the surrounding text. 3.14.1 fixed the same bug
// for headings; this guard keeps any element rule from sliding back out.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, "styles", "base.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Selectors of the rules at the top level, outside any @-block. */
function topLevelSelectors(src: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of src) {
    if (ch === "{") {
      if (depth === 0) out.push(buf.trim());
      depth++;
      buf = "";
    } else if (ch === "}") {
      depth--;
      buf = "";
    } else if (depth === 0) {
      buf += ch;
    }
  }
  return out;
}

describe("base.css layering 3.32", () => {
  const top = topLevelSelectors(css);

  it("button and code are no longer top-level rules", () => {
    for (const sel of top) {
      expect(sel.split(",").map((s) => s.trim())).not.toContain("button");
      expect(sel.split(",").map((s) => s.trim())).not.toContain("code");
    }
  });

  it("they live in @layer base", () => {
    expect(css).toMatch(/@layer base \{\s*button \{\s*font: inherit;\s*cursor: pointer;\s*\}/);
    expect(css).toMatch(/@layer base \{[\s\S]*code \{\s*font-family: var\(--brand-mono\);/);
  });

  it("the only unlayered rules left are the document, the reset and the scoped form controls", () => {
    for (const sel of top) {
      if (sel.startsWith("@")) continue;
      const ok = sel.split(",").every((s) => /^(\*|html|body|html\[data-theme="(hc-)?light"\]( body)?|main [a-z])/.test(s.trim()));
      expect(ok, sel).toBe(true);
    }
  });
});
