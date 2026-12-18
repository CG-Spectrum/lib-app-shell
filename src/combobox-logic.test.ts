// v3.35: Combobox's pure logic: filtering, grouping, the keyboard skipping
// disabled rows, and what commits and what restores.
import { describe, expect, it } from "vitest";
import {
  comboboxFilter,
  comboboxGroups,
  comboboxHandlesKey,
  comboboxInit,
  comboboxLabel,
  comboboxMove,
  comboboxStep,
  comboboxVisible,
} from "./combobox-logic";
import type { ComboboxEvent, ComboboxOption, ComboboxState } from "./combobox-logic";

const opts: ComboboxOption[] = [
  { value: "AU", label: "Australia", group: "Oceania" },
  { value: "NZ", label: "New Zealand", group: "Oceania" },
  { value: "FJ", label: "Fiji", group: "Oceania", disabled: true, reason: "Waiting for approval" },
  { value: "CI", label: "Côte d’Ivoire", group: "Africa" },
  { value: "ZA", label: "South Africa", group: "Africa" },
  { value: "SA", label: "Saudi Arabia", group: "Asia" },
  { value: "KR", label: "South Korea", group: "Asia", disabled: true, reason: "Waiting for approval" },
];

const run = (state: ComboboxState, ...events: ComboboxEvent[]) => events.reduce((s, e) => comboboxStep(opts, s, e), state);
const key = (k: "ArrowDown" | "ArrowUp" | "Home" | "End" | "Enter" | "Escape"): ComboboxEvent => ({ type: "key", key: k });

describe("comboboxFilter", () => {
  it("keeps everything for an empty or blank find", () => {
    expect(comboboxFilter(opts, "")).toHaveLength(7);
    expect(comboboxFilter(opts, "   ")).toHaveLength(7);
  });
  it("matches as pickMatches does: any word order, case and accents ignored", () => {
    expect(comboboxFilter(opts, "africa south").map((o) => o.value)).toEqual(["ZA"]);
    expect(comboboxFilter(opts, "COTE").map((o) => o.value)).toEqual(["CI"]);
    expect(comboboxFilter(opts, "south").map((o) => o.value)).toEqual(["ZA", "KR"]);
    expect(comboboxFilter(opts, "atlantis")).toEqual([]);
  });
  it("keeps disabled rows: they are shown, just not pickable", () => {
    expect(comboboxFilter(opts, "fiji").map((o) => o.value)).toEqual(["FJ"]);
  });
});

describe("comboboxGroups", () => {
  it("draws groups in the order they first appear, options in list order", () => {
    const g = comboboxGroups(opts);
    expect(g.map((x) => x.group)).toEqual(["Oceania", "Africa", "Asia"]);
    expect(g[0].options.map((o) => o.value)).toEqual(["AU", "NZ", "FJ"]);
  });
  it("collects a group's options even when the list interleaves them", () => {
    const mixed: ComboboxOption[] = [
      { value: "a", label: "A", group: "X" },
      { value: "b", label: "B", group: "Y" },
      { value: "c", label: "C", group: "X" },
      { value: "d", label: "D" },
    ];
    const g = comboboxGroups(mixed);
    expect(g.map((x) => x.group)).toEqual(["X", "Y", null]);
    expect(g[0].options.map((o) => o.value)).toEqual(["a", "c"]);
  });
  it("drops a group with nothing matching", () => {
    expect(comboboxGroups(comboboxFilter(opts, "zealand")).map((x) => x.group)).toEqual(["Oceania"]);
  });
});

describe("comboboxMove", () => {
  const all = comboboxVisible(opts, { text: "", typed: false });
  it("walks the drawn order, enabled rows only", () => {
    expect(comboboxMove(all, null, "ArrowDown")).toBe("AU");
    expect(comboboxMove(all, "NZ", "ArrowDown")).toBe("CI"); // skips FJ
    expect(comboboxMove(all, "CI", "ArrowUp")).toBe("NZ"); // skips FJ
    expect(comboboxMove(all, "SA", "ArrowDown")).toBe("SA"); // KR is the last row and disabled: stays
  });
  it("stops at the ends rather than wrapping", () => {
    expect(comboboxMove(all, "AU", "ArrowUp")).toBe("AU");
  });
  it("Home and End take the first and last enabled rows", () => {
    expect(comboboxMove(all, "ZA", "Home")).toBe("AU");
    expect(comboboxMove(all, "AU", "End")).toBe("SA");
  });
  it("↑ with nothing active takes the last enabled row", () => {
    expect(comboboxMove(all, null, "ArrowUp")).toBe("SA");
  });
  it("is null when nothing showing can be picked", () => {
    expect(comboboxMove(comboboxFilter(opts, "fiji"), null, "ArrowDown")).toBeNull();
  });
});

