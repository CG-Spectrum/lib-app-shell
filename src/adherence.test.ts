import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, test } from "vitest";

// Regression tests for scripts/adherence.mjs.
//
// ⚖️ RUN AS A SUBPROCESS, NOT IMPORTED. The script is deliberately a
// single dependency-free file, because CI in 17 repos fetches and runs it
// directly rather than installing it. Extracting its rules into an importable
// module to make testing tidier would break that. So the test drives it the way
// CI does.
//
// 🔴 EVERY CASE HERE IS A BUG THAT ACTUALLY SHIPPED. Two of them twice.

// ESM: the package is "type": "module", so there is no __dirname.
const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "..", "scripts", "adherence.mjs");
const dirs: string[] = [];

function check(files: Record<string, string>, ...flags: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "adherence-"));
  dirs.push(dir);
  // A name may carry directories ("src/app/emails/route.ts"): the email
  // exemption is about WHERE a file sits, not only what it is called, so the
  // harness has to be able to build a path and not just a filename.
  for (const [name, body] of Object.entries(files)) {
    const target = join(dir, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body);
  }
  try {
    const out = execFileSync("node", [SCRIPT, dir, ...flags], { encoding: "utf8" });
    return { out, exit: 0 };
  } catch (e) {
    const err = e as { stdout?: string; status?: number };
    return { out: err.stdout ?? "", exit: err.status ?? -1 };
  }
}

afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

describe("the backtracking lookahead bug — shipped twice", () => {
  // Written `prop\s*:\s*(?!value)`, the trailing \s* backtracks to zero width,
  // the lookahead tests the SPACE after the colon rather than the value, and
  // every declaration matches including the legal ones. It happened first on
  // font-family and then again, identically, on border-radius and box-shadow.

  test("font-family through a brand token is not flagged", () => {
    const { out } = check({ "a.css": ".x { font-family: var(--brand-body); }" });
    expect(out).not.toContain("non-brand-font");
  });

  test("a non-brand font-family IS flagged", () => {
    const { out, exit } = check({ "a.css": ".x { font-family: Comic Sans, cursive; }" });
    expect(out).toContain("non-brand-font");
    expect(exit).toBe(1);
  });

  test("border-radius: 0 is not flagged", () => {
    const { out } = check(
      { "a.css": ".x { border-radius: 0; }\n.y { border-radius: 0px; }\n.z { border-radius: 0%; }" },
      "--geometry",
    );
    expect(out).not.toContain("rounded-corners");
  });

  test("a non-zero radius IS flagged", () => {
    const { out } = check({ "a.css": ".x { border-radius: 8px; }" }, "--geometry");
    expect(out).toContain("rounded-corners");
  });

  test("box-shadow: none and inset are not flagged — inset draws the selected row", () => {
    const { out } = check(
      { "a.css": ".x { box-shadow: none; }\n.y { box-shadow: inset 3px 0 0 red; }" },
      "--geometry",
    );
    expect(out).not.toContain("drop-shadow");
  });

  test("🔴 a Tailwind arbitrary inset is not flagged — underscores are word characters", () => {
    // `[box-shadow:inset_3px_0_0_var(--x)]`: `inset\b` fails because `_` is a
    // word char, so the lookahead passed and the rule replaced the very inset
    // shadow it exists to protect — truncating the string and breaking
    // auditapp's selected-row rule.
    const { out } = check(
      { "a.tsx": 'const c = "bg-x [box-shadow:inset_3px_0_0_var(--color-accent)]";' },
      "--geometry",
    );
    expect(out).not.toContain("drop-shadow");
  });

  test("an outer shadow IS flagged", () => {
    const { out } = check({ "a.css": ".x { box-shadow: 0 8px 24px rgba(0,0,0,.3); }" }, "--geometry");
    expect(out).toContain("drop-shadow");
  });
});

describe("the identifier bug — a codemod acting on it broke a build", () => {
  // `\brounded\b` matched the variable in `const rounded = Math.round(...)`.
  // A substitution driven off that flag renamed it to `rounded-none` and
  // CourseTypes.tsx stopped parsing.

  test("a variable named `rounded` is not a Tailwind class", () => {
    const { out } = check(
      { "a.tsx": "const rounded = Math.round(n * 10) / 10;\nexport const x = rounded.toFixed(1);" },
      "--geometry",
    );
    expect(out).not.toContain("rounded-corners");
  });

  test("the word 'rounded' in prose is not a class either", () => {
    const { out } = check({ "a.tsx": 'const label = "this is rounded nicely";' }, "--geometry");
    expect(out).not.toContain("rounded-corners");
  });

  test("but `rounded` in a className IS flagged", () => {
    const { out } = check({ "a.tsx": 'export const A = () => <div className="rounded border" />;' }, "--geometry");
    expect(out).toContain("rounded-corners");
  });

  test("and `rounded-lg` is flagged anywhere, being distinctive enough", () => {
    const { out } = check({ "a.tsx": 'const c = "rounded-lg";' }, "--geometry");
    expect(out).toContain("rounded-corners");
  });

  test("rounded-none is the fix, so it must never be flagged", () => {
    const { out } = check({ "a.tsx": 'export const A = () => <div className="rounded-none" />;' }, "--geometry");
    expect(out).not.toContain("rounded-corners");
  });
});

describe("the comment bug — the check flagged the note explaining the rule", () => {
  // SubNav.tsx carries "#EA27C2 under white fails AA at this size" above code
  // that correctly uses tokens. Reporting it teaches people to delete the
  // explanation.

  test("hex inside a line comment is not flagged", () => {
    const { out } = check({ "a.tsx": "// #EA27C2 under white fails AA at this size\nconst x = 1;" });
    expect(out).not.toContain("raw-hex");
  });

  test("hex inside a block comment is not flagged", () => {
    const { out } = check({ "a.css": "/* was #EA27C2, now a token */\n.x { color: var(--color-accent); }" });
    expect(out).not.toContain("raw-hex");
  });

  test("hex in real code IS flagged", () => {
    const { out, exit } = check({ "a.css": ".x { color: #EA27C2; }" });
    expect(out).toContain("raw-hex");
    expect(exit).toBe(1);
  });

  test("blanking comments preserves line numbers", () => {
    const { out } = check({
      "a.css": "/* a\n   multi\n   line */\n.x { color: #EA27C2; }",
    });
    expect(out).toMatch(/a\.css:4/);
  });
});

describe("things that look like hex but are not", () => {
  test("🔴 an HTML entity is not a colour", () => {
    // `&#160;` is a non-breaking space, `&#8217;` a curly apostrophe. Caught
    // flagging an entity-strip in marketing's blog-post cleaner.
    const { out, exit } = check({ "a.ts": '.replace(/&nbsp;|&#160;|\u00a0/g, " ")' });
    expect(out).not.toContain("raw-hex");
    expect(exit).toBe(0);
  });

  test("a real hex beside an entity is still caught", () => {
    const { out } = check({ "a.ts": 'const a = "&#160;"; const b = "#EA27C2";' });
    expect(out).toContain("raw-hex");
  });
});

describe("tiers", () => {
  // ⚖️ These two asserted the OPPOSITE until the phase 4 flip, and were right
  // to: geometry described the destination brand while the estate still wore
  // 2025, so erroring would have failed every repo for being what it was
  // supposed to be. The flip ended that argument — the estate now wears the
  // brand it is measured against, every repo is at zero geometry, and a
  // separate tier from here is just somewhere for new rounding to accumulate
  // quietly. Rewritten rather than deleted so the change of contract is
  // visible to whoever greps for why their build started failing.
  test("geometry findings fail the build, as of the phase 4 flip", () => {
    const { out, exit } = check({ "a.css": ".x { border-radius: 8px; }" });
    expect(out).toContain("rounded-corners");
    expect(exit).toBe(1);
  });

  test("freeze findings always fail the build", () => {
    const { exit } = check({ "a.css": ".x { color: #EA27C2; }" });
    expect(exit).toBe(1);
  });

  test("--geometry is accepted and does nothing", () => {
    // Kept so CI and muscle memory do not break. ⚠️ It must still be consumed
    // as a flag: unread, it would fall through to the list of directories to
    // scan and the run would die on a missing path called "--geometry".
    const plain = check({ "a.css": ".x { border-radius: 8px; }" });
    const flagged = check({ "a.css": ".x { border-radius: 8px; }" }, "--geometry");
    expect(flagged.exit).toBe(plain.exit);
    expect(flagged.out.replace(/adherence-\w+/g, "")).toBe(plain.out.replace(/adherence-\w+/g, ""));
  });

  test("the geometry rules are all three enforced", () => {
    for (const css of [
      ".x { border-radius: 8px; }",
      ".x { box-shadow: 0 2px 8px rgba(0,0,0,.4); }",
      ".x { background: linear-gradient(180deg, red, blue); }",
    ]) {
      expect(check({ "a.css": css }).exit, css).toBe(1);
    }
  });
});

