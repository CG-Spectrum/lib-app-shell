// Pure URL utility — no react/next imports. Safe to use in any environment.

/** Join a pathname and query params into a URL. Empty params → bare pathname (no trailing "?"). */
export function buildUrl(pathname: string, params: URLSearchParams): string {
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * Params a filter write carries over from the current URL (v3.20): the
 * drawer's `open` key, so changing a filter does not close the open record.
 */
export const CARRIED_PARAMS: readonly string[] = ["open"];

/**
 * The params to write: `next` (the codec's own), plus each param in `current`
 * the codec does not own that should survive the write. With `owns`, every
 * param outside it is carried (a codec that names its keys leaves the rest of
 * the URL alone). Without it, only `carry` is (default: `open`), because a
 * codec that names nothing may legitimately drop any of its own params.
 * A param `next` sets always wins.
 */
export function carryParams(
  current: string | URLSearchParams,
  next: URLSearchParams,
  options: { owns?: readonly string[]; carry?: readonly string[] } = {},
): URLSearchParams {
  const { owns, carry = CARRIED_PARAMS } = options;
  const from = typeof current === "string" ? new URLSearchParams(current) : current;
  const out = new URLSearchParams(next);
  const seen = new Set<string>();
  for (const [name, value] of from) {
    if (next.has(name)) continue;
    const keep = owns ? !owns.includes(name) : carry.includes(name);
    if (!keep) continue;
    if (!seen.has(name)) {
      out.delete(name);
      seen.add(name);
    }
    out.append(name, value);
  }
  return out;
}
