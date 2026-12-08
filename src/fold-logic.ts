// Collapsible panels (v3.20), the persistence half, kept pure so it is testable.
// See `Panel fold` and src/Fold.tsx.
//
// ⚖️ REMEMBERED PER PAGE, IN A COOKIE. A reader who folds a panel away on a
// page they visit daily should not have to fold it again tomorrow, and a
// cookie (not localStorage) is what a server render can read if an app wants
// the first paint right. One cookie per page path, holding every panel on
// that page, a year, SameSite=Lax.

/** The cookie a page's fold state lives in: `cgsi_fold_` + the path as a slug, last 60 chars. */
export function foldCookieName(pathname: string): string {
  const slug = pathname.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(-60);
  return `cgsi_fold_${slug || "root"}`;
}

/** The page's saved fold state, panel key to open, from a `document.cookie` string. */
export function parseFoldCookie(cookie: string, name: string): Record<string, boolean> {
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  if (!m) return {};
  try {
    const v = JSON.parse(decodeURIComponent(m[1]));
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: Record<string, boolean> = {};
    for (const [k, b] of Object.entries(v)) if (typeof b === "boolean") out[k] = b;
    return out;
  } catch {
    return {};
  }
}

/** The `document.cookie` assignment that saves a page's fold state. */
export function foldCookieString(name: string, state: Record<string, boolean>, secure: boolean): string {
  return `${name}=${encodeURIComponent(JSON.stringify(state))}; path=/; max-age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Whether a fold starts open: the saved choice if there is one (and storing is on), else the default. */
export function initialFoldOpen(saved: Record<string, boolean>, key: string | undefined, defaultOpen: boolean, noStore: boolean): boolean {
  if (noStore || !key || !(key in saved)) return defaultOpen;
  return saved[key];
}