describe("status-colour-map", () => {
  const run = (src: string) => check({ "a.tsx": src }, "--advisory").out;

  test("a map pointing states at two status hues is reported", () => {
    const out = run('const STATUS_COLOR = {\n  ok: "var(--color-good)",\n  late: "var(--color-bad)",\n};');
    expect(out).toContain("status-colour-map");
  });

  test("a ternary on a colour-named const counts, and Tailwind spellings do too", () => {
    const out = run('const scoreColor = s > 2 ? "text-good" : s > 1 ? "text-warn" : "text-bad";');
    expect(out).toContain("status-colour-map");
  });

  // Reported on the line the declaration starts, so the pragma above it works.
  test("a pragma above the declaration silences it", () => {
    const out = run('// cgsi-adherence-allow: status-colour-map — chart segments, legend printed beside\nconst SEGMENT_COLOR = {\n  paid: "var(--color-good)",\n  held: "var(--color-warn)",\n};');
    expect(out).not.toContain("status-colour-map");
  });

  // 🔴 governance RrfDashboard: an indented const ran on to the next
  // top-level declaration and picked up hues from far down the component.
  test("an indented declaration does not borrow hues from the rest of the file", () => {
    const out = run(
      'export function Card() {\n  const scoreColor = "var(--color-text)";\n' +
        "  return null;\n".repeat(120) +
        '  // "var(--color-good)" "var(--color-bad)"\n}\nconst x = 1;',
    );
    expect(out).not.toContain("status-colour-map");
  });

  test("one hue is not a state map", () => {
    expect(run('const warnClass = "text-[var(--color-warn)]";')).not.toContain("status-colour-map");
  });

  // 🔴 `currentIntake` holds the letters "tint". Names are read by their words.
  test("a name is read by its words, not as a substring", () => {
    const out = run('const currentIntake = pick(["var(--color-good)", "var(--color-bad)"]);');
    expect(out).not.toContain("status-colour-map");
  });

  test("a signed delta is a sign, not a state", () => {
    const out = run('const cls = d.dir === "up" ? "text-[var(--color-good)]" : d.dir === "down" ? "text-[var(--color-bad)]" : "";');
    expect(out).not.toContain("status-colour-map");
  });

  test("a chart series map is skipped by name", () => {
    const out = run('const SERIES_COLOR = { a: "var(--color-good)", b: "var(--color-bad)" };');
    expect(out).not.toContain("status-colour-map");
  });

  test("two maps in a row are judged apart", () => {
    const out = run('const aColor = { x: "var(--color-good)" };\nconst bColor = { y: "var(--color-bad)" };');
    expect(out).not.toContain("status-colour-map");
  });

  test("it stays advisory", () => {
    const { out, exit } = check({ "a.tsx": 'const STATUS_COLOR = { ok: "var(--color-good)", late: "var(--color-bad)" };' });
    expect(out).not.toContain("status-colour-map");
    expect(exit).toBe(0);
  });
});

describe("what the checker is pointed at", () => {
  function scan(target: string) {
    try {
      const out = execFileSync("node", [SCRIPT, target], { encoding: "utf8", stdio: "pipe" });
      return { out, exit: 0 };
    } catch (e) {
      const err = e as { stdout?: string; stderr?: string; status?: number };
      return { out: `${err.stdout ?? ""}${err.stderr ?? ""}`, exit: err.status ?? -1 };
    }
  }

  // 🔴 Until 3.11.0 a file argument went to the directory walk, which read
  // nothing and reported clean.
  test("a single file is scanned, not skipped", () => {
    const dir = mkdtempSync(join(tmpdir(), "adherence-"));
    dirs.push(dir);
    const file = join(dir, "a.css");
    writeFileSync(file, ".x { color: #EA27C2; }");
    const { out, exit } = scan(file);
    expect(out).toContain("raw-hex");
    expect(exit).toBe(1);
  });

  test("a path that does not exist is an error, not a clean result", () => {
    const { out, exit } = scan(join(tmpdir(), "adherence-no-such-path-xyz"));
    expect(out).toContain("no such file or directory");
    expect(exit).toBe(2);
  });

});

describe("suppression pragmas", () => {
  test("a pragma with a reason suppresses its rule", () => {
    const { out, exit } = check({
      "a.css": "/* cgsi-adherence-allow: raw-hex — transitional, removed in phase 4 */\n.x { color: #EA27C2; }",
    });
    expect(out).not.toContain("raw-hex");
    expect(exit).toBe(0);
  });

  test("🔴 a pragma WITHOUT a reason suppresses nothing", () => {
    // The reason is what makes a suppression reviewable rather than a way to
    // make the check quiet.
    const { out, exit } = check({
      "a.css": "/* cgsi-adherence-allow: raw-hex */\n.x { color: #EA27C2; }",
    });
    expect(out).toContain("raw-hex");
    expect(exit).toBe(1);
  });

  test("a pragma stops at the end of its CSS block, not leaking into the next selector", () => {
    const { out } = check({
      "a.css": [
        "/* cgsi-adherence-allow: raw-hex — only this rule */",
        ".x { color: #EA27C2; }",
        ".y { color: #FF0000; }",
      ].join("\n"),
    });
    expect(out).toContain("a.css:3");
    expect(out).not.toContain("a.css:2");
  });
});

describe("the retired token groups", () => {
  test.each([
    ["--color-animation", "deprecated-discipline"],
    ["--color-gamedesign", "deprecated-discipline"],
    ["--color-disc-anim", "deprecated-discipline"],
    ["--color-cat-industry", "deprecated-category"],
    ["--color-accent-soft", "deprecated-soft"],
    ["--color-good-soft", "deprecated-soft"],
  ])("%s is frozen (%s)", (token, rule) => {
    const { out, exit } = check({ "a.css": `.x { color: var(${token}); }` });
    expect(out).toContain(rule);
    expect(exit).toBe(1);
  });

  test("--color-accent-tint survives: it is the one accent fill 2027 keeps", () => {
    const { out, exit } = check({ "a.css": ".x { background: var(--color-accent-tint); }" });
    expect(out).not.toContain("deprecated-soft");
    expect(exit).toBe(0);
  });
});

describe("alpha hex — the sweep that reported itself complete", () => {
  // The raw-hex pattern was `#[0-9a-fA-F]{6}\b | #[0-9a-fA-F]{3}\b`. Against
  // `#dc262655` the 6-digit arm matches `#dc2626`, then its `\b` fails on the
  // `5`; the 3-digit arm fails the same way; the value passes as clean. home's
  // globals.css carried four of them through a sweep reported as finished.
  test("#rrggbbaa is a colour", () => {
    const { out, exit } = check({ "a.css": ".x { background: #dc262655; }" });
    expect(out).toContain("raw-hex");
    expect(out).toContain("#dc262655");
    expect(exit).toBe(1);
  });

  test("#rgba is a colour", () => {
    const { out, exit } = check({ "a.css": ".x { background: #f00a; }" });
    expect(out).toContain("raw-hex");
    expect(exit).toBe(1);
  });

  test("the longest arm wins — an 8-digit value is not reported as its first six", () => {
    // Ordering the alternatives shortest-first reports `#dc2626`, which sends
    // whoever reads the output looking for a string that is not in the file.
    const { out } = check({ "a.css": ".x { background: #dc262655; }" });
    expect(out).not.toContain(" #dc2626\n");
  });

  test("HTML entities are still not colours", () => {
    // The &-lookahead has to survive on every new arm. `&#8217;` is eight
    // characters of digits after a hash.
    const { exit } = check({ "a.tsx": "const s = 'it&#8217;s';" });
    expect(exit).toBe(0);
  });
});

