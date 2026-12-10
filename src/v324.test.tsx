/** @jsxRuntime automatic */
// v3.24: RecordCard imageKind="video", and an ExternalLink name that wraps.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RecordCard } from "./RecordCard";
import { ExternalLink } from "./ExternalLink";

const still = "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg";
const watch = "https://www.youtube.com/watch?v=abcdefghijk";

describe("RecordCard video still", () => {
  const html = renderToStaticMarkup(
    <RecordCard image={still} imageKind="video" imageHref={watch} name={<ExternalLink href={watch}>A long video title</ExternalLink>} />,
  );
  it("renders the still 16:9, cropped to fill, with no grade", () => {
    expect(html).toContain('data-image-kind="video"');
    expect(html).toContain("aspect-video");
    expect(html).toContain("object-cover");
    expect(html).not.toContain("filter:");
  });
  it("links the still to the video, out of the tab order, so the title is the one link", () => {
    expect(html).toMatch(new RegExp(`<a href="${watch.replace(/[?.]/g, "\\$&")}"[^>]*tabindex="-1"[^>]*aria-hidden="true"`));
  });
  it("shows no credit or alt warning: the title names the video", () => {
    expect(html).not.toContain("Credit missing");
    expect(html).not.toContain("Alt text missing");
    expect(html).toContain('alt=""');
  });
  it("renders the still unlinked without imageHref", () => {
    const bare = renderToStaticMarkup(<RecordCard image={still} imageKind="video" name="Title" />);
    expect(bare).toContain('data-image-kind="video"');
    expect(bare).not.toContain("tabindex");
  });
});

describe("RecordCard name", () => {
  it("lets an ExternalLink name wrap on a video card", () => {
    const html = renderToStaticMarkup(<RecordCard image={still} imageKind="video" name="x" />);
    expect(html).toContain("[&amp;_[data-external]]:whitespace-normal");
  });
  it("leaves every other card's name exactly as before", () => {
    const html = renderToStaticMarkup(<RecordCard name="x" />);
    expect(html).not.toContain("data-external");
    expect(html).not.toContain("overflow-wrap");
  });
});
