import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { contrast, deltaE, VISIONS, type Vision } from "./color-math";
import { isLightTheme, THEMES, type Theme } from "./theme";

const brandCss = readFileSync(new URL("./styles/brand.css", import.meta.url), "utf8");

/** Custom properties declared directly in the rule that opens at `at`. */
function declarations(at: number): Map<string, string> {
  const open = brandCss.indexOf("{", at);
  let depth = 0;
  for (let i = open; i < brandCss.length; i++) {
    if (brandCss[i] === "{") depth++;
    else if (brandCss[i] === "}" && --depth === 0) {
      const body = brandCss.slice(open + 1, i).replace(/\/\*[\s\S]*?\*\//g, "");
      return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.trim()]));
    }
  }
  throw new Error("unbalanced braces");
}

function rule(selector: RegExp): Map<string, string> {
  const at = brandCss.search(selector);
  expect(at, String(selector)).toBeGreaterThan(-1);
  return declarations(at);
}

const darkTokens = rule(/^@theme static\s*\{/m);

/**
 * Every colour token a theme resolves to: the @theme defaults with the
 * theme's own block over them. hc-light restates everything the light block
 * does (asserted below), so overlaying it on dark is the same as on light.
 */
function tokensFor(theme: Theme): Map<string, string> {
  if (theme === "dark") return darkTokens;
  return new Map([...darkTokens, ...rule(new RegExp(`^html\\[data-theme="${theme}"\\]\\s*\\{`, "m"))]);
}

function hex(tokens: Map<string, string>, name: string): string {
  const v = tokens.get(name);
  expect(v, `${name} must resolve to a hex`).toMatch(/^#[0-9a-f]{6}$/i);
  return v!;
}

const FOREGROUNDS = [
  "--color-text",
  "--color-text-2",
  "--color-text-3",
  "--color-accent",
  "--color-good",
  "--color-warn",
  "--color-bad",
  "--color-info",
] as const;
const GROUNDS = ["--color-surface", "--color-surface-2"] as const;

/* ── WCAG AA for normal text, every theme ───────────────────────────────────
   4.5:1 for every foreground a reader has to READ, on both grounds it is
   read on. Accent is measured as text (it is: links, the current tab's
   label); the bright mark has its own token and is a shape, not a glyph. */
describe("every theme clears 4.5:1", () => {
  const cases = THEMES.flatMap((t) =>
    FOREGROUNDS.flatMap((fg) => GROUNDS.map((bg) => [t, fg, bg] as const)),
  );
  test.each(cases)("%s: %s on %s", (theme, fg, bg) => {
    const tokens = tokensFor(theme);
    const ratio = contrast(hex(tokens, fg), hex(tokens, bg));
    expect(ratio, `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });
});

/* ── Light family is complete ───────────────────────────────────────────────
   A light-family theme that inherits a dark value paints a dark token on a
   white page. hc-light must restate every token the light block does. */
describe("light-family themes restate the whole light block", () => {
  const light = rule(/^html\[data-theme="light"\]\s*\{/m);
  test.each(THEMES.filter((t) => t !== "light" && isLightTheme(t)).map((t) => [t]))("%s", (t) => {
    const own = rule(new RegExp(`^html\\[data-theme="${t}"\\]\\s*\\{`, "m"));
    const missing = [...light.keys()].filter((k) => !own.has(k));
    expect(missing).toEqual([]);
  });
});

/* ── No theme invents a token ─────────────────────────────────────────────── */
describe("portal themes only override tokens that already exist", () => {
  test.each(["dim", "slate", "hc-dark", "hc-light"].map((t) => [t]))("%s", (t) => {
    const own = rule(new RegExp(`^html\\[data-theme="${t}"\\]\\s*\\{`, "m"));
    const unknown = [...own.keys()].filter((k) => !darkTokens.has(k));
    expect(unknown).toEqual([]);
    expect(own.has("--panel-gap")).toBe(false);
  });
});

/* ── Series ramps ────────────────────────────────────────────────────────────
   The same floor the dark and light ramps were chosen against: worst
   adjacent CIEDE2000 of 15 across normal vision and all three dichromacies
   (Machado 2009, severity 1), and step 1 the most present on its ground. */
describe("series ramps hold the ΔE floor on every theme", () => {
  test.each(THEMES.map((t) => [t]))("%s", (theme) => {
    const tokens = tokensFor(theme);
    const ramp = [1, 2, 3].map((i) => hex(tokens, `--color-series-${i}`));
    const surface = hex(tokens, "--color-surface");
    const worst = Math.min(
      ...VISIONS.flatMap((v) => [deltaE(ramp[0]!, ramp[1]!, v), deltaE(ramp[1]!, ramp[2]!, v)]),
    );
    expect(worst, `${theme} worst adjacent ΔE ${worst.toFixed(1)}`).toBeGreaterThanOrEqual(15);
    const cr = ramp.map((c) => contrast(c, surface));
    expect(cr[0]!).toBeGreaterThan(cr[1]!);
    expect(cr[1]!).toBeGreaterThan(cr[2]!);
  });
});

/* ── Status hues under colour-vision deficiency ─────────────────────────────
   Measured, not a pass/fail on a floor: status never rides on colour alone
   (rule 5: glyph, word, then colour), and the shipped dark and light sets do
   not clear 15 either. What this pins is that no set gets WORSE than it is
   today without someone deciding it should. Numbers as of v3.36:

     set     worst pair            ΔE2000
     dark    good/warn, protan     10.1
     light   warn/bad, deutan       6.0
     slate   good/bad, deutan       2.0   ← below both; see brand.css

   ⚠️ slate's 2.0 is the number to argue with. Under deuteranopia its good
   #a8d08d and bad #ff9a92 are close to one colour. A bad shade of #ff8ca8
   clears 4.5:1 on #3d4342 (4.60) and lifts slate's worst pair to 9.8, level
   with the dark set; it is a rosier red. Not applied: the signed-off value
   stands until the owner chooses. */
const STATUS = ["--color-good", "--color-warn", "--color-bad", "--color-info"] as const;

function worstStatusPair(theme: Theme): { dE: number; pair: string; vision: Vision } {
  const tokens = tokensFor(theme);
  let worst = { dE: Infinity, pair: "", vision: "normal" as Vision };
  for (let i = 0; i < STATUS.length; i++) {
    for (let j = i + 1; j < STATUS.length; j++) {
      for (const v of VISIONS) {
        const dE = deltaE(hex(tokens, STATUS[i]!), hex(tokens, STATUS[j]!), v);
        if (dE < worst.dE) worst = { dE, pair: `${STATUS[i]}/${STATUS[j]}`, vision: v };
      }
    }
  }
  return worst;
}

describe("status hues under CVD simulation", () => {
  test.each([
    ["dark", 10],
    ["light", 6],
    ["dim", 10],
    ["hc-dark", 10],
    ["hc-light", 6],
    ["slate", 2],
  ] as const)("%s: worst pair stays at or above ΔE %d", (theme, floor) => {
    const w = worstStatusPair(theme);
    expect(w.dE, `${theme} ${w.pair} ${w.vision} ${w.dE.toFixed(2)}`).toBeGreaterThanOrEqual(floor);
  });

  test("slate's worst pair is good/bad under deuteranopia, and below the dark set's worst", () => {
    const slate = worstStatusPair("slate");
    const dark = worstStatusPair("dark");
    expect(slate.pair).toBe("--color-good/--color-bad");
    expect(slate.vision).toBe("deutan");
    expect(slate.dE).toBeLessThan(dark.dE);
  });

  test("the proposed alternative clears AA on slate and matches the dark set", () => {
    const tokens = tokensFor("slate");
    const alt = "#ff8ca8";
    expect(contrast(alt, hex(tokens, "--color-surface"))).toBeGreaterThanOrEqual(4.5);
    const worst = Math.min(
      ...["--color-good", "--color-warn", "--color-info"].flatMap((k) =>
        VISIONS.map((v) => deltaE(alt, hex(tokens, k), v)),
      ),
    );
    expect(worst).toBeGreaterThan(9.5);
  });
});

describe("color-math agrees with the numbers already in brand.css", () => {
  // The dark and light ramps were documented at 20.4 and 20.7 by the dataviz
  // validator. If this drifts, the metric changed, not the palette.
  test("worst adjacent ΔE of the shipped ramps", () => {
    const worst = (r: string[]) =>
      Math.min(...VISIONS.flatMap((v) => [deltaE(r[0]!, r[1]!, v), deltaE(r[1]!, r[2]!, v)]));
    expect(worst(["#cacdc6", "#858781", "#4f514b"])).toBeCloseTo(20.4, 0);
    expect(worst(["#3c3e39", "#767872", "#babcb6"])).toBeCloseTo(20.7, 0);
  });
  test("WCAG contrast of known pairs", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#1e7d10", "#ffffff")).toBeCloseTo(5.26, 2); // "5.2:1" in brand.css
  });
});
