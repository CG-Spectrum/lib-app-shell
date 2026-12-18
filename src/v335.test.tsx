/** @jsxRuntime automatic */
// v3.35: Combobox, the single-pick searchable list with groups and disabled rows.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Combobox, ComboboxControl, ComboboxList, nativeOptionLabel } from "./Combobox";
import { comboboxInit, comboboxStep } from "./combobox-logic";
import type { ComboboxOption } from "./combobox-logic";
import { pickMatches as fromPickList } from "./PickList";
import { pickMatches } from "./pick-logic";
import * as pkg from "./index";

const opts: ComboboxOption[] = [
  { value: "AU", label: "Australia", group: "Oceania", hint: "Median A$1,200 a week" },
  { value: "NZ", label: "New Zealand", group: "Oceania" },
  { value: "FJ", label: "Fiji", group: "Oceania", disabled: true, reason: "Waiting for approval" },
  { value: "ZA", label: "South Africa", group: "Africa" },
];

describe("Combobox server render (no script)", () => {
  const html = renderToStaticMarkup(
    <Combobox
      id="country"
      name="country"
      label="Country or region"
      options={opts}
      defaultValue="NZ"
      hint="Where the applicant lives."
      error="Pick a country or region."
      required
      aria-describedby="extra"
    />,
  );
  it("is a native select carrying the name and the Field's id", () => {
    expect(html).toContain('<select id="country" name="country"');
    expect(html).toContain('for="country"');
    expect(html).toContain("data-combobox-fallback");
    expect(html).not.toContain('role="combobox"');
  });
  it("groups with optgroups in the given order and keeps the committed value", () => {
    expect(html.indexOf('<optgroup label="Oceania">')).toBeLessThan(html.indexOf('<optgroup label="Africa">'));
    expect(html).toMatch(/<option value="NZ" selected="">New Zealand<\/option>/);
    expect(html).toContain('<option value="">Choose one</option>');
  });
  it("shows a disabled row as disabled, with its reason in words", () => {
    expect(html).toContain('<option value="FJ" disabled="">Fiji (Waiting for approval)</option>');
    expect(nativeOptionLabel(opts[0])).toBe("Australia");
  });
  it("wires required, the error and hint, and the caller's described-by", () => {
    expect(html).toContain('required=""');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="extra country-error country-hint"');
    expect(html).toContain("required</span>");
    expect(html).toContain("✕");
  });
});

describe("ComboboxControl (the scripted control)", () => {
  const html = renderToStaticMarkup(
    <ComboboxControl
      id="c"
      name="country"
      listLabel="Country or region"
      options={opts}
      value={undefined}
      defaultValue="AU"
      placeholder="Choose one"
      disabled={false}
      required
    />,
  );
  it("is an ARIA 1.2 combobox pointing at its listbox, closed", () => {
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="c-listbox"');
    expect(html).not.toContain("aria-activedescendant");
    expect(html).toContain('id="c-listbox" role="listbox"');
  });
  it("posts the committed value through a hidden input; the text box has no name", () => {
    expect(html).toContain('<input type="hidden" name="country" value="AU"/>');
    expect((html.match(/name="country"/g) ?? []).length).toBe(1);
    expect(html).toMatch(/role="combobox"[^>]*value="Australia"/);
  });
  it("puts required on the text box", () => {
    expect(html).toMatch(/<input id="c"[^>]*required=""/);
  });
  it("draws the closed glyph", () => {
    expect(html).toContain("▾");
  });
});

describe("ComboboxList", () => {
  const open = comboboxStep(opts, comboboxInit(opts, "AU"), { type: "focus" });
  const html = renderToStaticMarkup(<ComboboxList id="c" label="Country" options={opts} state={open} />);
  it("lists every option under labelled group headings, in order", () => {
    expect(html).toContain('role="group" aria-labelledby="c-group-0"');
    expect(html).toContain('id="c-group-0" role="presentation"');
    expect(html.indexOf("Oceania")).toBeLessThan(html.indexOf("Africa"));
    expect((html.match(/role="option"/g) ?? []).length).toBe(4);
  });
  it("marks the committed row selected AND with ✓, the rest not selected", () => {
    expect(html).toMatch(/id="c-option-0" role="option" aria-selected="true"/);
    expect(html).toMatch(/id="c-option-1" role="option" aria-selected="false"/);
    expect((html.match(/✓/g) ?? []).length).toBe(1);
  });
  it("marks the active row with a shape, not just a tint", () => {
    expect(html).toMatch(/id="c-option-0"[^>]*data-active="true"[^>]*shadow-\[inset_3px_0_0_var\(--color-accent-mark\)\]/);
  });
  it("shows a disabled row as aria-disabled with its reason in words", () => {
    expect(html).toMatch(/id="c-option-2" role="option" aria-selected="false" aria-disabled="true"/);
    expect(html).toContain("Waiting for approval");
  });
  it("draws an option's hint", () => {
    expect(html).toContain("Median A$1,200 a week");
  });
  it("is bounded and scrolls inside itself", () => {
    expect(html).toContain("max-h-[280px]");
    expect(html).toContain("overflow-y-auto");
  });
  it("is hidden while closed", () => {
    const closed = renderToStaticMarkup(<ComboboxList id="c" label="Country" options={opts} state={comboboxInit(opts, null)} />);
    expect(closed).toMatch(/^<div hidden=""/);
  });
  it("says so when nothing matches, and draws no group", () => {
    const none = comboboxStep(opts, comboboxInit(opts, null), { type: "type", text: "atlantis" });
    const out = renderToStaticMarkup(<ComboboxList id="c" label="Country" options={opts} state={none} />);
    expect(out).toContain("Nothing matches.");
    expect(out).not.toContain('role="group"');
  });
});

describe("package surface", () => {
  it("exports Combobox and its logic", () => {
    expect(typeof pkg.Combobox).toBe("function");
    expect(typeof pkg.comboboxStep).toBe("function");
  });
  it("PickList still exports the one shared pickMatches", () => {
    expect(fromPickList).toBe(pickMatches);
    expect(pkg.pickMatches).toBe(pickMatches);
  });
});