describe("hex alpha glued to a var() — what the codemod left behind", () => {
  // Replacing the 6-digit head of `#dc262655` with the token leaves
  // `var(--color-bad)55`. Invalid, dropped by the browser, silent. Both halves
  // look legitimate to every other rule, so it needs one of its own.
  test("var(--token)55 is flagged", () => {
    const { out, exit } = check({
      "a.css": ".x { border-color: var(--color-bad)55; }",
    });
    expect(out).toContain("glued-alpha");
    expect(exit).toBe(1);
  });

  test("the 1a form is flagged too", () => {
    const { out } = check({ "a.css": ".x { background: var(--color-bad)1a; }" });
    expect(out).toContain("glued-alpha");
  });

  test("a var() with a fallback is not immune", () => {
    const { out } = check({ "a.css": ".x { color: var(--color-bad, #000)55; }" });
    expect(out).toContain("glued-alpha");
  });

  test("a well-formed var() is left alone", () => {
    const { out, exit } = check({
      "a.css": [
        ".x { color: var(--color-bad); }",
        ".y { background: color-mix(in srgb, var(--color-bad) 33%, transparent); }",
        ".z { font-family: var(--font-body, 'Stack Sans Text'), sans-serif; }",
      ].join("\n"),
    });
    expect(out).not.toContain("glued-alpha");
    expect(exit).toBe(0);
  });

  test("a var() followed by a unit or an identifier is not a glued alpha", () => {
    // `var(--gap)px` is its own bug, but it is not this one, and reporting it
    // as a dropped colour sends the reader to the wrong fix. Two hex digits,
    // and the pattern only matches characters that could be alpha.
    const { out } = check({ "a.css": ".x { margin: var(--gap)rem; }" });
    expect(out).not.toContain("glued-alpha");
  });
});

describe("fontFamily — the React style object the check could not see", () => {
  // Only the CSS spelling was matched, so type set inline from JSX walked
  // straight past the freeze. governance and referrals each carried one while
  // reporting zero.
  test("fontFamily: \"monospace\" is flagged", () => {
    const { out, exit } = check({
      "a.tsx": 'const s = <td style={{ fontFamily: "monospace" }} />;',
    });
    expect(out).toContain("non-brand-font");
    expect(exit).toBe(1);
  });

  test("a style object closing on the same line still terminates the value", () => {
    const { out } = check({
      "a.tsx": 'const s = <td style={{ fontFamily: "Comic Sans MS", fontSize: 12 }} />;',
    });
    expect(out).toContain("non-brand-font");
    expect(out).not.toContain("fontSize");
  });

  test("fontFamily: \"var(--brand-mono)\" passes — the quote does not hide the var", () => {
    const { out, exit } = check({
      "a.tsx": 'const s = <td style={{ fontFamily: "var(--brand-mono)" }} />;',
    });
    expect(out).not.toContain("non-brand-font");
    expect(exit).toBe(0);
  });

  test("the CSS spelling still works", () => {
    const { out } = check({ "a.css": ".x { font-family: Comic Sans MS; }" });
    expect(out).toContain("non-brand-font");
  });

  test("a legal CSS declaration is still legal", () => {
    const { exit } = check({ "a.css": ".x { font-family: var(--brand-body); }" });
    expect(exit).toBe(0);
  });
});

describe("the comma is a separator in one language and a list in the other", () => {
  test("a CSS font stack is reported whole", () => {
    const { out } = check({ "a.css": ".x { font-family: Arial, Helvetica, sans-serif; }" });
    expect(out).toContain("Arial, Helvetica, sans-serif");
  });

  test("a style object's next property is not part of the font", () => {
    const { out } = check({
      "a.tsx": 'const s = <td style={{ fontFamily: "Comic Sans MS", fontSize: 12 }} />;',
    });
    expect(out).toContain('fontFamily: "Comic Sans MS"');
    expect(out).not.toContain("fontSize");
  });
});

describe("a generated file is not where the fix goes", () => {
  // people's src/lib/mentor-badges.ts is emitted from @cg-spectrum/catalogue
  // and its test asserts the output matches the package verbatim. Reported as
  // 16 ordinary findings it read as sixteen edits to make in people; making
  // them broke the test, which is what happened on 21 Oct.
  const banner = "// GENERATED FILE — do not edit by hand.\n";

  test("its findings are set aside, not counted", () => {
    const { out, exit } = check({ "a.ts": `${banner}export const c = "#EA27C2";` });
    expect(out).toContain("UPSTREAM");
    expect(out).toContain("0 errors");
    expect(exit).toBe(0);
  });

  test("but they are still printed — a silent skip is a better hiding place than a pragma", () => {
    const { out } = check({ "a.ts": `${banner}export const c = "#EA27C2";` });
    expect(out).toContain("a.ts");
    expect(out).toMatch(/UPSTREAM {2}\(1\)/);
  });

  test.each(["@generated", "DO NOT EDIT", "auto-generated"])("%s marks it too", (mark) => {
    const { exit } = check({ "a.ts": `// ${mark}\nexport const c = "#EA27C2";` });
    expect(exit).toBe(0);
  });

  test("the banner has to be at the top, not anywhere in the file", () => {
    // Otherwise a comment mentioning a generated file elsewhere exempts the
    // whole thing, which is a one-line way to switch the check off.
    const body = Array(10).fill("// filler").join("\n");
    const { exit } = check({
      "a.ts": `${body}\n// GENERATED FILE\nexport const c = "#EA27C2";`,
    });
    expect(exit).toBe(1);
  });

  test("an ordinary file is unaffected", () => {
    const { out, exit } = check({ "a.ts": 'export const c = "#EA27C2";' });
    expect(out).not.toContain("UPSTREAM");
    expect(exit).toBe(1);
  });
});

describe("a mask gradient is not a gradient fill", () => {
  // mask-image paints no colour. It is how an edge fade is drawn, which the
  // brand asks for by name on graded photography — so flagging it told people
  // to delete the thing the standard requires, and the obvious "compliant"
  // rewrite is a real gradient overlay in the ground colour.
  test("mask-image is not flagged", () => {
    const { out } = check({
      "a.css": ".x { mask-image: linear-gradient(0deg, rgba(0,0,0,0) 10%, var(--color-bg) 50%); }",
    }, "--geometry");
    expect(out).not.toContain("gradient-fill");
  });

  test("the -webkit- prefix too", () => {
    const { out } = check({
      "a.css": ".x { -webkit-mask-image: linear-gradient(0deg, transparent, var(--color-bg)); }",
    }, "--geometry");
    expect(out).not.toContain("gradient-fill");
  });

  test("the shorthand mask property too", () => {
    const { out } = check({
      "a.css": ".x { mask: linear-gradient(0deg, transparent, var(--color-bg)); }",
    }, "--geometry");
    expect(out).not.toContain("gradient-fill");
  });

  test("an actual background gradient is still flagged", () => {
    const { out } = check({
      "a.css": ".x { background: linear-gradient(180deg, var(--color-bg), var(--color-surface)); }",
    }, "--geometry");
    expect(out).toContain("gradient-fill");
  });

  test("a gradient on the line after a mask declaration is still flagged", () => {
    // The lookbehind must not let a mask on one line excuse a fill on the next.
    const { out } = check({
      "a.css": [
        ".x { mask-image: linear-gradient(0deg, transparent, var(--color-bg)); }",
        ".y { background: linear-gradient(180deg, var(--color-bg), var(--color-surface)); }",
      ].join("\n"),
    }, "--geometry");
    expect(out).toContain("a.css:2");
    expect(out).not.toContain("a.css:1");
  });
});

