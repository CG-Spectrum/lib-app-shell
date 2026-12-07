import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Unlayered CSS beats a layered Tailwind utility whatever the specificity, so an
 * element rule here that sets anything a component sets with a utility silently
 * overrides it in every app. It happened to links (top bar went green) and then
 * to headings (PageTitle 40px rendered at 22px, Panel titles as 13px caps).
 */
const css = readFileSync(fileURLToPath(new URL("./base.css", import.meta.url)), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

/** Top-level rule selectors, i.e. outside any @layer / @media block. */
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
    } else if (depth === 0) buf += ch;
  }
  return out;
}

describe("base.css layering", () => {
  it("keeps heading and link element rules inside @layer base", () => {
    const unlayered = topLevelSelectors(css).filter(
      (sel) => !sel.startsWith("@") && /(^|[\s,>+~])(h[1-6]|a)(?![\w-])/.test(sel),
    );
    expect(unlayered).toEqual([]);
  });
});
