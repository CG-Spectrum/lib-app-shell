import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CHROME_INIT_SCRIPT } from "./scale";
import {
  clearThemeCookieString,
  isLightTheme,
  isTheme,
  readThemeCookie,
  resolveTheme,
  THEME_CHOICES,
  THEME_LABELS,
  themeChoiceFromCookie,
  themeCookieString,
  THEMES,
} from "./theme";
import { themeToggleAriaLabel, themeToggleLabel, toggledTheme } from "./usermenu-logic";

const brandCss = readFileSync(new URL("./styles/brand.css", import.meta.url), "utf8");
const baseCss = readFileSync(new URL("./styles/base.css", import.meta.url), "utf8");

describe("resolveTheme", () => {
  test("explicit cookie wins over OS preference", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
  });
  test.each(THEMES.map((t) => [t]))("%s is honoured whatever the OS says", (t) => {
    expect(resolveTheme(t, true)).toBe(t);
    expect(resolveTheme(t, false)).toBe(t);
  });
  test("no cookie → OS preference", () => {
    expect(resolveTheme(null, true)).toBe("light");
    expect(resolveTheme(undefined, false)).toBe("dark");
  });
  test("junk cookie falls through to OS preference", () => {
    expect(resolveTheme("disco", true)).toBe("light");
    expect(resolveTheme("", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("HC-DARK", false)).toBe("dark");
  });
});

describe("the theme list", () => {
  test("six themes, dark first because it is the default", () => {
    expect(THEMES).toEqual(["dark", "light", "dim", "slate", "hc-dark", "hc-light"]);
  });
  test("the picker leads with Match my device, then every theme once", () => {
    expect(THEME_CHOICES).toEqual(["system", ...THEMES]);
  });
  test("isTheme accepts the six and nothing else", () => {
    for (const t of THEMES) expect(isTheme(t)).toBe(true);
    for (const v of ["system", "", "Dark", "auto", null, undefined, 1]) expect(isTheme(v)).toBe(false);
  });
});