describe("a focus ring is not a drop shadow", () => {
  // `box-shadow: 0 0 0 3px <colour>` has no offset and no blur: it draws a
  // solid outline outside the border box, which is how a focus indicator is
  // built when `outline` cannot follow the shape. It casts nothing. WCAG 2.4.7
  // requires the indicator, "accessibility overrides brand" is a standing
  // ruling, so a rule that flagged it was going to lose that argument every
  // time it came up.
  test("a zero-offset zero-blur ring passes", () => {
    const { out } = check({
      "a.css": ".x:focus { box-shadow: 0 0 0 3px var(--color-accent); }",
    }, "--geometry");
    expect(out).not.toContain("drop-shadow");
  });

  test("any ring width passes", () => {
    const { out } = check({
      "a.css": ".x { box-shadow: 0 0 0 2px var(--color-accent); }\n.y { box-shadow: 0 0 0 12px red; }",
    }, "--geometry");
    expect(out).not.toContain("drop-shadow");
  });

  test("a blur makes it a shadow again", () => {
    // 0 0 4px is no offset but a real blur — that is elevation.
    const { out } = check({
      "a.css": ".x { box-shadow: 0 0 4px rgba(0,0,0,.5); }",
    }, "--geometry");
    expect(out).toContain("drop-shadow");
  });

  test("an offset makes it a shadow again", () => {
    const { out } = check({
      "a.css": ".x { box-shadow: -8px 0 32px rgba(0, 0, 0, .5); }",
    }, "--geometry");
    expect(out).toContain("drop-shadow");
  });

  test("Tailwind's shadow utilities are untouched by this", () => {
    const { out } = check({ "a.tsx": '<div className="shadow-lg" />' }, "--geometry");
    expect(out).toContain("drop-shadow");
  });
});

describe("a hatch is not a gradient fill", () => {
  // repeating-linear-gradient(…, 0 1px, transparent 1px 5px) draws stripes.
  // It is not a wash and it fakes no depth — it is a non-hue channel carrying
  // meaning, which is what this brand asks for everywhere else. marketing
  // hatches a promotion window; scheduling hatches the over-allocated part of
  // a utilisation bar, and marketing's test asserts the hatch is present.
  test("repeating-linear-gradient passes", () => {
    const { out } = check({
      "a.css": ".x { background-image: repeating-linear-gradient(135deg, var(--color-accent) 0 1px, transparent 1px 5px); }",
    }, "--geometry");
    expect(out).not.toContain("gradient-fill");
  });

  test("repeating-radial-gradient too", () => {
    const { out } = check({
      "a.css": ".x { background: repeating-radial-gradient(circle, red 0 1px, transparent 1px 4px); }",
    }, "--geometry");
    expect(out).not.toContain("gradient-fill");
  });

  test("a plain linear-gradient is still a fill", () => {
    const { out } = check({
      "a.css": ".x { background: linear-gradient(180deg, var(--color-bg), var(--color-surface)); }",
    }, "--geometry");
    expect(out).toContain("gradient-fill");
  });

  test("the word repeating elsewhere on the line does not excuse a fill", () => {
    const { out } = check({
      "a.css": "/* repeating */ .x { background: linear-gradient(180deg, red, blue); }",
    }, "--geometry");
    expect(out).toContain("gradient-fill");
  });
});

