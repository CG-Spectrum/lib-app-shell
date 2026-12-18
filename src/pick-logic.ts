// The find-box match shared by PickList (v3.25) and Combobox (v3.35).
//
// ⚖️ ONE MATCH FOR EVERY FIND BOX. It moved here from PickList.tsx in 3.35 so
// that Combobox's pure logic can use it without importing a client component.
// PickList still exports it, so `import { pickMatches } from "./PickList"`
// and the package export are unchanged.

/** Does an option match the find box? Case- and accent-insensitive, any word order. */
export function pickMatches(label: string, query: string): boolean {
  const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hay = fold(label);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}
