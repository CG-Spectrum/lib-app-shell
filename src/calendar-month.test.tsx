/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Calendar, CalendarMonth } from "./Calendar";
import { monthGrid, weekdayLabels, isoWeekday, addIsoDays } from "./calendar-logic";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("monthGrid", () => {
  it("covers December 2026 in whole Monday-first weeks", () => {
    const weeks = monthGrid("2026-12");
    expect(weeks[0][0]).toBe("2026-11-30"); // 1 Dec 2026 is a Tuesday
    expect(weeks.flat()).toContain("2026-12-31");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks).toHaveLength(5);
    expect(isoWeekday(weeks[0][0])).toBe(1);
  });

  it("Sunday-first starts on a Sunday", () => {
    expect(isoWeekday(monthGrid("2026-12", 0)[0][0])).toBe(0);
    expect(weekdayLabels(0)[0]).toBe("Sun");
    expect(weekdayLabels()[0]).toBe("Mon");
  });

  it("a month starting on the week start has no leading days", () => {
    expect(monthGrid("2027-02")[0][0]).toBe("2027-02-01"); // a Monday
  });

  it("crosses the year without a time-zone slip", () => {
    expect(addIsoDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("refuses a malformed month", () => {
    expect(() => monthGrid("Dec 2026")).toThrow();
  });
});

describe("CalendarMonth", () => {
  const out = html(
    <CalendarMonth
      month="2026-12"
      today="2026-12-07"
      context={[{ date: "2026-12-25", label: "Christmas Day" }]}
      events={[
        { key: "a", date: "2026-12-10", title: "Open day", type: "Live event", status: { tone: "success", label: "Live" } },
        { key: "b", date: "2026-12-10", title: "Webinar", status: { tone: "warning", label: "Pending" } },
        { key: "c", date: "2026-12-10", title: "Talk", cancelled: true },
        { key: "d", date: "2026-12-10", title: "Fourth", selected: true },
      ]}
    />,
  );

  it("marks today with the word, not the accent alone", () => {
    expect(out).toMatch(/aria-current="date"[^>]*>7<span[^>]*>Today<\/span>/);
  });

  it("gives the weekend narrower columns", () => {
    expect(out).toContain("repeat(5, minmax(0, 1fr)) repeat(2, minmax(0, 0.6fr))");
  });

  it("the block carries a status as glyph and word", () => {
    expect(out).toContain("Live");
    expect(out).toContain("●");
    expect(out).toContain("▲");
  });

  it("caps a day at three blocks with + n more", () => {
    expect(out).toContain("+ 1 more");
    expect(out).not.toContain(">Fourth<");
  });

  it("names the type in text and uses no event-type hue", () => {
    expect(out).toContain("Live event");
    expect(out).not.toMatch(/--color-cat|--color-(animation|gamedesign|digitalart)/);
  });

  it("neighbouring-month days dim; context lines render muted", () => {
    expect(out).toMatch(/data-date="2026-11-30" class="[^"]*opacity-45/);
    expect(out).toContain("Christmas Day");
  });

  it("cancelled strikes through, square, no shadow", () => {
    expect(out).toContain("line-through");
    expect(out).not.toMatch(/rounded|shadow-(?!\[inset)/);
  });
});

describe("week Calendar status slot", () => {
  it("renders glyph and word in the block when given", () => {
    const out = html(
      <Calendar days={["Mon"]} events={[{ key: "a", day: 0, start: 540, end: 600, title: "Build", status: { tone: "info", label: "Projected" } }]} />,
    );
    expect(out).toContain("Projected");
    expect(out).toContain("text-info");
  });
});
