/** @jsxRuntime automatic */
// v3.22: the access-screen marks, the one-line names list and the capped count.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { KeyTag, SensitiveTag } from "./Tag";
import { NameList, splitNames } from "./NameList";
import { capLabel } from "./cap-label";

describe("SensitiveTag", () => {
  it("is a dashed word with no tone, and says why to assistive tech", () => {
    const html = renderToStaticMarkup(<SensitiveTag />);
    expect(html).toContain("border-dashed");
    expect(html).toContain("Sensitive");
    expect(html).toContain("sr-only");
    expect(html).not.toMatch(/text-(bad|warn|good|info)|bg-(bad|warn|info)/);
  });
  it("takes its own word and reason", () => {
    const html = renderToStaticMarkup(<SensitiveTag title="Key only">Key only</SensitiveTag>);
    expect(html).toContain('title="Key only"');
  });
});

describe("KeyTag", () => {
  it("is a solid hairline code chip, not uppercased", () => {
    const html = renderToStaticMarkup(<KeyTag>pay_data.read</KeyTag>);
    expect(html.startsWith("<code")).toBe(true);
    expect(html).not.toContain("border-dashed");
    expect(html).not.toContain("uppercase");
    expect(html).toContain("pay_data.read");
  });
});

describe("splitNames", () => {
  it("shows every name when they fit", () => {
    expect(splitNames(["A", "B"], 2)).toEqual({ shown: ["A", "B"], rest: 0 });
  });
  it("never says + 1 more when the name is at hand", () => {
    expect(splitNames(["A", "B", "C"], 2)).toEqual({ shown: ["A", "B", "C"], rest: 0 });
  });
  it("counts the rest past max + 1", () => {
    expect(splitNames(["A", "B", "C", "D"], 2)).toEqual({ shown: ["A", "B"], rest: 2 });
  });
  it("counts from total when the server sent only a few", () => {
    expect(splitNames(["A", "B"], 2, 3)).toEqual({ shown: ["A", "B"], rest: 1 });
    expect(splitNames(["A"], 2, 9)).toEqual({ shown: ["A"], rest: 8 });
  });
  it("treats a max below 1 as 1", () => {
    expect(splitNames(["A", "B", "C"], 0)).toEqual({ shown: ["A"], rest: 2 });
  });
});

describe("NameList", () => {
  it("prints the count and keeps every name for hover and screen readers", () => {
    const html = renderToStaticMarkup(<NameList names={["Mentor", "Pay data approver", "Bursary reviewer", "Admin"]} />);
    expect(html).toContain("Mentor, Pay data approver");
    expect(html).toContain("+ 2 more");
    expect(html).toContain('title="Mentor, Pay data approver, Bursary reviewer, Admin"');
    expect(html).toContain('<span class="sr-only">Mentor, Pay data approver, Bursary reviewer, Admin</span>');
  });
  it("says how many it could not name when total exceeds the names", () => {
    const html = renderToStaticMarkup(<NameList names={["A", "B", "C"]} total={10} />);
    expect(html).toContain("+ 8 more");
    expect(html).toContain("A, B, C and 7 more");
  });
  it("has no title or count when every name fits", () => {
    const html = renderToStaticMarkup(<NameList names={["A"]} />);
    expect(html).not.toContain("title=");
    expect(html).not.toContain("more");
  });
  it("prints the empty mark for no names", () => {
    expect(renderToStaticMarkup(<NameList names={[]} />)).toContain("–");
  });
});

describe("capLabel", () => {
  it("adds + and a note when the query found more than the cap", () => {
    expect(capLabel({ shown: 100, cap: 100, more: true })).toEqual({ count: "100+", note: "First 100 shown", capped: true });
  });
  it("is plain when the list is whole", () => {
    expect(capLabel({ shown: 87, cap: 100, more: false })).toEqual({ count: "87", note: undefined, capped: false });
  });
  it("prints a known total exactly, with thousands separators", () => {
    expect(capLabel({ shown: 300, cap: 300, total: 1284 })).toEqual({ count: "1,284", note: "First 300 shown", capped: true });
  });
});