describe("rebuilt parts — the gap that let the estate fork while the count read zero", () => {
  // 🔴 Found 22 Oct 2026 by releasing a change to Ledger, Status and Delta and
  // then discovering no app imports any of them. Every other rule checks a
  // VALUE; none checked whether a part was rebuilt. 112 raw <table> files
  // across 14 apps, every adherence run green.
  test("a hand-rolled table is flagged, and the message names the component", () => {
    const { out } = check({ "Dash.tsx": "export const D = () => <table><tr /></table>;" }, "--advisory");
    expect(out).toContain("rebuilt-table");
    expect(out).toContain("Ledger");
  });

  // Tables are a surface (1 Nov 2026): a Ledger sits on a Panel, never on the
  // floor. File-level, so a wrapper round Panel counts by its name.
  describe("a Ledger off a Panel", () => {
    test("a Ledger with no Panel in its file is reported", () => {
      const { out } = check({ "page.tsx": "export const P = () => <main><Ledger rows={[]} columns={[]} /></main>;" }, "--advisory");
      expect(out).toContain("ledger-off-panel");
    });

    test("a Ledger on a Panel is not", () => {
      const { out } = check({ "page.tsx": "export const P = () => <Panel flush><Ledger rows={[]} columns={[]} /></Panel>;" }, "--advisory");
      expect(out).not.toContain("ledger-off-panel");
    });

    test("a Ledger in a DrawerBlock or a Drawer body is on a surface (v3.20)", () => {
      for (const body of [
        "export const P = () => <DrawerBlock title=\"Sessions\"><Ledger rows={[]} columns={[]} /></DrawerBlock>;",
        "export const P = () => <Drawer state={s} title=\"A\"><Ledger rows={[]} columns={[]} /></Drawer>;",
      ]) {
        const { out } = check({ "page.tsx": body }, "--advisory");
        expect(out).not.toContain("ledger-off-panel");
      }
    });

    test("a DrawerFigures alone does not count as a surface", () => {
      const { out } = check({ "page.tsx": "export const P = () => <main><DrawerFigures items={[]} /><Ledger rows={[]} columns={[]} /></main>;" }, "--advisory");
      expect(out).toContain("ledger-off-panel");
    });

    test("a wrapper named *Panel counts as the Panel", () => {
      const { out } = check({ "page.tsx": "export const P = () => <ReportPanel title=\"x\"><Ledger rows={[]} columns={[]} /></ReportPanel>;" }, "--advisory");
      expect(out).not.toContain("ledger-off-panel");
    });

    test("a Panel named only in a comment does not count", () => {
      const { out } = check({ "page.tsx": "// <Panel> one day\nexport const P = () => <Ledger rows={[]} columns={[]} />;" }, "--advisory");
      expect(out).toContain("ledger-off-panel");
    });

    test("a parent-supplied Panel is excused by the pragma", () => {
      const { out } = check(
        { "Table.tsx": "export const T = () => (\n  // cgsi-adherence-allow: ledger-off-panel — rendered inside ReportPanel by page.tsx\n  <Ledger rows={[]} columns={[]} />\n);" },
        "--advisory",
      );
      expect(out).not.toContain("ledger-off-panel");
    });

    // Rewritten, not deleted: this asserted "advisory" until 3.11.0.
    test("it fails the build without --advisory, as of 3.11.0", () => {
      const { out, exit } = check({ "page.tsx": "export const P = () => <Ledger rows={[]} columns={[]} />;" });
      expect(out).toContain("ledger-off-panel");
      expect(exit).toBe(1);
    });
  });

  // The cards left after the tables moved onto Panels (1 Nov 2026).
  describe("a grey box drawn by hand", () => {
    const run = (line: string) => check({ "page.tsx": line }, "--advisory").out;

    test("border + surface + padding in one class string is reported", () => {
      expect(run('const C = () => <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-4" />;')).toContain("hand-drawn-surface");
    });

    test("the short token spelling is reported too", () => {
      expect(run('const CARD = "border border-border bg-surface px-4 py-3";')).toContain("hand-drawn-surface");
    });

    test("a step inside a panel (surface-2) is not", () => {
      expect(run('const C = () => <div className="border border-border bg-surface-2 p-4" />;')).not.toContain("hand-drawn-surface");
    });

    test("an overlay is not", () => {
      expect(run('const C = () => <div className="fixed inset-0 border bg-surface p-4" />;')).not.toContain("hand-drawn-surface");
    });

    test("a form control is not", () => {
      expect(run('const C = () => <select className="border border-border bg-surface px-3 py-2" />;')).not.toContain("hand-drawn-surface");
    });

    test("an input whose class string sits on its own line is not", () => {
      expect(run('const c = "w-full bg-surface border border-border px-3 py-2 focus:outline-none focus:border-accent";')).not.toContain("hand-drawn-surface");
    });

    test("a hover background is a state, not a card", () => {
      expect(run('const c = "border border-border bg-surface-2 px-3 py-2 hover:bg-[var(--color-surface)]";')).not.toContain("hand-drawn-surface");
    });

    test("a single edge is a divider, not a box", () => {
      expect(run('const C = () => <div className="shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-3" />;')).not.toContain("hand-drawn-surface");
      expect(run('const C = () => <div className="border-t border-border bg-surface px-4 py-3" />;')).not.toContain("hand-drawn-surface");
    });

    test("a hover edge is a state, not a box", () => {
      expect(run('const C = () => <div className="hover:border border-border bg-surface p-4" />;')).not.toContain("hand-drawn-surface");
    });

    test("no padding, no card", () => {
      expect(run('const C = () => <div className="border border-border bg-surface" />;')).not.toContain("hand-drawn-surface");
    });

    // Rewritten, not deleted: this asserted "advisory" until 3.11.0.
    test("it fails the build without --advisory, as of 3.11.0", () => {
      const { out, exit } = check({ "page.tsx": 'const C = () => <div className="border bg-surface p-4" />;' });
      expect(out).toContain("hand-drawn-surface");
      expect(exit).toBe(1);
    });
  });

  test("a locally redefined part is flagged", () => {
    const { out } = check({ "Badge.tsx": "export function StatusBadge() { return null; }" }, "--advisory");
    expect(out).toContain("rebuilt-part");
  });

  // 🔴 Gap 20, closed 25 Oct 2026. The standard's button was the Header's
  // admin link and nothing else, so ten apps copied its class string by hand.
  // A pragma for accent-as-paint-class excused each copy; nothing counted them.
  describe("the Header's button, copied by hand", () => {
    const REGISTER = 'const c = "border border-border px-2 py-1 text-xs text-text-2 hover:border-accent hover:text-accent transition-colors";';

    test("the copied register is reported, and the message names the part", () => {
      const { out } = check({ "Toolbar.tsx": REGISTER }, "--advisory");
      expect(out).toContain("rebuilt-button");
      expect(out).toContain("Button");
    });

    test("in the arbitrary spelling too, in either order", () => {
      const { out } = check(
        { "a.tsx": 'const c = "hover:text-accent hover:border-[var(--color-accent)] border border-border";' },
        "--advisory",
      );
      expect(out).toContain("rebuilt-button");
    });

    test("a pragma for accent-as-paint-class does NOT silence it — the adoption count stays visible", () => {
      const { out } = check(
        { "a.tsx": "// cgsi-adherence-allow: accent-as-paint-class — boundary: the edge\n" + REGISTER },
        "--advisory",
      );
      expect(out).not.toContain("accent-as-paint-class");
      expect(out).toContain("rebuilt-button");
    });

    test("a hover edge ALONE is a boundary, not this button", () => {
      // A card or a calendar cell that hovers only its edge.
      const { out } = check({ "Card.tsx": 'const c = "border border-border hover:border-accent";' }, "--advisory");
      expect(out).not.toContain("rebuilt-button");
    });

    test("a local Button is a rebuilt part", () => {
      const { out } = check({ "ui.tsx": "export function Button() { return null; }" }, "--advisory");
      expect(out).toContain("rebuilt-part");
    });

    test("freeze since 25 Oct 2026: a copy fails the repo on its own", () => {
      const { exit, out } = check({ "Toolbar.tsx": REGISTER });
      expect(exit).toBe(1);
      expect(out).toContain("ERROR  rebuilt-button");
    });

    test("the hover LABEL in the arbitrary spelling is the same copy (referrals ChangeVanityForm hid behind it)", () => {
      const { out, exit } = check({
        "a.tsx": 'const c = "border border-[var(--color-border)] p-1 hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]";',
      });
      expect(out).toContain("rebuilt-button");
      expect(exit).toBe(1);
    });

    test("a rebuilt-button pragma excuses the copy by name — an icon-only the part cannot serve yet", () => {
      const { out, exit } = check({
        "a.tsx":
          "// cgsi-adherence-allow: accent-as-paint-class, rebuilt-button — icon-only, the part has no icon register (v3.6 gap); boundary edge\n" +
          REGISTER,
      });
      expect(out).not.toContain("rebuilt-button");
      expect(out).not.toContain("accent-as-paint-class");
      expect(exit).toBe(0);
    });
  });

  test("both are advisory, so they never fail a repo on their own", () => {
    const { out, exit } = check(
      { "Dash.tsx": "export const D = () => <table />;\nexport function Panel() { return null; }\n" },
      "--advisory",
    );
    expect(exit).toBe(0);
    expect(out).toContain("0 errors");
  });

  test("silent without --advisory, like every other advisory rule", () => {
    const { out } = check({ "Dash.tsx": "export const D = () => <table />;" });
    expect(out).not.toContain("rebuilt-table");
  });

  // ⛔ HTML email needs table layout. Exempt by path, and it must stay that
  // way — but by the CONVENTION, not by the substring. See the exemption block
  // below for what the substring cost.
  test("an email template is not a rebuilt table", () => {
    const { out } = check({ "emails/receipt.tsx": "export const E = () => <table />;" }, "--advisory");
    expect(out).not.toContain("rebuilt-table");
  });

  // 🔴 The exemption was keyed to cwd first. That looked right and was wrong
  // exactly here: these tests run the script FROM the package against a temp
  // directory, so every case above came back clean and the rule would have
  // shipped never firing. It is keyed to the scanned root instead.
  test("the package exemption follows the scanned root, not the working directory", () => {
    const { out } = check({ "Dash.tsx": "export const D = () => <table />;" }, "--advisory");
    expect(out).toContain("rebuilt-table");
  });
});

describe("the stock Tailwind palette — the hole raw-hex left open", () => {
  // 🔴 `#16a34a` was caught and `bg-green-600` was not, though they are the
  // same colour on the same screen. Two StatusBadge components in marketing
  // sat at "0 errors" through four sweeps while written entirely in Tailwind's
  // stock palette; 112 occurrences across seven repos were found the day the
  // rule was written.

  test("a palette class is a finding", () => {
    const { out } = check({ "a.tsx": `<span className="bg-green-100 text-green-800" />` }, "--advisory");
    expect(out).toContain("raw-palette");
  });

  // 🟢 Arrived advisory on 123 findings and flipped to error the same day,
  // because the sweep closed all 123 in one pass. Asserted rather than
  // described so the change of contract is visible to whoever greps for why
  // their build started failing.
  test("a palette class fails the build, as of the same-day flip", () => {
    const { exit } = check({ "a.tsx": `<span className="bg-green-100" />` });
    expect(exit).toBe(1);
  });

  test("a dark-mode variant is still a palette class", () => {
    // `dark:` ends in a colon, which is a word boundary, so the match lands on
    // the `bg`. Half the estate's findings are spelled this way.
    const { out } = check({ "a.tsx": `<span className="dark:bg-amber-950" />` }, "--advisory");
    expect(out).toContain("raw-palette");
  });

  test("an opacity suffix does not hide it", () => {
    // `/40` starts with a non-word character, so `\b` closes on the `0`.
    const { out } = check({ "a.tsx": `<span className="bg-green-900/40" />` }, "--advisory");
    expect(out).toContain("raw-palette");
  });

  test("it reads CSS as well as components", () => {
    const { out } = check({ "a.css": `.badge { @apply bg-red-100 text-red-700; }` }, "--advisory");
    expect(out).toContain("raw-palette");
  });

  // ⛔ THE REGRESSION THAT WOULD MATTER MOST. The palette names are listed
  // explicitly rather than matched as `\w+` so that the package's own classes
  // do not report themselves. A generic pattern flags Ledger.tsx against the
  // brand it defines.
  test("a brand token class is not a palette class", () => {
    const { out, exit } = check(
      { "a.tsx": `<td className="bg-surface-2 text-text-3 border-border-strong bg-surface-3" />` },
      "--advisory",
    );
    expect(out).not.toContain("raw-palette");
    expect(exit).toBe(0);
  });

  test("a utility that merely ends in a number is not a colour", () => {
    const { out } = check(
      { "a.tsx": `<div className="grid-cols-2 gap-4 ring-2 shadow-lg text-[13px] z-10" />` },
      "--advisory",
    );
    expect(out).not.toContain("raw-palette");
  });
});