describe("isLightTheme", () => {
  test("light and hc-light are the light family", () => {
    expect(THEMES.filter(isLightTheme)).toEqual(["light", "hc-light"]);
  });
  test("unknown and unresolved are dark, the shipped default", () => {
    expect(isLightTheme(null)).toBe(false);
    expect(isLightTheme(undefined)).toBe(false);
    expect(isLightTheme("disco")).toBe(false);
  });
  // base.css is the other place that knows the family. If it drifts, a
  // light-family theme renders dark scrollbars and form controls on white.
  test("base.css gives color-scheme: light to exactly the light family", () => {
    const rule = baseCss.match(/((?:html\[data-theme="[\w-]+"\](?: body)?,?\s*)+)\{\s*color-scheme:\s*light;/);
    expect(rule).not.toBeNull();
    const ids = [...new Set([...rule![1]!.matchAll(/data-theme="([\w-]+)"/g)].map((m) => m[1]))];
    expect(ids.sort()).toEqual(THEMES.filter(isLightTheme).sort());
  });
});

describe("themeChoiceFromCookie and readThemeCookie", () => {
  test("a theme cookie is that choice; anything else is Match my device", () => {
    expect(themeChoiceFromCookie("slate")).toBe("slate");
    expect(themeChoiceFromCookie(null)).toBe("system");
    expect(themeChoiceFromCookie("disco")).toBe("system");
  });
  test("reads the value out of a full cookie header", () => {
    expect(readThemeCookie("a=1; cgsi-theme=hc-dark; cgsi-scale=auto")).toBe("hc-dark");
    expect(readThemeCookie("cgsi-theme=dim")).toBe("dim");
    expect(readThemeCookie("cgsi-density=compact")).toBeNull();
    expect(readThemeCookie("")).toBeNull();
  });
});

describe("picker copy", () => {
  test("every choice has a label: sentence case, no em dash", () => {
    for (const c of THEME_CHOICES) {
      const label = THEME_LABELS[c];
      expect(label.length).toBeGreaterThan(0);
      expect(label).not.toMatch(/[—–]/);
      expect(label[0]).toBe(label[0]!.toUpperCase());
      expect(label.slice(1)).toBe(label.slice(1).toLowerCase());
    }
    expect(THEME_LABELS.system).toBe("Match my device");
  });
});

describe("the one-press toggle crosses families", () => {
  test.each([
    ["dark", "light", "Light mode", "Switch to light mode"],
    ["dim", "light", "Light mode", "Switch to light mode"],
    ["slate", "light", "Light mode", "Switch to light mode"],
    ["hc-dark", "light", "Light mode", "Switch to light mode"],
    ["light", "dark", "Dark mode", "Switch to dark mode"],
    ["hc-light", "dark", "Dark mode", "Switch to dark mode"],
  ] as const)("%s → %s", (from, to, label, aria) => {
    expect(toggledTheme(from)).toBe(to);
    expect(themeToggleLabel(from)).toBe(label);
    expect(themeToggleAriaLabel(from)).toBe(aria);
  });
});

describe("themeCookieString", () => {
  test("estate hosts get the shared .cgspectrum.com domain", () => {
    const c = themeCookieString("light", "people.cgspectrum.com");
    expect(c).toContain("cgsi-theme=light");
    expect(c).toContain("domain=.cgspectrum.com");
    expect(c).toContain("secure");
  });
  test("localhost stays host-only (domain attribute would be rejected)", () => {
    const c = themeCookieString("dark", "localhost");
    expect(c).not.toContain("domain=");
    expect(c).not.toContain("secure");
  });
  test("new ids write as themselves", () => {
    expect(themeCookieString("hc-light", "home.cgspectrum.com")).toMatch(/^cgsi-theme=hc-light;/);
  });
});

describe("clearThemeCookieString", () => {
  // A delete must name the same domain and path as the write, or the browser
  // treats it as a different cookie and the old choice survives.
  test("expires the cookie on the same domain and path it was written to", () => {
    const c = clearThemeCookieString("people.cgspectrum.com");
    expect(c).toMatch(/^cgsi-theme=;/);
    expect(c).toContain("max-age=0");
    expect(c).toContain("path=/");
    expect(c).toContain("domain=.cgspectrum.com");
  });
  test("host-only on localhost, like the write", () => {
    expect(clearThemeCookieString("localhost")).not.toContain("domain=");
  });
});

/* The init script is a string injected before any bundle runs, so it carries
   its own copy of the theme list. These run it. */
describe("CHROME_INIT_SCRIPT theme resolution", () => {
  function run(cookie: string, prefersLight = false) {
    const el = { dataset: {} as Record<string, string>, style: new Map() };
    new Function("document", "window", "addEventListener", "matchMedia", CHROME_INIT_SCRIPT)(
      { documentElement: { dataset: el.dataset, style: { setProperty: (k: string, v: string) => el.style.set(k, v) } }, cookie },
      { innerWidth: 1440, matchMedia: () => ({ matches: prefersLight }) },
      () => {},
      () => ({ matches: prefersLight }),
    );
    return el.dataset;
  }

  test.each(THEMES.map((t) => [t]))("stamps %s from the cookie", (t) => {
    expect(run(`a=1; cgsi-theme=${t}; cgsi-density=compact`).theme).toBe(t);
    expect(run(`cgsi-theme=${t}`, true).theme).toBe(t);
  });

  test("no cookie follows the OS, light or dark only", () => {
    expect(run("").theme).toBe("dark");
    expect(run("", true).theme).toBe("light");
  });

  test.each(["disco", "darkish", "light2", "system", "hc", ""])("junk %j falls through to the OS", (v) => {
    expect(run(`cgsi-theme=${v}`, true).theme).toBe("light");
    expect(run(`cgsi-theme=${v}`, false).theme).toBe("dark");
  });

  test("the anchor did not break the other two settings", () => {
    const d = run("cgsi-theme=slate; cgsi-density=compact; cgsi-scale=1.15");
    expect(d.density).toBe("compact");
    expect(d.scale).toBe("1.15");
  });
});

describe("brand.css has a block for every theme", () => {
  test.each(THEMES.filter((t) => t !== "dark").map((t) => [t]))("html[data-theme=%j]", (t) => {
    expect(brandCss).toMatch(new RegExp(`^html\\[data-theme="${t}"\\]\\s*\\{`, "m"));
  });

  test("and declares no theme the code does not know", () => {
    const ids = [...brandCss.matchAll(/^html\[data-theme="([\w-]+)"\]\s*\{/gm)].map((m) => m[1]);
    for (const id of ids) expect(isTheme(id), id).toBe(true);
  });
});
