/** @jsxRuntime automatic */
/**
 * Status `uncertain`, Notice `items` + `max`, Delta `goodWhen` (v3.14).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Delta, Notice, Status, deltaTone } from "./Status";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("Status uncertain", () => {
  it("keeps the tone's glyph, word and hue, and adds a trailing ?", () => {
    const out = html(
      <Status tone="error" uncertain>
        Below target
      </Status>,
    );
    expect(out).toContain("text-bad");
    expect(out).toContain("✕");
    expect(out).toMatch(/Below target<span aria-hidden="true">\?<\/span>/);
  });

  it("says uncertain to assistive tech, since the ? is hidden from it", () => {
    const out = html(
      <Status tone="success" uncertain>
        On target
      </Status>,
    );
    expect(out).toContain('<span class="sr-only"> (uncertain)</span>');
    expect(out).toContain('data-uncertain="true"');
  });

  it("⛔ introduces no new hue: the class set is the certain one's", () => {
    const cls = (u: boolean) =>
      html(
        <Status tone="warning" uncertain={u}>
          Pending
        </Status>,
      ).match(/^<span class="([^"]+)"/)?.[1];
    expect(cls(true)).toBe(cls(false));
  });

  it("off by default", () => {
    expect(html(<Status tone="info">Projected</Status>)).not.toContain("?");
  });
});

describe("Notice items", () => {
  const items = ["No close date in the source doc.", "Course list names a retired code.", "Value unverified."];

  it("shows the first two inline and puts the rest behind + n more", () => {
    const out = html(<Notice tone="warning" label="Unvalidated" items={items} />);
    expect(out.match(/data-notice-item/g)).toHaveLength(3);
    expect(out).toContain("+ 1 more</summary>");
    expect(out.indexOf("retired code")).toBeLessThan(out.indexOf("+ 1 more"));
    expect(out.indexOf("+ 1 more")).toBeLessThan(out.indexOf("Value unverified"));
  });

  it("max sets the cap", () => {
    const out = html(<Notice items={items} max={1} />);
    expect(out).toContain("+ 2 more");
  });

  it("no overflow, no disclosure", () => {
    const out = html(<Notice items={items.slice(0, 2)} />);
    expect(out).not.toContain("<details");
    expect(out).not.toContain("more");
  });

  it("is still ONE notice, whatever the item count", () => {
    const out = html(<Notice items={items} />);
    expect(out.match(/role="note"/g)).toHaveLength(1);
  });

  it("items follow the body when both are given", () => {
    const out = html(<Notice items={["Second."]}>First.</Notice>);
    expect(out.indexOf("First.")).toBeLessThan(out.indexOf("Second."));
  });
});

describe("Delta goodWhen", () => {
  it("up is the default: a rise is good", () => {
    expect(deltaTone(3)).toBe("good");
    expect(deltaTone(-3)).toBe("bad");
  });

  it("down: a rise is bad, a fall is good", () => {
    expect(deltaTone(3, "down")).toBe("bad");
    expect(deltaTone(-3, "down")).toBe("good");
    expect(html(<Delta value={22} suffix="%" goodWhen="down" />)).toContain("text-bad");
    expect(html(<Delta value={-4} goodWhen="down" />)).toContain("text-good");
  });

  it("neutral keeps the sign and drops the hue", () => {
    const out = html(<Delta value={2} suffix="pp" goodWhen="neutral" />);
    expect(out).toContain("+2pp");
    expect(out).not.toMatch(/text-(good|bad)/);
    expect(html(<Delta value={-2} goodWhen="neutral" />)).toContain("−2");
  });

  it("zero is the muted dash whatever goodWhen says", () => {
    expect(html(<Delta value={0} goodWhen="down" />)).toContain("—");
  });
});