describe("the email exemption — a substring that excused 62 files", () => {
  // 🔴 `/email/i.test(path)` matched any PATH SEGMENT OR FILENAME, so every
  // "0 errors" this estate recorded excluded 62 source files across six
  // repos, the error tier included: marketing's `src/app/email-sequences/`
  // section (41), salesapp's `coaching/email-response/` dashboard (6),
  // launchpad-admin's `[email]` dynamic segment (3), and 12 more. Counted
  // from the filesystem, 23 Oct 2026. Exactly ONE of the 62 emitted email
  // markup.
  const TABLE = "export const E = () => <table />;";

  test("a templates directory is exempt", () => {
    const { out } = check({ "lib/emails/receipt.tsx": TABLE }, "--advisory");
    expect(out).not.toContain("rebuilt-table");
  });

  test("email-templates/ too", () => {
    const { out } = check({ "email-templates/receipt.tsx": TABLE }, "--advisory");
    expect(out).not.toContain("rebuilt-table");
  });

  test("a .email.tsx suffix is exempt wherever it sits", () => {
    const { out } = check({ "lib/events/confirmation.email.tsx": TABLE }, "--advisory");
    expect(out).not.toContain("rebuilt-table");
  });

  test("a .email.css suffix too — the markup is only half of a template", () => {
    const { out } = check({ "lib/receipt.email.css": ".x { color: #dc2626; }" });
    expect(out).not.toContain("raw-hex");
  });

  // ⛔ THE 41. An app section named after the thing it lists is the app layer.
  test("an app section named email-sequences is NOT exempt", () => {
    const { out } = check({ "app/email-sequences/View.tsx": TABLE }, "--advisory");
    expect(out).toContain("rebuilt-table");
  });

  // ⛔ THE 6. A dashboard about email responses is a dashboard.
  test("a dashboard under coaching/email-response is NOT exempt", () => {
    const { out, exit } = check({
      "app/coaching/email-response/Dash.tsx": 'const c = "bg-amber-50";',
    });
    expect(out).toContain("raw-palette");
    expect(exit).toBe(1);
  });

  // ⛔ THE 3. A Next dynamic segment is a URL parameter, not a surface.
  test("a [email] dynamic segment is NOT exempt", () => {
    const { out } = check({ "app/mentors/[email]/page.tsx": TABLE }, "--advisory");
    expect(out).toContain("rebuilt-table");
  });

  // 🔴 THE ONE THAT DECIDED THE SHAPE OF THE RULE. Three repos serve an
  // `emails` RESOURCE from a route handler. Under Next's router a segment is
  // a URL, not a claim about content, so the directory form must not reach
  // inside `app/` — otherwise the convention re-opens the hole it closed.
  test("an emails/ directory under app/ is a route, not a template", () => {
    const { out } = check({ "app/api/settings/emails/route.ts": TABLE }, "--advisory");
    expect(out).toContain("rebuilt-table");
  });

  test("a .email.tsx under app/ is checked too — ambiguity resolves toward checking", () => {
    const { out } = check({ "app/events/confirm.email.tsx": TABLE }, "--advisory");
    expect(out).toContain("rebuilt-table");
  });

  // ⛔ The word on its own was never the convention, and this is the case
  // that carried 41 of the 62.
  test("a file merely named after email is NOT exempt", () => {
    const { out } = check({ "lib/email-validation.ts": 'const c = "#dc2626";' });
    expect(out).toContain("raw-hex");
  });

  test("a template outside the convention still has the pragma", () => {
    const { out } = check({
      "lib/legacy-mailer.ts":
        '/* cgsi-adherence-allow: raw-hex — HTML email: clients drop CSS variables */\nconst c = "#dc2626";',
    });
    expect(out).not.toContain("raw-hex");
  });
});

describe("raw-rgb — the third spelling of a raw colour", () => {
  // 🔴 raw-hex catches `#dc2626`, raw-palette catches `bg-red-600`, and
  // neither saw `rgba(251,191,36,.4)`. referrals drew its chip borders that
  // way through every sweep. ⛔ A colour count is a count of SPELLINGS until
  // the rule names all of them, and this is the third time that has been true.
  test("a translucent rgba IS flagged", () => {
    const { out } = check({ "a.css": ".x { border-color: rgba(251, 191, 36, .4); }" }, "--advisory");
    expect(out).toContain("raw-rgb");
    expect(out).toContain("color-mix");
  });

  // 🟢 Arrived advisory on 33 lines across 11 repos and flipped to error the
  // same afternoon, once all 17 came back at 0 — the raw-palette playbook,
  // third run. Asserted rather than described, for the same reason that rule
  // asserts it: whoever greps for why their build started failing should land
  // on the contract, not on a comment about it.
  //
  // ⚠️ Every other case in this describe passes --advisory, which reports BOTH
  // tiers, so none of them would notice the flip reversing. This one would.
  test("a raw rgba fails the build, as of the same-day flip", () => {
    const { exit } = check({ "a.css": ".x { border-color: rgba(251, 191, 36, .4); }" });
    expect(exit).toBe(1);
  });

  test("the slash form is the same colour in a newer spelling", () => {
    const { out } = check({ "a.css": ".x { color: rgb(255 0 0 / 40%); }" }, "--advisory");
    expect(out).toContain("raw-rgb");
  });

  test("hsl is covered too, though the estate has none today", () => {
    const { out } = check({ "a.css": ".x { color: hsl(120 50% 50%); }" }, "--advisory");
    expect(out).toContain("raw-rgb");
  });

  // 🔴 ZERO ALPHA IS NOT A COLOUR. It is `transparent` with the hue carried
  // for readability — how a mask or a gradient writes its invisible stop.
  test("an alpha-0 stop is transparent, not a colour", () => {
    const { out } = check({ "a.css": ".x { background: rgba(0,0,0,0); }" }, "--advisory");
    expect(out).not.toContain("raw-rgb");
  });

  test("the slash form of alpha 0 too", () => {
    const { out } = check({ "a.css": ".x { background: rgb(0 0 0 / 0); }" }, "--advisory");
    expect(out).not.toContain("raw-rgb");
  });

  test("0.0 is still zero", () => {
    const { out } = check({ "a.css": ".x { background: rgba(0, 0, 0, 0.0); }" }, "--advisory");
    expect(out).not.toContain("raw-rgb");
  });

  test("but 0.04 is not zero, and a near-invisible wash is still a colour", () => {
    const { out } = check({ "a.css": ".x { background: rgba(0,0,0,0.04); }" }, "--advisory");
    expect(out).toContain("raw-rgb");
  });

  // 🔴 A COMPUTED COLOUR IS NOT A RAW ONE. marketing's heatColor builds a
  // per-cell Okabe-Ito diverging scale that no token expresses.
  test("a template-literal ramp is computed, not typed", () => {
    const { out } = check(
      { "heat.ts": "export const c = (r: number) => `rgba(${r},${r},${r},${r})`;" },
      "--advisory",
    );
    expect(out).not.toContain("raw-rgb");
  });

  // ⛔ A rule that fires on its own remedy is a rule people route around.
  test("inside color-mix is the fix, not the finding", () => {
    const { out } = check(
      { "a.css": ".x { background: color-mix(in srgb, rgba(0,0,0,.5) 50%, transparent); }" },
      "--advisory",
    );
    expect(out).not.toContain("raw-rgb");
  });

  // 🔴 The lookbehind has to tolerate one level of nesting. Written
  // `[^()]{0,120}` it stops at the first parenthesis, so the tinted-token
  // form — which is the shape the remedy actually takes — was flagged while
  // the bare form was not.
  test("a var() between color-mix and the rgba does not reopen it", () => {
    const { out } = check(
      { "a.css": ".x { background: color-mix(in srgb, var(--color-warn) 40%, rgba(0,0,0,.5)); }" },
      "--advisory",
    );
    expect(out).not.toContain("raw-rgb");
  });

  test("an identifier that merely starts with rgba is not a colour", () => {
    const { out } = check({ "a.ts": "const rgbaOf = (c: string) => c;" }, "--advisory");
    expect(out).not.toContain("raw-rgb");
  });

  // ⚖️ A dead fallback that disagrees with its token is worth a finding: the
  // value is unreachable AND wrong, and raw-hex has no fallback carve-out
  // either. 3 of the 38 are exactly this — delete six characters.
  test("a dead var() fallback IS flagged", () => {
    const { out } = check(
      { "a.css": ".x { border: 1px solid var(--color-border, rgba(0,0,0,.04)); }" },
      "--advisory",
    );
    expect(out).toContain("raw-rgb");
  });

  // ⚖️ These two pinned the ADVISORY contract and are inverted here, 23 Oct
  // 2026, by the flip. Advisory bought one thing: the 12 findings sitting
  // under pragmas that named raw-hex, a different rule, got their own pragma
  // instead of a rule change that would have broken studentportal, home and
  // people over exemptions already argued. That is spent. Keeping them as
  // `.skip` or deleting them silently would both leave the repo without a
  // statement of which tier the rule is on, so they are REWRITTEN rather than
  // removed — the pair reads as a record of the change.
  test("it is reported without --advisory, and names the error tier", () => {
    const { out } = check({ "a.css": ".x { color: rgba(251,191,36,.4); }" });
    expect(out).toContain("raw-rgb");
    expect(out).toContain("ERROR");
  });

  test("and it fails the repo on its own, which advisory never did", () => {
    const { out, exit } = check({ "a.css": ".x { color: rgba(251,191,36,.4); }" });
    expect(exit).toBe(1);
    expect(out).not.toContain("0 errors");
  });

  // ⛔ REJECTED: letting a raw-hex pragma suppress this too. Cheap now,
  // un-auditable the moment anyone asks which rule a pragma answers.
  test("a raw-hex pragma does NOT suppress raw-rgb", () => {
    const { out } = check(
      {
        "a.css":
          "/* cgsi-adherence-allow: raw-hex — 2025 pink ring, scheduled for the sweep */\n.x { box-shadow: 0 0 0 3px rgba(255,62,181,.35); }",
      },
      "--advisory",
    );
    expect(out).toContain("raw-rgb");
  });

  test("its own pragma does", () => {
    const { out } = check(
      {
        "a.css":
          "/* cgsi-adherence-allow: raw-rgb — Okabe-Ito chart ramp, no token expresses it */\n.x { color: rgba(230,159,0,.6); }",
      },
      "--advisory",
    );
    expect(out).not.toContain("raw-rgb");
  });
});

