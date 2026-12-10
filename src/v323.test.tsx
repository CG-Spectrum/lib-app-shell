/** @jsxRuntime automatic */
// v3.23: FilterForm, the no-script GET filter bar, and the param readers.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FilterForm, formRowActive, resetAddress, type FilterFormRow } from "./FilterForm";
import { paramDates, paramList, paramOn, paramText } from "./filter-params";


/** True when some <tag …> in html carries every attr="value" given, in any order. */
function hasEl(html: string, tag: string, attrs: Record<string, string>): boolean {
  const re = new RegExp(`<${tag}\\b[^>]*>`, "g");
  return (html.match(re) ?? []).some((el) => Object.entries(attrs).every(([k, v]) => el.includes(`${k}="${v}"`)));
}

const roles = Array.from({ length: 9 }, (_, i) => ({ value: `role_${i}`, label: `Role ${i}` }));

const ROWS: FilterFormRow[] = [
  { kind: "search", key: "q", label: "Name", value: "ann", placeholder: "Part of a name" },
  { key: "kind", label: "Is", options: [{ value: "staff", label: "Staff", count: 4 }, { value: "student", label: "Student", count: 0 }], selected: ["staff"] },
  { key: "role", label: "Roles", options: roles, selected: ["role_7"], multi: true },
  { kind: "toggle", key: "left", label: "Who", on: false, text: "Include people no longer in People", count: 34 },
  { kind: "dates", key: "seen", label: "Seen", from: "2026-12-01", to: "2026-12-07" },
];

describe("FilterForm markup", () => {
  const html = renderToStaticMarkup(<FilterForm rows={ROWS} action="/people" keep={{ tab: "all", empty: "" }} />);

  it("is a GET form to its action with no client script", () => {
    expect(hasEl(html, "form", { method: "get", action: "/people" })).toBe(true);
  });
  it("keeps non-row values as hidden inputs and drops empty ones", () => {
    expect(html).toContain('<input type="hidden" name="tab" value="all"/>');
    expect(html).not.toContain('name="empty"');
  });
  it("draws the search box with its value and a label", () => {
    expect(html).toContain('<label for="ff-q"');
    expect(hasEl(html, "input", { type: "search", name: "q", value: "ann" })).toBe(true);
  });
  it("draws a single row as radios with All posting empty", () => {
    expect(hasEl(html, "input", { type: "radio", name: "kind", value: "" })).toBe(true);
    expect(hasEl(html, "input", { type: "radio", name: "kind", value: "staff", checked: "" })).toBe(true);
  });
  it("keeps a zero-count option visible and disabled", () => {
    expect(hasEl(html, "input", { name: "kind", value: "student", disabled: "" })).toBe(true);
  });
  it("draws a long multi row as a pick list of named checkboxes, summarising the picks", () => {
    expect(html).toContain("data-pick-list");
    expect(html).toContain("Role 7");
    expect(hasEl(html, "input", { type: "checkbox", name: "role", value: "role_7", checked: "" })).toBe(true);
    expect(hasEl(html, "input", { type: "checkbox", name: "role", value: "role_0" })).toBe(true);
  });
  it("draws the toggle as one checkbox posting 1", () => {
    expect(hasEl(html, "input", { type: "checkbox", name: "left", value: "1" })).toBe(true);
  });
  it("posts dates as key_from and key_to", () => {
    expect(hasEl(html, "input", { type: "date", name: "seen_from", value: "2026-12-01" })).toBe(true);
    expect(hasEl(html, "input", { type: "date", name: "seen_to", value: "2026-12-07" })).toBe(true);
  });
  it("has one submit button, the summary and Reset to the kept view", () => {
    expect(html.match(/type="submit"/g)).toHaveLength(1);
    expect(html).toContain('4 active · &quot;ann&quot;, Staff, Role 7, 1 Dec 2026 to 7 Dec 2026');
    expect(html).toContain('href="/people?tab=all"');
  });
  it("has no Reset and says so when nothing is filtered", () => {
    const plain = renderToStaticMarkup(<FilterForm rows={[{ kind: "search", key: "q", label: "Name", value: "" }]} />);
    expect(plain).toContain("Nothing filtered");
    expect(plain).not.toContain("Reset");
  });
  it("collapses a long single row to a native select with All", () => {
    const sel = renderToStaticMarkup(<FilterForm rows={[{ key: "r", label: "Role", options: roles, selected: [] }]} />);
    expect(hasEl(sel, "select", { name: "r" })).toBe(true);
    expect(sel).toContain('<option value="" selected="">All</option>');
  });
  it("draws the rail layout with block chips", () => {
    const r = renderToStaticMarkup(<FilterForm rows={ROWS} layout="rail" />);
    expect(r).toContain('data-filter-form="rail"');
    expect(r).toContain("w-full justify-between");
  });
});

describe("formRowActive and resetAddress", () => {
  it("summarises one-ended date spans", () => {
    expect(formRowActive({ kind: "dates", key: "d", label: "D", from: "2026-01-05" }).selected).toEqual(["From 5 Jan 2026"]);
    expect(formRowActive({ kind: "dates", key: "d", label: "D", to: "2026-01-05" }).selected).toEqual(["To 5 Jan 2026"]);
  });
  it("resets to the action, or to ? on the current page", () => {
    expect(resetAddress("/logins", { sort: "name" })).toBe("/logins?sort=name");
    expect(resetAddress("")).toBe("?");
  });
});

describe("param readers", () => {
  const rec = { role: ["a", " b ", "", "a"], q: "  ann ", left: "1", off: "0", seen_from: "2026-12-09", seen_to: "2026-12-01", bad_from: "2026-02-30" };
  it("lists non-empty, trimmed, unique values, optionally allowed only", () => {
    expect(paramList(rec, "role")).toEqual(["a", "b"]);
    expect(paramList(rec, "role", ["b"])).toEqual(["b"]);
    expect(paramList(new URLSearchParams("role=x&role=&role=y"), "role")).toEqual(["x", "y"]);
  });
  it("reads text and toggles", () => {
    expect(paramText(rec, "q")).toBe("ann");
    expect(paramText(rec, "missing")).toBe("");
    expect(paramOn(rec, "left")).toBe(true);
    expect(paramOn(rec, "off")).toBe(false);
    expect(paramOn(undefined, "left")).toBe(false);
  });
  it("reads dates, swapping a reversed span and dropping a non-date", () => {
    expect(paramDates(rec, "seen")).toEqual({ from: "2026-12-01", to: "2026-12-09" });
    expect(paramDates(rec, "bad")).toBeNull();
  });
});