describe("comboboxStep: open, type, move", () => {
  it("focus opens with everything listed, on the first enabled row", () => {
    const s = run(comboboxInit(opts, null), { type: "focus" });
    expect(s.open).toBe(true);
    expect(comboboxVisible(opts, s)).toHaveLength(7);
    expect(s.active).toBe("AU");
  });
  it("focus with a value lists everything, not just the value, and lands on it", () => {
    const s = run(comboboxInit(opts, "ZA"), { type: "focus" });
    expect(s.text).toBe("South Africa");
    expect(comboboxVisible(opts, s)).toHaveLength(7);
    expect(s.active).toBe("ZA");
  });
  it("typing opens, filters and lands on the first enabled match", () => {
    const s = run(comboboxInit(opts, null), { type: "type", text: "south" });
    expect(s.open).toBe(true);
    expect(comboboxVisible(opts, s).map((o) => o.value)).toEqual(["ZA", "KR"]);
    expect(s.active).toBe("ZA");
  });
  it("typing only a disabled match leaves nothing active", () => {
    expect(run(comboboxInit(opts, null), { type: "type", text: "korea" }).active).toBeNull();
  });
  it("↓ on a closed box opens it", () => {
    const s = run(comboboxInit(opts, null), key("ArrowDown"));
    expect(s.open).toBe(true);
    expect(s.active).toBe("AU");
  });
  it("↓ ↓ ↓ skips the disabled row", () => {
    const s = run(comboboxInit(opts, null), { type: "focus" }, key("ArrowDown"), key("ArrowDown"));
    expect(s.active).toBe("CI");
  });
});

describe("comboboxStep: commit and restore", () => {
  it("Enter picks the active row, closes, and shows its label", () => {
    const s = run(comboboxInit(opts, null), { type: "type", text: "zeal" }, key("Enter"));
    expect(s).toMatchObject({ open: false, value: "NZ", text: "New Zealand", typed: false });
  });
  it("a click picks", () => {
    const s = run(comboboxInit(opts, null), { type: "focus" }, { type: "pick", value: "SA" });
    expect(s.value).toBe("SA");
    expect(s.text).toBe("Saudi Arabia");
  });
  it("a disabled row cannot be picked, by click or by value", () => {
    const open = run(comboboxInit(opts, "AU"), { type: "focus" });
    expect(run(open, { type: "pick", value: "FJ" })).toBe(open);
    expect(run(open, { type: "pick", value: "nope" })).toBe(open);
  });
  it("Escape closes and restores the last committed label", () => {
    const s = run(comboboxInit(opts, "AU"), { type: "type", text: "south" }, key("ArrowDown"), key("Escape"));
    expect(s).toMatchObject({ open: false, value: "AU", text: "Australia", typed: false, active: null });
  });
  it("blur commits nothing new, even with a row active", () => {
    const s = run(comboboxInit(opts, "AU"), { type: "type", text: "zeal" }, { type: "blur" });
    expect(s).toMatchObject({ open: false, value: "AU", text: "Australia" });
  });
  it("blur on an emptied box keeps the value", () => {
    const s = run(comboboxInit(opts, "AU"), { type: "type", text: "" }, { type: "blur" });
    expect(s.value).toBe("AU");
  });
  it("Enter on an emptied box clears the value", () => {
    const s = run(comboboxInit(opts, "AU"), { type: "type", text: "" }, key("Enter"));
    expect(s).toMatchObject({ open: false, value: null, text: "" });
  });
  it("Enter with no match does nothing", () => {
    const before = run(comboboxInit(opts, "AU"), { type: "type", text: "atlantis" });
    expect(run(before, key("Enter"))).toBe(before);
  });
  it("a controlled sync shows the new label when settled, and waits while typing", () => {
    expect(run(comboboxInit(opts, "AU"), { type: "sync", value: "ZA" }).text).toBe("South Africa");
    const typing = run(comboboxInit(opts, "AU"), { type: "type", text: "zea" }, { type: "sync", value: "ZA" });
    expect(typing).toMatchObject({ value: "ZA", text: "zea", open: true });
  });
  it("comboboxLabel is empty for no value or an unknown one", () => {
    expect(comboboxLabel(opts, null)).toBe("");
    expect(comboboxLabel(opts, "XX")).toBe("");
    expect(comboboxLabel(opts, "CI")).toBe("Côte d’Ivoire");
  });
});

describe("comboboxHandlesKey", () => {
  const closed = comboboxInit(opts, null);
  const open = run(closed, { type: "focus" });
  it("leaves Enter, Escape, Home and End to the page while closed", () => {
    expect(["Enter", "Escape", "Home", "End"].map((k) => comboboxHandlesKey(closed, k))).toEqual([false, false, false, false]);
    expect(comboboxHandlesKey(closed, "ArrowDown")).toBe(true);
  });
  it("takes them while open, and never a printable key", () => {
    expect(["Enter", "Escape", "Home", "End", "ArrowUp"].every((k) => comboboxHandlesKey(open, k))).toBe(true);
    expect(comboboxHandlesKey(open, "a")).toBe(false);
  });
});