describe("the fourth colour pass — 25 Oct 2026", () => {
  // Three spellings of colour were frozen (hex, palette, rgba) and each case
  // below still sat at "0 errors" in a live repo: a token at an alpha, a
  // retired token spelled as a utility, and a token assembled at runtime.

  test("🔴 bg-accent-soft is frozen — the class resolves to NOTHING", () => {
    // --color-accent-soft is gone from brand.css (brand-tokens.test.ts pins
    // it), so Tailwind emits the class and no rule matches it. cgsi-auth's
    // grant chips had no fill through every sweep.
    const { out, exit } = check({ "a.tsx": 'const c = "border border-accent bg-accent-soft text-text";' });
    expect(out).toContain("deprecated-soft");
    expect(exit).toBe(1);
  });

  test("bg-good-soft is frozen too: it resolves to the grey the flip left behind", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "bg-good-soft";' });
    expect(out).toContain("deprecated-soft");
    expect(exit).toBe(1);
  });

  test("bg-accent-tint is the one accent fill and passes", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "bg-accent-tint";' });
    expect(out).not.toContain("deprecated-soft");
    expect(exit).toBe(0);
  });

  test.each(["bg-accent/10", "hover:bg-accent/10", "border-warn/40", "text-bad/50", "bg-accent-mark/20"])(
    "%s is a hand-mixed tint (token-alpha)",
    (cls) => {
      const { out, exit } = check({ "a.tsx": `const c = "${cls}";` });
      expect(out).toContain("token-alpha");
      expect(exit).toBe(1);
    },
  );

  test("bg-surface/85 is a glass header, not a status tint", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "sticky bg-surface/85 backdrop-blur";' });
    expect(out).not.toContain("token-alpha");
    expect(exit).toBe(0);
  });

  test("🔴 var(--color-${bucket}) is a token nobody checked", () => {
    // scheduling returned this with bucket ∈ animation | gamedesign |
    // digitalart — frozen tokens — at 0 errors, and the dots inverted on
    // screen when the flip set them to grey.
    const { out, exit } = check({ "a.ts": "export const c = (b: string) => `var(--color-${b})`;" });
    expect(out).toContain("concatenated-token");
    expect(exit).toBe(1);
  });

  test.each([
    ['"--color-" + tone', "a `+` that builds a token name"],
    ["`bg-${tone}`", "a utility Tailwind v4 will never generate"],
    ["`border-${side}-${tone}`", "a utility with the variable anywhere after the prefix"],
  ])("%s is frozen: %s", (expr) => {
    const { out, exit } = check({ "a.ts": `export const c = ${expr};` });
    expect(out).toContain("concatenated-token");
    expect(exit).toBe(1);
  });

  test("a literal token in a string passes", () => {
    const { out, exit } = check({ "a.ts": 'export const c = { good: "var(--color-good)", bad: "var(--color-bad)" };' });
    expect(out).not.toContain("concatenated-token");
    expect(exit).toBe(0);
  });

  describe("accent-as-paint-class — the Tailwind spelling of accent-as-paint", () => {
    test("border-accent is reported as an error (advisory 25 Oct 2026, freeze the same day)", () => {
      const file = { "a.tsx": 'const c = "border-b-2 border-accent text-text";' };
      const { out, exit } = check(file);
      expect(out).toContain("ERROR  accent-as-paint-class");
      expect(exit).toBe(1);
    });

    test("border-accent-mark is the decoration and passes", () => {
      const { out, exit } = check({ "a.tsx": 'const c = "border-b-2 border-accent-mark text-text";' });
      expect(out).not.toContain("accent-as-paint-class");
      expect(exit).toBe(0);
    });

    test("hover:border-accent IS reported — a hover is not a focus", () => {
      const { out } = check({ "a.tsx": 'const c = "border-border hover:border-accent hover:text-accent";' }, "--advisory");
      expect(out).toContain("accent-as-paint-class");
    });

    test("bg-[var(--color-accent)] is the arbitrary-value spelling and is reported", () => {
      const { out } = check({ "a.tsx": 'const c = "h-2 bg-[var(--color-accent)]";' }, "--advisory");
      expect(out).toContain("accent-as-paint-class");
    });

    test.each([
      ["focus:border-accent", "a focus indicator"],
      ["focus-visible:border-accent", "a focus indicator"],
      ["focus-within:ring-accent", "a focus indicator"],
      ["text-accent", "ink"],
      ["border-accent-mark", "the mark, which is the fix"],
      ["bg-accent-tint", "the one accent fill"],
      ["border-accent-border", "the accent outline token"],
    ])("%s is not flagged: %s", (cls) => {
      const { out } = check({ "a.tsx": `const c = "${cls}";` }, "--advisory");
      expect(out).not.toContain("accent-as-paint-class");
    });

    test("bg-accent/10 is reported once, as token-alpha, not twice", () => {
      const { out } = check({ "a.tsx": 'const c = "bg-accent/10";' }, "--advisory");
      expect(out).toContain("token-alpha");
      expect(out).not.toContain("accent-as-paint-class");
    });

    test("a boundary pragma suppresses it", () => {
      const { out } = check(
        {
          "a.tsx": [
            "// cgsi-adherence-allow: accent-as-paint-class — boundary: the chip's 1px edge",
            'const c = "border-accent text-text";',
          ].join("\n"),
        },
        "--advisory",
      );
      expect(out).not.toContain("accent-as-paint-class");
    });
  });
});

