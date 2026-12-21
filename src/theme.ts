// Estate theming. The dark palette is the default (it's the design the estate
// shipped with); every other theme is a token-override block in brand.css
// under html[data-theme="<id>"]. Preference lives in a cookie scoped to
// .cgspectrum.com so a choice in one app follows the user across the whole
// estate (localStorage is per-subdomain and would reset on every app switch).
// No cookie → the user's OS preference, which only ever resolves to light or
// dark: "Match my device" is the absence of a choice, not a seventh theme.
//
// v3.36: six themes, up from two. Four of them are dark-family and two are
// light-family; anything that used to ask `theme === "light"` asks
// isLightTheme() now, because hc-light is a light ground too and would
// otherwise get dark color-scheme, dark-family labels and the dark series ramp.

import { CHROME_INIT_SCRIPT } from "./scale";

export const THEME_COOKIE = "cgsi-theme";

/**
 * Every theme id, in the order the picker lists them. `dark` is the default.
 * ⚠️ CHROME_INIT_SCRIPT carries its own copy of this list (it is a string
 * injected before any bundle runs and cannot import), and brand.css carries a
 * block per id. theme.test.ts asserts all three agree.
 */
export const THEMES = ["dark", "light", "dim", "slate", "hc-dark", "hc-light"] as const;

export type Theme = (typeof THEMES)[number];

/** What the reader picked: a theme, or "system" for no cookie at all. */
export type ThemeChoice = Theme | "system";

/** The picker's rows, top to bottom. "Match my device" leads: it is the default. */
export const THEME_CHOICES: readonly ThemeChoice[] = ["system", ...THEMES];

/** Picker copy. US spelling, sentence case. */
export const THEME_LABELS: Readonly<Record<ThemeChoice, string>> = {
  system: "Match my device",
  dark: "Dark",
  light: "Light",
  dim: "Dim",
  slate: "Slate",
  "hc-dark": "High contrast dark",
  "hc-light": "High contrast light",
};

const LIGHT_THEMES: ReadonlySet<Theme> = new Set<Theme>(["light", "hc-light"]);

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/**
 * True for the light-family grounds. Use this wherever code used to compare
 * against "light": color-scheme, a label that names the other family, a ramp
 * chosen for white. Unknown and null are dark, the shipped default.
 */
export function isLightTheme(theme: string | null | undefined): boolean {
  return LIGHT_THEMES.has(theme as Theme);
}

// Pure resolution: explicit cookie wins; otherwise the OS preference.
// Junk cookie values fall through to the OS.
export function resolveTheme(cookieValue: string | null | undefined, prefersLight: boolean): Theme {
  if (isTheme(cookieValue)) return cookieValue;
  return prefersLight ? "light" : "dark";
}

/** The picker's current row from a cookie value: a theme, else "system". */
export function themeChoiceFromCookie(cookieValue: string | null | undefined): ThemeChoice {
  return isTheme(cookieValue) ? cookieValue : "system";
}

/** The raw cgsi-theme value from a document.cookie string, or null. */
export function readThemeCookie(cookieHeader: string): string | null {
  const m = cookieHeader.match(/(?:^|;\s*)cgsi-theme=([^;]*)/);
  return m ? decodeURIComponent(m[1]!) : null;
}

// Inline pre-paint script for app root layouts: render as the FIRST child of
// <body> (App Router owns <head>) so it runs before anything paints — no theme
// flash. Defaults to dark on any error (the shipped design).
/**
 * @deprecated in name only — still the thing to inject, and still the only
 * one. It now resolves theme, density AND scale, because every app already
 * injects this and asking seventeen layouts to add a second script is how
 * density ended up inert: it shipped its own init script and not one app ever
 * injected it. Prefer importing CHROME_INIT_SCRIPT, which is the same string
 * under the name that tells the truth.
 */
export const THEME_INIT_SCRIPT = CHROME_INIT_SCRIPT;

// Cookie string for a theme choice. Domain-scoped to the estate in production;
// host-only on localhost (a .cgspectrum.com domain attribute would be rejected).
export function themeCookieString(theme: Theme, hostname: string): string {
  const base = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  return hostname.endsWith("cgspectrum.com") ? `${base}; domain=.cgspectrum.com; secure` : base;
}

/**
 * The cookie string that removes the choice, for "Match my device". Same
 * path and domain as themeCookieString: a delete that names a different
 * domain is a no-op and the old theme would follow the reader around.
 */
export function clearThemeCookieString(hostname: string): string {
  const base = `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
  return hostname.endsWith("cgspectrum.com") ? `${base}; domain=.cgspectrum.com; secure` : base;
}

/**
 * Stamp and persist a choice. "system" deletes the cookie and stamps what the
 * OS asks for now, which is exactly what the init script will do on the next
 * page load.
 */
export function applyTheme(choice: ThemeChoice): void {
  if (choice === "system") {
    const prefersLight =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.dataset.theme = resolveTheme(null, prefersLight);
    document.cookie = clearThemeCookieString(location.hostname);
    return;
  }
  document.documentElement.dataset.theme = choice;
  document.cookie = themeCookieString(choice, location.hostname);
}
