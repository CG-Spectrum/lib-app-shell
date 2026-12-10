/** @jsxRuntime automatic */
// v3.21: SubNav onNavigate. No DOM in this repo, so the anchors' click
// handlers are pulled out of the element tree and called with a fake event.
import { afterEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SubNav, type SubNavTab } from "./SubNav";
import { isModifiedClick } from "./modified-click";

const TABS: SubNavTab[] = [
  { href: "/a", label: "A" },
  { href: "/b", label: "B" },
];

type AnchorProps = { href: string; onClick?: (e: unknown) => void };

function anchors(node: ReactNode): AnchorProps[] {
  if (Array.isArray(node)) return node.flatMap(anchors);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<{ children?: ReactNode } & AnchorProps>;
  const own = el.type === "a" ? [el.props] : [];
  return [...own, ...anchors(el.props.children)];
}

function click(over: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number }> = {}) {
  return {
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    button: 0,
    ...over,
    preventDefault: vi.fn(),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([false, true])("SubNav onNavigate (inline=%s)", (inline) => {
  it("a plain left click navigates in the app and stops the page load", () => {
    const onNavigate = vi.fn();
    const [, b] = anchors(SubNav({ tabs: TABS, currentPath: "/a", inline, onNavigate }));
    const e = click();
    b.onClick!(e);
    expect(onNavigate).toHaveBeenCalledWith("/b");
    expect(e.preventDefault).toHaveBeenCalled();
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }])(
    "a new-tab click (%o) is left to the browser",
    (over) => {
      const onNavigate = vi.fn();
      const [, b] = anchors(SubNav({ tabs: TABS, currentPath: "/a", inline, onNavigate }));
      const e = click(over);
      b.onClick!(e);
      expect(onNavigate).not.toHaveBeenCalled();
      expect(e.preventDefault).not.toHaveBeenCalled();
    },
  );

  it("the last-tab cookie is still written when navigating in the app", () => {
    const doc = { cookie: "" };
    vi.stubGlobal("document", doc);
    vi.stubGlobal("location", { hostname: "marketing.cgspectrum.com" });
    const onNavigate = vi.fn();
    const [, b] = anchors(
      SubNav({ tabs: TABS, currentPath: "/a", inline, onNavigate, rememberSection: "marketing" }),
    );
    b.onClick!(click());
    expect(doc.cookie).not.toBe("");
    expect(onNavigate).toHaveBeenCalledWith("/b");
  });

  it("without onNavigate or rememberSection the anchors carry no handler, as before", () => {
    const all = anchors(SubNav({ tabs: TABS, currentPath: "/a", inline }));
    expect(all.map((a) => a.onClick)).toEqual([undefined, undefined]);
  });

  it("the markup is unchanged by onNavigate", () => {
    const plain = renderToStaticMarkup(<SubNav tabs={TABS} currentPath="/a" inline={inline} />);
    const routed = renderToStaticMarkup(
      <SubNav tabs={TABS} currentPath="/a" inline={inline} onNavigate={() => {}} />,
    );
    expect(routed).toBe(plain);
  });
});

describe("isModifiedClick", () => {
  it("is false only for a plain left click", () => {
    expect(isModifiedClick(click())).toBe(false);
    expect(isModifiedClick(click({ button: 1 }))).toBe(true);
    expect(isModifiedClick(click({ metaKey: true }))).toBe(true);
  });
});