describe("the fourth colour pass — what the first sweeps found", () => {
  test("🔴 hover:bg-[var(--color-accent)]/20 is token-alpha — the arbitrary spelling, four times as common", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "chip hover:bg-[var(--color-accent)]/20";' }, "--advisory");
    expect(out).toContain("token-alpha");
    expect(out).not.toContain("accent-as-paint-class");
    expect(exit).toBe(1);
  });

  test("border-[var(--color-good)]/40 is token-alpha too", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "border border-[var(--color-good)]/40";' });
    expect(out).toContain("token-alpha");
    expect(exit).toBe(1);
  });

  test.each([
    'const c = "bg-accent text-white px-4";',
    'const c = "text-white bg-[var(--color-accent)]";',
    'const c = active ? "bg-accent text-white" : "bg-surface-2";',
  ])("%s is label-on-accent, an error since 25 Oct 2026", (src) => {
    const { out, exit } = check({ "a.tsx": src });
    expect(out).toContain("ERROR  label-on-accent");
    expect(exit).toBe(1);
  });

  test.each([
    ['const c = "bg-accent text-bg";', "text-bg is the label"],
    ['const c = "text-white";', "white alone is not a label on anything"],
    ['const c = "bg-surface-3 text-white";', "white on a surface is not this rule"],
  ])("%s is not flagged: %s", (src) => {
    const { out } = check({ "a.tsx": src }, "--advisory");
    expect(out).not.toContain("label-on-accent");
  });
});

describe("rounded-corners — the arbitrary spelling", () => {
  test.each(["rounded-[6px]", "rounded-t-[10px]", "rounded-bl-[4px]", "rounded-[0.5rem]"])("%s is a radius", (cls) => {
    const { out, exit } = check({ "a.tsx": `const c = "${cls}";` });
    expect(out).toContain("rounded-corners");
    expect(exit).toBe(1);
  });

  test("rounded-[0px] is square and passes", () => {
    const { out, exit } = check({ "a.tsx": 'const c = "rounded-[0px] rounded-[0]";' });
    expect(out).not.toContain("rounded-corners");
    expect(exit).toBe(0);
  });
});

describe("method-at-page-foot (v3.17)", () => {
  const run = (body: string, ...flags: string[]) => check({ "page.tsx": body }, ...flags);

  test("a foot-of-page method panel is reported, advisory only", () => {
    const { out, exit } = run(`export default () => <Panel title="How it's counted" id="how-counted"><p>x</p></Panel>;`, "--advisory");
    expect(out).toContain("ADVISORY  method-at-page-foot");
    expect(out).toContain("panel head disclosure");
    expect(exit).toBe(0);
  });

  test("never an error: silent without --advisory", () => {
    const { out, exit } = run(`export default () => <Panel title="How it's counted"><p>x</p></Panel>;`);
    expect(out).not.toContain("method-at-page-foot");
    expect(exit).toBe(0);
  });

  test("every apostrophe spelling, and Section", () => {
    for (const t of [`"How it&apos;s counted"`, `{"How it’s counted"}`, `'How it&rsquo;s counted'`]) {
      expect(run(`const a = <Section title=${t} />;`, "--advisory").out).toContain("method-at-page-foot");
    }
  });

  test("the head disclosure itself, and other titles, are not reported", () => {
    const { out } = run(
      `const a = <Panel title="Leads" howCounted={{ content: <p>How it's counted</p> }} />;\nconst b = <Panel title="How it's measured" />;`,
      "--advisory",
    );
    expect(out).not.toContain("method-at-page-foot");
  });

  test("the pragma excuses a page that is about method", () => {
    const { out } = run(
      `// cgsi-adherence-allow: method-at-page-foot — the definitions tab\nconst a = <Panel title="How it's counted" />;`,
      "--advisory",
    );
    expect(out).not.toContain("method-at-page-foot");
  });
});

describe("rebuilt-form-control (v3.18)", () => {
  const run = (body: string, ...flags: string[]) => check({ "page.tsx": body }, ...flags);

  test("a hand-styled input, select or textarea is reported, advisory only", () => {
    for (const el of [`<input className="border" />`, `<input type="date" />`, `<select id="m">`, `<textarea rows={3} />`]) {
      const { out, exit } = run(`const a = ${el};`, "--advisory");
      expect(out).toContain("ADVISORY  rebuilt-form-control");
      expect(exit).toBe(0);
    }
  });

  test("never an error: silent without --advisory", () => {
    expect(run(`const a = <input />;`).out).not.toContain("rebuilt-form-control");
  });

  test("checkbox, radio, hidden, file and button inputs have no part yet and are not reported", () => {
    for (const t of ["checkbox", "radio", "hidden", "file", "submit", "range", "color"]) {
      expect(run(`const a = <input type="${t}" name="x" />;`, "--advisory").out).not.toContain("rebuilt-form-control");
    }
  });

  test("the parts themselves are not reported", () => {
    const { out } = run(`const a = <Field id="f" label="L"><Input unit="%" /></Field>;\nconst b = <Select options={[]} />;\nconst c = <Textarea />;`, "--advisory");
    expect(out).not.toContain("rebuilt-form-control");
  });
});

describe("v3.20 advisory rules: filters-off-rail, rebuilt-drawer, browser-confirm", () => {
  const run = (body: string, ...flags: string[]) => check({ "page.tsx": body }, ...flags);

  test("a Filters bar on the floor is reported, advisory only, and never fails CI", () => {
    const body = `const a = <Filters dimensions={d} onChange={f} />;`;
    const adv = run(body, "--advisory");
    expect(adv.out).toContain("ADVISORY  filters-off-rail");
    expect(adv.exit).toBe(0);
    const plain = run(body);
    expect(plain.out).not.toContain("filters-off-rail");
    expect(plain.exit).toBe(0);
  });

  test("Filters in the rail or in a panel head is not reported", () => {
    for (const body of [
      `const a = <PageWithRail rail={<Filters layout="rail" dimensions={d} onChange={f} />}>{m}</PageWithRail>;`,
      `const a = <Filters layout="rail" dimensions={d} onChange={f} />;`,
      `const a = <Panel title="x" actions={<Filters dimensions={d} onChange={f} />} />;`,
    ]) {
      expect(run(body, "--advisory").out).not.toContain("filters-off-rail");
    }
  });

  test("a hand-built drawer on the .drawer classes is reported, advisory", () => {
    const { out, exit } = run(`const a = <aside className="drawer">x</aside>;\nconst b = <div className="drawer-body p-4" />;`, "--advisory");
    expect(out).toContain("ADVISORY  rebuilt-drawer");
    expect(exit).toBe(0);
    expect(run(`const a = <Drawer state={d} title="x" />;\nconst b = <div className="drawerless" />;`, "--advisory").out).not.toContain("rebuilt-drawer");
  });

  test("window.confirm is reported; a member call or the Button prop is not", () => {
    expect(run(`if (window.confirm("Delete?")) go();`, "--advisory").out).toContain("ADVISORY  browser-confirm");
    expect(run(`if (confirm("Delete?")) go();`, "--advisory").out).toContain("browser-confirm");
    expect(run(`dialog.confirm(x);\nconst b = <Button confirm={{ title: "t", verb: "Archive" }} />;\nonConfirm(x);`, "--advisory").out).not.toContain("browser-confirm");
  });

  test("a local Drawer or PageHead is a rebuilt part", () => {
    expect(run(`function Drawer() { return null; }`, "--advisory").out).toContain("rebuilt-part");
    expect(run(`const PageHead = () => null;`, "--advisory").out).toContain("rebuilt-part");
  });
});
